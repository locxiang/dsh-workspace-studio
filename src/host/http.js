/** Bounded JSON transport helpers shared by Host routes. */
import { MAX_BODY_BYTES } from '../shared/protocol.js'

export function sendJson(res, status, body) {
  if (res.writableEnded || res.destroyed) return
  const text = JSON.stringify(body)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(text)
}

export function fail(res, status, code, message) {
  sendJson(res, status, { ok: false, error: { code, message } })
}

/**
 * Read one bounded JSON request body. Empty bodies are rejected by callers
 * because every mutation here names a workspace and a complete desired state.
 * @param {import('node:http').IncomingMessage} req - request to read.
 * @returns {Promise<Record<string, unknown>>} parsed object.
 */
export async function readJsonObject(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > MAX_BODY_BYTES) {
      const error = new Error('request body is too large')
      error.code = 'body-too-large'
      throw error
    }
    chunks.push(buffer)
  }
  let value
  try {
    value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    const error = new Error('request body must be valid JSON')
    error.code = 'invalid-json'
    throw error
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    const error = new Error('request body must be a JSON object')
    error.code = 'invalid-body'
    throw error
  }
  return /** @type {Record<string, unknown>} */ (value)
}
