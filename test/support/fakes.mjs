/** Minimal HTTP fakes for exercising Host handlers without a listening socket. */
import { Readable } from 'node:stream'

/**
 * Create a readable request. Passing a string sends it verbatim (for malformed
 * JSON tests); other values are JSON-encoded.
 */
export function fakeRequest(method, body) {
  const text = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body)
  const req = Readable.from(text.length === 0 ? [] : [Buffer.from(text, 'utf8')])
  req.method = method
  return req
}

/** Capture JSON responses, headers, and close-listener cleanup. */
export function fakeResponse() {
  return {
    statusCode: 0,
    headers: {},
    body: undefined,
    writableEnded: false,
    destroyed: false,
    closeListeners: new Set(),
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value
    },
    once(event, listener) {
      if (event === 'close') this.closeListeners.add(listener)
    },
    off(event, listener) {
      if (event === 'close') this.closeListeners.delete(listener)
    },
    end(text) {
      if (this.writableEnded) throw new Error('response ended twice')
      this.body = text
      this.writableEnded = true
    },
  }
}

export async function invoke(handler, method, body) {
  const res = fakeResponse()
  await handler(fakeRequest(method, body), res)
  let payload
  if (res.body !== undefined) payload = JSON.parse(res.body)
  return { status: res.statusCode, headers: res.headers, body: res.body, payload, res }
}

/** Wait until predicate observes a condition, with a bounded wall clock. */
export async function waitFor(predicate, timeoutMs = 1500) {
  const deadline = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('condition not reached before timeout')
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}
