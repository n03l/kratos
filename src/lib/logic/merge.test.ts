import { describe, expect, it } from 'vitest';
import { seed } from '../repo/mock';
import { starter } from '../repo/starter';
import { parseExport } from '../repo/validate';
import { buildExport, isEmpty, planMerge, type MergePick } from './merge';

const ALL: MergePick = { routines: true, exercises: true, sessions: true, body: true };
const sample = () => seed(new Date('2026-10-26T12:00:00Z'));
let n = 0;
const newId = () => `new-${n++}`;

/** Round-trip through JSON and the import parser, as a real file would. */
const asFile = (x: unknown) => parseExport(JSON.stringify(x));

describe('buildExport', () => {
  it('exports one routine with only the exercises it uses', () => {
    const s = sample();
    const file = buildExport(s, { routineIds: ['upperA'] });
    expect(file.routines.map((r) => r.name)).toEqual(['3-day split > Upper A']);
    expect(file.exercises.map((e) => e.id).sort()).toEqual(['bench', 'incdb', 'lateral', 'pulldown', 'pushdown', 'row']);
    expect(file.sessions).toEqual([]);
    expect(file.gyms).toEqual([]);
    expect(() => asFile(file)).not.toThrow();
  });

  it('exports workouts with their gyms and the setups for them', () => {
    const file = buildExport(sample(), { sessions: true, body: true });
    expect(new Set(file.gyms.map((g) => g.id))).toEqual(new Set(file.sessions.map((s) => s.gymId)));
    expect(file.setups.length).toBeGreaterThan(0);
    expect(Object.hasOwn(file, 'settings')).toBe(false);
  });
});

describe('planMerge', () => {
  it('adds a shared routine, reusing exercises with the same name', () => {
    const current = starter();
    const file = asFile(buildExport(sample(), { routineIds: ['lowerA'] }));
    // Make the incoming ids differ from the starter ids, as they would coming from another device.
    for (const e of file.exercises) e.id = `x-${e.id}`;
    for (const b of file.routines[0].blocks) for (const it of b.items) it.exerciseId = `x-${it.exerciseId}`;

    const { next, summary } = planMerge(current, file, ALL, newId);
    expect(summary.routinesAdded).toEqual(['3-day split > Lower A']);
    // The built-in library has no calf raise, so that one is added; the rest match by name.
    expect(summary.exercisesMatched).toBe(4);
    expect(summary.exercisesAdded).toEqual(['Calf raise (standing machine)']);
    const routine = next.routines.find((r) => r.name === '3-day split > Lower A')!;
    const ids = routine.blocks.flatMap((b) => b.items.map((i) => i.exerciseId));
    expect(ids).toEqual(['squat', 'rdl', 'legpress', 'legcurl', 'x-calf']);
  });

  it('adds exercises it does not know and gives a new id when the id is taken', () => {
    const current = starter();
    const file = asFile({
      exercises: [
        { id: 'squat', name: 'Zercher squat', muscles: ['quads'], equipment: 'barbell', gymSpecific: false },
        { id: 'z1', name: '  SQUAT   (barbell) ', muscles: ['quads'], equipment: 'barbell', gymSpecific: false },
      ],
    });
    const { next, summary } = planMerge(current, file, ALL, newId);
    expect(summary.exercisesAdded).toEqual(['Zercher squat']);
    expect(summary.exercisesMatched).toBe(1);
    const zercher = next.exercises.find((e) => e.name === 'Zercher squat')!;
    expect(zercher.id).toMatch(/^new-/);
    expect(next.exercises.find((e) => e.id === 'squat')!.name).toBe('Squat (barbell)');
  });

  it('imports workouts with their gyms, mapping ids and routine links', () => {
    const current = starter();
    const file = asFile(buildExport(sample(), { sessions: true, routines: true }));
    const { next, summary } = planMerge(current, file, ALL, newId);
    expect(summary.sessionsAdded).toBe(file.sessions.length);
    expect(summary.gymsAdded.sort()).toEqual(['Home garage', 'Iron District', 'Office gym']);
    const gymIds = new Set(next.gyms.map((g) => g.id));
    const exIds = new Set(next.exercises.map((e) => e.id));
    for (const s of next.sessions) {
      expect(gymIds.has(s.gymId)).toBe(true);
      for (const it of s.blocks.flatMap((b) => b.items)) expect(exIds.has(it.exerciseId)).toBe(true);
      if (s.routineId) expect(next.routines.some((r) => r.id === s.routineId)).toBe(true);
    }
    expect(summary.setupsAdded).toBeGreaterThan(0);
    expect(next.setups.find((s) => s.note.startsWith('Hammer Strength'))?.increment).toBe(10);
    // The merged data is a valid backup.
    expect(() => parseExport(JSON.stringify(next))).not.toThrow();
  });

  it('matches gyms by name and keeps workouts at the gym they were recorded at', () => {
    const current = starter();
    current.gyms[0].name = 'iron district';
    const file = asFile(buildExport(sample(), { sessions: true }));
    const { next, summary } = planMerge(current, file, ALL, newId);
    expect(summary.gymsAdded).not.toContain('Iron District');
    const fromIron = file.sessions.filter((s) => s.gymId === 'iron').map((s) => s.id);
    for (const s of next.sessions.filter((x) => fromIron.includes(x.id))) expect(s.gymId).toBe('gym');
  });

  it('skips what is already there, so importing twice adds nothing', () => {
    const file = asFile(buildExport(sample(), { routines: true, exercises: true, sessions: true, body: true }));
    const once = planMerge(starter(), file, ALL, newId).next;
    const { next, summary } = planMerge(once, file, ALL, newId);
    expect(isEmpty(summary)).toBe(true);
    expect(summary.routinesSkipped.length).toBe(file.routines.length);
    expect(summary.sessionsSkipped).toBe(file.sessions.length);
    expect(summary.bodySkipped).toBe(file.body.length);
    expect(next).toEqual(once);
  });

  it('only takes the picked sections', () => {
    const file = asFile(buildExport(sample(), { routines: true, exercises: true, sessions: true, body: true }));
    const { next, summary } = planMerge(starter(), file, { routines: false, exercises: false, sessions: false, body: true }, newId);
    expect(next.routines).toEqual([]);
    expect(next.sessions).toEqual([]);
    expect(summary.exercisesAdded).toEqual([]);
    expect(summary.bodyAdded).toBe(file.body.length);
  });

  it('does not modify its inputs', () => {
    const current = starter();
    const file = asFile(buildExport(sample(), { sessions: true, routines: true, body: true }));
    const before = JSON.stringify([current, file]);
    planMerge(current, file, ALL, newId);
    expect(JSON.stringify([current, file])).toBe(before);
  });
});

describe('planMerge with deleted exercises', () => {
  it('brings back an exercise you deleted when a file uses it', () => {
    const current = starter();
    current.exercises.find((e) => e.id === 'squat')!.archived = true;
    const file = asFile(buildExport(sample(), { routineIds: ['lowerA'] }));
    const { next } = planMerge(current, file, ALL, newId);
    expect(next.exercises.find((e) => e.id === 'squat')!.archived).toBeUndefined();
  });
});

describe('limits', () => {
  it('reports a merge that would hold more workouts than load', () => {
    const current = sample();
    const file = asFile(buildExport(sample(), { sessions: true }));
    const extra = file.sessions[0];
    file.sessions = Array.from({ length: 20_000 }, (_, i) => ({ ...extra, id: `x${i}`, startedAt: new Date(Date.UTC(2001, 0, 1) + i * 60_000).toISOString() }));
    const { overLimit } = planMerge(current, file, ALL, newId);
    expect(overLimit).toMatch(/more than the 20000/);
    expect(planMerge(current, asFile(buildExport(sample(), { sessions: true })), ALL, newId).overLimit).toBe('');
  });
});

describe('planMerge with kits and machines', () => {
  /** One workout at one gym, with a setup that has kits and two machines; the exercise exists locally. */
  function fixture() {
    const file = asFile(buildExport(sample(), { sessions: true }));
    const known = new Set(starter().exercises.map((e) => e.id));
    const session = file.sessions.find((x) => known.has(x.blocks[0].items[0].exerciseId))!;
    const item = session.blocks[0].items[0];
    const gym = file.gyms.find((g) => g.id === session.gymId)!;
    gym.kits = [
      { id: 'k1', name: 'Barbell', equipment: 'barbell', bar: 20, weights: [] },
      { id: 'k2', name: 'EZ bar', equipment: 'barbell', bar: 8, weights: [] },
    ];
    item.machineId = 'm2';
    file.gyms = [gym];
    file.sessions = [session];
    file.setups = [{
      gymId: gym.id, exerciseId: item.exerciseId, note: '', kitId: 'k2',
      machines: [
        { id: 'm1', name: 'Hammer', weights: [10, 20] },
        { id: 'm2', name: 'Technogym', weights: [5, 10, 15] },
      ],
    }];
    const current = starter();
    expect(current.exercises.some((e) => e.id === item.exerciseId)).toBe(true);
    return { file, gym, item, exerciseId: item.exerciseId, session };
  }
  const sessionItem = (next: ReturnType<typeof starter>, id: string) => next.sessions.find((s) => s.id === id)!.blocks[0].items[0];

  it('brings the kits of a new gym, with its setup and machines', () => {
    const { file, gym, exerciseId, session } = fixture();
    const { next, summary } = planMerge(starter(), file, ALL, newId);
    expect(next.gyms.find((g) => g.name === gym.name)!.kits.map((k) => k.name)).toEqual(['Barbell', 'EZ bar']);
    const setup = next.setups.find((x) => x.gymId === session.gymId && x.exerciseId === exerciseId)!;
    expect(setup.kitId).toBe('k2');
    expect(setup.machines!.map((m) => m.name)).toEqual(['Hammer', 'Technogym']);
    expect(sessionItem(next, session.id).machineId).toBe('m2');
    expect(summary.setupsAdded).toBe(1);
    expect(summary.machinesAdded).toBe(2);
    expect(() => parseExport(JSON.stringify(next))).not.toThrow();
  });

  it('keeps the kits of a matched gym and maps the setup kit by name', () => {
    const { file, gym, exerciseId } = fixture();
    const current = starter();
    current.gyms[0].name = gym.name;
    current.gyms[0].kits = [{ id: 'local-ez', name: 'ez BAR', equipment: 'barbell', bar: 7, weights: [] }];
    const { next } = planMerge(current, file, ALL, newId);
    const local = next.gyms.find((g) => g.id === current.gyms[0].id)!;
    expect(local.kits).toEqual(current.gyms[0].kits);
    expect(next.setups.find((x) => x.gymId === local.id && x.exerciseId === exerciseId)!.kitId).toBe('local-ez');
  });

  it('drops the setup kit when the matched gym has no kit of that name and equipment', () => {
    const { file, gym, exerciseId } = fixture();
    const current = starter();
    current.gyms[0].name = gym.name;
    current.gyms[0].kits = [{ id: 'd', name: 'EZ bar', equipment: 'dumbbell', weights: [5] }];
    const { next } = planMerge(current, file, ALL, newId);
    const setup = next.setups.find((x) => x.gymId === current.gyms[0].id && x.exerciseId === exerciseId)!;
    expect(setup.kitId).toBeUndefined();
    expect(setup.machines).toHaveLength(2);
  });

  it('adds a missing machine with a fresh id, merges the weights of a same-name machine and maps workouts', () => {
    const { file, gym, exerciseId, session } = fixture();
    const current = starter();
    current.gyms[0].name = gym.name;
    current.setups.push({
      gymId: current.gyms[0].id, exerciseId, note: 'mine',
      machines: [{ id: 'mine', name: ' technogym ', weights: [10, 25] }],
    });
    const { next, summary } = planMerge(current, file, ALL, newId);
    const setup = next.setups.find((x) => x.gymId === current.gyms[0].id && x.exerciseId === exerciseId)!;
    expect(setup.note).toBe('mine');
    expect(setup.machines!.map((m) => m.name)).toEqual([' technogym ', 'Hammer']);
    expect(setup.machines![0]).toMatchObject({ id: 'mine', weights: [5, 10, 15, 25] });
    expect(setup.machines![1].id).toMatch(/^new-/);
    expect(summary.machinesAdded).toBe(1);
    expect(summary.setupsAdded).toBe(0);
    expect(sessionItem(next, session.id).machineId).toBe('mine');
  });

  it('keeps merged weights within the limit', () => {
    const { file, gym, exerciseId } = fixture();
    file.setups[0].machines![1].weights = Array.from({ length: 300 }, (_, i) => i + 1);
    const current = starter();
    current.gyms[0].name = gym.name;
    current.setups.push({
      gymId: current.gyms[0].id, exerciseId, note: '',
      machines: [{ id: 'mine', name: 'Technogym', weights: [400, 500] }],
    });
    const { next, overLimit } = planMerge(current, file, ALL, newId);
    const m = next.setups.find((x) => x.exerciseId === exerciseId && x.gymId === current.gyms[0].id)!.machines![0];
    expect(m.weights).toHaveLength(300);
    expect(overLimit).toBe('');
  });

  it('skips machines past the cap and sends their workouts to Unknown', () => {
    const { file, gym, exerciseId, session } = fixture();
    const current = starter();
    current.gyms[0].name = gym.name;
    current.setups.push({
      gymId: current.gyms[0].id, exerciseId, note: '',
      machines: Array.from({ length: 11 }, (_, i) => ({ id: `l${i}`, name: `Local ${i}`, weights: [] })),
    });
    const { next, summary } = planMerge(current, file, ALL, newId);
    const setup = next.setups.find((x) => x.exerciseId === exerciseId && x.gymId === current.gyms[0].id)!;
    expect(setup.machines).toHaveLength(12);
    expect(setup.machines!.at(-1)!.name).toBe('Hammer');
    expect(summary.machinesAdded).toBe(1);
    expect(sessionItem(next, session.id).machineId).toBeUndefined();
  });

  it('adds nothing when the same file is imported twice', () => {
    const { file } = fixture();
    const once = planMerge(starter(), file, ALL, newId).next;
    const { next, summary } = planMerge(once, file, ALL, newId);
    expect(isEmpty(summary)).toBe(true);
    expect(summary.machinesAdded).toBe(0);
    expect(next).toEqual(once);
  });
});
