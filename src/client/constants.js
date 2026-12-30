/** Client-visible protocol values and presentation palette. */
import {
  DEFAULT_WORKSPACE_TITLE,
  DESCRIPTION_MAX,
  NAME_MAX,
  NS,
  PANEL_ID,
  ROUTES,
} from '../shared/protocol.js'

export { DEFAULT_WORKSPACE_TITLE, DESCRIPTION_MAX, NAME_MAX, NS, PANEL_ID }

export const STATE_ROUTE = ROUTES.state
export const META_ROUTE = ROUTES.metadata
export const SETTINGS_ROUTE = ROUTES.settings
export const SUGGEST_ROUTE = ROUTES.suggest
export const OPEN_IN_APP_APPS_ROUTE = '/open-in-app/apps'
export const OPEN_IN_APP_OPEN_ROUTE = '/open-in-app/open'

/**
 * Display swatches use bright hues. Native sidebar folders use a darker
 * light-theme variant so the accent retains contrast on a light background.
 */
export const PALETTE = [
  { id: 'slate', hex: '#64748b', lightHex: '#475569', labelKey: 'colorSlate' },
  { id: 'blue', hex: '#3b82f6', lightHex: '#2563eb', labelKey: 'colorBlue' },
  { id: 'teal', hex: '#14b8a6', lightHex: '#0f766e', labelKey: 'colorTeal' },
  { id: 'green', hex: '#22c55e', lightHex: '#15803d', labelKey: 'colorGreen' },
  { id: 'amber', hex: '#f59e0b', lightHex: '#b45309', labelKey: 'colorAmber' },
  { id: 'red', hex: '#ef4444', lightHex: '#dc2626', labelKey: 'colorRed' },
  { id: 'rose', hex: '#ec4899', lightHex: '#be185d', labelKey: 'colorRose' },
  { id: 'violet', hex: '#8b5cf6', lightHex: '#7c3aed', labelKey: 'colorViolet' },
]
export const COLOR_BY_ID = new Map(PALETTE.map((color) => [color.id, color]))

export const SIDEBAR_MODE_KEY = 'dsh.workspace-studio.sidebar-mode.v2'
export const SIDEBAR_MODES = ['manual', 'expanded', 'collapsed', 'running']
export const MODE_LABEL_KEYS = {
  manual: 'modeManual',
  expanded: 'modeExpanded',
  collapsed: 'modeCollapsed',
  running: 'modeRunning',
}
export const METADATA_CHANGED_EVENT = 'workspace-studio:metadata-changed'
