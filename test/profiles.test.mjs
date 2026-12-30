import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerProfileRoutes } from '../src/host/routes/profiles.js'
import { invoke } from './support/fakes.mjs'

class Table {
  constructor() {
    this.records = new Map()
    this.fail = false
  }

  entries() {
    if (this.fail) throw new Error('disk offline')
    return this.records.entries()
  }

  async put(id, value) {
    if (this.fail) throw new Error('disk offline')
    this.records.set(id, value)
  }

  async delete(id) {
    if (this.fail) throw new Error('disk offline')
    this.records.delete(id)
  }
}

function setup() {
  const profiles = new Table()
  profiles.records.set('w1', { description: 'Existing', color: 'teal', updatedAt: '2026-01-01T00:00:00.000Z' })
  const routes = []
  const scope = {
    effect(register) { register() },
    webServer: { register(definition) { routes.push(definition); return () => {} } },
  }
  let settingsValue = { orderBy: 'recent' }
  const settings = {
    get: () => settingsValue,
    set: async (value) => { settingsValue = value },
  }
  const registry = {
    get: (id) => id === 'w1' || id === 'w2' ? { id } : undefined,
  }
  const warnings = []
  const logger = { warn: (...args) => warnings.push(args) }
  registerProfileRoutes({ scope, profiles, settings, registry, logger })
  const state = routes.find((route) => route.path.endsWith('/state')).handler
  const metadata = routes.find((route) => route.path.endsWith('/metadata')).handler
  return { profiles, routes, state, metadata, warnings }
}

test('registers authenticated exact state and metadata routes', () => {
  const { routes } = setup()
  assert.deepEqual(routes.map((route) => route.path), ['/workspace-studio/api/state', '/workspace-studio/api/metadata'])
  assert.ok(routes.every((route) => route.kind === 'exact' && route.auth === 'required'))
})

test('state returns current metadata and ordering preference, with method and storage guards', async () => {
  const { state, profiles, warnings } = setup()
  const ok = await invoke(state, 'GET')
  assert.equal(ok.status, 200)
  assert.deepEqual(ok.payload, {
    ok: true,
    metadata: { w1: { description: 'Existing', color: 'teal', updatedAt: '2026-01-01T00:00:00.000Z' } },
    settings: { orderBy: 'recent' },
  })
  assert.equal(ok.headers['cache-control'], 'no-store')
  const wrong = await invoke(state, 'POST')
  assert.equal(wrong.status, 405)
  assert.equal(wrong.headers.allow, 'GET')
  assert.equal(wrong.payload.error.code, 'method-not-allowed')
  profiles.fail = true
  const broken = await invoke(state, 'GET')
  assert.equal(broken.status, 500)
  assert.equal(broken.payload.error.code, 'storage-failed')
  assert.equal(warnings.length, 1)
})

test('metadata saves normalized values and never changes workspaces itself', async () => {
  const { metadata, profiles } = setup()
  const saved = await invoke(metadata, 'POST', {
    workspaceId: ' w2 ', description: '  line one\r\nline two\rline three  ', color: 'rose',
  })
  assert.equal(saved.status, 200)
  assert.equal(saved.payload.ok, true)
  assert.deepEqual({ ...saved.payload.metadata, updatedAt: 'ignored' }, {
    description: 'line one\nline two\nline three', color: 'rose', updatedAt: 'ignored',
  })
  assert.equal(Number.isFinite(Date.parse(saved.payload.metadata.updatedAt)), true)
  const omittedColor = await invoke(metadata, 'POST', { workspaceId: 'w2', description: 'text only' })
  assert.equal(omittedColor.payload.metadata.color, null)
  const cleared = await invoke(metadata, 'POST', { workspaceId: 'w2', description: '   ', color: null })
  assert.deepEqual(cleared.payload, { ok: true, metadata: null })
  assert.equal(profiles.records.has('w2'), false)
  assert.equal(profiles.records.has('w1'), true)
})

test('metadata validates methods, JSON shape, identifiers, lengths, colors, and existence', async () => {
  const { metadata, profiles } = setup()
  const cases = [
    ['GET', undefined, 405, 'method-not-allowed'],
    ['POST', '{broken', 400, 'invalid-request'],
    ['POST', '[]', 400, 'invalid-request'],
    ['POST', { workspaceId: '', description: 'x' }, 400, 'invalid-workspace'],
    ['POST', { workspaceId: 'w'.repeat(201), description: 'x' }, 400, 'invalid-workspace'],
    ['POST', { workspaceId: 'gone', description: 'x' }, 404, 'workspace-not-found'],
    ['POST', { workspaceId: 'w1', description: 123 }, 400, 'invalid-description'],
    ['POST', { workspaceId: 'w1', description: 'x'.repeat(241) }, 400, 'description-too-long'],
    ['POST', { workspaceId: 'w1', description: 'ok', color: 'orange' }, 400, 'invalid-color'],
    ['POST', { workspaceId: 'w1', description: 'ok', color: 7 }, 400, 'invalid-color'],
  ]
  for (const [method, body, status, code] of cases) {
    const result = await invoke(metadata, method, body)
    assert.equal(result.status, status, `${method} ${JSON.stringify(body)}`)
    assert.equal(result.payload.error.code, code)
  }
  assert.equal(profiles.records.get('w1').description, 'Existing')
  profiles.fail = true
  const failed = await invoke(metadata, 'POST', { workspaceId: 'w1', description: 'new' })
  assert.equal(failed.status, 500)
  assert.equal(failed.payload.error.code, 'storage-failed')
})

test('metadata bounds the raw body before decoding it', async () => {
  const { metadata, profiles } = setup()
  const response = await invoke(metadata, 'POST', JSON.stringify({ workspaceId: 'w1', description: 'x', pad: 'y'.repeat(32 * 1024) }))
  assert.equal(response.status, 413)
  assert.equal(response.payload.error.code, 'body-too-large')
  assert.equal(profiles.records.get('w1').description, 'Existing')
})
