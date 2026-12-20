<script lang="ts">
  import { addMachine, defaultMachine, gym, machinesFor } from '../store.svelte';
  import { kitsFor } from '../logic/weights';
  import { formatWeight } from '../logic/training';
  import type { Exercise, Kit } from '../model';
  import Icon from './Icon.svelte';

  /** Sheet content: an exercise's machines at a gym (pick one or Unknown, or add one), or its free-weight kits. */
  let {
    ex, gymId, selected, locked, onpick,
  }: { ex: Exercise; gymId: string; selected?: string; locked: boolean; /** Returns false when the change was refused (a set got ticked). */ onpick: (id: string | undefined) => boolean } = $props();

  const g = $derived(gym(gymId));
  const machines = $derived(ex.gymSpecific ? machinesFor(ex.id, gymId) : []);
  const kits = $derived(!ex.gymSpecific && g ? kitsFor(ex, g) : []);
  const usual = $derived(ex.gymSpecific ? defaultMachine(ex, gymId) : undefined);

  const lockedText = 'Sets are logged. Change the machine on the saved workout.';
  let name = $state('');
  let error = $state('');

  function add() {
    const made = addMachine(ex.id, gymId, name);
    if (typeof made === 'string') {
      name = '';
      error = onpick(made) ? '' : lockedText;
    } else error = made.error;
  }

  const kitText = (k: Kit) => (k.bar !== undefined ? `${k.name} ${formatWeight(k.bar)} kg` : k.name);
</script>

{#if ex.gymSpecific}
  {#if locked}
    <p class="muted small lock">{lockedText}</p>
  {/if}
  <ul class="list" role="radiogroup" aria-label="Machine">
    {#each machines as m (m.id)}
      <li>
        <label class="opt" class:off={locked}>
          <input type="radio" name="machine" checked={selected === m.id} disabled={locked} onchange={() => onpick(m.id)} />
          <span class="text">
            <span class="h3">{m.name}</span>
            {#if m.note}<span class="small muted">{m.note}</span>{/if}
          </span>
          {#if m.id === usual}<span class="small faint">last used</span>{/if}
          {#if selected === m.id}<Icon name="check" />{/if}
        </label>
      </li>
    {/each}
    <li>
      <label class="opt" class:off={locked}>
        <input type="radio" name="machine" checked={selected === undefined} disabled={locked} onchange={() => onpick(undefined)} />
        <span class="text"><span class="h3">Unknown</span><span class="small muted">Old workouts without a machine</span></span>
        {#if selected === undefined}<Icon name="check" />{/if}
      </label>
    </li>
  </ul>
  {#if !locked}
    <form class="add" onsubmit={(e) => { e.preventDefault(); add(); }}>
      <input class="field" bind:value={name} maxlength="40" placeholder="Machine name" aria-label="New machine name" />
      <button class="btn primary"><Icon name="plus" size={18} /> Add machine</button>
    </form>
    {#if error}<p class="small err" role="alert">{error}</p>{/if}
  {/if}
{:else}
  <ul class="list" role="radiogroup" aria-label="Equipment">
    {#each kits as k (k.id)}
      <li>
        <label class="opt">
          <input type="radio" name="kit" checked={selected === k.id} onchange={() => onpick(k.id)} />
          <span class="text"><span class="h3">{kitText(k)}</span></span>
          {#if selected === k.id}<Icon name="check" />{/if}
        </label>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .lock { margin: 0 0 8px; }
  .opt { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 6px 0; }
  .opt.off { opacity: 0.5; }
  .opt input { flex: none; width: 22px; height: 22px; accent-color: var(--go); }
  .text { flex: 1; display: grid; min-width: 0; }
  .text .small { overflow-wrap: anywhere; }
  .add { display: flex; gap: 8px; margin-top: 12px; }
  .add .field { flex: 1; min-width: 0; min-height: 44px; }
  .err { margin: 8px 0 0; color: var(--ink-red); }
</style>
