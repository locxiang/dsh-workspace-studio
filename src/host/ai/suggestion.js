/** Validation and normalization of untrusted model output. No I/O or network access. */
import { AI_MAX_DESCRIPTION, AI_MAX_TITLE } from '../../shared/protocol.js'

/**
 * Normalize a display title candidate. Returns null for non-strings or a
 * value outside the plugin's native title limit.
 * @param {unknown} value - model-provided title.
 * @returns {string | null} normalized title.
 */
export function normalizeAiTitle(value) {
  if (typeof value !== 'string') return null
  const title = value.replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim()
  return title.length > 0 && title.length <= AI_MAX_TITLE ? title : null
}

/**
 * Normalize a description candidate. Returns null for non-strings or a value
 * outside the plugin's stored description limit.
 * @param {unknown} value - model-provided description.
 * @returns {string | null} normalized description.
 */
export function normalizeAiDescription(value) {
  if (typeof value !== 'string') return null
  const description = value
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return description.length > 0 && description.length <= AI_MAX_DESCRIPTION ? description : null
}

/**
 * Extract the two profile fields from a plain, fenced, or lightly surrounded
 * JSON model response. Oversized or incomplete output is rejected, not cut.
 * @param {unknown} text - assembled model text.
 * @returns {{ title: string, description: string } | null} normalized suggestion.
 */
export function parseAiSuggestion(text) {
  if (typeof text !== 'string') return null
  let candidate = text.trim()
  if (candidate.length === 0) return null
  const fenced = candidate.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  if (fenced !== null) candidate = fenced[1].trim()
  /** @type {unknown} */
  let parsed
  try {
    parsed = JSON.parse(candidate)
  } catch {
    const start = candidate.indexOf('{')
    const end = candidate.lastIndexOf('}')
    if (start < 0 || end <= start) return null
    try {
      parsed = JSON.parse(candidate.slice(start, end + 1))
    } catch {
      return null
    }
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const record = /** @type {Record<string, unknown>} */ (parsed)
  const title = normalizeAiTitle(record.title)
  const description = normalizeAiDescription(record.description)
  return title === null || description === null ? null : { title, description }
}
