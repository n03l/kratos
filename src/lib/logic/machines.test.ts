import { describe, expect, it } from 'vitest';
import type { GymSetup, LoggedSet, Session, SessionExercise } from '../model';
import type { HistoryEntry } from './training';
import { defaultMachineId, learnWeights, machineUse, moveToUnknown, uniqueName } from './machines';

const set = (weight: number, done = true, type: LoggedSet['type'] = 'working'): LoggedSet =>
  ({ id: `s${weight}${type}${done}`, type, weight, reps: 8, done });
const item = (exerciseId: string, machineId: string | undefined, sets: LoggedSet[] = [set(10)]): SessionExercise =>
  ({ exerciseId, sets, ...(machineId === undefined ? {} : { machineId }) });
const session = (id: string, gymId: string, items: SessionExercise[]): Session => ({
  id, name: 'W', startedAt: '2026-01-01T10:00:00.000Z', durationMin: 30, gymId,
  blocks: [{ id: `b${id}`, items }],
});
const entry = (sets: LoggedSet[], machineId?: string): HistoryEntry => {
  const it = item('ex', machineId, sets);
  return { session: session('x', 'g', [it]), entry: it };
};
const setup = (...ids: string[]): GymSetup => ({
  gymId: 'g', exerciseId: 'ex', note: '', machines: ids.map((id) => ({ id, name: id, weights: [] })),
});

describe('uniqueName', () => {
  it('keeps a free name', () => expect(uniqueName('Cable', ['Seated'])).toBe('Cable'));
  it('numbers repeats, ignoring case', () => {
    expect(uniqueName('Cable', ['cable'])).toBe('Cable 2');
    expect(uniqueName('Cable', ['Cable', 'Cable 2'])).toBe('Cable 3');
  });
  it('keeps the result within 40 characters', () => {
    const long = 'x'.repeat(40);
    const out = uniqueName(long, [long]);
    expect(out).toHaveLength(40);
    expect(out.endsWith(' 2')).toBe(true);
  });
});

describe('defaultMachineId', () => {
  it('is the machine of the newest entry', () => {
    expect(defaultMachineId([entry([set(10)], 'a'), entry([set(10)], 'b')], setup('a', 'b'))).toBe('a');
  });
  it('is undefined when the newest entry is Unknown or there is no history', () => {
    expect(defaultMachineId([entry([set(10)]), entry([set(10)], 'b')], setup('b'))).toBeUndefined();
    expect(defaultMachineId([], setup('a'))).toBeUndefined();
  });
  it('is undefined for a machine that no longer exists', () => {
    expect(defaultMachineId([entry([set(10)], 'gone')], setup('a'))).toBeUndefined();
    expect(defaultMachineId([entry([set(10)], 'a')], undefined)).toBeUndefined();
  });
});

describe('learnWeights', () => {
  it('ignores a weight seen in only one workout', () => {
    expect(learnWeights([entry([set(10), set(20)]), entry([set(10)])])).toEqual([10]);
  });
  it('counts a weight once per workout, however many sets used it', () => {
    expect(learnWeights([entry([set(10), set(10), set(10)])])).toEqual([]);
  });
  it('counts warmups, skips unticked sets and zero weights', () => {
    const out = learnWeights([entry([set(5, true, 'warmup'), set(0), set(30, false)]), entry([set(5, true, 'warmup'), set(0), set(30, false)])]);
    expect(out).toEqual([5]);
  });
  it('returns a sorted list within the limit', () => {
    const e = [entry([set(30), set(10), set(20)]), entry([set(20), set(30), set(10)])];
    expect(learnWeights(e)).toEqual([10, 20, 30]);
    expect(learnWeights(e, 2)).toEqual([10, 20]);
  });
});

describe('moveToUnknown', () => {
  const all = () => [
    session('1', 'g', [item('ex', 'm'), item('other', 'm')]),
    session('2', 'g', [item('ex', 'm')]),
    session('3', 'g', [item('ex', 'n')]),
    session('4', 'h', [item('ex', 'm')]),
  ];
  it('clears matching machine ids and counts the workouts changed', () => {
    const s = all();
    expect(moveToUnknown(s, 'ex', 'g', 'm')).toBe(2);
    expect(Object.hasOwn(s[0].blocks[0].items[0], 'machineId')).toBe(false);
    expect(s[0].blocks[0].items[1].machineId).toBe('m');
    expect(s[2].blocks[0].items[0].machineId).toBe('n');
    expect(s[3].blocks[0].items[0].machineId).toBe('m');
  });
  it('machineUse counts without changing anything', () => {
    const s = all();
    expect(machineUse(s, 'ex', 'g', 'm')).toBe(2);
    expect(s[0].blocks[0].items[0].machineId).toBe('m');
  });
  it('counts a workout once when two blocks use the machine', () => {
    const s = [session('1', 'g', [item('ex', 'm'), item('ex', 'm')])];
    expect(moveToUnknown(s, 'ex', 'g', 'm')).toBe(1);
  });
});
