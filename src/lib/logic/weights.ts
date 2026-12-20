import { MAX_KG } from './training';

/** The weights a piece of equipment can load: an explicit list (sorted, unique) or a grid `from + k * step`. */
export type Ladder = { kind: 'list'; weights: number[] } | { kind: 'grid'; from: number; step: number };

const EPS = 1e-9;
const r2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Next weight up (`dir` 1) or down (-1) on the ladder, from any value, even one off the ladder.
 * Past either end of a list the gap at that end repeats; a one-value list uses `fallbackStep`
 * (0 = stay put). A grid never steps below `from`. Never below 0.
 */
export function stepWeight(value: number, ladder: Ladder, dir: 1 | -1, fallbackStep = 0): number {
  if (ladder.kind === 'grid') return stepGrid(value, ladder, dir);
  const w = ladder.weights;
  if (w.length === 0) return Math.max(0, r2(value + dir * fallbackStep));
  if (dir > 0) {
    for (let i = 0; i < w.length; i++) if (w[i] > value + EPS) return w[i];
    const gap = w.length > 1 ? w[w.length - 1] - w[w.length - 2] : fallbackStep;
    return Math.max(0, r2(value + gap));
  }
  for (let i = w.length - 1; i >= 0; i--) if (w[i] < value - EPS) return w[i];
  const gap = w.length > 1 ? w[1] - w[0] : fallbackStep;
  return Math.max(0, r2(Math.min(value, w[0]) - gap));
}

function stepGrid(value: number, g: { from: number; step: number }, dir: 1 | -1): number {
  if (!(g.step > 0)) return Math.max(0, r2(value));
  const n = (value - g.from) / g.step;
  const k = dir > 0 ? Math.floor(n + EPS) + 1 : Math.ceil(n - EPS) - 1;
  return Math.max(0, r2(g.from + Math.max(0, k) * g.step));
}

/**
 * Nearest ladder value in one direction.
 * - `down`: largest value ≤ `value`; on a list with none, 0. On a grid never below `from`.
 * - `up`: smallest value ≥ `value`; above the top of a list, one `stepWeight` up. On a grid never below `from`.
 * - `below`: largest value strictly under `value`, or 0 when there is none (on a grid `from` counts only
 *   when it is under `value`).
 */
export function snapWeight(value: number, ladder: Ladder, mode: 'down' | 'up' | 'below'): number {
  if (ladder.kind === 'grid') return snapGrid(value, ladder, mode);
  const w = ladder.weights;
  if (w.length === 0) return Math.max(0, r2(value));
  if (mode === 'up') {
    for (let i = 0; i < w.length; i++) if (w[i] >= value - EPS) return w[i];
    return stepWeight(value, ladder, 1);
  }
  const limit = mode === 'down' ? value + EPS : value - EPS;
  for (let i = w.length - 1; i >= 0; i--) if (mode === 'down' ? w[i] <= limit : w[i] < limit) return w[i];
  return 0;
}

function snapGrid(value: number, g: { from: number; step: number }, mode: 'down' | 'up' | 'below'): number {
  if (!(g.step > 0)) return Math.max(0, r2(value));
  const n = (value - g.from) / g.step;
  if (mode === 'below') {
    const k = Math.ceil(n - EPS) - 1;
    return k < 0 ? 0 : r2(g.from + k * g.step);
  }
  const k = mode === 'down' ? Math.floor(n + EPS) : Math.ceil(n - EPS);
  return r2(g.from + Math.max(0, k) * g.step);
}

/** Numbers only, `> 0` and `≤ MAX_KG`, rounded to 2 dp, sorted, unique; the first `limit` are kept. */
export function cleanWeights(raw: readonly unknown[], limit: number): number[] {
  const seen = new Set<number>();
  for (const x of raw) {
    if (typeof x !== 'number' || !Number.isFinite(x)) continue;
    const v = r2(x);
    if (v > 0 && v <= MAX_KG) seen.add(v);
  }
  return [...seen].sort((a, b) => a - b).slice(0, Math.max(0, limit));
}

/** `from`, `from + step`, … up to `to`, at most `limit` values. Empty for a step that isn't positive. */
export function rangeWeights(from: number, to: number, step: number, limit: number): number[] {
  const out: number[] = [];
  if (!(step > 0)) return out;
  for (let i = 0; out.length < limit; i++) {
    const v = r2(from + i * step);
    if (v > to + EPS) break;
    out.push(v);
  }
  return out;
}

/** New sorted list with `w` added; unchanged when full or `w` is already there. */
export function addWeight(list: number[], w: number, limit: number): number[] {
  if (list.length >= limit || list.includes(w)) return list.slice();
  return cleanWeights([...list, w], limit);
}
