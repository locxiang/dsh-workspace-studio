/**
 * Workspace Studio main panel. The current workspaces service is injected once
 * by the composition root; the component receives DSH hooks, t, and snapshots
 * through slot props. All network calls are same-origin DSH Host routes.
 */
import { React, h } from './react.js'
import {
  COLOR_BY_ID,
  DESCRIPTION_MAX,
  META_ROUTE,
  MODE_LABEL_KEYS,
  NAME_MAX,
  OPEN_IN_APP_APPS_ROUTE,
  OPEN_IN_APP_OPEN_ROUTE,
  PALETTE,
  SETTINGS_ROUTE,
  SIDEBAR_MODES,
  STATE_ROUTE,
  SUGGEST_ROUTE,
} from './constants.js'
import { aiErrorText, errorText } from './errors.js'
import { announceMetadataChange } from './events.js'
import {
  AiSparkIcon,
  EditIcon,
  ExternalIcon,
  RefreshIcon,
  SearchIcon,
  SpinnerIcon,
  WorkspaceGlyph,
} from './icons.js'
import { CSS } from './styles.js'
import {
  Badge,
  formatDate,
  shownWorkspaceTitle,
} from './utils.js'
import { getSidebarMode, setSidebarMode, subscribeSidebarMode } from './sidebar/mode-store.js'

export function createWorkspaceStudioPanel(workspaces) {
  function WorkspaceStudioPanel(props) {
    const t = props.t;
    const snapshot = props.useWorkspaces((value) => value);
    const items = snapshot.items;
    const defaultName = t('defaultWorkspaceTitle');
    const sidebarMode = React.useSyncExternalStore(subscribeSidebarMode, getSidebarMode);

    const [metadata, setMetadata] = React.useState({});
    const [metaStatus, setMetaStatus] = React.useState('loading');
    const [query, setQuery] = React.useState('');
    const [orderBy, setOrderBy] = React.useState(null);
    const [savingOrder, setSavingOrder] = React.useState(false);
    const [editingId, setEditingId] = React.useState(null);
    const [draft, setDraft] = React.useState(null);
    const [formError, setFormError] = React.useState('');
    const [formErrorField, setFormErrorField] = React.useState(null);
    const [clearConfirm, setClearConfirm] = React.useState(false);
    const [focusDescRequest, setFocusDescRequest] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    const [notice, setNotice] = React.useState(null);
    const [aiStates, setAiStates] = React.useState({});
    const [aiAnnouncement, setAiAnnouncement] = React.useState('');
    const [openingPathId, setOpeningPathId] = React.useState(null);
    const mounted = React.useRef(true);
    const editButtonRefs = React.useRef(new Map());
    const nameInputRef = React.useRef(null);
    const descInputRef = React.useRef(null);
    const clearLinkRef = React.useRef(null);
    const keepExtrasButtonRef = React.useRef(null);
    const wasClearConfirmOpen = React.useRef(false);
    const aiRequestRef = React.useRef(null);
    const openAppsRef = React.useRef(null);
    const inputId = React.useId();
    const descriptionId = inputId + '-description';
    const nameHelpId = inputId + '-name-help';
    const errorId = inputId + '-form-error';
    const sidebarModeSelectId = inputId + '-sidebar-mode';
    const sidebarModeHintId = inputId + '-sidebar-mode-hint';
    const orderSelectId = inputId + '-workspace-order';
    const orderHintId = inputId + '-workspace-order-hint';

    React.useEffect(() => {
      mounted.current = true;
      return () => {
        mounted.current = false;
        const request = aiRequestRef.current;
        aiRequestRef.current = null;
        if (request) request.controller.abort();
      };
    }, []);

    React.useEffect(() => {
      if (!focusDescRequest || editingId === null) return;
      descInputRef.current?.focus();
      setFocusDescRequest(false);
    }, [focusDescRequest, editingId]);

    React.useEffect(() => {
      if (editingId === null) {
        wasClearConfirmOpen.current = false;
        return;
      }
      if (clearConfirm) {
        wasClearConfirmOpen.current = true;
        keepExtrasButtonRef.current?.focus();
        return;
      }
      if (wasClearConfirmOpen.current) {
        wasClearConfirmOpen.current = false;
        clearLinkRef.current?.focus();
      }
    }, [clearConfirm, editingId]);

    React.useEffect(() => {
      if (!notice) return undefined;
      const timer = setTimeout(() => {
        if (mounted.current) setNotice(null);
      }, 4200);
      return () => clearTimeout(timer);
    }, [notice]);

    async function loadMetadata() {
      if (!mounted.current) return;
      setMetaStatus('loading');
      try {
        const response = await fetch(STATE_ROUTE, {
          method: 'GET',
          headers: { accept: 'application/json' },
          cache: 'no-store',
        });
        const payload = await response.json().catch(() => null);
        if (!mounted.current) return;
        if (!response.ok || !payload || payload.ok !== true
          || payload.metadata === null || typeof payload.metadata !== 'object') {
          setMetaStatus('error');
          return;
        }
        setMetadata(payload.metadata);
        setOrderBy(payload.settings && payload.settings.orderBy === 'manual' ? 'manual' : 'recent');
        setMetaStatus('ready');
      } catch (_error) {
        if (mounted.current) setMetaStatus('error');
      }
    }

    React.useEffect(() => {
      void loadMetadata();
    }, []);

    async function changeOrderBy(next) {
      if ((next !== 'recent' && next !== 'manual') || next === orderBy || savingOrder) return;
      setSavingOrder(true);
      try {
        const response = await fetch(SETTINGS_ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ orderBy: next }),
        });
        const payload = await response.json().catch(() => null);
        if (!mounted.current) return;
        if (!response.ok || !payload || payload.ok !== true
          || !payload.settings || payload.settings.orderBy !== next) {
          showNotice('error', t('orderSaveFailed'));
          return;
        }
        setOrderBy(next);
        showNotice('success', t('orderSaved', {
          mode: t(next === 'recent' ? 'orderRecent' : 'orderManual'),
        }));
      } catch (_error) {
        if (mounted.current) showNotice('error', t('orderSaveFailed'));
      } finally {
        if (mounted.current) setSavingOrder(false);
      }
    }

    function setAiFor(workspaceId, value) {
      setAiStates((current) => {
        if (value === null) {
          if (!(workspaceId in current)) return current;
          const next = { ...current };
          delete next[workspaceId];
          return next;
        }
        return { ...current, [workspaceId]: value };
      });
    }

    function abortAiRequest() {
      const request = aiRequestRef.current;
      if (!request) return;
      aiRequestRef.current = null;
      request.controller.abort();
      if (mounted.current) setAiFor(request.workspaceId, null);
    }

    function cancelAi(workspaceId) {
      if (aiRequestRef.current && aiRequestRef.current.workspaceId === workspaceId) abortAiRequest();
      setAiFor(workspaceId, null);
    }

    async function analyzeWorkspace(workspace) {
      if (metaStatus !== 'ready' || busy || editingId !== null
        || aiRequestRef.current !== null) return;
      const controller = new AbortController();
      const request = { controller, workspaceId: workspace.workspaceId };
      aiRequestRef.current = request;
      setAiAnnouncement('');
      setAiFor(workspace.workspaceId, { workspaceId: workspace.workspaceId, phase: 'loading' });
      try {
        const response = await fetch(SUGGEST_ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({
            workspaceId: workspace.workspaceId,
            language: t('aiLanguageTag'),
          }),
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => null);
        if (!mounted.current || controller.signal.aborted || aiRequestRef.current !== request) return;
        if (!response.ok || !payload || payload.ok !== true) {
          const code = payload && payload.error && typeof payload.error.code === 'string'
            ? payload.error.code
            : 'ai-failed';
          setAiFor(workspace.workspaceId, { workspaceId: workspace.workspaceId, phase: 'error', code });
          return;
        }
        const suggestion = payload.suggestion;
        const title = suggestion && typeof suggestion.title === 'string' ? suggestion.title : '';
        const description = suggestion && typeof suggestion.description === 'string'
          ? suggestion.description
          : '';
        if (title.length === 0 || title.length > NAME_MAX
          || description.length === 0 || description.length > DESCRIPTION_MAX) {
          setAiFor(workspace.workspaceId, {
            workspaceId: workspace.workspaceId,
            phase: 'error',
            code: 'ai-invalid-output',
          });
          return;
        }
        const sources = Array.isArray(suggestion.sources)
          ? suggestion.sources.filter((value) => typeof value === 'string').slice(0, 8)
          : [];
        setAiFor(workspace.workspaceId, {
          workspaceId: workspace.workspaceId,
          phase: 'ready',
          suggestion: { title, description, sources },
        });
        setAiAnnouncement(t('aiReadyAnnouncement', {
          name: shownWorkspaceTitle(workspace.title, defaultName),
        }));
      } catch (_error) {
        if (controller.signal.aborted || aiRequestRef.current !== request || !mounted.current) return;
        setAiFor(workspace.workspaceId, { workspaceId: workspace.workspaceId, phase: 'error', code: 'ai-failed' });
      } finally {
        if (aiRequestRef.current === request) aiRequestRef.current = null;
      }
    }

    async function openFolder(workspace) {
      if (openingPathId !== null) return;
      setOpeningPathId(workspace.workspaceId);
      try {
        let apps = openAppsRef.current;
        if (apps === null) {
          const appsResponse = await fetch(OPEN_IN_APP_APPS_ROUTE, {
            headers: { accept: 'application/json' },
            cache: 'no-store',
          });
          const payload = await appsResponse.json().catch(() => null);
          if (!appsResponse.ok || !payload || !Array.isArray(payload.apps)) throw new Error('open apps unavailable');
          apps = payload.apps.filter((value) => typeof value === 'string');
          openAppsRef.current = apps;
        }
        const fileManager = ['finder', 'explorer', 'filemanager'].find((value) => apps.includes(value));
        if (!fileManager) throw new Error('no file manager available');
        const response = await fetch(OPEN_IN_APP_OPEN_ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ app: fileManager, path: workspace.path }),
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload || payload.ok !== true) throw new Error('open failed');
        if (mounted.current) showNotice('success', t('folderOpened'));
      } catch (_error) {
        if (mounted.current) showNotice('error', t('folderOpenFailed'));
      } finally {
        if (mounted.current) setOpeningPathId(null);
      }
    }

    const counts = React.useMemo(() => {
      const archivedSet = new Set(snapshot.archivedSessionIds);
      const pinnedSet = new Set(snapshot.pinnedSessionIds);
      let sessionCount = 0;
      let unarchivedCount = 0;
      let archivedCount = 0;
      const byWorkspace = new Map();
      for (const workspace of items) {
        let unarchived = 0;
        let archived = 0;
        let pinned = 0;
        for (const sessionId of workspace.sessionIds) {
          if (archivedSet.has(sessionId)) archived += 1;
          else unarchived += 1;
          if (pinnedSet.has(sessionId)) pinned += 1;
        }
        sessionCount += unarchived + archived;
        unarchivedCount += unarchived;
        archivedCount += archived;
        byWorkspace.set(workspace.workspaceId, {
          total: unarchived + archived, unarchived, archived, pinned,
        });
      }
      return { sessionCount, unarchivedCount, archivedCount, byWorkspace };
    }, [items, snapshot.archivedSessionIds, snapshot.pinnedSessionIds]);

    const filtered = React.useMemo(() => {
      const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
      if (terms.length === 0) return items;
      return items.filter((workspace) => {
        const meta = metadata[workspace.workspaceId] || null;
        const haystack = [
          shownWorkspaceTitle(workspace.title, defaultName),
          typeof meta?.description === 'string' ? meta.description : '',
          workspace.path,
        ].join('\n').toLocaleLowerCase();
        return terms.every((term) => haystack.includes(term));
      });
    }, [items, metadata, query, defaultName]);

    const canEdit = metaStatus === 'ready' && !busy;

    function showNotice(kind, text) {
      setNotice({ kind, text });
    }

    function resetFormError() {
      setFormError('');
      setFormErrorField(null);
    }

    function focusEditButton(workspaceId) {
      setTimeout(() => {
        if (mounted.current) editButtonRefs.current.get(workspaceId)?.focus();
      }, 0);
    }

    function beginEdit(workspace, suggestion = null) {
      if (!canEdit || editingId !== null) return;
      abortAiRequest();
      const meta = metadata[workspace.workspaceId] || null;
      setEditingId(workspace.workspaceId);
      setDraft({
        name: suggestion ? suggestion.title : shownWorkspaceTitle(workspace.title, defaultName),
        description: suggestion
          ? suggestion.description
          : meta && typeof meta.description === 'string' ? meta.description : '',
        color: meta && COLOR_BY_ID.has(meta.color) ? meta.color : null,
      });
      setAiFor(workspace.workspaceId, null);
      resetFormError();
      setClearConfirm(false);
      setFocusDescRequest(false);
      if (suggestion) showNotice('success', t('aiAppliedNotice'));
    }

    function cancelEdit() {
      if (busy) return;
      const previousId = editingId;
      if (notice && notice.kind === 'success' && notice.text === t('aiAppliedNotice')) setNotice(null);
      setEditingId(null);
      setDraft(null);
      resetFormError();
      setClearConfirm(false);
      setFocusDescRequest(false);
      if (previousId !== null) focusEditButton(previousId);
    }

    function updateDraft(patch) {
      setDraft((current) => current ? { ...current, ...patch } : current);
      resetFormError();
    }

    function descriptionText(workspace) {
      const meta = metadata[workspace.workspaceId] || null;
      if (meta && typeof meta.description === 'string' && meta.description.length > 0) {
        return { text: meta.description, muted: false };
      }
      if (metaStatus === 'loading' && !meta) return { text: t('loading'), muted: true };
      if (metaStatus === 'error' && !meta) return { text: t('metadataUnavailable'), muted: true };
      return { text: t('descriptionEmpty'), muted: true };
    }

    async function saveEdit(event, workspace) {
      event.preventDefault();
      if (!draft || busy) return;
      const name = draft.name.trim();
      if (name.length === 0) {
        setFormError(t('nameRequired'));
        setFormErrorField('name');
        setTimeout(() => {
          if (mounted.current) nameInputRef.current?.focus();
        }, 0);
        return;
      }
      if (name.length > NAME_MAX) {
        setFormError(t('nameTooLong', { max: NAME_MAX }));
        setFormErrorField('name');
        setTimeout(() => {
          if (mounted.current) nameInputRef.current?.focus();
        }, 0);
        return;
      }
      const description = draft.description.replace(/\r\n?/g, '\n').trim();
      if (description.length > DESCRIPTION_MAX) {
        setFormError(t('descriptionTooLong', { max: DESCRIPTION_MAX }));
        setFormErrorField('description');
        setTimeout(() => {
          if (mounted.current) descInputRef.current?.focus();
        }, 0);
        return;
      }
      setBusy(true);
        resetFormError();
        setClearConfirm(false);
        let renamed = false;
        const currentShownTitle = shownWorkspaceTitle(workspace.title, defaultName);
        try {
        if (name !== currentShownTitle && name !== workspace.title) {
          try {
            await workspaces.rename(workspace.workspaceId, name);
            renamed = true;
          } catch (_error) {
            if (mounted.current) {
              setFormError(t('renameFailed'));
              setFormErrorField(null);
            }
            return;
          }
        }
        let response;
        let payload = null;
        try {
          response = await fetch(META_ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              workspaceId: workspace.workspaceId,
              description,
              color: draft.color,
            }),
          });
          payload = await response.json().catch(() => null);
        } catch (_error) {
          if (mounted.current) {
            setFormError(t(renamed ? 'metadataSaveAfterRenameFailed' : 'metadataSaveFailed'));
            setFormErrorField(null);
          }
          return;
        }
        if (!mounted.current) return;
        if (!response.ok || !payload || payload.ok !== true) {
          setFormError(renamed ? t('metadataSaveAfterRenameFailed') : errorText(t, payload));
          setFormErrorField(null);
          return;
        }
        setMetadata((current) => {
          const next = { ...current };
          if (payload.metadata) next[workspace.workspaceId] = payload.metadata;
          else delete next[workspace.workspaceId];
          return next;
        });
        setMetaStatus('ready');
        announceMetadataChange();
        setClearConfirm(false);
        setEditingId(null);
        setDraft(null);
        showNotice('success', t('metadataSaved'));
        focusEditButton(workspace.workspaceId);
      } finally {
        if (mounted.current) setBusy(false);
      }
    }

    async function clearExtras(workspace) {
      if (busy) return;
      setBusy(true);
      resetFormError();
      try {
        let response;
        let payload = null;
        try {
          response = await fetch(META_ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ workspaceId: workspace.workspaceId, description: '', color: null }),
          });
          payload = await response.json().catch(() => null);
        } catch (_error) {
          if (mounted.current) {
            setFormError(t('metadataSaveFailed'));
            setFormErrorField(null);
          }
          return;
        }
        if (!mounted.current) return;
        if (!response.ok || !payload || payload.ok !== true) {
          setFormError(errorText(t, payload));
          setFormErrorField(null);
          return;
        }
        setMetadata((current) => {
          const next = { ...current };
          delete next[workspace.workspaceId];
          return next;
        });
        setMetaStatus('ready');
        announceMetadataChange();
        setClearConfirm(false);
        setDraft((current) => current ? { ...current, description: '', color: null } : current);
        showNotice('success', t('extrasCleared'));
        setFocusDescRequest(true);
      } finally {
        if (mounted.current) setBusy(false);
      }
    }

    function renderEditor(workspace) {
      const meta = metadata[workspace.workspaceId] || null;
      const hasSavedExtras = meta !== null;
      const descLength = draft ? draft.description.length : 0;
      return h('form', {
        className: 'wsst-form',
        onSubmit: (event) => { void saveEdit(event, workspace); },
        noValidate: true,
      },
      h('div', { className: 'wsst-form-head' },
        h('h2', { className: 'wsst-form-title' }, shownWorkspaceTitle(workspace.title, defaultName))),
      h('div', { className: 'wsst-field' },
        h('label', { className: 'wsst-label', htmlFor: inputId }, t('nameLabel')),
        h('input', {
          id: inputId,
          ref: nameInputRef,
          className: 'wsst-input',
          type: 'text',
          value: draft ? draft.name : '',
          onChange: (event) => updateDraft({ name: event.target.value }),
          maxLength: NAME_MAX,
          autoComplete: 'off',
          autoFocus: true,
          disabled: busy,
          'aria-invalid': formErrorField === 'name' ? 'true' : undefined,
          'aria-describedby': nameHelpId + (formErrorField === 'name' ? ' ' + errorId : ''),
        }),
        h('span', { className: 'wsst-help', id: nameHelpId }, t('nameHelp'))),
      h('div', { className: 'wsst-field' },
        h('div', { className: 'wsst-field-head' },
          h('label', { className: 'wsst-label', htmlFor: descriptionId }, t('descriptionLabel')),
          h('span', { className: 'wsst-count' }, `${descLength}/${DESCRIPTION_MAX}`)),
        h('textarea', {
          id: descriptionId,
          ref: descInputRef,
          className: 'wsst-input wsst-textarea',
          value: draft ? draft.description : '',
          onChange: (event) => updateDraft({ description: event.target.value }),
          placeholder: t('descriptionPlaceholder'),
          maxLength: DESCRIPTION_MAX,
          rows: 3,
          disabled: busy,
          'aria-invalid': formErrorField === 'description' ? 'true' : undefined,
          'aria-describedby': formErrorField === 'description' ? errorId : undefined,
        })),
      h('div', { className: 'wsst-field' },
        h('span', { className: 'wsst-label' }, t('colorLabel')),
        h('div', { className: 'wsst-color-group', role: 'group', 'aria-label': t('colorLabel') },
          h('button', {
            type: 'button',
            className: 'wsst-swatch is-none',
            'aria-pressed': draft && draft.color === null ? 'true' : 'false',
            'aria-label': t('colorNone'),
            disabled: busy,
            onClick: () => updateDraft({ color: null }),
          }, h('span', { className: 'wsst-swatch-dot', 'aria-hidden': 'true' }), t('colorNone')),
          PALETTE.map((color) => h('button', {
            key: color.id,
            type: 'button',
            className: 'wsst-swatch',
            'aria-pressed': draft && draft.color === color.id ? 'true' : 'false',
            'aria-label': t(color.labelKey),
            disabled: busy,
            onClick: () => updateDraft({ color: color.id }),
            style: { '--wsst-swatch': color.hex },
          }, h('span', { className: 'wsst-swatch-dot', 'aria-hidden': 'true' }), t(color.labelKey))))),
      formError ? h('p', { className: 'wsst-error', id: errorId, role: 'alert' }, formError) : null,
      clearConfirm && hasSavedExtras
        ? h('div', { className: 'wsst-confirm', role: 'alert' },
            h('span', { className: 'wsst-confirm-text' }, t('clearConfirm')),
            h('div', { className: 'wsst-confirm-actions' },
              h('button', {
                type: 'button',
                className: 'wsst-btn wsst-btn-danger',
                disabled: busy,
                onClick: () => { void clearExtras(workspace); },
              }, t('confirmClear')),
              h('button', {
                type: 'button',
                ref: keepExtrasButtonRef,
                className: 'wsst-btn',
                disabled: busy,
                onClick: () => setClearConfirm(false),
              }, t('keepExtras'))))
        : null,
      h('div', { className: 'wsst-form-actions' },
        hasSavedExtras && !clearConfirm
          ? h('button', {
              type: 'button',
              ref: clearLinkRef,
              className: 'wsst-link-btn',
              disabled: busy,
              onClick: () => setClearConfirm(true),
            }, t('clearExtras'))
          : null,
        h('span', { className: 'wsst-form-spacer' }),
        h('button', {
          type: 'button',
          className: 'wsst-btn',
          disabled: busy,
          onClick: cancelEdit,
        }, t('cancel')),
        h('button', {
          type: 'submit',
          className: 'wsst-btn wsst-btn-primary',
          disabled: busy,
        }, busy ? t('saving') : t('save'))));
    }

    function renderAi(workspace) {
      const current = aiStates[workspace.workspaceId] || null;
      if (current === null) return null;
      const aiLoadingAnywhere = Object.values(aiStates).some((state) => state.phase === 'loading');
      const heading = h('div', { className: 'wsst-ai-head' },
        h('span', { className: 'wsst-ai-head-icon' }, h(AiSparkIcon, { size: 14 })),
        h('strong', null, t('aiSuggestionTitle')));
      if (current.phase === 'loading') {
        return h('section', {
          className: 'wsst-ai',
          'aria-label': t('aiSuggestionTitle'),
          'aria-busy': 'true',
        }, heading,
        h('div', { className: 'wsst-ai-loading' },
          h('div', { className: 'wsst-ai-loading-text', role: 'status' },
            h(SpinnerIcon),
            h('span', null, t('aiLoading'))),
          h('button', {
            type: 'button',
            className: 'wsst-btn',
            onClick: () => cancelAi(workspace.workspaceId),
          }, t('aiCancel'))));
      }
      if (current.phase === 'error') {
        return h('section', {
          className: 'wsst-ai is-error',
          'aria-label': t('aiSuggestionTitle'),
        }, heading,
        h('p', { className: 'wsst-ai-desc', role: 'alert' }, aiErrorText(t, current.code)),
        h('div', { className: 'wsst-ai-actions' },
          h('button', {
            type: 'button',
            className: 'wsst-btn',
            disabled: aiLoadingAnywhere,
            title: aiLoadingAnywhere ? t('aiDisabledBusy') : undefined,
            onClick: () => { void analyzeWorkspace(workspace); },
          }, t('retry')),
          h('button', {
            type: 'button',
            className: 'wsst-btn',
            onClick: () => setAiFor(workspace.workspaceId, null),
          }, t('aiDismiss'))));
      }
      const suggestion = current.suggestion;
      const sources = suggestion.sources.length > 0
        ? suggestion.sources.join(' · ')
        : t('aiSourcesFileList');
      return h('section', {
        className: 'wsst-ai',
        'aria-label': t('aiSuggestionTitle'),
      }, heading,
      h('div', { className: 'wsst-ai-row' },
        h('div', { className: 'wsst-ai-key' }, t('aiNameLabel')),
        h('div', { className: 'wsst-ai-name' }, suggestion.title)),
      h('div', { className: 'wsst-ai-row' },
        h('div', { className: 'wsst-ai-key' }, t('aiDescriptionLabel')),
        h('p', { className: 'wsst-ai-desc' }, suggestion.description)),
      h('div', { className: 'wsst-ai-meta' }, t('aiSources', { sources })),
      h('p', { className: 'wsst-ai-note' }, t('aiDisclaimer')),
      h('div', { className: 'wsst-ai-actions' },
        h('button', {
          type: 'button',
          className: 'wsst-btn wsst-btn-primary',
          disabled: !canEdit,
          title: !canEdit ? t('aiDisabledMeta') : undefined,
          onClick: () => beginEdit(workspace, suggestion),
        }, t('aiUse')),
        h('button', {
          type: 'button',
          className: 'wsst-btn',
          disabled: aiLoadingAnywhere,
          title: aiLoadingAnywhere ? t('aiDisabledBusy') : undefined,
          onClick: () => { void analyzeWorkspace(workspace); },
        }, t('aiRegenerate')),
        h('button', {
          type: 'button',
          className: 'wsst-btn',
          onClick: () => setAiFor(workspace.workspaceId, null),
        }, t('aiDismiss'))));
    }

    function renderCard(workspace) {
      const editing = editingId === workspace.workspaceId && draft !== null;
      const meta = metadata[workspace.workspaceId] || null;
      const color = meta && COLOR_BY_ID.has(meta.color) ? COLOR_BY_ID.get(meta.color) : null;
      const cardStyle = color ? { '--wsst-accent': color.hex } : undefined;
      const badges = counts.byWorkspace.get(workspace.workspaceId)
        || { total: 0, unarchived: 0, archived: 0, pinned: 0 };
      const description = descriptionText(workspace);
      const updatedTimes = [workspace.updatedAt, meta?.updatedAt]
        .map((value) => typeof value === 'string' ? Date.parse(value) : NaN)
        .filter((value) => Number.isFinite(value));
      const updatedRaw = updatedTimes.length > 0
        ? new Date(Math.max(...updatedTimes)).toISOString()
        : '';
      const updated = formatDate(updatedRaw);
      const shownTitle = shownWorkspaceTitle(workspace.title, defaultName);
      const activeAi = aiStates[workspace.workspaceId] || null;
      const aiLoadingAnywhere = Object.values(aiStates).some((state) => state.phase === 'loading');
      const aiLoadingHere = activeAi !== null && activeAi.phase === 'loading';
      const aiButtonDisabled = !canEdit || editingId !== null || aiLoadingAnywhere;
      const aiButtonTitle = editingId !== null
        ? t('aiDisabledEditing')
        : aiLoadingAnywhere
          ? t('aiDisabledBusy')
          : !canEdit
            ? t('aiDisabledMeta')
            : t('aiAssistTitle');
      return h('article', {
        key: workspace.workspaceId,
        className: 'wsst-card' + (editing ? ' is-editing' : ''),
        style: cardStyle,
      },
      editing ? renderEditor(workspace) : h(React.Fragment, null,
        h('div', { className: 'wsst-card-head' },
          color ? h('span', { className: 'wsst-dot', 'aria-hidden': 'true' }) : null,
          h('div', { className: 'wsst-card-title-wrap' },
            h('h2', { className: 'wsst-card-title', title: shownTitle }, shownTitle),
            h('div', { className: 'wsst-path' },
              h('span', { className: 'wsst-path-label' }, t('directoryLabel')),
              h('button', {
                type: 'button',
                className: 'wsst-path-link',
                disabled: openingPathId !== null,
                title: openingPathId !== null
                  ? t('openingFolder')
                  : t('openFolderTitle', { path: workspace.path }),
                'aria-label': t('openFolderAria', { path: workspace.path }),
                onClick: () => { void openFolder(workspace); },
              }, h('code', { className: 'wsst-path-value' }, workspace.path), h(ExternalIcon))
            )
          )
        ),
        h('div', { className: 'wsst-card-actions' },
          h('button', {
            type: 'button',
            className: 'wsst-icon-btn wsst-ai-btn',
            disabled: aiButtonDisabled,
            title: aiLoadingHere ? t('aiWorking') : aiButtonTitle,
            'aria-label': aiLoadingHere
              ? t('aiWorking')
              : t('aiAssistAria', { name: shownTitle }),
            onClick: () => { void analyzeWorkspace(workspace); },
          }, h(AiSparkIcon, { size: 14 }),
          h('span', null, aiLoadingHere ? t('aiWorking') : t('aiAssist'))),
          h('button', {
            type: 'button',
            className: 'wsst-icon-btn',
            ref: (node) => {
              if (node) editButtonRefs.current.set(workspace.workspaceId, node);
              else editButtonRefs.current.delete(workspace.workspaceId);
            },
            disabled: !canEdit || editingId !== null,
            title: !canEdit ? t('editUnavailable') : editingId !== null ? t('finishEditingFirst') : t('edit'),
            'aria-label': t('editAria', { name: shownTitle }),
            onClick: () => beginEdit(workspace),
          }, h(EditIcon), h('span', null, t('edit')))),
        h('p', { className: 'wsst-desc' + (description.muted ? ' is-muted' : '') }, description.text),
        renderAi(workspace),
        h('div', { className: 'wsst-card-foot' },
          h('div', {
            className: 'wsst-badges',
            role: 'group',
            'aria-label': t('workspaceStats', { name: shownTitle }),
          },
            h(Badge, { value: badges.total, label: t('sessionTotal') }),
            h(Badge, { value: badges.unarchived, label: t('sessionUnarchived') }),
            badges.archived > 0 ? h(Badge, { value: badges.archived, label: t('sessionArchived') }) : null,
            badges.pinned > 0 ? h(Badge, { value: badges.pinned, label: t('sessionPinned') }) : null),
          updated ? h('span', { className: 'wsst-updated', title: updatedRaw }, t('updatedAt', { date: updated })) : null)));
    }

    const statCards = [
      { value: items.length, label: t('statWorkspaces') },
      { value: counts.sessionCount, label: t('statSessions') },
      { value: counts.unarchivedCount, label: t('statUnarchived') },
      { value: counts.archivedCount, label: t('statArchived') },
    ];

    const hasSearch = items.length > 0;

    return h(React.Fragment, null,
      h('style', null, CSS),
      h('div', { className: 'wsst-root' },
        h('div', {
          className: 'wsst-sr-only',
          role: 'status',
          'aria-live': 'polite',
          'aria-atomic': 'true',
        }, aiAnnouncement),
        h('div', { className: 'wsst-shell' },
          h('header', { className: 'wsst-header' },
            h('div', { className: 'wsst-heading' },
              h('div', { className: 'wsst-eyebrow' },
                h(WorkspaceGlyph, { size: 17 }),
                h('span', null, t('eyebrow'))),
              h('h1', { className: 'wsst-title' }, t('panelTitle')),
              h('p', { className: 'wsst-subtitle' }, t('panelSubtitle'))),
            h('button', {
              type: 'button',
              className: 'wsst-btn',
              disabled: metaStatus === 'loading' || editingId !== null || busy,
              onClick: () => { void loadMetadata(); },
            }, h(RefreshIcon), t(metaStatus === 'loading' ? 'refreshing' : 'refresh'))),
          notice
            ? h('div', {
                className: 'wsst-notice' + (notice.kind === 'error' ? ' is-error' : ''),
                role: notice.kind === 'error' ? 'alert' : 'status',
              }, h('span', null, notice.text))
            : null,
          metaStatus === 'error'
            ? h('div', { className: 'wsst-banner', role: 'alert' },
                h('span', { className: 'wsst-banner-text' }, t('metadataLoadFailed')),
                h('button', {
                  type: 'button',
                  className: 'wsst-btn',
                  disabled: busy,
                  onClick: () => { void loadMetadata(); },
                }, t('retry')))
            : null,
          h('section', { className: 'wsst-summary', 'aria-label': t('summaryLabel') },
            statCards.map((stat) => h('div', { className: 'wsst-stat', key: stat.label },
              h('div', { className: 'wsst-stat-value' }, String(stat.value)),
              h('div', { className: 'wsst-stat-label' }, stat.label)))),
          h('p', { className: 'wsst-hint' }, t('panelHint')),
          h('div', { className: 'wsst-sidebar-prefs' },
            h('div', { className: 'wsst-pref' },
              h('div', { className: 'wsst-sidebar-prefs-text' },
                h('label', {
                  className: 'wsst-sidebar-prefs-label',
                  htmlFor: sidebarModeSelectId,
                }, t('sidebarModeLabel')),
                h('div', {
                  className: 'wsst-sidebar-prefs-hint',
                  id: sidebarModeHintId,
                }, t('modeHint'))),
              h('select', {
                id: sidebarModeSelectId,
                className: 'wsst-select',
                value: sidebarMode,
                'aria-describedby': sidebarModeHintId,
                onChange: (event) => setSidebarMode(event.target.value),
              }, SIDEBAR_MODES.map((mode) => h('option', {
                key: mode,
                value: mode,
              }, t(MODE_LABEL_KEYS[mode]))))),
            h('div', { className: 'wsst-pref' },
              h('div', { className: 'wsst-sidebar-prefs-text' },
                h('label', {
                  className: 'wsst-sidebar-prefs-label',
                  htmlFor: orderSelectId,
                }, t('orderLabel')),
                h('div', {
                  className: 'wsst-sidebar-prefs-hint',
                  id: orderHintId,
                }, t('orderHint'))),
              h('select', {
                id: orderSelectId,
                className: 'wsst-select',
                value: orderBy || 'recent',
                disabled: metaStatus !== 'ready',
                'aria-busy': savingOrder ? 'true' : undefined,
                'aria-describedby': orderHintId,
                'aria-label': t('orderLabel'),
                onChange: (event) => { void changeOrderBy(event.target.value); },
              },
              h('option', { value: 'recent' }, t('orderRecent')),
              h('option', { value: 'manual' }, t('orderManual'))))),
          hasSearch
            ? h('div', { className: 'wsst-toolbar' },
                h('div', { className: 'wsst-search' },
                  h(SearchIcon),
                  h('input', {
                    className: 'wsst-input',
                    type: 'search',
                    value: query,
                    placeholder: t('searchPlaceholder'),
                    'aria-label': t('searchLabel'),
                    disabled: editingId !== null,
                    title: editingId !== null ? t('finishEditingFirst') : undefined,
                    onChange: (event) => setQuery(event.target.value),
                  })),
                h('span', { className: 'wsst-search-count' },
                  t('searchCount', { shown: filtered.length, total: items.length })))
            : null,
          hasSearch
            ? h('p', { className: 'wsst-ai-usage' },
                h('span', { className: 'wsst-ai-usage-icon' }, h(AiSparkIcon, { size: 13 })),
                h('span', null, t('aiUsageHint')))
            : null,
          items.length === 0
            ? h('div', { className: 'wsst-empty' },
                h('div', { className: 'wsst-empty-icon' }, h(WorkspaceGlyph, { size: 22 })),
                h('h2', null, t('emptyTitle')),
                h('p', null, t('emptyBody')))
            : filtered.length === 0
              ? h('div', { className: 'wsst-empty' },
                  h('div', { className: 'wsst-empty-icon' }, h(SearchIcon)),
                  h('h2', null, t('noMatchTitle')),
                  h('p', null, t('noMatchBody')))
              : h('div', { className: 'wsst-grid' }, filtered.map(renderCard)))));
  }

  return WorkspaceStudioPanel
}
