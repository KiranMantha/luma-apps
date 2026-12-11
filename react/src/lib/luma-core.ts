// ─── Luma Core — framework-agnostic ──────────────────────────────────────────
//
// All postMessage bridging, zone logic, and CSS constants live here.
// Import this from any framework adapter (React, Vue, Angular, Svelte, etc.).
// Zero framework dependencies — plain TypeScript only.

// Single source of truth for every postMessage `type` string crossing the CMS<->iframe
// boundary — mirrored verbatim in packages/ui/src/features/PageBuilder/PageBuilder.model.ts
// (CMS side) so a typo on either side becomes a type error instead of a silently-dropped message.
export const LUMA_EVENTS = {
  READY: 'luma:ready',
  PAGE_MODEL: 'luma:pageModel',
  INSTANCE_UPDATE: 'luma:component:instance:update',
  INSTANCE_EDIT: 'luma:component:instance:edit',
  INSTANCE_DELETE: 'luma:component:instance:delete',
  INSTANCE_MOVE_UP: 'luma:component:instance:move-up',
  INSTANCE_MOVE_DOWN: 'luma:component:instance:move-down',
  ADD_COMPONENT: 'luma:component:add',
} as const;

// ── Types ─────────────────────────────────────────────────────────────────────

export type ZoneInfo = {
  id: string;
  name: string;
  type: string;
  order: number;
  maxComponents: number | null;
  locked: boolean;
};

export type ComponentData = {
  id: string;
  componentId: string;
  type: string;
  zoneId: string;
  order: number;
  config: Record<string, unknown>; // edit mode: resolved section data keyed by section name
  [key: string]: unknown; // preview mode: section data spread at top level
};

export type PageModel = {
  id: string;
  name: string;
  slug: string;
  status: string;
  components: ComponentData[];
};

export type PageModelPayload = {
  pageId: string;
  slug: string;
  zones: ZoneInfo[];
  components: ComponentData[];
};

export type ComponentPayload = {
  instanceId: string;
  componentId: string;
  type: string;
  zoneId: string;
  order: number;
  config: Record<string, unknown>;
};

type InboundMsg =
  | { source: 'luma-cms'; version: 1; type: typeof LUMA_EVENTS.PAGE_MODEL; payload: PageModelPayload }
  | { source: 'luma-cms'; version: 1; type: typeof LUMA_EVENTS.INSTANCE_UPDATE; payload: ComponentPayload };

type OutboundMsg =
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.READY }
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.INSTANCE_EDIT; instanceId: string; componentId: string }
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.INSTANCE_DELETE; instanceId: string; zoneId: string }
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.INSTANCE_MOVE_UP; instanceId: string; zoneId: string }
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.INSTANCE_MOVE_DOWN; instanceId: string; zoneId: string }
  | { source: 'luma-preview'; type: typeof LUMA_EVENTS.ADD_COMPONENT; zoneId: string; afterIndex: number | null };

// ── Mode ──────────────────────────────────────────────────────────────────────
// Read once at module load — URL never changes while the app is running.

export const MODE: 'edit' | 'preview' =
  new URLSearchParams(window.location.search).get('mode') === 'edit' ? 'edit' : 'preview';

// ── postMessage → CMS ─────────────────────────────────────────────────────────

export function postMessageToCMS(msg: OutboundMsg): void {
  window.parent?.postMessage(msg, '*');
}

// ── postMessage bridge → window CustomEvents ──────────────────────────────────
//
// Single entry point for all messages from the CMS.
// Re-dispatches as typed window CustomEvents that framework adapters subscribe to:
//   'luma:pageModel'                                — PageModelPayload  → full page repaint
//   'luma:component:instance:update:<instanceId>'   — ComponentPayload  → single component update

export function initPostMessageBridge(): () => void {
  const handler = (event: MessageEvent) => {
    const msg = event.data as InboundMsg;
    if (msg?.source !== 'luma-cms') return;

    if (msg.type === LUMA_EVENTS.PAGE_MODEL) {
      window.dispatchEvent(new CustomEvent(LUMA_EVENTS.PAGE_MODEL, { detail: msg.payload }));
    }

    if (msg.type === LUMA_EVENTS.INSTANCE_UPDATE) {
      window.dispatchEvent(
        new CustomEvent(`${LUMA_EVENTS.INSTANCE_UPDATE}:${msg.payload.instanceId}`, { detail: msg.payload }),
      );
    }
  };

  window.addEventListener('message', handler);
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.READY });
  return () => window.removeEventListener('message', handler);
}

// ── CMS notification helpers ──────────────────────────────────────────────────

export function notifyInstanceEdit(instanceId: string, componentId: string): void {
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.INSTANCE_EDIT, instanceId, componentId });
}

export function notifyInstanceDelete(instanceId: string, zoneId: string): void {
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.INSTANCE_DELETE, instanceId, zoneId });
}

export function notifyInstanceMoveUp(instanceId: string, zoneId: string): void {
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.INSTANCE_MOVE_UP, instanceId, zoneId });
}

export function notifyInstanceMoveDown(instanceId: string, zoneId: string): void {
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.INSTANCE_MOVE_DOWN, instanceId, zoneId });
}

export function notifyAddComponent(zoneId: string, afterIndex: number | null): void {
  postMessageToCMS({ source: 'luma-preview', type: LUMA_EVENTS.ADD_COMPONENT, zoneId, afterIndex });
}

// ── Page data fetching ────────────────────────────────────────────────────────

const CMS_BASE_URL = (import.meta as any).env?.VITE_CMS_BASE_URL ?? '';
const PUBLISHED_BASE_URL = (import.meta as any).env?.VITE_PUBLISHED_BASE_URL;

export async function fetchPageBySlug(slug: string): Promise<PageModel> {
  const res = await fetch(PUBLISHED_BASE_URL ? `${PUBLISHED_BASE_URL}/${slug}.model.json` : `${CMS_BASE_URL}/pages/${slug}.model.json`);
  if (!res.ok) throw new Error(`Failed to fetch page: ${res.statusText}`);
  return res.json();
}

// Returns the full URL path (all segments joined, e.g. "transportation/public-transport"
// for nested pages), not just the last segment — the remote app has no knowledge of the
// CMS folder structure, so it forwards whatever path it was given as-is.
export function getPageSlugFromUrl(): string | null {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  return path || null;
}

// ── Data helpers ─────────────────────────────────────────────────────────────

export function sortByOrder<T extends { order?: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function getZoneComponents(components: ComponentData[], zoneId: string): ComponentData[] {
  return sortByOrder(components.filter((c) => c.zoneId === zoneId));
}

// Whether a component instance has any authored content.
export function hasContent(config: Record<string, unknown> | undefined): boolean {
  return Object.keys(config ?? {}).length > 0;
}

// ── CSS constants (plain objects — usable by any framework) ───────────────────

export const CSS = {
  overlay: {
    position: 'absolute',
    inset: 0,
    boxSizing: 'border-box',
    transition: 'border-color 0.12s, background 0.12s',
    zIndex: 10,
  },
  overlayHover: {
    border: '1px dashed #6366f1',
    background: 'rgba(99,102,241,0.04)',
  },
  toolbar: {
    position: 'absolute',
    top: 6,
    right: 6,
    display: 'flex',
    borderRadius: 4,
    overflow: 'hidden',
    zIndex: 11,
  },
  toolbarButton: {
    display: 'inline-flex',
    alignItems: 'center',
    background: '#6366f1',
    color: '#fff',
    fontSize: 11,
    fontWeight: 700,
    padding: '4px 10px',
    border: 'none',
    cursor: 'pointer',
    userSelect: 'none',
    letterSpacing: '0.04em',
  },
  toolbarButtonDisabled: {
    background: '#a5a6f2',
    cursor: 'not-allowed',
  },
  placeholderCard: {
    margin: '8px 0',
    padding: '2rem',
    background: '#f8fafc',
    border: '2px dashed #cbd5e1',
    borderRadius: 8,
    textAlign: 'center',
    color: '#94a3b8',
    fontSize: 14,
  },
  emptyZone: {
    minHeight: 120,
    border: '2px dashed #cbd5e1',
    borderRadius: 8,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#94a3b8',
    fontSize: 14,
    margin: '8px 0',
    transition: 'background 0.12s, border-color 0.12s',
  },
  emptyZoneActive: {
    background: 'rgba(99,102,241,0.08)',
    borderColor: '#6366f1',
    color: '#6366f1',
  },
  addButton: {
    display: 'block',
    width: '100%',
    margin: '8px 0',
    padding: '10px',
    background: 'transparent',
    border: '2px dashed #6366f1',
    borderRadius: 6,
    color: '#6366f1',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'center',
    letterSpacing: '0.03em',
  },
} as const;
