<script lang="ts">
  import {
    CSS,
    LUMA_EVENTS,
    getRegistry,
    hasContent,
    notifyInstanceDelete,
    notifyInstanceEdit,
    notifyInstanceMoveDown,
    notifyInstanceMoveUp,
    toStyle,
    type ComponentData,
    type ComponentPayload,
  } from './luma-preview';

  const { instance, componentType, index, zoneId, zoneComponentCount, locked = false } = $props<{
    instance: ComponentData;
    componentType: string;
    index: number;
    zoneId: string;
    zoneComponentCount: number;
    locked?: boolean;
  }>();

  let hovered = $state(false);
  let liveConfig = $state<Record<string, unknown> | null>(null);

  $effect(() => {
    if (locked) return;
    const handler = (e: Event) => {
      liveConfig = (e as CustomEvent<ComponentPayload>).detail.config;
    };
    const eventName = `${LUMA_EVENTS.INSTANCE_UPDATE}:${instance.id}`;
    window.addEventListener(eventName, handler);
    return () => window.removeEventListener(eventName, handler);
  });

  const registry = getRegistry();
  const entry = $derived(registry[componentType]);
  const displayName = $derived(entry?.displayName ?? '');
  const config = $derived(liveConfig !== null ? liveConfig : (instance.config as Record<string, unknown>));
  const isFirst = $derived(index === 0);
  const isLast = $derived(index === zoneComponentCount - 1);
</script>

{#if locked}
  {#if hasContent(config) && entry}
    <svelte:component this={entry.component as any} id={instance.id} {...config} />
  {:else if hasContent(config)}
    <div style="padding:1rem;color:#dc2626;font-size:13px">
      [Luma] No component registered for "{componentType}"
    </div>
  {/if}
{:else}
  <div
    style="position:relative"
    data-instance-index={index}
    onmouseenter={() => { hovered = true; }}
    onmouseleave={() => { hovered = false; }}
  >
    {#if !hasContent(config)}
      <div style={toStyle(CSS.placeholderCard)}>
        {entry?.placeholder ?? `${displayName} — click Edit to add content`}
      </div>
    {:else if entry}
      <svelte:component this={entry.component as any} id={instance.id} {...config} />
    {:else}
      <div style="padding:1rem;color:#dc2626;font-size:13px">
        [Luma] No component registered for "{componentType}"
      </div>
    {/if}

    <!-- Click-to-edit overlay -->
    <div
      style={toStyle({ ...CSS.overlay, ...(hovered ? CSS.overlayHover : {}) })}
      data-instance-overlay={index}
      onclick={(e) => { e.stopPropagation(); notifyInstanceEdit(instance.id, instance.componentId); }}
    ></div>

    {#if hovered}
      <div style={toStyle(CSS.toolbar)}>
        <button
          title="Edit"
          style={toStyle(CSS.toolbarButton)}
          onclick={(e) => { e.stopPropagation(); notifyInstanceEdit(instance.id, instance.componentId); }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <path d="M15.7279 9.57627L14.3137 8.16206L5 17.4758V18.89H6.41421L15.7279 9.57627ZM17.1421 8.16206L18.5563 6.74785L17.1421 5.33363L15.7279 6.74785L17.1421 8.16206ZM7.24264 20.89H3V16.6473L16.435 3.21231C16.8256 2.82179 17.4587 2.82179 17.8492 3.21231L20.6777 6.04074C21.0682 6.43126 21.0682 7.06443 20.6777 7.45495L7.24264 20.89Z"></path>
          </svg>
        </button>
        <button
          title="Delete"
          style={toStyle(CSS.toolbarButton)}
          onclick={(e) => { e.stopPropagation(); notifyInstanceDelete(instance.id, zoneId); }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <path d="M20 7V21C20 21.5523 19.5523 22 19 22H5C4.44772 22 4 21.5523 4 21V7H2V5H22V7H20ZM6 7V20H18V7H6ZM7 2H17V4H7V2ZM11 10H13V17H11V10Z"></path>
          </svg>
        </button>
        <button
          title="Move Up"
          style={toStyle({ ...CSS.toolbarButton, ...(isFirst ? CSS.toolbarButtonDisabled : {}) })}
          disabled={isFirst}
          onclick={(e) => { e.stopPropagation(); notifyInstanceMoveUp(instance.id, zoneId); }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <path d="M13.0001 7.82843V20H11.0001V7.82843L5.63614 13.1924L4.22192 11.7782L12.0001 4L19.7783 11.7782L18.3641 13.1924L13.0001 7.82843Z"></path>
          </svg>
        </button>
        <button
          title="Move Down"
          style={toStyle({ ...CSS.toolbarButton, ...(isLast ? CSS.toolbarButtonDisabled : {}) })}
          disabled={isLast}
          onclick={(e) => { e.stopPropagation(); notifyInstanceMoveDown(instance.id, zoneId); }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <path d="M13.0001 16.1716L18.3641 10.8076L19.7783 12.2218L12.0001 20L4.22192 12.2218L5.63614 10.8076L11.0001 16.1716V4H13.0001V16.1716Z"></path>
          </svg>
        </button>
      </div>
    {/if}
  </div>
{/if}
