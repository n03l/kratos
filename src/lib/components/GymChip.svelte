<script lang="ts">
  import { app, db, machinesLostOnGymSwitch, switchGym, gym, gymColor } from '../store.svelte';
  import Sheet from './Sheet.svelte';
  import Icon from './Icon.svelte';

  let { open = $bindable(false), chip = true }: { open?: boolean; /** Show the chip; without it only the picker sheet. */ chip?: boolean } = $props();
  const current = $derived(gym(app.gymId));

  let pending = $state<string | null>(null);
  let confirmOpen = $state(false);
  // Kept while the sheet closes, so the title and count don't change under it.
  let target = $state({ name: '', lost: 0 });

  /** Switch gym; exercises with logged sets would lose their machine, so ask first. */
  export function choose(id: string) {
    if (machinesLostOnGymSwitch(id) > 0) {
      pending = id;
      target = { name: gym(id)?.name ?? 'this gym', lost: machinesLostOnGymSwitch(id) };
      confirmOpen = true;
      return;
    }
    switchGym(id);
    app.gymNotice = null;
  }

  function confirmSwitch() {
    if (pending) {
      switchGym(pending);
      app.gymNotice = null;
    }
    confirmOpen = false;
    pending = null;
  }
</script>

{#if chip}
  <button class="chip gym" onclick={() => (open = true)} aria-label="Gym: {current?.name}. Change gym">
    <span class="dot" style:--gym={gymColor(current)}></span>
    {current?.name}
  </button>
{/if}

<Sheet bind:open title="Where are you training?">
  <p class="muted small hint">Machine and cable exercises use this gym's history, records and setup notes.</p>
  <ul class="list">
    {#each db().gyms as g (g.id)}
      <li>
        <button class="pick" aria-pressed={g.id === app.gymId} onclick={() => { choose(g.id); open = false; }}>
          <span class="dot lg" style:--gym={gymColor(g)}></span>
          <span class="name">{g.name}</span>
          {#if g.id === app.gymId}<Icon name="check" />{/if}
        </button>
      </li>
    {/each}
  </ul>
  <a class="btn ghost block manage" href="#/more" onclick={() => (open = false)}>Manage gyms</a>
</Sheet>

<Sheet bind:open={confirmOpen} title="Switch to {target.name}?">
  <div class="stack">
    <p class="muted">{target.lost} {target.lost === 1 ? 'exercise' : 'exercises'} with logged sets will move to Unknown machine.</p>
    <button class="btn primary block" onclick={confirmSwitch}>Switch gym</button>
    <button class="btn ghost block" onclick={() => (confirmOpen = false)}>Keep {current?.name}</button>
  </div>
</Sheet>

<style>
  .gym { color: var(--chalk); max-width: 60vw; overflow: hidden; text-overflow: ellipsis; }
  .dot { flex: none; width: 11px; height: 11px; border-radius: 50%; box-shadow: inset 0 0 0 2.5px var(--gym); }
  .dot.lg { width: 14px; height: 14px; box-shadow: inset 0 0 0 3px var(--gym); }
  .hint { margin: 0 0 8px; }
  .pick {
    display: flex; align-items: center; gap: 14px; width: 100%; min-height: 56px;
    padding: 0; border: 0; background: none; text-align: left; font-weight: 500;
  }
  .name { flex: 1; }
  .manage { margin-top: 12px; }
</style>
