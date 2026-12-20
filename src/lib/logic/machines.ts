import type { GymSetup, Session } from '../model';
import type { HistoryEntry } from './training';
import { cleanWeights } from './weights';

/** The longest kit or machine name (see validate.ts). */
const NAME_MAX = 40;

/** `name`, or "name 2", "name 3"… when taken (compared ignoring case); never longer than 40 characters. */
export function uniqueName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((t) => t.toLowerCase()));
  let out = name;
  for (let n = 2; used.has(out.toLowerCase()); n++) {
    const suffix = ` ${n}`;
    out = `${name.slice(0, NAME_MAX - suffix.length).trimEnd()}${suffix}`;
  }
  return out;
}

/**
 * The machine to start an exercise on: the one of the newest history entry (newest first), if the setup still
 * has it. Unknown (undefined) otherwise.
 */
export function defaultMachineId(history: readonly HistoryEntry[], setup?: GymSetup): string | undefined {
  const id = history[0]?.entry.machineId;
  return id !== undefined && setup?.machines?.some((m) => m.id === id) ? id : undefined;
}

/**
 * Weights of done sets (warmups included) that appear in at least two workouts: one-off weights are more likely
 * a typo or a different machine than a step of the stack. Sorted, unique, the first `limit` kept.
 */
export function learnWeights(entries: readonly HistoryEntry[], limit = Infinity): number[] {
  const seen = new Map<number, number>();
  for (const { entry } of entries) {
    const here = new Set(entry.sets.filter((s) => s.done && s.weight > 0).map((s) => s.weight));
    for (const w of here) seen.set(w, (seen.get(w) ?? 0) + 1);
  }
  return cleanWeights([...seen].filter(([, n]) => n >= 2).map(([w]) => w), limit);
}

/** Visit each item of the exercise on the machine in workouts at the gym; returns the workouts that had one. */
function eachUse(
  sessions: readonly Session[], exerciseId: string, gymId: string, machineId: string, fn?: (item: { machineId?: string }) => void,
): number {
  let workouts = 0;
  for (const s of sessions) {
    if (s.gymId !== gymId) continue;
    let hit = false;
    for (const b of s.blocks) {
      for (const it of b.items) {
        if (it.exerciseId !== exerciseId || it.machineId !== machineId) continue;
        hit = true;
        fn?.(it);
      }
    }
    if (hit) workouts++;
  }
  return workouts;
}

/** How many workouts at the gym used the machine for the exercise. */
export const machineUse = (sessions: readonly Session[], exerciseId: string, gymId: string, machineId: string): number =>
  eachUse(sessions, exerciseId, gymId, machineId);

/** Clear the machine from those workouts (they become Unknown); returns how many workouts changed. */
export const moveToUnknown = (sessions: readonly Session[], exerciseId: string, gymId: string, machineId: string): number =>
  eachUse(sessions, exerciseId, gymId, machineId, (it) => { delete it.machineId; });
