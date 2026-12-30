/**
 * Frame-wide, read-only sidebar bridge. It subscribes to public DSH snapshots
 * and drives/native rows through their own DOM controls and aria-expanded
 * state, without replacing the native sidebar or its stored expansion state.
 * Color rules are scoped to native workspace rows by utils/sidebarColorCss.
 */
import { METADATA_CHANGED_EVENT, MODE_LABEL_KEYS, STATE_ROUTE } from '../constants.js'
import { React, h } from '../react.js'
import { getSidebarMode, subscribeSidebarMode } from './mode-store.js'
import { SIDEBAR_CSS } from '../styles.js'
import { owningParentFolder, sidebarColorCss } from '../utils.js'

export function WorkspaceStudioSidebarBridge(props) {
  const t = props.t;
  const mode = React.useSyncExternalStore(subscribeSidebarMode, getSidebarMode);
  const workspacesSnapshot = props.useWorkspaces((value) => value);
  const sessionSnapshot = props.useSessions((value) => value);
  const statuses = props.useSessionStatus((value) => value);
  const items = workspacesSnapshot && Array.isArray(workspacesSnapshot.items)
    ? workspacesSnapshot.items
    : [];
  const [metadata, setMetadata] = React.useState({});
  const [modeAnnouncement, setModeAnnouncement] = React.useState('');
  const firstModeRenderRef = React.useRef(true);

  React.useEffect(() => {
    if (firstModeRenderRef.current) {
      firstModeRenderRef.current = false;
      return;
    }
    setModeAnnouncement(t('modeApplied', { mode: t(MODE_LABEL_KEYS[mode]) }));
  }, [mode]);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(STATE_ROUTE, {
          method: 'GET',
          headers: { accept: 'application/json' },
          cache: 'no-store',
        });
        const payload = await response.json().catch(() => null);
        if (!cancelled && response.ok && payload && payload.ok === true
          && payload.metadata !== null && typeof payload.metadata === 'object') {
          setMetadata(payload.metadata);
        }
      } catch (_error) {
        /* Tinting is best effort: keep the last loaded colors if a refresh fails. */
      }
    }
    void load();
    const onChanged = () => { void load(); };
    const onFocus = () => {
      if (document.visibilityState === 'visible') void load();
    };
    window.addEventListener(METADATA_CHANGED_EVENT, onChanged);
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener(METADATA_CHANGED_EVENT, onChanged);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const colorRules = React.useMemo(() => sidebarColorCss(metadata), [metadata]);

  const runningIds = React.useMemo(() => {
    const result = new Set();
    const byId = sessionSnapshot && sessionSnapshot.byId ? sessionSnapshot.byId : {};
    const projections = sessionSnapshot && sessionSnapshot.projectionsBySession
      ? sessionSnapshot.projectionsBySession
      : {};
    for (const workspace of items) {
      const sessionIds = Array.isArray(workspace.sessionIds) ? workspace.sessionIds : [];
      for (const sessionId of sessionIds) {
        const status = statuses && typeof statuses.get === 'function' ? statuses.get(sessionId) : undefined;
        const direct = (status && status.running === true)
          || (byId[sessionId] && byId[sessionId].running === true)
          || (status && status.pendingInteraction != null);
        let childActive = false;
        if (!direct) {
          const projection = projections[sessionId];
          const catalog = projection && projection.values && Array.isArray(projection.values.subagentCatalog)
            ? projection.values.subagentCatalog
            : [];
          childActive = catalog.some((child) => {
            if (!child || typeof child.id !== 'string') return false;
            const childStatus = statuses && typeof statuses.get === 'function'
              ? statuses.get(child.id)
              : undefined;
            return (childStatus && childStatus.running === true)
              || (byId[child.id] && byId[child.id].running === true);
          });
        }
        if (direct || childActive) {
          result.add(workspace.workspaceId);
          break;
        }
      }
    }
    return result;
  }, [items, sessionSnapshot, statuses]);

  const parents = React.useMemo(() => {
    const keysByPath = new Map(items
      .filter((workspace) => typeof workspace.path === 'string')
      .map((workspace) => [workspace.path, workspace.workspaceId]));
    const paths = [...keysByPath.keys()];
    return new Map(items.map((workspace) => {
      const parentPath = owningParentFolder(workspace.path, paths);
      return [workspace.workspaceId, parentPath === undefined ? undefined : keysByPath.get(parentPath)];
    }));
  }, [items]);

  const effectiveRunningIds = React.useMemo(() => {
    const result = new Set(runningIds);
    for (const workspaceId of runningIds) {
      let ancestor = parents.get(workspaceId);
      let guard = 0;
      while (ancestor !== undefined && guard <= items.length) {
        result.add(ancestor);
        ancestor = parents.get(ancestor);
        guard += 1;
      }
    }
    return result;
  }, [runningIds, parents, items.length]);
  const runningKey = React.useMemo(
    () => JSON.stringify([...effectiveRunningIds].sort()),
    [effectiveRunningIds],
  );

  const modeRef = React.useRef(mode);
  modeRef.current = mode;
  const runningRef = React.useRef(effectiveRunningIds);
  runningRef.current = effectiveRunningIds;
  const knownIdsRef = React.useRef(new Set());
  knownIdsRef.current = new Set(items.map((workspace) => workspace.workspaceId));
  const overridesRef = React.useRef(new Map());
  const applyingRef = React.useRef(false);
  const previousRunningRef = React.useRef(new Set());
  const lastModeRef = React.useRef(null);

  React.useEffect(() => {
    if (lastModeRef.current !== mode) {
      overridesRef.current.clear();
      lastModeRef.current = mode;
      previousRunningRef.current = new Set(effectiveRunningIds);
    } else {
      const previous = previousRunningRef.current;
      for (const workspaceId of previous) {
        if (!effectiveRunningIds.has(workspaceId)) overridesRef.current.delete(workspaceId);
      }
      for (const workspaceId of effectiveRunningIds) {
        if (!previous.has(workspaceId)) overridesRef.current.delete(workspaceId);
      }
      previousRunningRef.current = new Set(effectiveRunningIds);
    }
    if (mode === 'manual' || typeof document === 'undefined' || !document.body
      || typeof MutationObserver === 'undefined') return undefined;

    const desired = (workspaceId) => {
      if (overridesRef.current.has(workspaceId)) return overridesRef.current.get(workspaceId);
      if (modeRef.current === 'expanded') return true;
      if (modeRef.current === 'collapsed') return false;
      if (modeRef.current === 'running') return runningRef.current.has(workspaceId);
      return undefined;
    };
    const applyMode = () => {
      if (modeRef.current === 'manual') return;
      applyingRef.current = true;
      try {
        const rows = document.querySelectorAll('[data-sidebar-list-area] [data-row-key]');
        for (const row of rows) {
          const key = row.getAttribute('data-row-key');
          if (typeof key !== 'string' || !key.startsWith('workspace:')) continue;
          const workspaceId = key.slice('workspace:'.length);
          if (!knownIdsRef.current.has(workspaceId)) continue;
          const wanted = desired(workspaceId);
          if (wanted === undefined) continue;
          if ((row.getAttribute('aria-expanded') === 'true') !== wanted) row.click();
        }
      } finally {
        applyingRef.current = false;
      }
    };
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        applyMode();
      });
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-expanded', 'data-row-key'],
    });
    const onRowClick = (event) => {
      if (applyingRef.current || modeRef.current === 'manual') return;
      const target = event.target;
      if (!target || typeof target.closest !== 'function') return;
      if (target.closest('button, a, input, textarea, select, [role="button"], [role="menuitem"]')) return;
      const row = target.closest('[data-sidebar-list-area] [data-row-key^="workspace:"]');
      if (!row) return;
      const key = row.getAttribute('data-row-key') || '';
      const workspaceId = key.slice('workspace:'.length);
      if (!knownIdsRef.current.has(workspaceId)) return;
      overridesRef.current.set(workspaceId, row.getAttribute('aria-expanded') !== 'true');
    };
    document.addEventListener('click', onRowClick, true);
    applyMode();
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('click', onRowClick, true);
    };
  }, [mode, runningKey]);

  return h(React.Fragment, null,
    h('style', { 'data-wsst-sidebar-style': 'true' }, `${SIDEBAR_CSS}\n${colorRules}`),
    h('span', {
      className: 'wsst-sr-only',
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true',
    }, modeAnnouncement));
}
