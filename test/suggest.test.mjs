import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createSuggestionHandler } from '../src/host/routes/suggest.js'
import { fakeRequest, fakeResponse, invoke, waitFor } from './support/fakes.mjs'

let keepAlive
before(() => { keepAlive = setInterval(() => {}, 1000) })
after(() => clearInterval(keepAlive))

async function projectFixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'wsst-suggest-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeFile(join(root, 'README.md'), '# Demo\n\nA small local project.\n')
  return root
}

function dependencies({ project, prepareCall, selection = { provider: 'mock', model: 'mock-model' }, timeoutMs = 1000 }) {
  const registry = {
    get: (id) => id === 'w1' ? { id, defaultEnvironmentId: 'env-1' } : undefined,
    environments: { mainDirectory: (id) => id === 'env-1' ? project : '/missing' },
  }
  const ai = {
    agentDefaultModel: { currentSelection: () => selection },
    llm: { prepareCall },
  }
  const warnings = []
  const endpoint = createSuggestionHandler({ registry, ai, timeoutMs, logger: { warn: (...args) => warnings.push(args) } })
  return { endpoint, warnings }
}

function successfulModel(observed = {}) {
  return async (options, signal, configure) => {
    observed.options = options
    observed.signal = signal
    const controls = { maxTokens: options.maxTokens }
    const configured = configure(controls, { reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } })
    observed.configured = configured
    const config = { ...options, ...configured }
    return {
      config,
      stream(request) {
        observed.request = request
        return (async function* () {
          yield { type: 'text-delta', text: '{"title":"示例项目",' }
          yield { type: 'text-delta', text: '"description":"本地受限摘要示例"}' }
          yield { type: 'finish', reason: { kind: 'stop' } }
        })()
      },
    }
  }
}

test('successful suggestion uses the default model, lowest effort, bounded tokens, and never writes profiles', async (t) => {
  const project = await projectFixture(t)
  const observed = {}
  const { endpoint } = dependencies({ project, prepareCall: successfulModel(observed) })
  const result = await invoke(endpoint.handler, 'POST', { workspaceId: ' w1 ', language: 'zh' })
  assert.equal(result.status, 200)
  assert.deepEqual(result.payload, {
    ok: true,
    suggestion: { title: '示例项目', description: '本地受限摘要示例', sources: ['README.md'] },
  })
  assert.equal(result.headers['cache-control'], 'no-store')
  assert.equal(observed.options.maxTokens, 600)
  assert.equal(observed.configured.reasoningEffort, 'low')
  assert.equal(observed.request.messages[0].role, 'user')
  assert.match(observed.request.messages[0].content[0].text, /A small local project/)
  assert.match(observed.request.messages[0].content[0].text, /Simplified Chinese/)
  assert.match(observed.request.system, /untrusted data/)
  assert.equal(result.res.closeListeners.size, 0, 'close listener is removed after completion')
  assert.equal(result.res.writableEnded, true)
  assert.ok(observed.signal instanceof AbortSignal)
})

test('language falls back to English and malformed requests are rejected', async (t) => {
  const project = await projectFixture(t)
  const observed = {}
  const { endpoint } = dependencies({ project, prepareCall: successfulModel(observed) })
  const en = await invoke(endpoint.handler, 'POST', { workspaceId: 'w1', language: 'fr' })
  assert.equal(en.status, 200)
  assert.match(observed.request.messages[0].content[0].text, /English/)
  const cases = [
    ['GET', undefined, 405, 'method-not-allowed'],
    ['POST', '{broken', 400, 'invalid-request'],
    ['POST', { workspaceId: '' }, 400, 'invalid-workspace'],
    ['POST', { workspaceId: 'absent' }, 404, 'workspace-not-found'],
  ]
  for (const [method, body, status, code] of cases) {
    const result = await invoke(endpoint.handler, method, body)
    assert.equal(result.status, status)
    assert.equal(result.payload.error.code, code)
  }
})

test('unreadable project and missing model return actionable errors without calling a model', async (t) => {
  const empty = await mkdtemp(join(tmpdir(), 'wsst-suggest-empty-'))
  t.after(() => rm(empty, { recursive: true, force: true }))
  let calls = 0
  const neverCalled = async () => { calls += 1; throw new Error('must not run') }
  const unreadable = dependencies({ project: empty, prepareCall: neverCalled })
  const missing = await invoke(unreadable.endpoint.handler, 'POST', { workspaceId: 'w1', language: 'en' })
  assert.equal(missing.status, 422)
  assert.equal(missing.payload.error.code, 'project-unreadable')
  const readable = await projectFixture(t)
  const noModel = dependencies({ project: readable, prepareCall: neverCalled, selection: null })
  const unavailable = await invoke(noModel.endpoint.handler, 'POST', { workspaceId: 'w1' })
  assert.equal(unavailable.status, 503)
  assert.equal(unavailable.payload.error.code, 'ai-not-configured')
  assert.equal(calls, 0)
})

test('timeout during prepareCall returns 504 instead of hanging or discarding the response', async (t) => {
  const project = await projectFixture(t)
  let aborted = false
  const prepareCall = (_options, signal) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => {
      aborted = true
      reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
    })
  })
  const { endpoint } = dependencies({ project, prepareCall, timeoutMs: 35 })
  const started = Date.now()
  const result = await invoke(endpoint.handler, 'POST', { workspaceId: 'w1', language: 'en' })
  assert.equal(result.status, 504)
  assert.equal(result.payload.error.code, 'ai-timeout')
  assert.equal(aborted, true)
  assert.ok(Date.now() - started < 1000)
})

test('timeout while streaming and mid-stream provider failure map to stable codes', async (t) => {
  const project = await projectFixture(t)
  const slowStream = async (options, signal) => ({
    config: options,
    stream() {
      return (async function* () {
        yield { type: 'text-delta', text: '{"title":' }
        await new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
        })
      })()
    },
  })
  const timedOut = dependencies({ project, prepareCall: slowStream, timeoutMs: 25 })
  const first = await invoke(timedOut.endpoint.handler, 'POST', { workspaceId: 'w1' })
  assert.equal(first.status, 504)
  assert.equal(first.payload.error.code, 'ai-timeout')

  const streamingFailure = async (options) => ({
    config: options,
    async *stream() {
      yield { type: 'text-delta', text: '{"title":' }
      throw Object.assign(new Error('rate limited'), { code: 'RATE_LIMIT' })
    },
  })
  const limited = dependencies({ project, prepareCall: streamingFailure })
  const second = await invoke(limited.endpoint.handler, 'POST', { workspaceId: 'w1' })
  assert.equal(second.status, 429)
  assert.equal(second.payload.error.code, 'ai-rate-limit')
})

test('provider failures classify as rate limit, configuration, or generic model failure', async (t) => {
  const project = await projectFixture(t)
  const cases = [
    [{ code: 'RATE_LIMIT' }, 429, 'ai-rate-limit'],
    [{ code: 'AUTH' }, 503, 'ai-not-configured'],
    [{ code: 'NO_MODEL' }, 503, 'ai-not-configured'],
    [{ code: 'TRANSPORT' }, 502, 'ai-failed'],
  ]
  for (const [failure, status, code] of cases) {
    const prepareCall = async () => { throw Object.assign(new Error('provider failed'), failure) }
    const { endpoint } = dependencies({ project, prepareCall })
    const result = await invoke(endpoint.handler, 'POST', { workspaceId: 'w1' })
    assert.equal(result.status, status)
    assert.equal(result.payload.error.code, code)
  }
})

test('finish reasons distinguish incomplete, invalid, and aborted model output', async (t) => {
  const project = await projectFixture(t)
  const response = (chunks) => async (options) => ({
    config: options,
    async *stream() { for (const chunk of chunks) yield chunk },
  })
  const cases = [
    [[{ type: 'text-delta', text: '{"title":"x"' }, { type: 'finish', reason: { kind: 'max-tokens' } }], 502, 'ai-incomplete'],
    [[{ type: 'finish', reason: { kind: 'stop' } }], 502, 'ai-invalid-output'],
    [[{ type: 'finish', reason: { kind: 'error', failure: { code: 'RATE_LIMIT' } } }], 429, 'ai-rate-limit'],
    [[{ type: 'finish', reason: { kind: 'aborted' } }], 502, 'ai-failed'],
  ]
  for (const [chunks, status, code] of cases) {
    const { endpoint } = dependencies({ project, prepareCall: response(chunks) })
    const result = await invoke(endpoint.handler, 'POST', { workspaceId: 'w1' })
    assert.equal(result.status, status)
    assert.equal(result.payload?.error.code, code)
    assert.equal(result.res.writableEnded, true)
  }
})

test('single-flight concurrency rejects a second analysis then recovers after completion', async (t) => {
  const project = await projectFixture(t)
  let release
  let firstStarted = false
  const gate = new Promise((resolve) => { release = resolve })
  let calls = 0
  const prepareCall = async (options) => {
    calls += 1
    if (calls === 1) {
      firstStarted = true
      await gate
    }
    return {
      config: options,
      async *stream() {
        yield { type: 'text-delta', text: '{"title":"Demo","description":"Bounded local project"}' }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    }
  }
  const { endpoint } = dependencies({ project, prepareCall })
  const first = invoke(endpoint.handler, 'POST', { workspaceId: 'w1' })
  await waitFor(() => firstStarted)
  const busy = await invoke(endpoint.handler, 'POST', { workspaceId: 'w1' })
  assert.equal(busy.status, 429)
  assert.equal(busy.payload.error.code, 'ai-busy')
  release()
  assert.equal((await first).status, 200)
  assert.equal((await invoke(endpoint.handler, 'POST', { workspaceId: 'w1' })).status, 200)
})

test('client disconnect and plugin disposal abort in-flight analysis without a late response', async (t) => {
  const project = await projectFixture(t)
  for (const finish of ['close', 'dispose']) {
    let started
    const ready = new Promise((resolve) => { started = resolve })
    let aborted = false
    const prepareCall = (_options, signal) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        aborted = true
        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
      })
      started()
    })
    const { endpoint } = dependencies({ project, prepareCall })
    const res = fakeResponse()
    const pending = endpoint.handler(fakeRequest('POST', { workspaceId: 'w1' }), res)
    await ready
    if (finish === 'close') for (const listener of res.closeListeners) listener()
    else endpoint.dispose()
    await pending
    assert.equal(aborted, true, finish)
    assert.equal(res.writableEnded, false, `${finish}: no response after abort`)
    assert.equal(res.closeListeners.size, 0, `${finish}: listener cleaned up`)
  }
})
