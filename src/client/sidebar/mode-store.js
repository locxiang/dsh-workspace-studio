/**
 * Sidebar presentation state shared by the header control, panel selector, and
 * bridge. Only the user's browser preference is stored here, never projects.
 */
import { SIDEBAR_MODE_KEY, SIDEBAR_MODES } from '../constants.js'

function readSidebarMode() {
  try {
    const stored = window.localStorage.getItem(SIDEBAR_MODE_KEY)
    if (SIDEBAR_MODES.includes(stored)) return stored
  } catch {
    /* Storage can be unavailable; the mode then resets to manual. */
  }
  return 'manual'
}

let sidebarMode = readSidebarMode()
const sidebarModeListeners = new Set()

/** Update in-memory state immediately and optionally persist the browser preference. */
export function setSidebarMode(next, persist = true) {
  if (!SIDEBAR_MODES.includes(next)) return
  if (persist) {
    try {
      window.localStorage.setItem(SIDEBAR_MODE_KEY, next)
    } catch {
      /* Keep the in-memory mode. */
    }
  }
  if (next === sidebarMode) return
  sidebarMode = next
  for (const listener of [...sidebarModeListeners]) listener()
}

/** Subscribe for useSyncExternalStore and mirror other browser tabs. */
export function subscribeSidebarMode(listener) {
  sidebarModeListeners.add(listener)
  const onStorage = (event) => {
    if (event.key === SIDEBAR_MODE_KEY || event.key === null) {
      setSidebarMode(readSidebarMode(), false)
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    sidebarModeListeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function getSidebarMode() {
  return sidebarMode
}
