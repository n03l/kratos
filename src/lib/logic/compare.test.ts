import { describe, expect, it } from 'vitest';
import type { LoggedSet, Session } from '../model';
import { previousEntry, versusLast } from './compare';
import type { HistoryEntry } from './training';

let n = 0;
const set = (weight: number, reps: number, type: LoggedSet['type'] = 'working', durationSec?: number): LoggedSet =>
  ({ id: String(n++), type, weight, reps, done: true, ...(durationSec !== undefined ? { durationSec } : {}) });

describe('versusLast', () => {
  it('counts a heavier top weight as up, whatever the reps', () => {
    expect(versusLast([set(112.5, 5)], [set(110, 7), set(110, 5)])).toEqual({ change: 'up', text: '+2.5 kg' });
    expect(versusLast([set(100, 10)], [set(110, 5)])).toEqual({ change: 'down', text: '−10 kg' });
  });

  it('compares total reps at the same top weight', () => {
    expect(versusLast([set(110, 7), set(110, 6), set(110, 6)], [set(110, 7), set(110, 5), set(110, 6)]))
      .toEqual({ change: 'up', text: '+1 rep' });
    expect(versusLast([set(110, 5), set(110, 5)], [set(110, 5), set(110, 5)])).toEqual({ change: 'same', text: '' });
  });

  it('uses seconds for timed holds', () => {
    expect(versusLast([set(0, 0, 'working', 60)], [set(0, 0, 'working', 45)])).toEqual({ change: 'up', text: '+15 s' });
  });

  it('ignores warmups and drop sets, and needs working sets on both sides', () => {
    expect(versusLast([set(200, 1, 'warmup'), set(100, 5)], [set(100, 5), set(150, 9, 'drop')]))
      .toEqual({ change: 'same', text: '' });
    expect(versusLast([set(60, 5, 'warmup')], [set(100, 5)])).toBeNull();
    expect(versusLast([set(100, 5)], undefined)).toBeNull();
    expect(versusLast([set(100, 5)], [])).toBeNull();
  });
});

describe('previousEntry', () => {
  const session = (id: string, startedAt: string): Session => ({ id, name: 'x', startedAt, durationMin: 1, gymId: 'g', blocks: [] });
  const entry = (s: Session, sets: LoggedSet[]): HistoryEntry => ({ session: s, entry: { exerciseId: 'e', sets } });

  it('skips the workout itself, later ones and warmup-only ones', () => {
    const now = session('now', '2026-03-10T10:00:00.000Z');
    const later = entry(session('later', '2026-03-12T10:00:00.000Z'), [set(120, 5)]);
    const self = entry(now, [set(115, 5)]);
    const warm = entry(session('warm', '2026-03-08T10:00:00.000Z'), [set(60, 5, 'warmup')]);
    const real = entry(session('real', '2026-03-05T10:00:00.000Z'), [set(110, 5)]);
    expect(previousEntry([later, self, warm, real], now)).toBe(real.entry.sets);
    expect(previousEntry([later, self], now)).toBeUndefined();
  });
});
