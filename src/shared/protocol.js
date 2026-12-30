/**
 * Cross-layer protocol constants. The Host owns validation; the Client uses
 * the same limits for immediate feedback. Keep this module free of Node and
 * browser APIs so both bundles can import it.
 */

export const NS = 'dsh-workspace-studio'
export const PANEL_ID = 'workspace-studio'
export const DEFAULT_WORKSPACE_TITLE = 'default-workspace'

export const ROUTES = Object.freeze({
  state: '/workspace-studio/api/state',
  metadata: '/workspace-studio/api/metadata',
  settings: '/workspace-studio/api/settings',
  suggest: '/workspace-studio/api/suggest',
})

/** Accepted color identifiers; shared by save validation and stored-record schemas. */
export const COLORS = new Set(['slate', 'blue', 'teal', 'green', 'amber', 'red', 'rose', 'violet'])
/** Accepted workspace ordering preferences. */
export const ORDER_MODES = new Set(['recent', 'manual'])

export const NAME_MAX = 60
export const DESCRIPTION_MAX = 240
export const MAX_WORKSPACE_ID = 200
export const MAX_BODY_BYTES = 32 * 1024

export const AI_MAX_TITLE = 60
export const AI_MAX_DESCRIPTION = 240
export const AI_MAX_OUTPUT_TOKENS = 600
export const AI_MAX_TOTAL_EXCERPT_CHARS = 12000
/** Hard wall-clock budget for one on-demand suggestion, in milliseconds. */
export const AI_TIMEOUT_MS = 90 * 1000
