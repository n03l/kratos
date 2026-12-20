import { describe, expect, it } from 'vitest';
import type { Exercise, Gym, GymSetup, Kit } from '../model';
import { addWeight, barWeight, cleanWeights, kitFor, kitsFor, ladderFor, machineOf, rangeWeights, snapWeight, stepWeight } from './weights';

const db = {
  kind: 'list',
  weights: cleanWeights([...rangeWeights(2, 20, 2, 300), ...rangeWeights(2.5, 40, 2.5, 300)], 300),
} as const;
const bar = { kind: 'grid', from: 10, step: 2.5 } as const;

describe('stepWeight', () => {
  it('moves along a list', () => {
    expect(stepWeight(10, db, 1)).toBe(12);
    expect(stepWeight(12, db, 1)).toBe(12.5);
    expect(stepWeight(20, db, 1)).toBe(22.5);
    expect(stepWeight(12.5, db, -1)).toBe(12);
  });
  it('handles values between list entries', () => {
    expect(stepWeight(11, db, 1)).toBe(12);
    expect(stepWeight(11, db, -1)).toBe(10);
  });
  it('repeats the end gap past either end', () => {
    expect(stepWeight(40, db, 1)).toBe(42.5);
    expect(stepWeight(2, db, -1)).toBe(1.5);
  });
  it('never goes below 0', () => {
    expect(stepWeight(0.3, { kind: 'list', weights: [2, 4] }, -1)).toBe(0);
  });
  it('uses the fallback step for a one-value list', () => {
    expect(stepWeight(59, { kind: 'list', weights: [59] }, 1, 2.5)).toBe(61.5);
    expect(stepWeight(59, { kind: 'list', weights: [59] }, 1)).toBe(59);
  });
  it('moves along a grid', () => {
    expect(stepWeight(10, bar, 1)).toBe(12.5);
    expect(stepWeight(10, bar, -1)).toBe(10);
    expect(stepWeight(11, bar, 1)).toBe(12.5);
    expect(stepWeight(61, { kind: 'grid', from: 0, step: 2.5 }, 1)).toBe(62.5);
  });
});

describe('snapWeight', () => {
  it('snaps on a list', () => {
    expect(snapWeight(13, db, 'down')).toBe(12.5);
    expect(snapWeight(13, db, 'up')).toBe(14);
    expect(snapWeight(12.5, db, 'below')).toBe(12);
  });
  it('list: down under the lowest entry gives 0, up over the highest steps on', () => {
    expect(snapWeight(1, db, 'down')).toBe(0);
    expect(snapWeight(2, db, 'below')).toBe(0);
    expect(snapWeight(41, db, 'up')).toBe(43.5);
  });
  it('snaps on a grid and never goes under from', () => {
    expect(snapWeight(13, bar, 'down')).toBe(12.5);
    expect(snapWeight(13, bar, 'up')).toBe(15);
    expect(snapWeight(12.5, bar, 'below')).toBe(10);
    expect(snapWeight(4, bar, 'down')).toBe(10);
    expect(snapWeight(4, bar, 'up')).toBe(10);
  });
  it('grid: below gives from only when from is under the value, else 0', () => {
    expect(snapWeight(10.5, bar, 'below')).toBe(10);
    expect(snapWeight(10, bar, 'below')).toBe(0);
    expect(snapWeight(5, bar, 'below')).toBe(0);
  });
});

describe('cleanWeights, rangeWeights, addWeight', () => {
  it('cleans', () => {
    expect(cleanWeights([5, '7', NaN, -1, 2001, 5, 2.555, 3], 300)).toEqual([2.56, 3, 5]);
    expect(cleanWeights([0, 5, 0, -1, 10], 300)).toEqual([0, 5, 10]);
    expect(cleanWeights(Array.from({ length: 10_000 }, (_, i) => i + 1), 300)).toHaveLength(300);
  });
  it('builds ranges', () => {
    expect(rangeWeights(2.5, 10, 2.5, 300)).toEqual([2.5, 5, 7.5, 10]);
    expect(rangeWeights(1, 100, 1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(rangeWeights(1, 5, 0, 5)).toEqual([]);
  });
  it('adds', () => {
    expect(addWeight([5, 10], 7.5, 300)).toEqual([5, 7.5, 10]);
    expect(addWeight([5], 5, 300)).toEqual([5]);
    expect(addWeight([5], 6, 1)).toEqual([5]);
  });
});

describe('ladderFor', () => {
  const ex = (id: string, equipment: Exercise['equipment']): Exercise =>
    ({ id, name: id, muscles: [], equipment, gymSpecific: equipment === 'machine' || equipment === 'cable' });
  const squat = ex('squat', 'barbell');
  const curl = ex('curl', 'dumbbell');
  const row = ex('row', 'cable');
  const gym = (kits: Gym['kits']): Gym =>
    ({ id: 'g', name: 'G', color: 'red', kits, plates: [20, 10, 5, 2.5, 1.25], stackIncrement: 5 });
  const ez: Kit = { id: 'ez', name: 'EZ bar', equipment: 'barbell', bar: 10, weights: [] };
  const olympic: Kit = { id: 'oly', name: 'Barbell', equipment: 'barbell', bar: 20, weights: [] };
  const dbs: Kit = { id: 'db', name: 'Dumbbells', equipment: 'dumbbell', weights: [2, 4, 5] };

  it('loads a bar kit with plates from the bar weight', () => {
    expect(ladderFor(squat, gym([ez]))).toEqual({ kind: 'grid', from: 10, step: 2.5 });
    expect(barWeight(squat, gym([ez]))).toBe(10);
  });

  it('uses a fixed-weight kit as a list', () => {
    expect(ladderFor(curl, gym([ez, dbs]))).toEqual({ kind: 'list', weights: [2, 4, 5] });
    expect(kitsFor(curl, gym([ez, dbs]))).toEqual([dbs]);
  });

  it('falls back to the equipment step without a kit', () => {
    expect(ladderFor(curl, gym([ez]))).toEqual({ kind: 'grid', from: 0, step: 2 });
    expect(barWeight(curl, gym([ez]))).toBeUndefined();
    expect(barWeight(squat, gym([]))).toBe(20);
  });

  it('has no bar for a rack of fixed barbells', () => {
    const rack: Kit = { id: 'rack', name: 'Fixed barbells', equipment: 'barbell', weights: [10, 15, 20] };
    expect(barWeight(squat, gym([rack]))).toBeUndefined();
    expect(ladderFor(squat, gym([rack]))).toEqual({ kind: 'list', weights: [10, 15, 20] });
  });

  it('uses the kit of a free-weight exercise flagged gym-specific', () => {
    const local = { ...curl, gymSpecific: true };
    const setup: GymSetup = { gymId: 'g', exerciseId: 'curl', note: '', kitId: 'db2', machines: [{ id: 'm', name: 'M', weights: [1] }] };
    const db2: Kit = { id: 'db2', name: 'Light dumbbells', equipment: 'dumbbell', weights: [1, 1.5] };
    expect(ladderFor(local, gym([dbs, db2]))).toEqual({ kind: 'list', weights: [2, 4, 5] });
    expect(ladderFor(local, gym([dbs, db2]), setup, 'm')).toEqual({ kind: 'list', weights: [1, 1.5] });
  });

  it('uses the selected machine list, or the stack step when it has none', () => {
    const setup: GymSetup = {
      gymId: 'g', exerciseId: 'row', note: '', increment: 2.5,
      machines: [{ id: 'm', name: 'Left', weights: [59, 61.3] }, { id: 'e', name: 'Right', weights: [] }],
    };
    expect(machineOf(setup, 'm')?.name).toBe('Left');
    expect(machineOf(setup, 'x')).toBeUndefined();
    expect(machineOf(undefined, 'm')).toBeUndefined();
    expect(ladderFor(row, gym([]), setup, 'm')).toEqual({ kind: 'list', weights: [59, 61.3] });
    expect(ladderFor(row, gym([]), setup, 'e')).toEqual({ kind: 'grid', from: 0, step: 2.5 });
    expect(ladderFor(row, gym([]), { ...setup, increment: undefined }, 'e')).toEqual({ kind: 'grid', from: 0, step: 5 });
    expect(ladderFor(row, gym([]), setup)).toEqual({ kind: 'grid', from: 0, step: 2.5 });
  });

  it('picks the setup kit, or the first matching kit when it does not resolve', () => {
    const g = gym([olympic, ez]);
    const setup = (kitId: string): GymSetup => ({ gymId: 'g', exerciseId: 'squat', note: '', kitId });
    expect(kitFor(squat, g, setup('ez'))).toBe(ez);
    expect(ladderFor(squat, g, setup('ez'))).toEqual({ kind: 'grid', from: 10, step: 2.5 });
    expect(kitFor(squat, g, setup('gone'))).toBe(olympic);
    expect(ladderFor(squat, g, setup('gone'))).toEqual({ kind: 'grid', from: 20, step: 2.5 });
    expect(kitFor(curl, gym([olympic, dbs]), { gymId: 'g', exerciseId: 'curl', note: '', kitId: 'oly' })).toBe(dbs);
  });
});
