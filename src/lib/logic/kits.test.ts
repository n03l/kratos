import { describe, expect, it } from 'vitest';
import { cleanKits } from './kits';
import type { Kit } from '../model';

const kit = (o: Partial<Kit>): Kit => ({ id: 'a', name: 'Bar', equipment: 'barbell', weights: [], ...o });
let n = 0;
const newId = () => `new${++n}`;

describe('cleanKits', () => {
  it('makes ids and names unique', () => {
    const out = cleanKits([kit({ id: 'a', name: 'Bar' }), kit({ id: 'a', name: 'bar' }), kit({ id: '', name: ' ' })], newId);
    expect(new Set(out.map((k) => k.id)).size).toBe(3);
    expect(out.map((k) => k.name)).toEqual(['Bar', 'bar 2', 'Equipment']);
  });
  it('rounds and clamps the bar', () => {
    const out = cleanKits([kit({ id: 'a', bar: 12.3456 }), kit({ id: 'b', name: 'B', bar: 500 }), kit({ id: 'c', name: 'C', bar: NaN })], newId);
    expect(out.map((k) => k.bar)).toEqual([12.35, 100, 20]);
  });
  it('cleans weights and caps at 20 kits', () => {
    const many = Array.from({ length: 30 }, (_, i) => kit({ id: `k${i}`, name: `K${i}`, weights: [5, 2, 5, -1] }));
    const out = cleanKits(many, newId);
    expect(out).toHaveLength(20);
    expect(out[0].weights).toEqual([2, 5]);
  });
});
