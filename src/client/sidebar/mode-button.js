/** Header action that cycles workspace expansion modes; state lives in mode-store. */
import { MODE_LABEL_KEYS, SIDEBAR_MODES } from '../constants.js'
import { SidebarModeIcon } from '../icons.js'
import { React, h } from '../react.js'
import { getSidebarMode, setSidebarMode, subscribeSidebarMode } from './mode-store.js'

export function SidebarModeButton(props) {
  const { t } = props
  const mode = React.useSyncExternalStore(subscribeSidebarMode, getSidebarMode)
  const currentLabel = t(MODE_LABEL_KEYS[mode])
  const next = SIDEBAR_MODES[(SIDEBAR_MODES.indexOf(mode) + 1) % SIDEBAR_MODES.length]
  const label = t('modeButtonAria', { mode: currentLabel, next: t(MODE_LABEL_KEYS[next]) })
  return h('button', {
    type: 'button',
    className: 'wsst-sidebar-mode-button',
    'data-wsst-mode': mode,
    'aria-label': label,
    title: label,
    onClick: () => setSidebarMode(next),
  }, h(SidebarModeIcon, { mode }))
}
