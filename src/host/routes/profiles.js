/** Authenticated profile CRUD routes. Transport and storage stay injected for isolated tests. */
import { COLORS, MAX_WORKSPACE_ID, DESCRIPTION_MAX as MAX_DESCRIPTION } from '../../shared/protocol.js'
import { normalizeSettings } from '../domain.js'
import { fail, readJsonObject, sendJson } from '../http.js'

const STATE_ROUTE = '/workspace-studio/api/state'
const META_ROUTE = '/workspace-studio/api/metadata'

/**
 * Register state and metadata routes on the already-scoped web context.
 * @param {object} deps - scoped service handles.
 */
export function registerProfileRoutes({ scope, profiles, settings, registry, logger }) {
  const register = (path, handler, label) => {
    scope.effect(
      () => scope.webServer.register({ kind: 'exact', path, auth: 'required', handler }),
      label,
    )
  }

      register(STATE_ROUTE, async (req, res) => {
        try {
          if (req.method !== 'GET') {
            res.setHeader('allow', 'GET')
            fail(res, 405, 'method-not-allowed', 'Only GET is supported.')
            return
          }
          /** @type {Record<string, StudioProfile>} */
          const metadata = {}
          for (const [workspaceId, profile] of profiles.entries()) metadata[workspaceId] = profile
          sendJson(res, 200, { ok: true, metadata, settings: normalizeSettings(settings.get()) })
        } catch (error) {
          logger?.warn?.('workspace-studio state route failed: %s', String(error))
          fail(res, 500, 'storage-failed', 'The saved workspace metadata could not be read.')
        }
      }, 'workspace-studio: read metadata route')

      register(META_ROUTE, async (req, res) => {
        try {
          if (req.method !== 'POST') {
            res.setHeader('allow', 'POST')
            fail(res, 405, 'method-not-allowed', 'Only POST is supported.')
            return
          }
          let body
          try {
            body = await readJsonObject(req)
          } catch (error) {
            if (error && error.code === 'body-too-large') {
              fail(res, 413, 'body-too-large', 'The request body is too large.')
            } else {
              fail(res, 400, 'invalid-request', 'The request body must be a JSON object.')
            }
            return
          }

          const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : ''
          if (workspaceId.length === 0 || workspaceId.length > MAX_WORKSPACE_ID) {
            fail(res, 400, 'invalid-workspace', 'A valid workspace id is required.')
            return
          }
          if (registry.get(workspaceId) === undefined) {
            fail(res, 404, 'workspace-not-found', 'That workspace no longer exists.')
            return
          }
          if (typeof body.description !== 'string') {
            fail(res, 400, 'invalid-description', 'Description must be a string.')
            return
          }
          const description = body.description.replace(/\r\n?/g, '\n').trim()
          if (description.length > MAX_DESCRIPTION) {
            fail(res, 400, 'description-too-long', 'The description is too long.')
            return
          }
          const color = body.color === undefined ? null : body.color
          if (color !== null && (typeof color !== 'string' || !COLORS.has(color))) {
            fail(res, 400, 'invalid-color', 'Unsupported color.')
            return
          }

          if (description.length === 0 && color === null) {
            await profiles.delete(workspaceId)
            sendJson(res, 200, { ok: true, metadata: null })
            return
          }
          /** @type {StudioProfile} */
          const profile = { description, color, updatedAt: new Date().toISOString() }
          await profiles.put(workspaceId, profile)
          sendJson(res, 200, { ok: true, metadata: profile })
        } catch (error) {
          logger?.warn?.('workspace-studio metadata route failed: %s', String(error))
          fail(res, 500, 'storage-failed', 'The workspace metadata could not be saved.')
        }
      }, 'workspace-studio: update metadata route')
}
