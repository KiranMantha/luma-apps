// ─── Luma Preview — Vue adapter ───────────────────────────────────────────────
//
// Vue-specific layer. All framework-agnostic logic lives in luma-core.ts.
// Import MapTo + LumaProvider + Page here; drop luma-core.ts alongside for
// other framework adapters (React, Angular, Svelte, etc.) to share.

import { computed, defineComponent, h, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import type { Component, VNode } from 'vue';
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

// ── Toolbar icons (inline SVG path data, matches wknd-react's toolbar) ─────────

const ICON_EDIT =
  'M15.7279 9.57627L14.3137 8.16206L5 17.4758V18.89H6.41421L15.7279 9.57627ZM17.1421 8.16206L18.5563 6.74785L17.1421 5.33363L15.7279 6.74785L17.1421 8.16206ZM7.24264 20.89H3V16.6473L16.435 3.21231C16.8256 2.82179 17.4587 2.82179 17.8492 3.21231L20.6777 6.04074C21.0682 6.43126 21.0682 7.06443 20.6777 7.45495L7.24264 20.89Z';
const ICON_DELETE =
  'M20 7V21C20 21.5523 19.5523 22 19 22H5C4.44772 22 4 21.5523 4 21V7H2V5H22V7H20ZM6 7V20H18V7H6ZM7 2H17V4H7V2ZM11 10H13V17H11V10Z';
const ICON_MOVE_UP = 'M13.0001 7.82843V20H11.0001V7.82843L5.63614 13.1924L4.22192 11.7782L12.0001 4L19.7783 11.7782L18.3641 13.1924L13.0001 7.82843Z';
const ICON_MOVE_DOWN =
  'M13.0001 16.1716L18.3641 10.8076L19.7783 12.2218L12.0001 20L4.22192 12.2218L5.63614 10.8076L11.0001 16.1716V4H13.0001V16.1716Z';

function toolbarIcon(path: string): VNode {
  return h(
    'svg',
    { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', width: 16, height: 16, fill: 'currentColor' },
    [h('path', { d: path })],
  );
}

// ── Component registry ────────────────────────────────────────────────────────

type RegistryEntry = {
  component: Component;
  displayName?: string;
  placeholder?: string;
};

const componentRegistry: Record<string, RegistryEntry> = {};

export function MapTo(
  namespace: string,
  component: Component,
  config: { displayName?: string; placeholder?: string } = {},
): void {
  componentRegistry[namespace] = { component, ...config };
}

// ── useLumaMode ───────────────────────────────────────────────────────────────

export function useLumaMode(): 'edit' | 'preview' {
  return MODE;
}

// ── LumaProvider ──────────────────────────────────────────────────────────────
// Mount once at the app root. Initialises the postMessage bridge.

export const LumaProvider = defineComponent({
  name: 'LumaProvider',
  setup(_props, { slots }) {
    let cleanup: (() => void) | undefined;
    onMounted(() => {
      cleanup = initPostMessageBridge();
    });
    onUnmounted(() => cleanup?.());
    return () => slots.default?.();
  },
});

// ── EditableWrapper ───────────────────────────────────────────────────────────

const EditableWrapper = defineComponent({
  name: 'EditableWrapper',
  props: {
    instance: { type: Object as () => ComponentData, required: true },
    componentType: { type: String, required: true },
    index: { type: Number, required: true },
    zoneId: { type: String, required: true },
    zoneComponentCount: { type: Number, required: true },
    locked: { type: Boolean, default: false },
  },
  setup(props) {
    const hovered = ref(false);
    const liveConfig = shallowRef<Record<string, unknown> | null>(null);

    const componentEventHandler = (e: Event) => {
      liveConfig.value = (e as CustomEvent<ComponentPayload>).detail.config;
    };
    const eventName = `${LUMA_EVENTS.INSTANCE_UPDATE}:${props.instance.id}`;
    onMounted(() => {
      if (!props.locked) window.addEventListener(eventName, componentEventHandler);
    });
    onUnmounted(() => window.removeEventListener(eventName, componentEventHandler));

    const entry = computed(() => componentRegistry[props.componentType]);
    const displayName = computed(() => entry.value?.displayName ?? '');
    const instance = computed(() =>
      liveConfig.value !== null ? { ...props.instance, config: liveConfig.value } : props.instance,
    );

    return () => {
      const config = instance.value.config as Record<string, unknown>;
      let innerContent: VNode | null;

      if (!hasContent(config)) {
        innerContent = props.locked
          ? null
          : h(
              'div',
              { style: CSS.placeholderCard },
              entry.value?.placeholder ?? `${displayName.value} — click Edit to add content`,
            );
      } else if (entry.value) {
        innerContent = h(entry.value.component as any, { id: instance.value.id, ...config });
      } else {
        innerContent = h(
          'div',
          { style: { padding: '1rem', color: '#dc2626', fontSize: '13px' } },
          `[Luma] No component registered for "${props.componentType}"`,
        );
      }

      if (props.locked) {
        return innerContent ?? h('div');
      }

      const isFirst = props.index === 0;
      const isLast = props.index === props.zoneComponentCount - 1;

      const overlay = h('div', {
        style: { ...CSS.overlay, ...(hovered.value ? CSS.overlayHover : {}) },
        'data-instance-overlay': props.index,
        onClick: (e: MouseEvent) => {
          e.stopPropagation();
          notifyInstanceEdit(instance.value.id, instance.value.componentId);
        },
      });

      const toolbar = hovered.value
        ? h('div', { style: CSS.toolbar }, [
            h(
              'button',
              {
                title: 'Edit',
                style: CSS.toolbarButton,
                onClick: (e: MouseEvent) => {
                  e.stopPropagation();
                  notifyInstanceEdit(instance.value.id, instance.value.componentId);
                },
              },
              [toolbarIcon(ICON_EDIT)],
            ),
            h(
              'button',
              {
                title: 'Delete',
                style: CSS.toolbarButton,
                onClick: (e: MouseEvent) => {
                  e.stopPropagation();
                  notifyInstanceDelete(instance.value.id, props.zoneId);
                },
              },
              [toolbarIcon(ICON_DELETE)],
            ),
            h(
              'button',
              {
                title: 'Move Up',
                style: { ...CSS.toolbarButton, ...(isFirst ? CSS.toolbarButtonDisabled : {}) },
                disabled: isFirst,
                onClick: (e: MouseEvent) => {
                  e.stopPropagation();
                  notifyInstanceMoveUp(instance.value.id, props.zoneId);
                },
              },
              [toolbarIcon(ICON_MOVE_UP)],
            ),
            h(
              'button',
              {
                title: 'Move Down',
                style: { ...CSS.toolbarButton, ...(isLast ? CSS.toolbarButtonDisabled : {}) },
                disabled: isLast,
                onClick: (e: MouseEvent) => {
                  e.stopPropagation();
                  notifyInstanceMoveDown(instance.value.id, props.zoneId);
                },
              },
              [toolbarIcon(ICON_MOVE_DOWN)],
            ),
          ])
        : null;

      return h(
        'div',
        {
          style: { position: 'relative' },
          'data-instance-index': props.index,
          onMouseenter: () => {
            hovered.value = true;
          },
          onMouseleave: () => {
            hovered.value = false;
          },
        },
        [innerContent, overlay, toolbar].filter(Boolean) as VNode[],
      );
    };
  },
});

// ── EmptyZoneDropTarget ────────────────────────────────────────────────────────

const EmptyZoneDropTarget = defineComponent({
  name: 'EmptyZoneDropTarget',
  props: {
    zoneName: { type: String, required: true },
    locked: { type: Boolean, required: true },
  },
  setup(props) {
    return () =>
      h(
        'div',
        { style: CSS.emptyZone },
        props.locked ? `${props.zoneName} — locked` : `Drop components here into ${props.zoneName}`,
      );
  },
});

// ── AddComponentButton ────────────────────────────────────────────────────────

const AddComponentButton = defineComponent({
  name: 'AddComponentButton',
  props: {
    zoneId: { type: String, required: true },
    afterIndex: { type: Number as () => number | null, default: null },
  },
  setup(props) {
    return () =>
      h(
        'button',
        {
          style: CSS.addButton,
          onClick: () => notifyAddComponent(props.zoneId, props.afterIndex),
        },
        '+ Add Component',
      );
  },
});

// ── PageRenderer ──────────────────────────────────────────────────────────────

export const PageRenderer = defineComponent({
  name: 'PageRenderer',
  props: {
    components: { type: Array as () => ComponentData[], required: true },
  },
  setup(props) {
    const editData = ref<{ zones: ZoneInfo[]; components: ComponentData[] }>({
      zones: [],
      components: props.components,
    });

    const pageModelHandler = (e: Event) => {
      const payload = (e as CustomEvent<PageModelPayload>).detail;
      editData.value = { zones: payload.zones, components: payload.components };
    };

    onMounted(() => {
      if (MODE === 'edit') window.addEventListener(LUMA_EVENTS.PAGE_MODEL, pageModelHandler);
    });
    onUnmounted(() => {
      window.removeEventListener(LUMA_EVENTS.PAGE_MODEL, pageModelHandler);
    });

    return () => {
      // ── Preview mode: flat render ───────────────────────────────────────────
      // Public API spreads section data directly on the component object.
      if (MODE !== 'edit') {
        return sortByOrder(props.components)
          .map((comp) => {
            const entry = componentRegistry[comp.type];
            if (!entry) return null;
            return h(entry.component as any, { key: comp.id, ...comp });
          })
          .filter(Boolean) as VNode[];
      }

      // ── Edit mode: zone-aware render driven by CMS postMessage ──────────────
      const { zones, components: allComponents } = editData.value;

      return sortByOrder(zones).map((zone) => {
        const zoneComponents = getZoneComponents(allComponents, zone.id);

        if (zoneComponents.length === 0) {
          // Locked empty zone: render nothing (header/footer with no content yet)
          if (zone.locked) return h('div', { key: zone.id });
          return h('div', { key: zone.id }, [
            h(EmptyZoneDropTarget, { zoneName: zone.name, locked: false }),
            h(AddComponentButton, { zoneId: zone.id, afterIndex: null }),
          ]);
        }

        return h('div', { key: zone.id }, [
          ...(!zone.locked ? [h(AddComponentButton, { zoneId: zone.id, afterIndex: null })] : []),
          ...zoneComponents.map((comp, i) =>
            h(EditableWrapper, {
              key: comp.id,
              instance: comp,
              componentType: comp.type,
              index: i,
              zoneId: zone.id,
              zoneComponentCount: zoneComponents.length,
              locked: zone.locked,
            }),
          ),
          ...(!zone.locked
            ? [h(AddComponentButton, { zoneId: zone.id, afterIndex: zoneComponents.length - 1 })]
            : []),
        ]);
      });
    };
  },
});

// ── Page ──────────────────────────────────────────────────────────────────────
// Top-level component. Handles fetch in preview mode; waits for postMessage in edit mode.

export const Page = defineComponent({
  name: 'Page',
  setup() {
    const page = ref<PageModel | null>(null);
    const error = ref<string | null>(null);

    onMounted(async () => {
      if (MODE === 'edit') return;
      const slug = getPageSlugFromUrl();
      if (!slug) {
        error.value = 'No page slug in URL path';
        return;
      }
      try {
        page.value = await fetchPageBySlug(slug);
      } catch (err) {
        error.value = (err as Error).message;
      }
    });

    return () => {
      if (MODE === 'edit') return h(PageRenderer, { components: [] });
      if (error.value) return h('div', { style: { padding: '2rem', color: '#dc2626' } }, `Error: ${error.value}`);
      if (!page.value) return h('div', { style: { padding: '2rem', color: '#94a3b8' } }, 'Loading…');
      return h(PageRenderer, { components: page.value.components });
    };
  },
});

export type { ComponentData, ZoneInfo };
