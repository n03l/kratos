import type { LoggedSet, Session } from '../model';
import { amount, formatWeight, type HistoryEntry } from './training';
import { seconds } from '../format';

export interface VersusLast {
  change: 'up' | 'same' | 'down';
  /** "+2.5 kg", "+3 reps", "+10 s"; empty when the same. */
  text: string;
}

/** Working sets as progression counts them: done, not warmups or drops. */
const main = (sets: LoggedSet[]) => sets.filter((s) => s.done && (s.type === 'working' || s.type === 'myo'));

/**
 * How an exercise went against the previous time, the way double progression reads it: a heavier top weight is
 * up; at the same top weight, more reps (or seconds) in total across the sets at that weight is up.
 * Null when either workout has no working sets.
 */
export function versusLast(now: LoggedSet[], before: LoggedSet[] | undefined): VersusLast | null {
  const a = main(now);
  const b = main(before ?? []);
  if (!a.length || !b.length) return null;
  let topA = 0;
  let topB = 0;
  for (const s of a) topA = Math.max(topA, s.weight);
  for (const s of b) topB = Math.max(topB, s.weight);
  if (topA !== topB) {
    const d = topA - topB;
    return { change: d > 0 ? 'up' : 'down', text: `${d > 0 ? '+' : '−'}${formatWeight(Math.abs(d))} kg` };
  }
  const timed = a.every((s) => s.reps === 0 && s.durationSec !== undefined);
  let sumA = 0;
  let sumB = 0;
  for (const s of a) if (s.weight === topA) sumA += amount(s);
  for (const s of b) if (s.weight === topB) sumB += amount(s);
  const d = sumA - sumB;
  if (d === 0) return { change: 'same', text: '' };
  const size = timed ? seconds(Math.abs(d)) : `${Math.abs(d)} ${Math.abs(d) === 1 ? 'rep' : 'reps'}`;
  return { change: d > 0 ? 'up' : 'down', text: `${d > 0 ? '+' : '−'}${size}` };
}

/**
 * The sets from the workout before `session` that logged working sets for this exercise; `history` is newest
 * first (see exerciseHistory), and may include `session` itself.
 */
export function previousEntry(history: HistoryEntry[], session: Pick<Session, 'id' | 'startedAt'>): LoggedSet[] | undefined {
  for (const h of history) {
    if (h.session.id === session.id || h.session.startedAt >= session.startedAt) continue;
    if (main(h.entry.sets).length) return h.entry.sets;
  }
  return undefined;
}
