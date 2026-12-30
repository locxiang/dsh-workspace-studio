/** Inline SVG icons. They inherit surrounding color and never load remote assets. */
import { h } from './react.js'

export function WorkspaceGlyph({ size }) {
  return h('svg', {
    width: size, height: size, viewBox: '0 0 36 36', fill: 'none',
    'aria-hidden': 'true', focusable: 'false', className: 'wsst-glyph',
  },
  h('path', {
    d: 'M5.5 12.5A2.5 2.5 0 0 1 8 10h6.4l2.4 2.5H28a2.5 2.5 0 0 1 2.5 2.5v11.5A2.5 2.5 0 0 1 28 29H8a2.5 2.5 0 0 1-2.5-2.5z',
    fill: 'var(--dsw-alias-bg-layer-2)', stroke: 'currentColor', strokeWidth: 1.8, strokeLinejoin: 'round',
  }),
  h('circle', { cx: 13.2, cy: 20.6, r: 3.1, fill: 'var(--dsw-alias-brand-primary)' }),
  h('rect', { x: 19.2, y: 18, width: 8.2, height: 2.4, rx: 1.2, fill: 'currentColor', opacity: 0.75 }),
  h('rect', { x: 19.2, y: 22.2, width: 5.6, height: 2.2, rx: 1.1, fill: 'currentColor', opacity: 0.45 }));
}

export function PanelIcon(props) {
  const size = typeof props.size === 'number' ? props.size : 20;
  return h(WorkspaceGlyph, { size });
}


export function EditIcon() {
  return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
    h('path', {
      d: 'M10.9 2.4l2.7 2.7-7.6 7.6-3.2.5.5-3.2z',
      stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round',
    }),
    h('path', { d: 'M2.8 13.2h10.4', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }));
}

export function RefreshIcon() {
  return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
    h('path', {
      d: 'M13.2 8a5.2 5.2 0 1 1-1.5-3.7',
      stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round',
    }),
    h('path', {
      d: 'M12.2 2.2v2.6H9.6',
      stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
    }));
}

export function AiSparkIcon({ size = 14 }) {
  return h('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    'aria-hidden': 'true', focusable: 'false',
  },
  h('path', { d: 'M6.3 1.5l1.4 3.7 3.7 1.4-3.7 1.4-1.4 3.7-1.4-3.7-3.7-1.4 3.7-1.4z', fill: 'currentColor' }),
  h('path', { d: 'M12.1 9.4l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z', fill: 'currentColor' }));
}

export function ExternalIcon() {
  return h('svg', {
    width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none',
    'aria-hidden': 'true', focusable: 'false', className: 'wsst-path-open-icon',
  },
  h('path', {
    d: 'M6.2 2.8H3.7A1.4 1.4 0 0 0 2.3 4.2v8.1a1.4 1.4 0 0 0 1.4 1.4h8.1a1.4 1.4 0 0 0 1.4-1.4V9.8',
    stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round',
  }),
  h('path', {
    d: 'M9.2 2.3h4.5v4.5M13.7 2.3L7.4 8.6',
    stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round',
  }));
}

export function SpinnerIcon() {
  return h('svg', {
    width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none',
    'aria-hidden': 'true', focusable: 'false', className: 'wsst-spinner',
  }, h('path', {
    d: 'M13.5 8a5.5 5.5 0 1 1-1.8-4.1',
    stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round',
  }));
}

export function SearchIcon() {
  return h('svg', {
    width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none',
    'aria-hidden': 'true', className: 'wsst-search-icon',
  },
  h('circle', { cx: 7, cy: 7, r: 4.2, stroke: 'currentColor', strokeWidth: 1.4 }),
  h('path', { d: 'M10.3 10.3L14 14', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }));
}

export function SidebarModeIcon({ mode }) {
  const base = {
    width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none',
    'aria-hidden': 'true', focusable: 'false',
  };
  if (mode === 'running') {
    return h('svg', base, h('path', {
      d: 'M5 3.2L12 8l-7 4.8z', fill: 'currentColor', stroke: 'currentColor',
      strokeWidth: 1.1, strokeLinejoin: 'round',
    }));
  }
  if (mode === 'expanded' || mode === 'collapsed') {
    const open = mode === 'expanded';
    return h('svg', base,
      h('path', {
        d: open ? 'M3.5 4.4L8 7.9l4.5-3.5' : 'M3.5 12.2L8 8.7l4.5 3.5',
        stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
      }),
      h('path', {
        d: open ? 'M3.5 8.9L8 12.4l4.5-3.5' : 'M3.5 7.7L8 4.2l4.5 3.5',
        stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
      }));
  }
  return h('svg', base,
    h('path', { d: 'M2.5 4.2h11M2.5 8h11M2.5 11.8h11', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
    h('path', { d: 'M5.6 2.7v3M10.6 6.5v3M6.6 10.3v3', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }));
}
