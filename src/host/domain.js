/** Plugin-owned durable data shapes and their validation at the storage boundary. */
import { COLORS, DESCRIPTION_MAX as MAX_DESCRIPTION, ORDER_MODES } from '../shared/protocol.js'

export const DOMAIN_NAME = 'workspace_studio'
export const DOMAIN_VERSION = 2
export const TABLE = 'profiles'

/** @typedef {{ description: string, color: string | null, updatedAt: string }} StudioProfile */

/**
 * Validate and normalize one durable record. Unknown fields are dropped.
 * @param {unknown} value - candidate record.
 * @returns {StudioProfile} normalized record.
 */
export function normalizeProfile(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('workspace-studio profile must be an object')
  }
  const { description, color, updatedAt } = /** @type {Record<string, unknown>} */ (value)
  if (typeof description !== 'string' || description.length > MAX_DESCRIPTION) {
    throw new Error('workspace-studio profile description is invalid')
  }
  if (color !== null && (typeof color !== 'string' || !COLORS.has(color))) {
    throw new Error('workspace-studio profile color is invalid')
  }
  if (typeof updatedAt !== 'string' || updatedAt.length === 0) {
    throw new Error('workspace-studio profile updatedAt is invalid')
  }
  return { description, color, updatedAt }
}

/** Minimal schema surface used by the storage-domain facility. */
export const profileSchema = {
  parse(value) {
    return normalizeProfile(value)
  },
  safeParse(value) {
    try {
      return { success: true, data: normalizeProfile(value) }
    } catch (error) {
      return { success: false, error }
    }
  },
}

/**
 * Validate the plugin-owned ordering preference. Unknown fields are dropped.
 * @param {unknown} value - candidate settings record.
 * @returns {{ orderBy: 'recent' | 'manual' }} normalized settings.
 */
export function normalizeSettings(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('workspace-studio settings must be an object')
  }
  const { orderBy } = /** @type {Record<string, unknown>} */ (value)
  if (typeof orderBy !== 'string' || !ORDER_MODES.has(orderBy)) {
    throw new Error('workspace-studio settings orderBy is invalid')
  }
  return { orderBy: /** @type {'recent' | 'manual'} */ (orderBy) }
}

/** Minimal schema surface used by the storage-domain facility. */
export const settingsSchema = {
  parse(value) {
    return normalizeSettings(value)
  },
  safeParse(value) {
    try {
      return { success: true, data: normalizeSettings(value) }
    } catch (error) {
      return { success: false, error }
    }
  },
}

/** The plugin's durable domain. Descriptions and colors are plugin-owned data, not session events. */
export const domainSpec = {
  name: DOMAIN_NAME,
  version: DOMAIN_VERSION,
  compatibleVersions: [1],
  global: {
    schema: settingsSchema,
    initial: { orderBy: 'recent' },
  },
  tables: {
    [TABLE]: { valueSchema: profileSchema },
  },
}
