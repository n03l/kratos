import type {
  Exercise, Gym, LoggedSet, PlannedExercise, Session, SessionExercise,
} from '../model';
import { newestFirst } from '../repo/validate';
import { MAX_KG, incrementFor, snapWeight, stepWeight, type Ladder } from './weights';

export { MAX_KG, incrementFor } from './weights';

/** Estimated one-rep max (Epley). Returns 0 for sets that say little about strength. */
export function e1rm(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  if (reps > 15) return 0;
  return weight * (1 + reps / 30);
}

export function roundTo(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

/** One step up or down from `value`, landing on the step grid (61 with a 2.5 step goes to 62.5 or 60); never below 0. */
export function stepValue(value: number, step: number, dir: 1 | -1): number {
  if (!(step > 0)) return Math.max(0, value);
  const n = value / step;
  const k = dir > 0 ? Math.floor(n + 1e-9) + 1 : Math.ceil(n - 1e-9) - 1;
  return Math.max(0, Math.round(k * step * 100) / 100);
}

/** The ladder value closest to `value` (a tie goes up), so 64 on a 2.5 grid is 65 rather than 62.5. */
function nearest(value: number, ladder: Ladder): number {
  const lo = snapWeight(value, ladder, 'down');
  const hi = snapWeight(value, ladder, 'up');
  return value - lo < hi - value ? lo : hi;
}

/** Weight for a drop set: `pct` percent lighter on the ladder, and always lighter than `from` (never below 0). */
export function dropWeight(from: number, pct: number, ladder: Ladder): number {
  if (from <= 0) return 0;
  const w = nearest(from * (1 - pct / 100), ladder);
  return w < from ? w : snapWeight(from, ladder, 'below');
}

export interface WarmupStep {
  weight: number;
  reps: number;
}

/**
 * Ramp-up sets towards the first working weight; `bar` is the weight of the bar barbell lifts start from (undefined
 * for fixed barbells).
 */
export function warmupSets(ex: Exercise, working: number, ladder: Ladder, bar: number | undefined): WarmupStep[] {
  if (working <= 0 || ex.equipment === 'bodyweight' || ex.measure === 'time') return [];
  const ramp: [number, number][] =
    ex.equipment === 'barbell'
      ? [[0.4, 8], [0.6, 5], [0.8, 3]]
      : [[0.5, 10], [0.75, 5]];
  // A loaded bar starts empty; fixed barbells (no bar) warm up along their list like dumbbells.
  const loaded = ex.equipment === 'barbell' && bar !== undefined;
  const out: WarmupStep[] = [];
  if (loaded && working > bar * 1.5) out.push({ weight: bar, reps: 10 });
  // Lightest weight worth a warmup: the bar, the lowest value on the ladder, or one step.
  const floor = loaded ? bar
    : ladder.kind === 'list' ? (ladder.weights[0] ?? 0)
    : ladder.from > 0 ? ladder.from : ladder.step;
  for (const [pct, reps] of ramp) {
    // A ladder that starts at the bar would round a too-light share up to it.
    if (working * pct < floor - 1e-9 && loaded) continue;
    const w = nearest(working * pct, ladder);
    const last = out.at(-1)?.weight ?? 0;
    if (w >= working || w <= last || w < floor) continue;
    out.push({ weight: w, reps });
  }
  return out;
}

export interface PlateLoad {
  perSide: number[];
  /** Weight that cannot be made with the gym's plates. */
  leftover: number;
}

/** Plates per side for a barbell weight, using the largest plates first. */
export function plateLoad(total: number, bar: number, plates: number[]): PlateLoad {
  let side = (total - bar) / 2;
  const perSide: number[] = [];
  if (!Number.isFinite(side)) return { perSide, leftover: 0 };
  if (side <= 0) return { perSide, leftover: Math.max(0, side * 2) };
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (side >= p - 1e-9) {
      perSide.push(p);
      side -= p;
    }
  }
  return { perSide, leftover: Math.round(side * 2 * 100) / 100 };
}

export interface HistoryEntry {
  session: Session;
  entry: SessionExercise;
}

/**
 * Every exercise's logged entries, newest first. Build it once per change to the workouts and look exercises up
 * in it: scanning every workout for each exercise is too slow with years of history.
 */
export function historyIndex(sessions: Session[]): Map<string, HistoryEntry[]> {
  const index = new Map<string, HistoryEntry[]>();
  for (const s of sessions) {
    for (const b of s.blocks) {
      for (const it of b.items) {
        if (!it.sets.some((x) => x.done)) continue;
        const list = index.get(it.exerciseId);
        if (list) list.push({ session: s, entry: it });
        else index.set(it.exerciseId, [{ session: s, entry: it }]);
      }
    }
  }
  for (const list of index.values()) list.sort((a, b) => newestFirst(a.session, b.session));
  return index;
}

/** Which machine's entries to keep: undefined = all, null = Unknown (none chosen), a string = that machine. */
export type MachineFilter = undefined | null | string;

/**
 * Sessions containing an exercise, newest first; restricted to one gym when `gymId` is given. For a gym-specific
 * exercise at a gym, `machine` narrows it to one machine (an entry without one counts as Unknown).
 */
export function exerciseHistory(
  sessions: Session[], ex: Exercise, gymId: string | null, index = historyIndex(sessions), machine?: MachineFilter,
): HistoryEntry[] {
  let list = index.get(ex.id) ?? [];
  if (gymId) list = list.filter((h) => h.session.gymId === gymId);
  if (ex.gymSpecific && gymId && machine !== undefined) list = list.filter((h) => (h.entry.machineId ?? null) === machine);
  return list;
}

export const workSets = (sets: LoggedSet[]) =>
  sets.filter((s) => s.done && (s.type === 'working' || s.type === 'myo' || s.type === 'drop'));

export function bestE1rm(sets: LoggedSet[]): number {
  return Math.max(0, ...workSets(sets).map((s) => e1rm(s.weight, s.reps)));
}

export function volume(sets: LoggedSet[]): number {
  return sets
    .filter((s) => s.done && s.type !== 'warmup')
    .reduce((sum, s) => sum + s.weight * s.reps, 0);
}

export interface Suggestion {
  weight: number;
  reps: number;
  /** Target hold time for timed exercises (reps is then 0). */
  sec?: number;
  reason: 'first' | 'increase' | 'more-reps' | 'repeat';
}

/** What a set achieved: seconds held for timed sets, reps otherwise. */
export const amount = (s: LoggedSet) => (s.durationSec !== undefined && s.reps === 0 ? s.durationSec : s.reps);

/**
 * Next target from the last session.
 * Double progression: add reps up to the top of the range on every set, then add weight and restart at the bottom.
 * Linear: add weight whenever every set reached the bottom of the range.
 */
export function suggestNext(
  plan: PlannedExercise, last: LoggedSet[] | undefined, ladder: Ladder, fallbackStep: number,
): Suggestion | null {
  const scheme = plan.scheme;
  const timed = scheme.kind === 'timed';
  const [min, max] = scheme.kind === 'straight' ? [scheme.repsMin, scheme.repsMax] : [scheme.secMin, scheme.secMax];
  // Timed holds go up 5 s at a time; reps one at a time.
  const step = timed ? 5 : 1;
  const make = (weight: number, n: number, reason: Suggestion['reason']): Suggestion =>
    timed ? { weight, reps: 0, sec: n, reason } : { weight, reps: n, reason };

  // Myo activation sets in workouts from before myo-reps were removed count as working sets.
  const main = (last ?? []).filter((s) => s.done && (s.type === 'working' || s.type === 'myo'));
  if (main.length === 0) return null;
  const top = Math.max(...main.map((s) => s.weight));
  const atTop = main.filter((s) => s.weight === top);
  const lowest = Math.min(...atTop.map(amount));
  const inc = plan.progression.kind === 'none' ? 0 : plan.progression.increment;
  // An explicit increment lands on the next loadable weight; none means one step up the ladder.
  let up = inc > 0 ? snapWeight(top + inc, ladder, 'up') : stepWeight(top, ladder, 1, fallbackStep);
  if (up <= top) up = stepWeight(top, ladder, 1, fallbackStep);
  up = Math.min(MAX_KG, up);

  switch (plan.progression.kind) {
    case 'double':
      if (lowest >= max) return make(up, min, 'increase');
      return make(top, Math.max(min, Math.min(max, lowest + step)), 'more-reps');
    case 'linear':
      if (lowest >= min) return make(up, min, 'increase');
      return make(top, min, 'repeat');
    default:
      return make(top, lowest, 'repeat');
  }
}

export function formatWeight(kg: number): string {
  return Number.isInteger(kg) ? String(kg) : kg.toFixed(kg * 4 === Math.round(kg * 4) ? 2 : 1).replace(/0$/, '');
}
