<script lang="ts">
  import { CSS, toStyle } from './luma-preview';

  const { zoneName, locked } = $props<{ zoneName: string; locked: boolean }>();
</script>

<div style={toStyle(CSS.emptyZone)}>
  {locked ? `${zoneName} — locked` : `Drop components here into ${zoneName}`}
</div>
