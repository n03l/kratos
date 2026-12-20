# Machines, equipment weight lists and equipment icons — design

Status: approved 2026-12-20.

## Why

At GymOne (777 of 779 logged workouts) three things make logging and tracking wrong:

1. **Weight steps differ per machine and per piece of equipment.** Many cable stacks are 10 lb plates plus a
   2.3 kg add-on, so logged weights run 59 · 61.3 · 63.6 · 66 · 68.3 · 70.6 · 73. Other machines step by 5 kg.
   Dumbbells come in two sets (2–20 by 2, 2.5–40 by 2.5); another gym has only the 2.5 set. Bars differ too (an
   EZ bar weighs less than an Olympic bar). Today +/− use one step per gym for machines (`Gym.stackIncrement`;
   nobody sets the per-gym setup step), a hard-coded 2 kg for dumbbells and a single bar weight per gym
   (`incrementFor`, `logic/training.ts`), so most sets are typed by hand.
2. **The same exercise is done on different machines** when the gym is busy, and the same kg is a different load
   on each (different plates and pulleys). Example, Curl (behind-the-back cable): months at 10.2–14.7 kg, then
   27.5 kg on the other machine. Suggestions, records, charts and the workout summary mix the two, so a switch
   reads as a huge record or a collapse, and the next suggestion is wrong.
3. **Equipment is repeated as text** in names ("Curl (dumbbell, incline)"). Wanted: an icon, no unnecessary text.

Success: at GymOne every set can be logged with +/− only, and switching machine never produces a fake record or a
bad suggestion.

## Goals

- Every exercise's +/− moves through a **list of weights that can actually be loaded**, built from the equipment:
  - **bar** (Olympic, EZ, curl bar): bar weight, then bar + pairs of the gym's plates;
  - **set** (dumbbells, kettlebells, balls, bags, fixed bars): the weights that exist;
  - **machine** (per exercise): an editable list, learned from history and from what is typed.
- Machine/cable exercises can have several **machines** per gym, each a separate track (history, suggestions,
  records, charts). Pick the machine on the exercise card when starting the exercise (default: last used for that
  exercise at that gym); fix it afterwards on a saved workout.
- Free-weight exercises pick a **bar or set** of the gym (default: first of the matching type; the choice is
  remembered per exercise and gym). Changing bar or set does **not** split history: kg on any bar is the same load.
- Equipment shown as an **icon**; the equipment word is dropped from the displayed name.

## Non-goals

- Classifying old workouts into machines: old history stays on **Unknown** (no machine). Maybe later.
- Converting loads between machines, combined progression across machines.
- Gym-wide machine stations shared by several exercises (a machine belongs to one exercise at one gym).
- Renaming stored exercise names (names stay unique; imports keep matching by name).
- New equipment types (kettlebell, ball, bag): they use "other" with a set for now.
- Bodyweight added-weight lists.

## Anti-goals

- Existing backups or IndexedDB data becoming unreadable, or data the app writes but can't load.
- Extra taps on the gym floor for exercises with one machine or one bar.
- Records or suggestions silently combining machines.

## Approaches considered

- **A. Machines inside the per-gym setup (chosen).** `GymSetup` (already per exercise and gym) gains machines;
  each exercise in a workout gets an optional `machineId`.
- B. Each machine as its own exercise. Routines would fix the machine in advance, switching means swapping
  exercises, the exercise list fills with copies. Rejected.
- C. Machine per set. Switching mid-exercise doesn't happen; complicates suggestions and records. Rejected.
- Equipment: gym-level bars and sets (shared by exercises) vs a bar per exercise (re-typing "EZ bar 10 kg" under
  every curl) vs everything as gym-wide stations (rejected as too complex). Gym-level bars and sets chosen.
- Steps come from **lists of valid weights**, not computed grids, because logged labels (66, 68.3) sit on no
  exact grid. Bars are the exception: bar + plate pairs is a true grid.

## Data model (snapshot 7)

```ts
/** Free-weight equipment at a gym ("Equipment" in the UI). */
interface Kit {
  id: string;               // unique within the gym
  name: string;             // "Barbell", "EZ bar", "Dumbbells"; 1–40 chars, unique within the gym
  equipment: 'barbell' | 'dumbbell' | 'other';   // exercises of this equipment can use it
  bar?: number;             // loaded with the gym's plates: the bar's weight (0–100)
  weights: number[];        // fixed weights when `bar` is absent; ascending, unique
}
interface Machine {
  id: string;               // unique within its setup
  name: string;             // 1–40 chars, unique within its setup (case-insensitive)
  note?: string;            // ≤ 200
  weights: number[];        // ascending, unique, each ≥ 0 (0 = no plates) and ≤ 2000
}
interface Gym { /* bar removed */ kits: Kit[] }
interface GymSetup { /* note, increment kept */ kitId?: string; machines?: Machine[] }
interface SessionExercise { machineId?: string }   // missing = Unknown
```

- Loading a snapshot ≤ 6: each gym's `bar` becomes one kit `{ id: 'barbell', name: 'Barbell',
  equipment: 'barbell', bar }`. No dumbbell set: dumbbells keep today's 2 kg step until one is added.
- Normalise, don't reject: weight lists sorted, deduplicated, non-numbers and out-of-range values dropped,
  truncated to the limit; duplicate kit/machine ids get fresh ones; duplicate names get " 2", " 3"…; a `kitId`
  that doesn't resolve to a kit of the gym with the exercise's equipment, and a `machineId` that doesn't resolve
  to a machine of the setup for (exercise, session gym), are removed.
- `LIMITS`: kits per gym 20, machines per setup 12, weights per list 300. Every write path clamps to them.

## Weights (`logic/weights.ts`)

A **ladder** is either a list of weights or a grid (`from`, `step`):

- machine/cable exercise with a machine selected whose list is non-empty → that list;
- barbell/dumbbell/other exercise with a kit: `bar` set → grid from the bar weight, step 2 × smallest plate; else
  a non-empty `weights` → that list;
- anything else → today's behaviour: grid from 0 with `incrementFor` (setup step / gym step / 2 kg dumbbells /
  2.5 kg bodyweight / 2 × smallest plate for barbells).

Stepping: on a list, + goes to the smallest value above, − to the largest below; past the top + adds the last
gap (one value: the fallback step); below the bottom − subtracts the first gap, never below 0. On a grid, values
land on `from + k·step`, never below `from`. Suggestions (increment 0 = one step up the ladder; an explicit
increment = top + increment snapped up), warm-ups (snapped down, a bar's floor is the bar weight) and drop sets
(snapped strictly below) use the ladder. The plate strip uses the selected bar's weight.

GymOne dumbbells as a set: 2, 2.5, 4, 5, 6, 7.5, 8, 10, 12, 12.5 … 20, 22.5 … 40 (the union, chosen over
staying within one rack).

**Learning machine lists:** "Fill from history" offers weights of done sets logged on that machine (or on Unknown
when the machine has none) in at least 2 workouts. Ticking a set on a machine with a weight not in its list adds
it (within the limit). Not for kits and not for Unknown.

## Machines in history, suggestions, records

- History, suggestions, planned sets, records, charts and the workout summary for gym-specific exercises are per
  gym **and machine**; Unknown is its own track. A machine with no history yet borrows the Unknown history for
  suggestions and planned sets.
- `sessionRecords` groups a workout's sets by exercise and machine. Record text names the machine when there is
  one.
- Default machine when an exercise enters a workout: the machine of the newest history entry for that exercise at
  that gym (Unknown if none or if that machine no longer exists). Nothing extra stored.
- Machines follow the exercise's existing **gym-specific** flag (not its equipment). Turning the flag off hides
  machines and ignores `machineId`s without deleting them.
- **Changing gym** (in a workout or on a saved workout): exercises with no ticked sets get the new gym's default
  machine; exercises with ticked sets go to Unknown, and the confirm says so.

## Screens

- **Icons** for barbell, dumbbell, machine, cable, bodyweight, other, in the style of `Icon.svelte`.
- **`shortName(ex)`** removes the equipment word from the bracketed part and drops empty brackets: "Curl
  (dumbbell, incline)" → "Curl (incline)", "Row (seated cable)" → "Row (seated)", "Squat (hack machine)" →
  "Squat (hack)", "Curl (dumbbell)" → "Curl". EZ-bar and other words stay. Short name + icon wherever exercises
  are shown on screen; the full name in the Name field and in text-only places (media notification, rest timer
  label, aria labels, chart legends, native selects), because short names repeat. Search matches the full name
  and the equipment.
- **Workout card:** a line under the name, `⚙ Cable 2 ▾ · Seat 4, pin 7` for machine/cable exercises (“Machine ▾”
  on Unknown), `EZ bar 10 kg ▾` for free weights when the gym has more than one kit for that equipment. Tap → sheet
  with machines (last used marked), Unknown and "+ Add machine [name]"; or the gym's kits of that equipment.
  Machine switch only while no set of that exercise is ticked; it re-plans the unticked sets. Kit switch any time
  (it only changes the ladder) and is remembered for the exercise at that gym.
- **Exercise page → Setup:** per gym, the setup note, the kit picker (free weights) or the machines (name, note,
  weights editor, delete; "Add machine"). Weights editor: chips with remove, add field, "Add range"
  (from/to/step), "Fill from history" for machines. Deleting a machine moves its workouts to Unknown after a
  confirm stating how many. **History/Charts/Records:** a machine filter (All / each / Unknown) when one gym is
  selected and it has machines for the exercise; it opens on the last used machine. "All gyms" keeps today's
  colouring by gym and hides the machine filter.
- **Gym edit:** "Equipment" section replacing the bar weight field: add/edit/delete bars (name, equipment, weight)
  and sets (name, equipment, weights editor with "Add range"). Plates stay on the gym.
- **Saved workout edit:** a machine picker per gym-specific exercise.

## Import, export, sync

- `planMerge`: an imported gym that matches an existing one keeps the existing kits; a new gym brings its kits.
  Setups match by gym + exercise; an existing setup gains machines it lacks (matched by normalised name, weights
  merged as a union within limits), kit links are mapped by kit name. Imported sessions' `machineId`s follow the
  machine mapping.
- `tools/fitnotes_to_kratos.py` writes snapshot 7 gyms (`kits` instead of `bar`) and no machines.

## Calls made without asking

1. Setup note and step stay, for Unknown and exercises with no machines.
2. Auto-add typed weights only to machine lists.
3. Past the ends of a list, repeat the last/first gap.
4. Default machine derived from history; kit choice stored on the setup.
5. Machines follow the gym-specific flag.
6. Gym change: unticked → new default machine, ticked → Unknown with a confirm.
7. Text-only places use the full name.
8. Machine filter only with one gym selected; opens on the last used machine.
9. Kit line hidden when the gym has only one kit for that equipment (no extra taps).
