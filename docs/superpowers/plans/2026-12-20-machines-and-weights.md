# Machines, equipment weight lists and equipment icons — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** +/− move through the weights a gym's equipment can actually load, machine/cable exercises keep a
separate track per machine, and equipment shows as an icon instead of text.

**Architecture:** A pure `logic/weights.ts` turns equipment into a *ladder* (a weight list or a grid) that the set
rows, suggestions, warm-ups and drops use. Gyms gain `kits` (bars and sets, replacing `Gym.bar`); per-gym setups
gain `machines` and a `kitId`; workout items gain `machineId`. History, records and comparisons filter by machine.
Snapshot version 7, with `validate.ts` normalising old and odd data.

**Tech Stack:** Svelte 5 (runes), TypeScript, Vite, Vitest, Playwright for Python (headless, `~/.venv/bin/python`).

**Spec:** `docs/superpowers/specs/2026-12-20-machines-and-weights-design.md`

## Global Constraints

- Read `AGENTS.md` first; its conventions apply (store-only mutation, no `bind:value` on stored data, `NumberField`,
  `clampNumber`/`cleanText`, `Object.hasOwn`, no `{@html}`, tokens not colours, ≥ 44 px main controls).
- `SNAPSHOT_VERSION = 7`. Snapshots 1–6 must load; `validate.ts` normalises rather than rejects new fields.
- New `LIMITS`: `kits: 20` (per gym), `machines: 12` (per setup), `weights: 300` (per list). Every write path
  clamps to them; `saveNow` must still refuse unloadable data.
- Kit/machine names: `cleanText`, 1–40 chars, unique within their parent (case-insensitive, via `sameName`).
  Machine/kit notes ≤ 200.
- Weights: > 0 (kit `bar` may be 0) and ≤ `MAX_KG` (2000), rounded to 2 decimals, ascending, unique.
- Old gym `bar` becomes kit `{ id: 'barbell', name: 'Barbell', equipment: 'barbell', bar, weights: [] }`.
- Machines apply only when `ex.gymSpecific`; kits only for equipment `barbell` | `dumbbell` | `other`.
- Text-only places (media notification, rest label, `aria-label`, chart legends, `<select>`) use the full name;
  visual places use `shortName(ex)` + equipment icon.
- Before each commit: `npm run check` (0 errors, 0 warnings), `npm test`. Before the last task ends: `npm run build`.

## Review Focus

- An exercise added twice to one workout on two different machines: records and summary must treat them as two
  tracks, keys on screen stay unique (Task 4, Task 7 tests).
- Deleting a machine while the workout in progress uses it: the draft must still load (item goes to Unknown)
  (Task 5 test).
- A machine list with one weight, or a value typed between/below/above list values: +/− never stall or go negative
  (Task 1 tests).
- Importing a backup whose setup references a machine name that already exists locally with a different id:
  sessions follow the local machine (Task 6 test).
- Hostile stored data: 10 000-entry weight list, `NaN`/string weights, `__proto__` kit, dangling `kitId` and
  `machineId`: loads, normalised (Task 2 tests).

---

### Task 1: Ladders (pure)

**Files:**
- Create: `src/lib/logic/weights.ts`
- Test: `src/lib/logic/weights.test.ts`

**Interfaces:**
- Produces:
  - `type Ladder = { kind: 'list'; weights: number[] } | { kind: 'grid'; from: number; step: number }`
  - `stepWeight(value: number, ladder: Ladder, dir: 1 | -1, fallbackStep = 0): number`
  - `snapWeight(value: number, ladder: Ladder, mode: 'down' | 'up' | 'below'): number` — `below` = largest
    ladder value strictly below `value` (≥ 0)
  - `cleanWeights(raw: readonly unknown[], limit: number): number[]` — numbers only, `> 0`, `≤ MAX_KG`, rounded
    to 2 dp, sorted, unique, first `limit` kept
  - `rangeWeights(from: number, to: number, step: number, limit: number): number[]`
  - `addWeight(list: number[], w: number, limit: number): number[]` — returns a new list; unchanged when full or
    already present

- [ ] **Step 1: Write failing tests** (`weights.test.ts`)

```ts
const db = { kind: 'list', weights: cleanWeights([...rangeWeights(2, 20, 2, 300), ...rangeWeights(2.5, 40, 2.5, 300)], 300) } as const;
expect(stepWeight(10, db, 1)).toBe(12); expect(stepWeight(12, db, 1)).toBe(12.5);
expect(stepWeight(20, db, 1)).toBe(22.5); expect(stepWeight(12.5, db, -1)).toBe(12);
expect(stepWeight(11, db, 1)).toBe(12); expect(stepWeight(11, db, -1)).toBe(10);       // off-list value
expect(stepWeight(40, db, 1)).toBe(42.5); expect(stepWeight(2, db, -1)).toBe(1.5);    // past the ends: repeat gap
expect(stepWeight(0.3, { kind: 'list', weights: [2, 4] }, -1)).toBe(0);              // never below 0
expect(stepWeight(59, { kind: 'list', weights: [59] }, 1, 2.5)).toBe(61.5);          // one value: fallback step past the end
const bar = { kind: 'grid', from: 10, step: 2.5 } as const;
expect(stepWeight(10, bar, 1)).toBe(12.5); expect(stepWeight(10, bar, -1)).toBe(10); expect(stepWeight(11, bar, 1)).toBe(12.5);
expect(stepWeight(61, { kind: 'grid', from: 0, step: 2.5 }, 1)).toBe(62.5);         // today's stepValue behaviour
expect(snapWeight(13, db, 'down')).toBe(12.5); expect(snapWeight(13, db, 'up')).toBe(14); expect(snapWeight(12.5, db, 'below')).toBe(12);
expect(cleanWeights([5, '7', NaN, -1, 2001, 5, 2.555, 3], 300)).toEqual([2.56, 3, 5]);
expect(cleanWeights(Array.from({ length: 10_000 }, (_, i) => i + 1), 300)).toHaveLength(300);
expect(addWeight([5, 10], 7.5, 300)).toEqual([5, 7.5, 10]); expect(addWeight([5], 5, 300)).toEqual([5]);
```

- [ ] **Step 2: Run `npx vitest run src/lib/logic/weights.test.ts`** — expect FAIL (module missing).
- [ ] **Step 3: Implement** with loops only (no `Math.max(...list)`); lists may be assumed clean (sorted, unique).
  Signature `stepWeight(value, ladder, dir, fallbackStep = 0)`: the fallback replaces the missing gap of a
  one-value list (with 0 the value stays put). Results rounded to 2 dp.
- [ ] **Step 4: Run the tests** — PASS.
- [ ] **Step 5: Commit** `git commit -m "Add weight ladders for equipment steps"`

### Task 2: Data model, snapshot 7, validation

**Files:**
- Modify: `src/lib/model.ts`, `src/lib/repo/validate.ts`, `src/lib/repo/starter.ts`, `src/lib/repo/mock.ts`,
  `src/routes/More.svelte` (new-gym literal, gym summary line), `src/lib/store.svelte.ts` (`saveGym`),
  `src/lib/components/PlateStrip.svelte`, `src/lib/logic/training.ts` (`warmupSets` bar),
  `src/routes/GymEdit.svelte` (remove the bar field; Task 10 adds the editor), `tools/fitnotes_to_kratos.py`
- Modify: `src/lib/logic/weights.ts`
- Test: `src/lib/repo/validate.test.ts`, `src/lib/logic/weights.test.ts`

**Interfaces:**
- Consumes: Task 1 (`cleanWeights`, `Ladder`).
- Produces (model): `Kit`, `KitEquipment = 'barbell' | 'dumbbell' | 'other'`, `Machine`, `Gym.kits: Kit[]` (no
  `bar`), `GymSetup.kitId?: string`, `GymSetup.machines?: Machine[]`, `SessionExercise.machineId?: string`,
  `SNAPSHOT_VERSION = 7`, `LIMITS.kits/machines/weights`.
- Produces (weights.ts):
  - `kitsFor(ex: Exercise, gym: Gym): Kit[]` — kits whose `equipment === ex.equipment`
  - `kitFor(ex: Exercise, gym: Gym, setup?: GymSetup): Kit | undefined` — `setup.kitId` if it resolves, else first
    of `kitsFor`
  - `machineOf(setup: GymSetup | undefined, machineId: string | undefined): Machine | undefined`
  - `ladderFor(ex: Exercise, gym: Gym, setup?: GymSetup, machineId?: string): Ladder` — rules in the spec
    ("Weights"); fallback grid `{ from: 0, step: incrementFor(ex, gym, setup) }`
  - `barWeight(ex: Exercise, gym: Gym, setup?: GymSetup): number` — `kitFor(...).bar ?? 20`
- `PlateStrip` gets a `bar: number` prop instead of reading `gym.bar`; `warmupSets(ex, gym, working, step, bar)`
  takes the bar weight (Task 3 switches it to ladders).

- [ ] **Step 1: Failing validation tests** (`validate.test.ts`):
  - a v6 backup with `gyms[0].bar = 15` loads with `kits` `[{ id: 'barbell', name: 'Barbell', equipment: 'barbell', bar: 15, weights: [] }]` and `version` 7;
  - hostile fixture loads and normalises: kit with `weights: [5, 'x', NaN, 5, -2]` → `[5]`; 10 000 weights → 300;
    two kits with the same id → second gets a fresh id; two kits named "EZ bar" → second "EZ bar 2"; a kit
    `{ "__proto__": {...}, ... }` key is not copied; machine duplicates handled the same way; `setup.kitId` pointing
    to a missing kit or a kit of other equipment → removed; session item `machineId` not in the setup for
    (exercise, session gym) → removed; draft (`parseDraft`) with a dangling `machineId` → loads without it;
  - produce → save → reload at the limits: 20 kits × 300 weights, 12 machines × 300 weights round-trips through
    `parseBackup(JSON.stringify(snap))` unchanged.
- [ ] **Step 2: Failing `ladderFor` tests** (`weights.test.ts`) with small fixtures: barbell exercise + kit
  `bar: 10`, plates `[20, 10, 5, 2.5, 1.25]` → `{grid, from: 10, step: 2.5}`; dumbbell + kit with weights → list;
  dumbbell, no kit → `{grid, 0, 2}`; cable `gymSpecific` with machine `weights: [59, 61.3]` selected → that list;
  machine selected with empty list → `{grid, 0, setup.increment ?? gym.stackIncrement}`; `setup.kitId` of a
  missing kit → first matching kit.
- [ ] **Step 3: Run `npm test`** — the new tests FAIL.
- [ ] **Step 4: Implement.** In `validate.ts`: kit/machine readers rebuild objects from known fields (`get`),
  weights via `cleanWeights(arr-like, LIMITS.weights)` reading the raw array leniently (not `arr`, which throws
  above its max); run id/name de-duplication and the `kitId`/`machineId` resolution as a normalising pass after
  `checkRefs` (never `fail`). `parseSession` (and so `parseDraft`) drops an unresolvable `machineId` against
  `snap.setups`. Migration lives in the gym reader: no `kits` → build the Barbell kit from `bar` (default 20).
  Update every gym literal (`starter.ts`, `mock.ts`, `More.svelte`, python tool: `"kits": [{...Barbell 20}]`,
  `"version": 7`).
- [ ] **Step 5: Run `npm run check && npm test`** — PASS, 0 warnings.
- [ ] **Step 6: Commit** `git commit -m "Snapshot 7: gym equipment, machines per setup"`

### Task 3: Use ladders for stepping, suggestions, warm-ups and drops

**Files:**
- Modify: `src/lib/logic/training.ts` (`suggestNext`, `warmupSets`, `dropWeight`), `src/lib/store.svelte.ts`
  (`stepFor` → `ladderOf`, `plannedSets`, `dropFrom`, `suggestionFor`), `src/lib/components/SetRow.svelte`,
  `src/lib/components/ExerciseCard.svelte`, `src/lib/components/SetEditor.svelte`, `src/lib/repo/mock.ts`
- Test: `src/lib/logic/training.test.ts`

**Interfaces:**
- Consumes: `Ladder`, `stepWeight`, `snapWeight`, `ladderFor`, `barWeight`.
- Produces:
  - `suggestNext(plan, last, ladder: Ladder, fallbackStep: number): Suggestion | null` — increase = increment 0 ?
    `stepWeight(top, ladder, 1, fallbackStep)` : `snapWeight(top + increment, ladder, 'up')` (if that is ≤ top,
    use the next step)
  - `warmupSets(ex, working, ladder: Ladder, bar: number): WarmupStep[]` — weights `snapWeight(…, 'down')`; floor
    is `bar` for barbells, else the ladder's lowest value / one step
  - `dropWeight(from, pct, ladder: Ladder): number` — `snapWeight(from × (1 − pct/100), ladder, 'down')`, and if
    not below `from`, `snapWeight(from, ladder, 'below')`
  - store: `ladderOf(ex: Exercise, g: Gym, machineId?: string): Ladder`, `barOf(ex, g): number`
  - `SetRow` prop `ladder: Ladder` (+ `fallbackStep`) replaces `step`; aria labels name the target:
    "{name}: 12.5 kg" for − and + .

- [ ] **Step 1: Update/extend tests**: existing `suggestNext`/`warmupSets`/`dropWeight` tests pass grids
  equivalent to today (`{grid, 0, step}`) and must keep their expected values; new: dumbbell list after 10 × 12
  at the top of the range suggests 12, after 12 → 12.5; explicit increment 5 on list → snapped up (10 + 5 → 15);
  drop from 12.5 at 20 % on the dumbbell list → 10; barbell warm-ups on bar 10 never go below 10.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**, removing `stepValue` uses in components (keep `stepValue` exported only if tests or
  other code still need it; otherwise delete it and its tests).
- [ ] **Step 4: `npm run check && npm test`** — PASS.
- [ ] **Step 5: Commit** `git commit -m "Step weights along the equipment ladder"`

### Task 4: Machine-aware history, records and comparison

**Files:**
- Modify: `src/lib/logic/training.ts` (`exerciseHistory`), `src/lib/logic/records.ts`, `src/lib/logic/compare.ts`
  (only if needed), `src/lib/store.svelte.ts` (`historyFor`, `lastSets`, `suggestionFor`), `src/routes/SessionView.svelte`
  (summary uses the item's machine), `src/routes/Progress.svelte` (record text)
- Test: `src/lib/logic/training.test.ts`, `src/lib/logic/records.test.ts`

**Interfaces:**
- Produces:
  - `type MachineFilter = undefined | null | string` (all / Unknown / id)
  - `exerciseHistory(sessions, ex, gymId: string | null, index?, machine?: MachineFilter): HistoryEntry[]` —
    filter applies only when `ex.gymSpecific` and `gymId !== null`; the entry's machine is `entry.machineId ?? null`
  - `Record.machineId?: string` (set for gym-specific exercises)
  - `sessionRecords` groups by `exerciseId` + `machineId`; `runningBest` cache key includes the machine
  - store: `historyFor(ex, gymId, allGyms = false, machine?: MachineFilter)`, `lastSets(ex, gymId, machineId?)` —
    with a machine id whose filtered history has no working sets, falls back to the Unknown history;
    `suggestionFor(plan, ex, gymId, machineId?)`
  - `recordText` unchanged; callers append ", {machine name}" when `machineId` resolves.

- [ ] **Step 1: Failing tests:** history filter (all / null / id); a session with the same exercise twice on
  machines A and B gives two records judged against their own machine's past; a switch from A (12.5 kg) to B
  (27.5 kg) is a record only against B's history (first time on B: no record, as today for a first workout);
  Unknown entries never count towards A's records.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: `npm run check && npm test`** — PASS.
- [ ] **Step 5: Commit** `git commit -m "Keep history and records per machine"`

### Task 5: Store functions for machines and kits

**Files:**
- Create: `src/lib/logic/machines.ts` (pure helpers), Test: `src/lib/logic/machines.test.ts`
- Modify: `src/lib/store.svelte.ts`

**Interfaces:**
- Produces (pure, tested):
  - `defaultMachineId(history: HistoryEntry[], setup?: GymSetup): string | undefined` — machine of the newest entry,
    if it still exists in `setup`
  - `uniqueName(name: string, taken: string[]): string` — "Cable", "Cable 2", …
  - `moveToUnknown(sessions: Session[], exerciseId: string, gymId: string, machineId: string): number` — clears
    matching `machineId`s, returns how many workouts changed
- Produces (store; all clamp to `LIMITS`, names via `cleanText`):
  - `addMachine(exerciseId, gymId, name): string | { error: string }` (returns id; creates the setup if needed)
  - `updateMachine(exerciseId, gymId, machineId, patch: { name?: string; note?: string; weights?: number[] }): string` (error text or '')
  - `deleteMachine(exerciseId, gymId, machineId): number` (workouts moved; also clears the active workout's items)
  - `machineUsage(exerciseId, gymId, machineId): number`
  - `setItemMachine(item: SessionExercise, machineId: string | undefined): boolean` — false when a set is ticked;
    otherwise sets it and re-plans unticked sets from that machine's history
  - `setExerciseKit(exerciseId, gymId, kitId): void`
  - `setSavedMachine(session, blockIndex, itemIndex, machineId: string | undefined): void` — validates the machine
    belongs to (exercise, session gym)
  - `machinesLostOnGymSwitch(gymId: string): number` — ticked items with a machine in the active workout
  - `switchGym` and `updateSessionDetails` (gym change): unticked items → `defaultMachineId` for the new gym,
    ticked → Unknown
  - `startWorkout`/`addExercise`/`addSavedExercise` set `machineId` from `defaultMachineId`
  - `toggleDone`: when a set becomes done on an item with a machine, `addWeight` its weight to that machine
  - `learnedWeights(exerciseId, gymId, machineId): number[]` — weights of done sets in ≥ 2 workouts on that machine,
    or on Unknown when the machine has no history (put the counting in `machines.ts` as
    `learnWeights(entries: HistoryEntry[]): number[]` and test it)

- [ ] **Step 1: Failing tests** for the pure helpers, including: `learnWeights` ignores a weight seen once and
  warmups count; `moveToUnknown` on 3 sessions returns 2 when 2 match; `defaultMachineId` returns undefined for a
  deleted machine.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** helpers and store functions.
- [ ] **Step 4:** `npm run check && npm test` — PASS. Draft check: in a scratch Vitest (or `validate.test.ts`), a
  draft whose item references a machine deleted from the setup loads with `machineId` removed.
- [ ] **Step 5: Commit** `git commit -m "Store functions for machines and gym equipment"`

### Task 6: Import merge

**Files:**
- Modify: `src/lib/logic/merge.ts`. Test: `src/lib/logic/merge.test.ts`

**Interfaces:** `planMerge` signature unchanged; `MergeSummary.machinesAdded: number` added (and listed in the
import summary text if that lists setups).

- [ ] **Step 1: Failing tests:** new gym brings its kits; matched gym keeps local kits; imported setup with kit
  "EZ bar" maps `kitId` to the local kit named "EZ bar" (dropped when none); existing setup gains a missing machine
  (fresh id) and merges weights of a same-name machine (union, ≤ 300); imported session's `machineId` follows the
  mapping to the local machine id; importing the same file twice adds nothing.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** (today's loop at `merge.ts:143` skips existing setups: extend
  it; build a `machineMap` keyed by `${gymId}\n${exerciseId}\n${srcMachineId}` before sessions are copied).
- [ ] **Step 4:** `npm run check && npm test` — PASS. **Step 5: Commit** `git commit -m "Merge machines and gym equipment on import"`

### Task 7: Equipment icons and short names

**Files:**
- Modify: `src/lib/components/Icon.svelte` (six icons: `barbell`, `dumbbell`, `machine`, `cable`, `bodyweight`,
  `other`), `src/lib/format.ts`, `src/lib/components/ExerciseTags.svelte`, and every screen that shows an exercise
  name visually (`grep -rn "ex.name\|\.name}" src/routes src/lib/components`: ExerciseCard, SessionView, History,
  Exercises, ExerciseDetail title, RoutineEdit, Routines, Today, Progress, pickers)
- Create: `src/lib/components/ExerciseName.svelte` (`{ ex: Exercise }` → icon + `shortName`, `aria-label` full name)
- Test: `src/lib/format.test.ts`

**Interfaces:**
- Produces: `shortName(ex: Pick<Exercise, 'name' | 'equipment'>): string`, `equipmentIcon(e: Equipment): IconName`,
  `matchesSearch(ex, q): boolean` (full name or equipment contains `q`, case-insensitive).

- [ ] **Step 1: Failing tests:** the spec's four examples; "Shrug (Smith machine)" → "Shrug (Smith)";
  "Curl (EZ-bar, preacher)" with barbell → unchanged; "Lat pulldown" → unchanged; "Curl (cable)" with equipment
  dumbbell → unchanged (only the exercise's own equipment word is removed); `matchesSearch(curlDumbbell, 'dumb')`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement**; keep full names in `media.ts`, rest label, `aria-label`s,
  chart legends, `<select>` options and the Setup Name field.
- [ ] **Step 4:** `npm run check && npm test`; screenshot the workout and exercises screens at 360 and 390 px wide
  (scratchpad, Playwright) and look at them: icons align, no clipping.
- [ ] **Step 5: Commit** `git commit -m "Show equipment as icons and shorten exercise names"`

### Task 8: Machine and equipment picker on the workout card

**Files:**
- Create: `src/lib/components/MachinePicker.svelte` (sheet content: machines, Unknown, add-machine form; or kits)
- Modify: `src/lib/components/ExerciseCard.svelte`, `src/routes/Workout.svelte` (gym switch confirm using
  `machinesLostOnGymSwitch`)

**Interfaces:** Consumes Task 5 store functions; `MachinePicker` props
`{ ex: Exercise; gymId: string; selected?: string; locked: boolean; onpick: (id: string | undefined) => void }`.

- [ ] **Step 1:** Build the line under the name: machine (gym-specific exercises): `⚙ {machine name | "Machine"} ▾ ·
  {machine note | setup note}`; free weights: `{kit name} ▾` only when `kitsFor(ex, g).length > 1`. Replace the
  existing note paragraph. Row ≥ 44 px tap target.
- [ ] **Step 2:** Sheet: radio list (last used marked "last used"), "Unknown — old workouts", add field + "Add
  machine" button (selects it). When `locked`: list disabled, text "Sets are logged. Change the machine on the
  saved workout."
- [ ] **Step 3:** Playwright (scratch script, sample data from Task 12 or a seeded IndexedDB): add a machine on
  the card, pick it, +/− walks its list after two ticks auto-add weights, switch is blocked after a tick, kit
  switch changes the plate strip. Fail on console/page errors. Screenshots 390×844 and 1280×800, read them.
- [ ] **Step 4:** `npm run check && npm test`. **Step 5: Commit** `git commit -m "Pick machine or equipment on the exercise card"`

### Task 9: Exercise page: machines setup, weights editor, filters

**Files:**
- Create: `src/lib/components/WeightsEditor.svelte`
  (`{ weights: number[]; onchange: (w: number[]) => void; learn?: () => number[] }`: chips with remove, add via
  `NumberField`, "Add range" from/to/step via `rangeWeights`, "Fill from history" showing `learn()` to confirm)
- Modify: `src/routes/ExerciseDetail.svelte`

- [ ] **Step 1:** Setup tab per gym: setup note; free weights → kit picker (`setExerciseKit`) when the gym has kits of
  that equipment; gym-specific → machines list (name, note, `WeightsEditor`, delete with confirm "Move N workouts
  to Unknown?"), "Add machine". Remove the per-gym step field only if no setup has `increment` (keep it, labelled
  "Step without a machine", otherwise).
- [ ] **Step 2:** History/Charts/Records: machine segmented filter (All / each / Unknown) shown when one gym is
  selected and the setup has machines; initial value = `defaultMachineId`; "All" colours series by machine;
  "All gyms" hides it and keeps colour by gym.
- [ ] **Step 3:** Playwright: create two machines, fill from history, delete one with workouts, filter records.
  Screenshots and console checks as in Task 8.
- [ ] **Step 4:** `npm run check && npm test`. **Step 5: Commit** `git commit -m "Set up machines and weights on the exercise page"`

### Task 10: Gym equipment editor

**Files:** Modify `src/routes/GymEdit.svelte`, `src/routes/More.svelte` (summary: "Barbell 20 kg, EZ bar 10 kg,
Dumbbells 2–40 kg"), `src/lib/store.svelte.ts` (`saveGym` cleans kits: names, `bar` 0–100, `cleanWeights`, ≤ 20 kits)

- [ ] **Step 1:** "Equipment" section after plates: list of kits; add bar (name, equipment barbell|other, weight via
  `NumberField`) or set (name, equipment dumbbell|barbell|other, `WeightsEditor`); delete (setups pointing to it fall
  back to the first matching kit).
- [ ] **Step 2:** Playwright: add "Dumbbells" with ranges 2–20/2 and 2.5–40/2.5, then on a dumbbell exercise +
  from 10 goes 12, 12.5. Screenshots/console checks.
- [ ] **Step 3:** `npm run check && npm test`. **Step 4: Commit** `git commit -m "Edit a gym's bars and weight sets"`

### Task 11: Machine on saved workouts

**Files:** Modify `src/routes/SessionView.svelte`

- [ ] **Step 1:** In edit mode, each gym-specific exercise shows the `MachinePicker` (never locked) calling
  `setSavedMachine`. Changing the workout's gym in edit mode confirms "N exercises will move to Unknown machine"
  when any has a machine.
- [ ] **Step 2:** Playwright: change the machine of a saved exercise; its records and summary comparison update.
- [ ] **Step 3:** `npm run check && npm test`. **Step 4: Commit** `git commit -m "Fix the machine on a saved workout"`

### Task 12: Sample data, docs, final checks

**Files:** `src/lib/repo/mock.ts`, `README.md`, `AGENTS.md`, `docs/screenshots/*`

- [ ] **Step 1:** Sample data: one gym with Barbell 20, EZ bar 10, Dumbbells (2–20/2 ∪ 2.5–40/2.5); one cable
  exercise with two machines and history on both plus some Unknown history.
- [ ] **Step 2:** README: machines, equipment and weight lists, icons, in plain language. AGENTS.md: data model
  (kits, machines, `machineId`, snapshot 7), `logic/weights.ts` rules, history/records keyed by machine,
  `shortName`/full-name rule, gym change rule.
- [ ] **Step 3:** `npm run check`, `npm test`, `npm run build`, then a full Playwright pass against
  `npm run preview` with sample data at 390×844 and 1280×800; replace README screenshots for changed screens.
- [ ] **Step 4:** Load the user's real data shape: copy `~/gdrive/Sport/Kratos data.json` to the scratchpad (never
  into the repo), run it through `parseBackup` in a scratch script and check it loads as version 7 with a Barbell
  kit on every gym.
- [ ] **Step 5: Commit** `git commit -m "Sample data and docs for machines and gym equipment"`
