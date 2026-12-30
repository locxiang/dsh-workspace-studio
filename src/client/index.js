/**
 * Client composition root. Registers the localized panel, native-header mode
 * toggle, and frame-wide sidebar bridge without replacing DSH's own sidebar.
 */
import { NS, PANEL_ID } from './constants.js'
import { PanelIcon } from './icons.js'
import { STRINGS } from './locale.js'
import { createWorkspaceStudioPanel } from './panel.js'
import { SidebarModeButton } from './sidebar/mode-button.js'
import { WorkspaceStudioSidebarBridge } from './sidebar/bridge.js'

export const inject = ['slots', 'locale', 'workspaces']

/** The module loader supplies these services; missing optional slots are skipped by slots.inject. */
export function apply(ctx) {
  ctx.effect(
    () => ctx.locale.register(NS, STRINGS),
    'workspace-studio: locale dictionaries',
  )
  const t = ctx.locale.bind(NS)
  const WorkspaceStudioPanel = createWorkspaceStudioPanel(ctx.workspaces)

  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 24,
    label: () => t('panelTitle'),
    locale: NS,
  }, PanelIcon))

  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    locale: NS,
  }, WorkspaceStudioPanel))

  ctx.slots.inject('sidebar.workspaces.header.action', () => ctx.slots.register({
    name: 'sidebar.workspaces.header.action',
    id: 'workspace-studio-mode',
    order: 100,
    label: () => t('sidebarModeLabel'),
    locale: NS,
  }, SidebarModeButton))

  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'workspace-studio-sidebar',
    order: 19,
    label: () => t('sidebarModeLabel'),
    locale: NS,
  }, WorkspaceStudioSidebarBridge))
}
