<script lang="ts">
  import NumberField from './NumberField.svelte';
  import Icon from './Icon.svelte';
  import { LIMITS } from '../repo/validate';
  import { cleanWeights, rangeWeights, MAX_KG } from '../logic/weights';
  import { formatWeight } from '../logic/training';

  /**
   * The weights a machine or set of dumbbells can be set to: chips to remove, a field to add one, a range, and
   * (when `learn` is given) the weights found in past workouts, shown first so the user can confirm them.
   */
  let {
    weights, onchange, learn, empty = 'No weights yet.',
  }: { weights: number[]; onchange: (w: number[]) => void; learn?: () => number[]; /** Text for an empty list. */ empty?: string } = $props();

  const full = $derived(weights.length >= LIMITS.weights);
  // Remounting the fields empties them after an add.
  let fieldKey = $state(0);
  let rangeOpen = $state(false);
  let from = $state(5);
  let to = $state(50);
  let step = $state(5);
  let found = $state<number[] | null>(null);
  let notice = $state('');

  const merge = (extra: number[]) => cleanWeights([...weights, ...extra], LIMITS.weights);

  function add(w: number) {
    notice = '';
    if (w <= 0) return;
    if (weights.length >= LIMITS.weights) {
      notice = `A list holds up to ${LIMITS.weights} weights.`;
    } else onchange(merge([w]));
    fieldKey++;
  }

  function addRange() {
    const made = rangeWeights(from, to, step, LIMITS.weights);
    const next = merge(made);
    notice = !made.length ? 'Check the range: it needs a step above 0 and “to” at or above “from”.'
      : next.length === weights.length ? 'Those weights are already in the list.'
      : made.length >= LIMITS.weights || next.length >= LIMITS.weights ? `A list holds up to ${LIMITS.weights} weights; the rest were left out.` : '';
    if (next.length !== weights.length) onchange(next);
    rangeOpen = false;
  }

  const fresh = $derived(found?.filter((w) => !weights.includes(w)) ?? []);

  function confirmFound() {
    onchange(merge(found ?? []));
    found = null;
  }

  const kg = (w: number) => `${formatWeight(w)} kg`;
</script>

<div class="wed">
  {#if weights.length}
    <ul class="chips" aria-label="Weights">
      {#each weights as w (w)}
        <li>
          <button type="button" class="wchip num" aria-label="Remove {kg(w)}" onclick={() => { notice = ''; onchange(weights.filter((x) => x !== w)); }}>
            {formatWeight(w)}<Icon name="close" size={14} />
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="muted small">{empty}</p>
  {/if}

  {#if !full}
    {#key fieldKey}
      <NumberField label="Add a weight (kg)" value={0} placeholder="e.g. 12.5" min={0} max={MAX_KG} step={0.5} integer={false} onvalue={add} />
    {/key}
  {/if}

  <div class="acts">
    <button type="button" class="btn sm" aria-expanded={rangeOpen} onclick={() => (rangeOpen = !rangeOpen)}>Add range</button>
    {#if learn}
      <button type="button" class="btn sm" onclick={() => { notice = ''; found = learn(); }}>Fill from history</button>
    {/if}
  </div>

  {#if rangeOpen}
    <div class="rangebox">
      <NumberField label="From (kg)" value={from} min={0} max={MAX_KG} step={0.5} integer={false} onvalue={(v) => (from = v)} />
      <NumberField label="To (kg)" value={to} min={0} max={MAX_KG} step={0.5} integer={false} onvalue={(v) => (to = v)} />
      <NumberField label="Step (kg)" value={step} min={0} max={MAX_KG} step={0.5} integer={false} onvalue={(v) => (step = v)} />
      <button type="button" class="btn primary rangego" onclick={addRange}>Add</button>
    </div>
  {/if}

  {#if found}
    <div class="found" role="status">
      {#if !found.length}
        <p>Nothing to add yet. A weight needs to show up in at least two workouts.</p>
        <button type="button" class="btn sm" onclick={() => (found = null)}>OK</button>
      {:else if !fresh.length}
        <p>The weights from your workouts are already in the list.</p>
        <button type="button" class="btn sm" onclick={() => (found = null)}>OK</button>
      {:else}
        <p>Found in at least two workouts: <span class="num">{fresh.map(formatWeight).join(', ')}</span> kg. Add {fresh.length === 1 ? 'it' : 'them'}?</p>
        <div class="acts">
          <button type="button" class="btn sm primary" onclick={confirmFound}>Add {fresh.length} {fresh.length === 1 ? 'weight' : 'weights'}</button>
          <button type="button" class="btn sm" onclick={() => (found = null)}>Cancel</button>
        </div>
      {/if}
    </div>
  {/if}

  {#if notice}<p class="small note" role="status">{notice}</p>{/if}
</div>

<style>
  .wed { display: grid; gap: 10px; }
  .wed p { margin: 0; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .wchip {
    display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 10px 0 12px;
    border: 1px solid var(--line); border-radius: 999px; background: var(--iron-0); color: var(--chalk);
    font-size: 0.9375rem; font-weight: 500;
  }
  .wchip :global(svg) { color: var(--chalk-faint); }
  .wchip:hover :global(svg) { color: var(--chalk); }
  .acts { display: flex; flex-wrap: wrap; gap: 8px; }
  .rangebox { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; align-items: end; }
  .rangego { grid-column: 1 / -1; }
  .found { display: grid; gap: 8px; padding: 12px; border-radius: var(--r-md); background: var(--iron-0); }
  .note { color: var(--chalk-dim); }
</style>
