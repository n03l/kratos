<script lang="ts">
  import { equipmentIcon, shortName } from '../format';
  import type { Exercise } from '../model';
  import Icon from './Icon.svelte';

  let { ex, size = 18 }: { ex: Pick<Exercise, 'name' | 'equipment'>; size?: number } = $props();
</script>

<!-- Equipment icon and short name; the accessible name stays the full name. -->
<span class="exname"><Icon name={equipmentIcon(ex.equipment)} {size} /><span aria-hidden="true">{shortName(ex)}</span><span class="sr-only">{ex.name}</span></span>

<style>
  .exname { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
  .exname :global(svg) { flex: none; color: var(--chalk-dim); }
  .exname span[aria-hidden] { overflow-wrap: anywhere; }
</style>
