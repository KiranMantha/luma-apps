<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import {
    LUMA_EVENTS,
    MODE,
    getRegistry,
    getZoneComponents,
    sortByOrder,
    type ComponentData,
    type PageModelPayload,
    type ZoneInfo,
  } from './luma-preview';
  import AddComponentButton from './AddComponentButton.svelte';
  import EditableWrapper from './EditableWrapper.svelte';
  import EmptyZoneDropTarget from './EmptyZoneDropTarget.svelte';

  const { components: initialComponents } = $props<{ components: ComponentData[] }>();

  let zones = $state<ZoneInfo[]>([]);
  let allComponents = $state<ComponentData[]>(initialComponents);

  const registry = getRegistry();

  function pageModelHandler(e: Event) {
    const payload = (e as CustomEvent<PageModelPayload>).detail;
    zones = payload.zones;
    allComponents = payload.components;
  }

  onMount(() => {
    if (MODE === 'edit') window.addEventListener(LUMA_EVENTS.PAGE_MODEL, pageModelHandler);
  });
  onDestroy(() => {
    window.removeEventListener(LUMA_EVENTS.PAGE_MODEL, pageModelHandler);
  });
</script>

{#if MODE !== 'edit'}
  <!-- Preview mode: flat render, component object spread directly as props -->
  {#each sortByOrder(initialComponents) as comp (comp.id)}
    {#if registry[comp.type]}
      <svelte:component this={registry[comp.type].component as any} {...comp} />
    {/if}
  {/each}
{:else}
  <!-- Edit mode: zone-aware render driven by CMS postMessage -->
  {#each sortByOrder(zones) as zone (zone.id)}
    {@const zoneComponents = getZoneComponents(allComponents, zone.id)}
    <div>
      {#if zoneComponents.length === 0}
        <!-- Locked empty zone: render nothing (header/footer with no content yet) -->
        {#if !zone.locked}
          <EmptyZoneDropTarget zoneName={zone.name} locked={false} />
          <AddComponentButton zoneId={zone.id} afterIndex={null} />
        {/if}
      {:else}
        {#if !zone.locked}
          <AddComponentButton zoneId={zone.id} afterIndex={null} />
        {/if}
        {#each zoneComponents as comp, i (comp.id)}
          <EditableWrapper
            instance={comp}
            componentType={comp.type}
            index={i}
            zoneId={zone.id}
            zoneComponentCount={zoneComponents.length}
            locked={zone.locked}
          />
        {/each}
        {#if !zone.locked}
          <AddComponentButton zoneId={zone.id} afterIndex={zoneComponents.length - 1} />
        {/if}
      {/if}
    </div>
  {/each}
{/if}
