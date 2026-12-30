/**
 * Recent-activity ordering coordinator and its settings route.
 *
 * Session ids and timestamps are the only activity input. The Workspace
 * registry remains authoritative for durable order; this module computes only
 * a desired order and applies it with insertBefore when it actually differs.
 */
import { ORDER_MODES } from '../../shared/protocol.js'
import { normalizeSettings } from '../domain.js'
import { fail, readJsonObject, sendJson } from '../http.js'
import { orderWorkspaceIds } from './order.js'

const SETTINGS_ROUTE = '/workspace-studio/api/settings'
const SORT_DEBOUNCE_MS = 450
const SORT_SCAN_TIMEOUT_MS = 15 * 1000

/**
 * Install activity-driven ordering when the sessionController service exists.
 * @param {object} scope - context carrying webServer and workspaceRegistry.
 * @param {object} settings - plugin-owned settings store.
 * @param {object} [timing] - bounded test seam for scheduler delays.
 */
export function registerActivitySorter(scope, settings, timing = {}) {
  const debounceMs = timing.debounceMs ?? SORT_DEBOUNCE_MS
  const startupMs = timing.startupMs ?? 150
  const scanTimeoutMs = timing.scanTimeoutMs ?? SORT_SCAN_TIMEOUT_MS
  scope.inject(['sessionController'], (recent) => {
    let timer = null
    let disposed = false
    let scanning = false
    let again = false
    let activeScan = null

    const clearScheduled = () => {
      if (timer !== null) clearTimeout(timer)
      timer = null
    }
      const schedule = (delay = debounceMs) => {
      if (disposed || normalizeSettings(settings.get()).orderBy !== 'recent') return
      clearScheduled()
      timer = setTimeout(() => {
        timer = null
        void sortNow()
      }, delay)
    }

    async function sortNow() {
      if (disposed) return
      if (normalizeSettings(settings.get()).orderBy !== 'recent') return
      if (scanning) {
        again = true
        return
      }
      scanning = true
      try {
        while (!disposed && normalizeSettings(settings.get()).orderBy === 'recent') {
          again = false
          const controller = new AbortController()
          activeScan = controller
          const timeout = setTimeout(() => controller.abort(), scanTimeoutMs)
          let summaries
          try {
            const result = await recent.sessionController.list({}, controller.signal)
            summaries = Array.isArray(result) ? result : Array.isArray(result?.items) ? result.items : []
          } catch (error) {
            if (!disposed) {
              recent.logger?.warn?.(
                'workspace-studio activity sort skipped: %s',
                controller.signal.aborted ? 'session list timed out or was cancelled' : String(error?.message ?? error),
              )
            }
            return
          } finally {
            clearTimeout(timeout)
            if (activeScan === controller) activeScan = null
          }
          if (disposed || normalizeSettings(settings.get()).orderBy !== 'recent') return

          const activity = new Map()
          for (const summary of summaries) {
            if (summary && typeof summary.sessionId === 'string'
              && typeof summary.updatedAt === 'number' && Number.isFinite(summary.updatedAt)) {
              activity.set(summary.sessionId, summary.updatedAt)
            }
          }

          /* Apply only when the authoritative order differs. A second pass
             picks up membership or Workspace changes that landed mid-move. */
          for (let pass = 0; pass < 2; pass += 1) {
            const workspaces = recent.workspaceRegistry.list()
            const desired = orderWorkspaceIds(workspaces, activity)
            const current = workspaces.map((workspace) => String(workspace.id))
            if (desired.every((id, index) => id === current[index])) break
            let moved = false
            for (let index = 0; index < desired.length; index += 1) {
              /* Switching to manual, unloading, or a newer lifecycle event
                 takes effect between awaited registry moves, not only after them. */
              if (disposed || normalizeSettings(settings.get()).orderBy !== 'recent') return
              const id = desired[index]
              if (recent.workspaceRegistry.get(id) === undefined) {
                moved = true
                break
              }
              const currentIds = recent.workspaceRegistry.list().map((workspace) => String(workspace.id))
              if (currentIds[index] === undefined) break
              if (currentIds[index] === id) continue
              await recent.workspaceRegistry.insertBefore(id, currentIds[index])
              moved = true
            }
            if (!moved) break
          }
          if (!again) break
        }
      } catch (error) {
        /* Automatic ordering is best effort. An unexpected Session or
           registry shape must never escape the timer and stop the Host. */
        if (!disposed) {
          recent.logger?.warn?.('workspace-studio activity sort failed: %s', String(error?.message ?? error))
        }
      } finally {
        scanning = false
        if (again && !disposed) schedule(0)
      }
    }

    recent.effect(() => () => {
      disposed = true
      clearScheduled()
      if (activeScan) activeScan.abort()
    }, 'workspace-studio: stop activity sorting on unload')

    recent.effect(() => recent.webServer.register({
      kind: 'exact',
      path: SETTINGS_ROUTE,
      auth: 'required',
      handler: async (req, res) => {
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
        if (typeof body.orderBy !== 'string' || !ORDER_MODES.has(body.orderBy)) {
          fail(res, 400, 'invalid-order', 'orderBy must be "recent" or "manual".')
          return
        }
        try {
          await settings.set({ orderBy: body.orderBy })
        } catch (error) {
          recent.logger?.warn?.('workspace-studio settings route failed: %s', String(error))
          fail(res, 500, 'storage-failed', 'The workspace ordering setting could not be saved.')
          return
        }
        if (body.orderBy === 'recent') schedule(0)
        else clearScheduled()
        sendJson(res, 200, { ok: true, settings: normalizeSettings(settings.get()) })
      },
    }), 'workspace-studio: order workspaces by recent activity')

    const onActivity = () => schedule()
    recent.on('api-session/activity', onActivity)
    recent.on('api-session/added', onActivity)
    recent.on('api-session/removed', onActivity)
    recent.on('domain/changed', (change) => {
      if (change && change.domain === 'workspace'
        && (change.table === 'workspaces' || change.table === 'environments')) {
        schedule()
      }
    })

    /* Startup baseline; all later work is driven by the events above. */
      schedule(startupMs)
  })
}
