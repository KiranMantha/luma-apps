// ─── Luma Core — isomorphic ─────────────────────────────────────────────────
//
// Types, data helpers, page fetching, and CSS constants. Zero browser APIs —
// safe to import from Server Components. Browser-only concerns (postMessage
// bridge, MODE) live in luma-browser.ts.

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

// ── Page data fetching ────────────────────────────────────────────────────────
// SSR runs on every request — never cache the model JSON.
//  - Server: the API's public static-content endpoint directly (no CORS).
//  - Browser: the CMS proxy, which adds CORS and forwards to the same endpoint.

function resolveModelUrl(slug: string): string {
  if (process.env.NEXT_PUBLIC_PUBLISHED_BASE_URL) return `${process.env.NEXT_PUBLIC_PUBLISHED_BASE_URL}/${slug}.model.json`;
  if (typeof window === 'undefined') {
    const base = process.env.CMS_INTERNAL_URL ?? process.env.NEXT_PUBLIC_CMS_BASE_URL ?? '';
    return `${base}/content/static/${slug}.model.json`;
  }
  const base = process.env.NEXT_PUBLIC_CMS_BASE_URL ?? '';
  return `${base}/pages/${slug}.model.json`;
}

export async function fetchPageBySlug(slug: string): Promise<PageModel> {
  const res = await fetch(resolveModelUrl(slug), { cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to fetch page: ${res.statusText}`);
  return res.json();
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
