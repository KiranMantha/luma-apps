<script lang="ts">
  const { label, url } = $props<{
    label: string;
    url?: string;
  }>();
</script>

{#if url}
  <a href={url}>{label}</a>
{:else}
  <span>{label}</span>
{/if}
