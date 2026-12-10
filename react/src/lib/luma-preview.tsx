// ─── Luma Preview — React adapter ────────────────────────────────────────────
//
// React-specific layer. All framework-agnostic logic lives in luma-core.ts.
// Import MapTo + LumaProvider + Page here; drop luma-core.ts alongside for
// other framework adapters (Vue, Angular, Svelte, etc.) to share.

import type { CSSProperties, ComponentType } from 'react';
import { useEffect, useState } from 'react';
import {
  CSS,
  LUMA_EVENTS,
  MODE,
  fetchPageBySlug,
  getPageSlugFromUrl,
  getZoneComponents,
  hasContent,
  initPostMessageBridge,
  notifyAddComponent,
  notifyInstanceDelete,
  notifyInstanceEdit,
  notifyInstanceMoveDown,
  notifyInstanceMoveUp,
  sortByOrder,
  type ComponentData,
  type ComponentPayload,
  type PageModel,
  type PageModelPayload,
  type ZoneInfo,
} from './luma-core';

// ── Component registry ────────────────────────────────────────────────────────
// React-specific: stores ComponentType references.

type MapToConfig = {
  placeholder?: string;
  displayName?: string;
};

type RegistryEntry = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Component: ComponentType<any>;
  config: MapToConfig;
};

const componentRegistry: Record<string, RegistryEntry> = {};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function MapTo(namespace: string, component: ComponentType<any>, config: MapToConfig = {}): void {
  componentRegistry[namespace] = { Component: component, config };
}

// ── useLumaMode ───────────────────────────────────────────────────────────────

export function useLumaMode(): 'edit' | 'preview' {
  return MODE;
}

// ── LumaProvider ──────────────────────────────────────────────────────────────
// Mount once at the app root. Initialises the postMessage bridge.

export function LumaProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => initPostMessageBridge(), []);
  return <>{children}</>;
}

// ── EditableWrapper ───────────────────────────────────────────────────────────
// Subscribes to luma:component:instance:update:<id> events to update its own content in place.

function EditableWrapper({
  instance: initialInstance,
  componentType,
  index,
  zoneId,
  zoneComponentCount,
  locked = false,
}: {
  instance: ComponentData;
  componentType: string;
  index: number;
  zoneId: string;
  zoneComponentCount: number;
  locked?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const [liveConfig, setLiveConfig] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (locked) return;
    const handler = (e: Event) => {
      setLiveConfig((e as CustomEvent<ComponentPayload>).detail.config);
    };
    const eventName = `${LUMA_EVENTS.INSTANCE_UPDATE}:${initialInstance.id}`;
    window.addEventListener(eventName, handler);
    return () => window.removeEventListener(eventName, handler);
  }, [initialInstance.id, locked]);

  const entry = componentRegistry[componentType];
  const displayName = entry?.config?.displayName ?? '';
  const instance = liveConfig !== null ? { ...initialInstance, config: liveConfig } : initialInstance;

  const inner = !hasContent(instance.config) ? (
    locked ? null : (
      <div style={CSS.placeholderCard as CSSProperties}>
        {entry?.config?.placeholder ?? `${displayName} — click Edit to add content`}
      </div>
    )
  ) : entry ? (
    <entry.Component id={instance.id} {...instance.config} />
  ) : (
    <div style={{ padding: '1rem', color: '#dc2626', fontSize: 13 }}>
      [Luma] No component registered for &quot;{componentType}&quot;
    </div>
  );

  // Locked zone: render component bare — no overlay, no toolbar
  if (locked) {
    return <>{inner}</>;
  }

  const isFirst = index === 0;
  const isLast = index === zoneComponentCount - 1;

  return (
    <div
      style={{ position: 'relative' }}
      data-instance-index={index}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {inner}
      <div
        style={{ ...CSS.overlay, ...(hovered ? CSS.overlayHover : {}) } as CSSProperties}
        data-instance-overlay={index}
        onClick={(e) => {
          e.stopPropagation();
          notifyInstanceEdit(instance.id, instance.componentId);
        }}
      />
      {hovered && (
        <div style={CSS.toolbar as CSSProperties}>
          <button
            title="Edit"
            style={CSS.toolbarButton as CSSProperties}
            onClick={(e) => {
              e.stopPropagation();
              notifyInstanceEdit(instance.id, instance.componentId);
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M15.7279 9.57627L14.3137 8.16206L5 17.4758V18.89H6.41421L15.7279 9.57627ZM17.1421 8.16206L18.5563 6.74785L17.1421 5.33363L15.7279 6.74785L17.1421 8.16206ZM7.24264 20.89H3V16.6473L16.435 3.21231C16.8256 2.82179 17.4587 2.82179 17.8492 3.21231L20.6777 6.04074C21.0682 6.43126 21.0682 7.06443 20.6777 7.45495L7.24264 20.89Z"></path>
            </svg>
          </button>
          <button
            title="Delete"
            style={CSS.toolbarButton as CSSProperties}
            onClick={(e) => {
              e.stopPropagation();
              notifyInstanceDelete(instance.id, zoneId);
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M20 7V21C20 21.5523 19.5523 22 19 22H5C4.44772 22 4 21.5523 4 21V7H2V5H22V7H20ZM6 7V20H18V7H6ZM7 2H17V4H7V2ZM11 10H13V17H11V10Z"></path>
            </svg>
          </button>
          <button
            title="Move Up"
            style={{ ...CSS.toolbarButton, ...(isFirst ? CSS.toolbarButtonDisabled : {}) } as CSSProperties}
            disabled={isFirst}
            onClick={(e) => {
              e.stopPropagation();
              notifyInstanceMoveUp(instance.id, zoneId);
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M13.0001 7.82843V20H11.0001V7.82843L5.63614 13.1924L4.22192 11.7782L12.0001 4L19.7783 11.7782L18.3641 13.1924L13.0001 7.82843Z"></path>
            </svg>
          </button>
          <button
            title="Move Down"
            style={{ ...CSS.toolbarButton, ...(isLast ? CSS.toolbarButtonDisabled : {}) } as CSSProperties}
            disabled={isLast}
            onClick={(e) => {
              e.stopPropagation();
              notifyInstanceMoveDown(instance.id, zoneId);
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M13.0001 16.1716L18.3641 10.8076L19.7783 12.2218L12.0001 20L4.22192 12.2218L5.63614 10.8076L11.0001 16.1716V4H13.0001V16.1716Z"></path>
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

// ── EmptyZoneDropTarget ────────────────────────────────────────────────────────

function EmptyZoneDropTarget({ zoneName, locked }: { zoneName: string; locked: boolean }) {
  return (
    <div style={CSS.emptyZone as CSSProperties}>
      {locked ? `${zoneName} — locked` : `Drop components here into ${zoneName}`}
    </div>
  );
}

// ── AddComponentButton ────────────────────────────────────────────────────────

function AddComponentButton({ zoneId, afterIndex }: { zoneId: string; afterIndex: number | null }) {
  return (
    <button style={CSS.addButton as CSSProperties} onClick={() => notifyAddComponent(zoneId, afterIndex)}>
      + Add Component
    </button>
  );
}

// ── PageRenderer ──────────────────────────────────────────────────────────────

function PageRenderer({ components: initialComponents }: { components: ComponentData[] }) {
  const [editData, setEditData] = useState<{ zones: ZoneInfo[]; components: ComponentData[] }>({
    zones: [],
    components: initialComponents,
  });

  useEffect(() => {
    if (MODE !== 'edit') return;
    const handler = (e: Event) => {
      const payload = (e as CustomEvent<PageModelPayload>).detail;
      setEditData({ zones: payload.zones, components: payload.components });
    };
    window.addEventListener(LUMA_EVENTS.PAGE_MODEL, handler);
    return () => window.removeEventListener(LUMA_EVENTS.PAGE_MODEL, handler);
  }, []);

  // ── Preview mode: flat render ─────────────────────────────────────────────
  // Public API spreads section data directly on the component object.
  // Strip known meta keys; pass everything else as props.
  if (MODE !== 'edit') {
    return (
      <>
        {sortByOrder(initialComponents).map((comp) => {
          const entry = componentRegistry[comp.type];
          if (!entry) return null;
          return <entry.Component key={comp.id} {...comp} />;
        })}
      </>
    );
  }

  // ── Edit mode: zone-aware render driven by CMS postMessage ────────────────
  const { zones, components: allComponents } = editData;

  return (
    <>
      {sortByOrder(zones).map((zone) => {
        const zoneComponents = getZoneComponents(allComponents, zone.id);

        return (
          <div key={zone.id}>
            {zoneComponents.length === 0 ? (
              // Locked empty zone: render nothing (header/footer with no content yet)
              !zone.locked && (
                <>
                  <EmptyZoneDropTarget zoneName={zone.name} locked={false} />
                  <AddComponentButton zoneId={zone.id} afterIndex={null} />
                </>
              )
            ) : (
              <>
                {!zone.locked && <AddComponentButton zoneId={zone.id} afterIndex={null} />}
                {zoneComponents.map((comp, i) => (
                  <EditableWrapper
                    key={comp.id}
                    componentType={comp.type}
                    instance={comp}
                    index={i}
                    zoneId={zone.id}
                    zoneComponentCount={zoneComponents.length}
                    locked={zone.locked}
                  />
                ))}
                {!zone.locked && <AddComponentButton zoneId={zone.id} afterIndex={zoneComponents.length - 1} />}
              </>
            )}
          </div>
        );
      })}
    </>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
// Top-level component. Handles fetch in preview mode; waits for postMessage in edit mode.

export function Page() {
  const [page, setPage] = useState<PageModel | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (MODE === 'edit') return;
    const slug = getPageSlugFromUrl();
    if (!slug) {
      setError('No page slug in URL path');
      return;
    }
    fetchPageBySlug(slug)
      .then(setPage)
      .catch((err) => setError(err.message));
  }, []);

  if (MODE === 'edit') return <PageRenderer components={[]} />;
  if (error) return <div style={{ padding: '2rem', color: '#dc2626' }}>Error: {error}</div>;
  if (!page) return <div style={{ padding: '2rem', color: '#94a3b8' }}>Loading…</div>;
  return <PageRenderer components={page.components} />;
}

export type { ComponentData, ZoneInfo };
