/** Panel and native-sidebar styles, scoped to Workspace Studio markup. */
    export const CSS = `
.wsst-root {
  height: 100%;
  min-height: 0;
  overflow: auto;
  box-sizing: border-box;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
}
.wsst-shell {
  max-width: 1120px;
  margin: 0 auto;
  padding: 32px 28px 64px;
  box-sizing: border-box;
}
.wsst-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 20px;
}
.wsst-heading { min-width: 0; }
.wsst-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: .05em;
}
.wsst-glyph { color: var(--dsw-alias-label-secondary); flex: none; }
.wsst-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
.wsst-title {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -.01em;
}
.wsst-subtitle {
  max-width: 660px;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 14px;
  line-height: 1.55;
}
.wsst-btn, .wsst-icon-btn, .wsst-swatch, .wsst-link-btn, .wsst-input, .wsst-select {
  font-family: inherit;
}
.wsst-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  flex: none;
}
.wsst-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.wsst-btn:disabled { opacity: .55; cursor: default; }
.wsst-btn-primary {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-bg-base);
}
.wsst-btn-primary:hover:not(:disabled) {
  background: var(--dsw-alias-brand-primary);
  opacity: .9;
}
.wsst-btn-danger {
  border-color: var(--dsw-alias-state-error-primary);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-state-error-primary);
}
.wsst-btn-danger:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.wsst-btn:focus-visible, .wsst-icon-btn:focus-visible, .wsst-swatch:focus-visible,
.wsst-link-btn:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.wsst-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  margin: 22px 0 12px;
}
.wsst-stat {
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
  box-sizing: border-box;
}
.wsst-stat-value {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.wsst-stat-label {
  margin-top: 5px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.35;
}
.wsst-hint {
  margin: 0 0 20px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.5;
}
.wsst-sidebar-prefs {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px 24px;
  margin: 0 0 20px;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
}
.wsst-pref {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 1 1 320px;
  flex-wrap: wrap;
  gap: 8px 12px;
  min-width: 0;
}
.wsst-sidebar-prefs-text { flex: 1 1 260px; min-width: 0; }
.wsst-sidebar-prefs-label {
  display: block;
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.4;
}
.wsst-sidebar-prefs-hint {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
}
.wsst-select {
  flex: 0 1 auto;
  max-width: 100%;
  min-height: 32px;
  padding: 4px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background-color: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 1.4;
  cursor: pointer;
}
.wsst-select:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.wsst-select:disabled {
  opacity: 0.6;
  cursor: default;
}
.wsst-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}
.wsst-ai-usage {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: -3px 0 14px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
}
.wsst-ai-usage-icon {
  display: inline-flex;
  flex: none;
  margin-top: 1px;
  color: var(--dsw-alias-brand-primary);
}
.wsst-search {
  position: relative;
  flex: 1;
  max-width: 360px;
  min-width: 0;
}
.wsst-search-icon {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--dsw-alias-label-secondary);
  pointer-events: none;
}
.wsst-input {
  width: 100%;
  min-height: 34px;
  padding: 7px 10px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 1.45;
}
.wsst-search .wsst-input { padding-left: 34px; }
.wsst-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: .8; }
.wsst-input:focus {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
  border-color: var(--dsw-alias-brand-primary);
}
.wsst-input:disabled { opacity: .6; }
.wsst-textarea {
  min-height: 88px;
  resize: vertical;
}
.wsst-search-count {
  margin-left: auto;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.wsst-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 14px;
}
.wsst-card {
  --wsst-accent: var(--dsw-alias-border-l2);
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 16px 18px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1);
  border-left: 3px solid var(--wsst-accent);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
}
.wsst-card.is-editing { border-color: var(--dsw-alias-border-l2); border-left-color: var(--wsst-accent); }
.wsst-card-head {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}
.wsst-dot {
  flex: none;
  width: 10px;
  height: 10px;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--wsst-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--wsst-accent) 16%, transparent);
}
.wsst-card-title-wrap { flex: 1; min-width: 0; }
.wsst-card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.wsst-icon-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  cursor: pointer;
}
.wsst-icon-btn:hover:not(:disabled) {
  border-color: var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
}
.wsst-icon-btn:disabled { opacity: .45; cursor: default; }
.wsst-card-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
  margin-top: 8px;
}
.wsst-ai-btn:not(:disabled) svg { color: var(--dsw-alias-brand-primary); }
.wsst-path {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  margin-top: 7px;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.5;
}
.wsst-path-label { flex: none; }
.wsst-path-link {
  display: inline-flex;
  align-items: flex-start;
  gap: 5px;
  max-width: 100%;
  min-width: 0;
  margin: -2px -4px;
  padding: 2px 4px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.wsst-path-link:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
}
.wsst-path-link:disabled { opacity: .55; cursor: default; }
.wsst-path-link:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.wsst-path-value {
  min-width: 0;
  white-space: normal;
  overflow-wrap: anywhere;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
  text-decoration-color: color-mix(in srgb, currentColor 55%, transparent);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
}
.wsst-path-open-icon { flex: none; margin-top: 2px; }
.wsst-desc {
  min-height: 42px;
  margin: 11px 0 14px;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.wsst-desc.is-muted { color: var(--dsw-alias-label-secondary); }
.wsst-ai {
  margin: 0 0 14px;
  padding: 11px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
}
.wsst-ai.is-error { border-left: 3px solid var(--dsw-alias-state-error-primary); }
.wsst-ai-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.45;
}
.wsst-ai-head-icon {
  display: inline-flex;
  color: var(--dsw-alias-brand-primary);
  flex: none;
}
.wsst-ai-row { margin-top: 9px; }
.wsst-ai-key {
  margin-bottom: 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.4;
}
.wsst-ai-name {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.wsst-ai-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.wsst-ai-meta {
  margin-top: 9px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.wsst-ai-note {
  margin: 8px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
}
.wsst-ai-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
.wsst-ai-actions .wsst-btn {
  min-height: 30px;
  padding: 0 10px;
  font-size: 12.5px;
}
.wsst-ai-loading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.wsst-ai-loading-text {
  display: flex;
  flex: 1 1 180px;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  line-height: 1.5;
}
.wsst-spinner { flex: none; animation: wsst-spin 900ms linear infinite; }
@keyframes wsst-spin { to { transform: rotate(360deg); } }
.wsst-card-foot {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  margin-top: auto;
}
.wsst-badges { display: flex; flex-wrap: wrap; gap: 6px; }
.wsst-badge {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 3px 7px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.25;
}
.wsst-badge b {
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.wsst-updated {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
}
.wsst-form { display: flex; flex-direction: column; gap: 12px; }
.wsst-form-head { min-width: 0; }
.wsst-form-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.wsst-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.wsst-field-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 600;
}
.wsst-label { display: block; color: var(--dsw-alias-label-primary); font-size: 12px; font-weight: 600; }
.wsst-help { color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.45; }
.wsst-count {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.wsst-color-group { display: flex; flex-wrap: wrap; gap: 7px; }
.wsst-swatch {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 3px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
}
.wsst-swatch:hover:not(:disabled) {
  border-color: var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-primary);
}
.wsst-swatch[aria-pressed="true"] {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
}
.wsst-swatch:disabled { opacity: .6; cursor: default; }
.wsst-swatch-dot {
  flex: none;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: var(--wsst-swatch);
  box-sizing: border-box;
}
.wsst-swatch.is-none .wsst-swatch-dot {
  border: 1px dashed var(--dsw-alias-label-secondary);
  background: transparent;
}
.wsst-error {
  margin: 0;
  padding-left: 8px;
  border-left: 2px solid var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 1.5;
}
.wsst-form-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}
.wsst-confirm {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-left: 3px solid var(--dsw-alias-state-warn-primary);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-2);
  font-size: 12px;
  line-height: 1.5;
}
.wsst-confirm-text { flex: 1; min-width: 140px; }
.wsst-confirm-actions { display: flex; flex-wrap: wrap; gap: 8px; flex: none; }
.wsst-form-spacer { flex: 1; min-width: 0; }
.wsst-link-btn {
  min-height: 28px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}
.wsst-link-btn:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
.wsst-link-btn:disabled { opacity: .5; cursor: default; }
.wsst-banner, .wsst-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  padding: 10px 12px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l2);
  border-left: 3px solid var(--dsw-alias-state-warn-primary);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1);
  font-size: 12.5px;
  line-height: 1.5;
}
.wsst-notice { border-left-color: var(--dsw-alias-state-success-primary); }
.wsst-notice.is-error { border-left-color: var(--dsw-alias-state-error-primary); }
.wsst-banner-text { min-width: 0; }
.wsst-empty {
  margin-top: 14px;
  padding: 44px 24px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
  text-align: center;
}
.wsst-empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-bottom: 12px;
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
}
.wsst-empty h2 { margin: 0 0 6px; font-size: 15px; line-height: 1.4; }
.wsst-empty p {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 1.55;
}
@media (max-width: 720px) {
  .wsst-shell { padding: 24px 16px 48px; }
  .wsst-title { font-size: 22px; }
  .wsst-header { gap: 12px; }
  .wsst-grid { grid-template-columns: minmax(0, 1fr); }
  .wsst-search { max-width: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .wsst-btn, .wsst-icon-btn, .wsst-swatch { transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease; }
}
@media (prefers-reduced-motion: reduce) {
  .wsst-spinner { animation: none; }
}
`;

    /* This stylesheet lives in the frame-wide overlay because the native sidebar header
       and list are outside the panel's own render tree; it scopes only plugin classes. */

    export const SIDEBAR_CSS = `
.wsst-sidebar-mode-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  box-sizing: border-box;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  cursor: pointer;
  flex: none;
}
.wsst-sidebar-mode-button:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.wsst-sidebar-mode-button[data-wsst-mode]:not([data-wsst-mode="manual"]) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-brand-primary);
}
.wsst-sidebar-mode-button[data-wsst-mode]:not([data-wsst-mode="manual"]):hover {
  color: var(--dsw-alias-label-primary);
}
.wsst-sidebar-mode-button:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}
.wsst-sidebar-mode-button svg { display: block; flex: none; }
.wsst-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .wsst-sidebar-mode-button { transition: background-color 120ms ease, color 120ms ease; }
}
`;
