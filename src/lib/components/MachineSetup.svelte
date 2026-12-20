<script lang="ts">
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';
  import WeightsEditor from './WeightsEditor.svelte';
  import { addMachine, deleteMachine, learnedWeights, machinesFor, machineUsage, updateMachine } from '../store.svelte';
  import { LIMITS } from '../repo/validate';
  import type { Exercise, Machine } from '../model';

  /** An exercise's machines at one gym: name, note and weights for each, add and delete. */
  let { ex, gymId, weighted }: { ex: Exercise; gymId: string; /** Machines with a weight stack have a weights list. */ weighted: boolean } = $props();

  const machines = $derived(machinesFor(ex.id, gymId));
  let name = $state('');
  let error = $state('');
  let doomed = $state<Machine | null>(null);
  let confirmOpen = $state(false);
  const moved = $derived(doomed ? machineUsage(ex.id, gymId, doomed.id) : 0);

  function add() {
    const made = addMachine(ex.id, gymId, name);
    if (typeof made === 'string') {
      name = '';
      error = '';
    } else error = made.error;
  }

  // The store may adjust what was typed (trimmed, made unique): show what it kept.
  function save(m: Machine, patch: { name?: string; note?: string }, input: HTMLInputElement) {
    error = updateMachine(ex.id, gymId, m.id, patch);
    const now = machinesFor(ex.id, gymId).find((x) => x.id === m.id);
    input.value = (patch.name !== undefined ? now?.name : now?.note) ?? '';
  }

  function remove() {
    if (doomed) deleteMachine(ex.id, gymId, doomed.id);
    doomed = null;
    error = '';
    confirmOpen = false;
  }
</script>

<div class="msetup">
  {#each machines as m (m.id)}
    <div class="mach">
      <div class="top">
        <label class="field grow">
          <span>Machine name</span>
          <input class="input" value={m.name} maxlength="40" autocomplete="off" onchange={(e) => save(m, { name: e.currentTarget.value }, e.currentTarget)} />
        </label>
        <button type="button" class="icon-btn" aria-label="Delete {m.name}" onclick={() => { doomed = m; confirmOpen = true; }}><Icon name="trash" /></button>
      </div>
      <label class="field">
        <span>Settings</span>
        <input class="input" value={m.note ?? ''} maxlength="200" autocomplete="off" placeholder="e.g. Seat 4, pin 7"
          onchange={(e) => save(m, { note: e.currentTarget.value }, e.currentTarget)} />
      </label>
      {#if weighted}
        <div class="field">
          <span>Weights</span>
          <WeightsEditor empty="No weights yet. Without a list the workout steps by the step below." weights={m.weights} onchange={(weights) => { error = ''; updateMachine(ex.id, gymId, m.id, { weights }); }}
            learn={() => learnedWeights(ex.id, gymId, m.id)} />
        </div>
      {/if}
    </div>
  {:else}
    <p class="muted small">No machines yet. Add one to keep its own history, settings and weights.</p>
  {/each}

  {#if machines.length < LIMITS.machines}
    <form class="add" onsubmit={(e) => { e.preventDefault(); add(); }}>
      <input class="input addname" bind:value={name} oninput={() => (error = '')} maxlength="40" placeholder="Machine name" aria-label="New machine name" autocomplete="off" />
      <button class="btn"><Icon name="plus" size={18} /> Add machine</button>
    </form>
  {:else}
    <p class="muted small">You can add up to {LIMITS.machines} machines per exercise and gym.</p>
  {/if}
  {#if error}<p class="small err" role="alert">{error}</p>{/if}
</div>

<Sheet bind:open={confirmOpen} title="Delete {doomed?.name ?? 'machine'}?">
  <div class="stack">
    {#if moved}
      <p class="muted">Move {moved} {moved === 1 ? 'workout' : 'workouts'} to Unknown? They stay in your history and records, without a machine.</p>
    {:else}
      <p class="muted">No workouts used this machine.</p>
    {/if}
    <button class="btn danger block" onclick={remove}>{moved ? `Move ${moved} to Unknown and delete` : 'Delete machine'}</button>
    <button class="btn ghost block" onclick={() => (confirmOpen = false)}>Cancel</button>
  </div>
</Sheet>

<style>
  .msetup { display: grid; gap: 12px; }
  .msetup p { margin: 0; }
  .mach { display: grid; gap: 10px; padding: 12px; border-radius: var(--r-md); background: var(--iron-0); }
  .top { display: flex; align-items: end; gap: 8px; }
  .grow { flex: 1; min-width: 0; }
  .add { display: flex; flex-wrap: wrap; gap: 8px; }
  .addname { flex: 1 1 10rem; min-width: 0; }
  .err { color: var(--ink-red); }
</style>
