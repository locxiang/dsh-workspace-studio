import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerActivitySorter } from '../src/host/activity/sorter.js'
import { invoke, waitFor } from './support/fakes.mjs'

function setup(t, initial, sessions, overrides = {}) {
  const records = new Map(initial.map((id) => [id, {
    id, sessionIds: sessions.filter((entry) => entry.workspaceId === id).map((entry) => entry.sessionId),
    createdAt: '1970-01-01T00:00:00.000Z',
  }]))
  let order = [...initial]
  let currentSettings = overrides.settings ?? { orderBy: 'recent' }
  let sessionStatus = 'ready'
  const calls = { list: 0, readOrder: 0, moves: [] }
  const warnings = []
  const listeners = new Map()
  const cleanups = []
  let route
  const api = {
    workspaceRegistry: {
      list() {
        calls.readOrder += 1
        return order.map((id) => records.get(id))
      },
      get: (id) => records.get(id),
      async insertBefore(id, beforeId) {
        if (overrides.moveFailure && overrides.moveFailure(id, beforeId)) throw new Error('registry write failed')
        calls.moves.push([id, beforeId])
        order = order.filter((entry) => entry !== id)
        const index = beforeId === undefined ? order.length : order.indexOf(beforeId)
        if (index < 0) throw new Error(`before target ${beforeId} not in order`)
        order.splice(index, 0, id)
      },
    },
    sessionController: {
      async list(_query, signal) {
        calls.list += 1
        if (overrides.list) return overrides.list(signal, calls.list)
        if (sessionStatus === 'throw') throw new Error('session service unavailable')
        return sessions.map((entry) => ({ sessionId: entry.sessionId, updatedAt: entry.updatedAt, extra: 'ignored' }))
      },
    },
    webServer: { register(definition) { route = definition; return () => { route = null } } },
    effect(register) {
      const cleanup = register()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
    },
    on(event, listener) {
      if (!listeners.has(event)) listeners.set(event, [])
      listeners.get(event).push(listener)
    },
    logger: { warn: (...args) => warnings.push(args.join(' ')) },
  }
  const settings = {
    get: () => currentSettings,
    async set(value) {
      if (overrides.setFailure) throw new Error('no disk')
      currentSettings = value
    },
  }
  const scope = { inject: (_services, callback) => callback(api) }
  registerActivitySorter(scope, settings, {
    debounceMs: 12, startupMs: 5, scanTimeoutMs: 400, ...(overrides.timing ?? {}),
  })
  t.after(() => cleanups.forEach((cleanup) => cleanup()))
  const dispose = () => {
    const pending = cleanups.splice(0)
    for (const cleanup of pending) cleanup()
  }
  const emit = (event, payload) => {
    for (const listener of listeners.get(event) ?? []) listener(payload)
  }
  return {
    calls, warnings, emit, dispose, route: () => route,
    order: () => order,
    setSessions(next) { sessions = next },
    setSessionStatus(status) { sessionStatus = status },
    setOrder(next) { order = next },
    setSettings(next) { currentSettings = next },
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('startup sorts newest activity first and does not move already ordered records', async (t) => {
  const harness = setup(t, ['a', 'b', 'c'], [
    { workspaceId: 'a', sessionId: 'sa', updatedAt: 100 },
    { workspaceId: 'b', sessionId: 'sb', updatedAt: 300 },
    { workspaceId: 'c', sessionId: 'sc', updatedAt: 200 },
  ])
  await waitFor(() => harness.order().join() === 'b,c,a')
  assert.deepEqual(harness.calls.moves, [
    ['b', 'a'], ['c', 'a'],
  ])
  const before = harness.calls.moves.length
  harness.setOrder(['b', 'c', 'a'])
  harness.calls.moves.length = 0
  harness.emit('api-session/activity')
  await waitFor(() => harness.calls.list >= 2)
  await sleep(25)
  assert.deepEqual(harness.order(), ['b', 'c', 'a'])
  assert.equal(harness.calls.moves.length, 0)
  assert.equal(before, 2)
})

test('activity and membership events coalesce and move only the active workspace', async (t) => {
  const sessions = [
    { workspaceId: 'a', sessionId: 'sa', updatedAt: 100 },
    { workspaceId: 'b', sessionId: 'sb', updatedAt: 200 },
    { workspaceId: 'c', sessionId: 'sc', updatedAt: 300 },
  ]
  const harness = setup(t, ['c', 'b', 'a'], sessions)
  await waitFor(() => harness.calls.list === 1)
  await sleep(20)
  assert.deepEqual(harness.calls.moves, [])
  harness.setSessions([
    { workspaceId: 'a', sessionId: 'sa', updatedAt: 900 },
    ...sessions.slice(1),
  ])
  const listsBefore = harness.calls.list
  harness.emit('api-session/activity')
  harness.emit('api-session/activity')
  harness.emit('api-session/added')
  await waitFor(() => harness.order()[0] === 'a')
  await sleep(30)
  assert.deepEqual(harness.order(), ['a', 'c', 'b'])
  assert.equal(harness.calls.list, listsBefore + 1, 'burst events share one scan')
  assert.deepEqual(harness.calls.moves, [['a', 'c']])
})

test('newest session per workspace wins even when another session is older', async (t) => {
  const harness = setup(t, ['a', 'b'], [
    { workspaceId: 'a', sessionId: 'a-old', updatedAt: 50 },
    { workspaceId: 'a', sessionId: 'a-new', updatedAt: 500 },
    { workspaceId: 'b', sessionId: 'b-new', updatedAt: 200 },
    { sessionId: 'ungrouped', updatedAt: 9999 },
  ])
  await waitFor(() => harness.calls.list === 1 && harness.order()[0] === 'a')
  assert.deepEqual(harness.order(), ['a', 'b'])
  harness.emit('api-session/removed')
  harness.emit('api-session/added')
  harness.emit('domain/changed', { domain: 'workspace', table: 'environments' })
  harness.emit('domain/changed', { domain: 'workspace', table: 'workspaces' })
  await waitFor(() => harness.calls.list === 2)
  await sleep(25)
  assert.equal(harness.calls.list, 2, 'membership events also coalesce')
  assert.deepEqual(harness.order(), ['a', 'b'])
})

test('unknown workspace membership falls back to creation time and ties preserve order', async (t) => {
  const harness = setup(t, ['a', 'b', 'c'], [
    { workspaceId: 'b', sessionId: 'sb', updatedAt: 0 },
    { workspaceId: 'c', sessionId: 'sc', updatedAt: 0 },
  ])
  await waitFor(() => harness.calls.list === 1)
  await sleep(20)
  assert.deepEqual(harness.order(), ['a', 'b', 'c'])
  assert.deepEqual(harness.calls.moves, [])
})

test('manual mode pauses automatic moves and POST resumes recent ordering; settings are validated', async (t) => {
  const sessions = [
    { workspaceId: 'a', sessionId: 'sa', updatedAt: 100 },
    { workspaceId: 'b', sessionId: 'sb', updatedAt: 200 },
  ]
  const harness = setup(t, ['a', 'b'], sessions, { settings: { orderBy: 'manual' } })
  await sleep(30)
  assert.equal(harness.calls.list, 0)
  assert.equal(harness.route().path, '/workspace-studio/api/settings')
  assert.equal(harness.route().auth, 'required')

  assert.equal((await invoke(harness.route().handler, 'GET')).status, 405)
  assert.match((await invoke(harness.route().handler, 'POST', { orderBy: 'newest' })).headers['content-type'], /^application\/json/)
  const invalid = await invoke(harness.route().handler, 'POST', { orderBy: 'newest' })
  assert.equal(invalid.status, 400)
  const manual = await invoke(harness.route().handler, 'POST', { orderBy: 'manual' })
  assert.deepEqual(manual.payload, { ok: true, settings: { orderBy: 'manual' } })

  const recent = await invoke(harness.route().handler, 'POST', { orderBy: 'recent' })
  assert.deepEqual(recent.payload, { ok: true, settings: { orderBy: 'recent' } })
  await waitFor(() => harness.calls.list === 1 && harness.order().join() === 'b,a')
  harness.setSessions([{ ...sessions[0], updatedAt: 800 }, sessions[1]])
  harness.emit('api-session/activity')
  await waitFor(() => harness.order().join() === 'a,b')

  harness.setSettings({ orderBy: 'manual' })
  harness.emit('api-session/activity')
  const settled = harness.calls.list
  await sleep(30)
  assert.equal(harness.calls.list, settled)
  assert.deepEqual(harness.order(), ['a', 'b'])
})

test('storage failures are reported without changing the preference', async (t) => {
  const harness = setup(t, ['a'], [], { setFailure: true })
  const result = await invoke(harness.route().handler, 'POST', { orderBy: 'manual' })
  assert.equal(result.status, 500)
  assert.equal(result.payload.error.code, 'storage-failed')
  assert.ok(harness.warnings.some((line) => line.includes('settings route failed')))
})

test('session listing failure and timeout are best effort and do not block later activity', async (t) => {
  const harness = setup(t, ['a', 'b'], [
    { workspaceId: 'a', sessionId: 'sa', updatedAt: 100 },
    { workspaceId: 'b', sessionId: 'sb', updatedAt: 200 },
  ], { timing: { scanTimeoutMs: 30 } })
  harness.setSessionStatus('throw')
  await waitFor(() => harness.warnings.some((line) => line.includes('session list timed out') || line.includes('session service unavailable')))
  assert.deepEqual(harness.order(), ['a', 'b'])

  let aborted = false
  const hanging = setup(t, ['a', 'b'], [], {
    timing: { scanTimeoutMs: 25 },
    list: (signal) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        aborted = true
        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
      })
    }),
  })
  await waitFor(() => hanging.warnings.some((line) => line.includes('timed out or was cancelled')))
  assert.equal(aborted, true)
  assert.deepEqual(hanging.order(), ['a', 'b'])
})

test('dispose aborts a scan and prevents subsequent moves', async (t) => {
  let aborted = false
  const harness = setup(t, ['a', 'b'], [
    { workspaceId: 'a', sessionId: 'sa', updatedAt: 100 },
    { workspaceId: 'b', sessionId: 'sb', updatedAt: 300 },
  ], {
    timing: { debounceMs: 500, startupMs: 5, scanTimeoutMs: 5000 },
    list: (signal) => {
      return new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          aborted = true
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
        })
      })
    },
  })
  await waitFor(() => harness.calls.list === 1)
  harness.dispose()
  await waitFor(() => aborted)
  assert.deepEqual(harness.order(), ['a', 'b'])
  harness.emit('api-session/activity')
  await sleep(25)
  assert.equal(harness.calls.list, 1)
  assert.equal(harness.warnings.length, 0)
})
