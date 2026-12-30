/** Small pure view helpers and the plugin's scoped sidebar color rules. */
import { COLOR_BY_ID, DEFAULT_WORKSPACE_TITLE } from './constants.js'
import { h } from './react.js'

export function formatDate(value) {
  if (typeof value !== 'string') return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Mirrors DSH's pure first-use title fold so the panel matches native workspace labels. */
export function shownWorkspaceTitle(title, localizedDefault) {
  return title === DEFAULT_WORKSPACE_TITLE ? localizedDefault : title;
}

export function escapeCssAttribute(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\a ')
    .replace(/\r/g, '\\d ')
    .replace(/\f/g, '\\c ');
}

/** Native sidebar folder tinting. Unknown colors and malformed ids are simply skipped. */
export function sidebarColorCss(metadata) {
  if (!metadata || typeof metadata !== 'object') return '';
  const rules = [];
  for (const [workspaceId, profile] of Object.entries(metadata)) {
    if (typeof workspaceId !== 'string' || workspaceId.length === 0) continue;
    const color = profile && COLOR_BY_ID.get(profile.color);
    if (!color) continue;
    const rowKey = escapeCssAttribute(`workspace:${workspaceId}`);
    /* The first declaration is the fallback for runtimes without light-dark().
       DSH publishes the active theme through the root color-scheme, so the
       darker same-hue variant follows light/dark without theme-id coupling. */
    rules.push(`[data-sidebar-list-area] [data-row-key="${rowKey}"] > span:first-child { color: ${color.hex}; color: light-dark(${color.lightHex}, ${color.hex}); }`);
  }
  return rules.join('\n');
}

/* Mirrors DSH 0.4.0-rc.1's owningParentFolder matching for workspace-tree nesting. */
export function folderPathForMatch(value) {
  if (typeof value !== 'string') return '';
  const windows = /^[A-Za-z]:[/\\]/.test(value) || value.startsWith('\\\\');
  return (windows ? value.replaceAll('\\', '/') : value).replace(/\/+$/, '');
}

export function owningParentFolder(childPath, parentPaths) {
  const child = folderPathForMatch(childPath);
  let owner;
  let length = -1;
  for (const parent of parentPaths) {
    const root = folderPathForMatch(parent);
    if (root.length > length && child !== root && child.startsWith(`${root}/`)) {
      owner = parent;
      length = root.length;
    }
  }
  return owner;
}


export function Badge({ value, label }) {
  return h('span', { className: 'wsst-badge' }, h('b', null, String(value)), h('span', null, label));
}
