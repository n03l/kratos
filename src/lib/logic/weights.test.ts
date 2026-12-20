import { describe, expect, it } from 'vitest';
import { addWeight, cleanWeights, rangeWeights, snapWeight, stepWeight } from './weights';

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
