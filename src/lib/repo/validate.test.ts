import { describe, expect, it } from 'vitest';
import { SNAPSHOT_VERSION } from '../model';
import { seed } from './mock';
import { starter } from './starter';
import { ImportError, LIMITS, parseBackup, parseDraft, parseExport, parseSession } from './validate';

const roundTrip = (s: unknown) => parseBackup(JSON.stringify(s));

describe('parseBackup', () => {
  it('accepts its own exports unchanged', () => {
    const sample = seed(new Date('2026-10-26T12:00:00Z'));
    expect(roundTrip(sample)).toEqual(JSON.parse(JSON.stringify(sample)));
    expect(roundTrip(starter())).toEqual(starter());
  });

  it('sample data has equipment, two cable machines and Unknown history', () => {
    const s = roundTrip(seed(new Date('2026-10-26T12:00:00Z')));
    const iron = s.gyms.find((g) => g.id === 'iron')!;
    expect(iron.kits.map((k) => k.name)).toEqual(['Barbell', 'EZ bar', 'Dumbbells']);
    expect(iron.kits[2].weights).toContain(12.5);
    const setup = s.setups.find((x) => x.gymId === 'iron' && x.exerciseId === 'pulldown')!;
    expect(setup.machines?.map((m) => m.name)).toEqual(['Cable 1', 'Cable 2']);
    const used = new Set(s.sessions.filter((x) => x.gymId === 'iron')
      .flatMap((x) => x.blocks.flatMap((b) => b.items.filter((i) => i.exerciseId === 'pulldown').map((i) => i.machineId))));
    expect(used).toEqual(new Set([undefined, 'cable1', 'cable2']));
  });

  it('never copies unknown keys, including __proto__', () => {
    const text = JSON.stringify(starter()).replace(`{"version":${SNAPSHOT_VERSION},`, `{"version":${SNAPSHOT_VERSION},"__proto__":{"polluted":true},"extra":1,`);
    const out = parseBackup(text) as unknown as Record<string, unknown>;
    expect(Object.hasOwn(out, 'extra')).toBe(false);
    expect(Object.hasOwn(out, '__proto__')).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('checks gym locations', () => {
    const s = starter();
    s.gyms[0].location = { lat: 47.37, lng: 8.54, radiusM: 200 };
    expect(roundTrip(s).gyms[0].location).toEqual({ lat: 47.37, lng: 8.54, radiusM: 200 });
    s.gyms[0].location = { lat: 95, lng: 8.54, radiusM: 200 };
    expect(() => roundTrip(s)).toThrow('gyms[0].location.lat: must be between -90 and 90');
  });

  it('fills settings added after a backup was made', () => {
    const s = starter() as unknown as { settings: Record<string, unknown> };
    delete s.settings.detectGym;
    delete s.settings.keepScreenOn;
    delete s.settings.soundVolume;
    delete s.settings.pauseMusic;
    expect(roundTrip(s).settings.detectGym).toBe(true);
    expect(roundTrip(s).settings.keepScreenOn).toBe(false);
    expect(roundTrip(s).settings.soundVolume).toBe(0.8);
    expect(roundTrip(s).settings.pauseMusic).toBe(true);
  });

  it('reads planned drop sets and checks them', () => {
    const s = starter();
    s.routines = [{ id: 'r', name: 'R', blocks: [{ id: 'b', items: [{
      exerciseId: s.exercises[0].id, warmup: 'none', restSec: 90, progression: { kind: 'none' },
      scheme: { kind: 'straight', sets: 3, repsMin: 8, repsMax: 12, rir: 2, drops: 2, dropPct: 25, dropRestSec: 5 },
    }] }] }];
    expect(roundTrip(s).routines[0].blocks[0].items[0].scheme).toEqual(s.routines[0].blocks[0].items[0].scheme);
    const scheme = s.routines[0].blocks[0].items[0].scheme;
    if (scheme.kind === 'straight') scheme.dropPct = 90;
    expect(() => roundTrip(s)).toThrow('dropPct: must be between 5 and 60');
  });

  it('turns planned myo-reps from older versions into straight sets and keeps logged myo sets', () => {
    const s = structuredClone(seed()) as unknown as { version: number; routines: { blocks: { items: { scheme: unknown }[] }[] }[]; sessions: { blocks: { items: { sets: { type: string }[] }[] }[] }[] };
    s.version = 5;
    s.routines[0].blocks[0].items[0].scheme = { kind: 'myo', activationMin: 15, activationMax: 12, miniReps: 4, maxMinis: 4, restSec: 15 };
    s.sessions[0].blocks[0].items[0].sets[0].type = 'mini';
    const back = roundTrip(s);
    expect(back.routines[0].blocks[0].items[0].scheme).toEqual({ kind: 'straight', sets: 3, repsMin: 12, repsMax: 15, rir: 1 });
    expect(back.sessions[0].blocks[0].items[0].sets[0].type).toBe('mini');
  });

  it('checks the beep volume', () => {
    const s = starter();
    s.settings.soundVolume = 0.5;
    expect(roundTrip(s).settings.soundVolume).toBe(0.5);
    s.settings.soundVolume = 3;
    expect(() => roundTrip(s)).toThrow('settings.soundVolume: must be between 0.1 and 1');
    (s.settings as unknown as Record<string, unknown>).soundVolume = '1';
    expect(() => roundTrip(s)).toThrow('settings.soundVolume: expected a number');
  });

  it('lets machines and cables in older routines use their own step instead of the old +2.5 kg default', () => {
    const s = seed(new Date('2026-10-26T12:00:00Z'));
    const items = s.routines.flatMap((r) => r.blocks.flatMap((b) => b.items));
    const item = (id: string) => items.find((it) => it.exerciseId === id)!;
    item('legpress').progression = { kind: 'double', increment: 2.5 };
    item('pulldown').progression = { kind: 'linear', increment: 5 };
    const v2 = { ...s, version: 2 };
    const out = roundTrip(v2).routines.flatMap((r) => r.blocks.flatMap((b) => b.items));
    const got = (id: string) => out.find((it) => it.exerciseId === id)!.progression;
    expect(got('legpress')).toEqual({ kind: 'double', increment: 0 });
    expect(got('pulldown')).toEqual({ kind: 'linear', increment: 5 });
    expect(got('squat')).toEqual({ kind: 'linear', increment: 2.5 });
    expect(parseExport(JSON.stringify(v2)).routines.flatMap((r) => r.blocks.flatMap((b) => b.items))
      .find((it) => it.exerciseId === 'legpress')!.progression).toEqual({ kind: 'double', increment: 0 });
    // Data already at version 3 keeps an explicit +2.5 kg.
    expect(roundTrip(s).routines.flatMap((r) => r.blocks.flatMap((b) => b.items))
      .find((it) => it.exerciseId === 'legpress')!.progression).toEqual({ kind: 'double', increment: 2.5 });
  });

  it('checks machine steps in gym setups', () => {
    const s = starter();
    s.setups.push({ gymId: 'gym', exerciseId: 'squat', note: '', increment: 2.5 });
    expect(roundTrip(s).setups[0].increment).toBe(2.5);
    delete s.setups[0].increment;
    expect(Object.hasOwn(roundTrip(s).setups[0], 'increment')).toBe(false);
    s.setups[0].increment = 0;
    expect(() => roundTrip(s)).toThrow('setups[0].increment: must be between 0.1 and 100');
  });

  it('names the path of a bad value', () => {
    const s = starter() as unknown as { gyms: { stackIncrement: unknown }[] };
    s.gyms[0].stackIncrement = '5';
    expect(() => roundTrip(s)).toThrow(new ImportError('gyms[0].stackIncrement: expected a number'));
  });

  it('rejects broken references, duplicates and unknown enum values', () => {
    const s = seed(new Date('2026-10-26T12:00:00Z'));
    s.sessions[0].gymId = 'nowhere';
    expect(() => roundTrip(s)).toThrow(/sessions\[0\]\.gymId: unknown gym "nowhere"/);

    const d = starter();
    d.exercises.push({ ...d.exercises[0] });
    expect(() => roundTrip(d)).toThrow(/exercises: duplicate id "squat"/);

    const c = starter() as unknown as { gyms: { color: string }[] };
    c.gyms[0].color = 'url(javascript:alert(1))';
    expect(() => roundTrip(c)).toThrow(/gyms\[0\]\.color: expected one of/);
  });

  it('rejects non-JSON, non-objects, non-finite numbers and newer versions', () => {
    expect(() => parseBackup('<html>')).toThrow('not valid JSON');
    expect(() => parseBackup('[]')).toThrow('file: expected an object');
    expect(() => parseBackup(JSON.stringify(starter()).replace('"stackIncrement":5', '"stackIncrement":1e999'))).toThrow('gyms[0].stackIncrement: expected a number');
    expect(() => roundTrip({ ...starter(), version: 99 })).toThrow('newer version');
  });
});

describe('parseExport', () => {
  const sample = () => seed(new Date('2026-10-26T12:00:00Z'));

  it('accepts a partial file with only some sections', () => {
    const s = sample();
    const routine = s.routines[0];
    const used = new Set(routine.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)));
    const file = parseExport(JSON.stringify({
      kratos: 'export', version: 1, routines: [routine], exercises: s.exercises.filter((e) => used.has(e.id)),
    }));
    expect(file.routines).toHaveLength(1);
    expect(file.sessions).toEqual([]);
    expect(file.gyms).toEqual([]);
  });

  it('accepts a full backup and ignores its settings', () => {
    const file = parseExport(JSON.stringify(sample())) as unknown as Record<string, unknown>;
    expect(Object.hasOwn(file, 'settings')).toBe(false);
    expect((file.sessions as unknown[]).length).toBeGreaterThan(0);
  });

  it('requires referenced exercises and gyms to be in the file', () => {
    const s = sample();
    expect(() => parseExport(JSON.stringify({ routines: [s.routines[0]] })))
      .toThrow(/routines\[0\]\.blocks\[0\]\.items\[0\]\.exerciseId: unknown exercise "squat"/);
    expect(() => parseExport(JSON.stringify({ exercises: s.exercises, sessions: [s.sessions[0]] })))
      .toThrow(/sessions\[0\]\.gymId: unknown gym/);
  });

  it('rejects empty files and never copies unknown keys', () => {
    expect(() => parseExport('{"kratos":"export","version":1}')).toThrow(/no routines, exercises/);
    const out = parseExport('{"__proto__":{"polluted":true},"body":[{"date":"2026-01-01","weight":80,"__proto__":{"x":1}}]}');
    expect(out.body).toEqual([{ date: '2026-01-01', weight: 80 }]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('timed exercises in files', () => {
  it('accepts timed schemes and durations, and checks their ranges', () => {
    const s = seed(new Date('2026-10-26T12:00:00Z'));
    const back = roundTrip(s);
    expect(back.exercises.find((e) => e.id === 'plank')?.measure).toBe('time');
    expect(back.routines.find((r) => r.id === 'pull')!.blocks.at(-1)!.items[0].scheme.kind).toBe('timed');
    expect(back.sessions.some((x) => x.blocks.some((b) => b.items.some((i) => i.sets.some((st) => (st.durationSec ?? 0) > 0))))).toBe(true);
    const bad = JSON.parse(JSON.stringify(s));
    bad.routines.find((r: { id: string }) => r.id === 'pull').blocks.at(-1).items[0].scheme.secMax = 99999;
    expect(() => roundTrip(bad)).toThrow(/scheme\.secMax: must be between 1 and 3600/);
  });
});


describe('archived routines and exercises', () => {
  it('keeps the archived flag and drops a false one', () => {
    const s = seed(new Date('2026-10-26T12:00:00Z'));
    s.routines[0].archived = true;
    s.exercises[0].archived = true;
    const back = roundTrip({ ...s, routines: s.routines.map((r, i) => (i === 1 ? { ...r, archived: false } : r)) });
    expect(back.routines[0].archived).toBe(true);
    expect(Object.hasOwn(back.routines[1], 'archived')).toBe(false);
    expect(back.exercises[0].archived).toBe(true);
  });

  it('rejects a non-boolean flag', () => {
    const s = JSON.parse(JSON.stringify(seed(new Date('2026-10-26T12:00:00Z'))));
    s.routines[0].archived = '<img src=x onerror=alert(1)>';
    expect(() => roundTrip(s)).toThrow(/routines\[0\]\.archived/);
  });

  it('reads version 1 files, which had no archived routines', () => {
    const back = roundTrip({ ...seed(new Date('2026-10-26T12:00:00Z')), version: 1 });
    expect(back.version).toBe(SNAPSHOT_VERSION);
    expect(back.routines.every((r) => !r.archived)).toBe(true);
  });
});

describe('tick times (snapshot 8)', () => {
  const load = (over: Record<string, unknown>) => {
    const s = JSON.parse(JSON.stringify(seed(new Date('2026-10-26T12:00:00Z'))));
    Object.assign(s.sessions[0].blocks[0].items[0].sets[0], over);
    return roundTrip(s).sessions[0].blocks[0].items[0].sets[0];
  };

  it('keeps the time to the millisecond, in UTC', () => {
    expect(load({ doneAt: '2026-10-25T17:42:08.315Z' }).doneAt).toBe('2026-10-25T17:42:08.315Z');
    expect(load({ doneAt: '2026-10-25T18:42:08.315+01:00' }).doneAt).toBe('2026-10-25T17:42:08.315Z');
  });

  it('drops a time that makes no sense, or on a set that is not done', () => {
    for (const doneAt of ['<img src=x onerror=alert(1)>', '', 5, null, [], {}, '0001-01-01T00:00:00Z', 'x'.repeat(1000)]) {
      expect(Object.hasOwn(load({ doneAt }), 'doneAt')).toBe(false);
    }
    expect(Object.hasOwn(load({ done: false, doneAt: '2026-10-25T17:42:08.315Z' }), 'doneAt')).toBe(false);
  });

  it('reads version 7 files, which had none', () => {
    const back = roundTrip({ ...seed(new Date('2026-10-26T12:00:00Z')), version: 7 });
    expect(back.version).toBe(SNAPSHOT_VERSION);
  });
});

describe('data the screens rely on', () => {
  const withSession = (edit: (s: ReturnType<typeof seed>['sessions'][number]) => void) => {
    const snap = seed(new Date('2026-10-26T12:00:00Z'));
    edit(snap.sessions[0]);
    return snap;
  };

  it('stores every workout start as ISO text, so sorting by text is by time', () => {
    const snap = seed(new Date('2026-10-26T12:00:00Z'));
    snap.sessions[0].startedAt = 'Tue, 27 Oct 2026 08:00:00 GMT';
    snap.sessions[1].startedAt = '2026-10-27T09:00:00+02:00';
    const out = roundTrip(snap);
    expect(out.sessions[0].startedAt).toBe('2026-10-27T08:00:00.000Z');
    expect(out.sessions[1].startedAt).toBe('2026-10-27T07:00:00.000Z');
    expect(out.sessions.every((s) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s.startedAt))).toBe(true);
    expect(() => roundTrip(withSession((s) => { s.startedAt = '+275760-01-01T00:00:00Z'; }))).toThrow('startedAt');
  });

  it('gives repeated block and set ids in a workout fresh ones', () => {
    const snap = withSession((s) => {
      s.blocks[1].id = s.blocks[0].id;
      s.blocks[1].items[0].sets[0].id = s.blocks[0].items[0].sets[0].id;
    });
    const s = roundTrip(snap).sessions.find((x) => x.id === snap.sessions[0].id)!;
    const blockIds = s.blocks.map((b) => b.id);
    const setIds = s.blocks.flatMap((b) => b.items.flatMap((it) => it.sets.map((x) => x.id)));
    expect(new Set(blockIds).size).toBe(blockIds.length);
    expect(new Set(setIds).size).toBe(setIds.length);
    expect(s.blocks[0].id).toBe(snap.sessions[0].blocks[0].id);
  });

  it('gives a gym without plates the usual ones', () => {
    const s = starter();
    s.gyms[0].plates = [];
    expect(roundTrip(s).gyms[0].plates.length).toBeGreaterThan(0);
  });
});

describe('parseSession', () => {
  it('refuses a workout the app could not load back', () => {
    const snap = seed(new Date('2026-10-26T12:00:00Z'));
    const s = structuredClone(snap.sessions[0]);
    expect(parseSession(s, snap).id).toBe(s.id);
    s.blocks[0].items[0].sets[0].weight = 2002.5;
    expect(() => parseSession(s, snap)).toThrow('must be between 0 and 2000');
    const many = structuredClone(snap.sessions[0]);
    many.blocks[0].items[0].sets = Array.from({ length: 101 }, (_, i) => ({ id: `s${i}`, type: 'working', weight: 20, reps: 5, done: true }));
    expect(() => parseSession(many, snap)).toThrow('more than 100 entries');
  });
});

describe('gym equipment and machines (snapshot 7)', () => {
  const at = new Date('2026-10-26T12:00:00Z');
  const raw = <T>(x: T) => JSON.parse(JSON.stringify(x));

  it('turns the bar of a version 6 gym into a Barbell kit', () => {
    const s = raw(starter());
    s.version = 6;
    delete s.gyms[0].kits;
    s.gyms[0].bar = 15;
    const back = roundTrip(s);
    expect(back.version).toBe(SNAPSHOT_VERSION);
    expect(back.gyms[0].kits).toEqual([{ id: 'barbell', name: 'Barbell', equipment: 'barbell', bar: 15, weights: [] }]);
    expect(Object.hasOwn(back.gyms[0], 'bar')).toBe(false);
    delete s.gyms[0].bar;
    expect(roundTrip(s).gyms[0].kits[0].bar).toBe(20);
    s.gyms[0].bar = '20';
    expect(() => roundTrip(s)).toThrow('gyms[0].bar: expected a number');
  });

  it('normalises kit weights, ids and names and never copies unknown keys', () => {
    const s = raw(starter());
    s.gyms[0].kits = [
      // NaN reaches the file as null (JSON has no NaN).
      { id: 'db', name: 'Dumbbells', equipment: 'dumbbell', weights: [5, 'x', NaN, 5, -2, 3000, 2.004] },
      JSON.parse('{"id":"db","name":"EZ bar","equipment":"barbell","bar":10,"weights":[],"__proto__":{"polluted":true},"extra":1}'),
      { id: 'ez2', name: 'ez BAR', equipment: 'barbell', bar: 7, weights: Array.from({ length: 10_000 }, (_, i) => i + 1) },
    ];
    const kits = roundTrip(s).gyms[0].kits;
    expect(kits[0].weights).toEqual([2, 5]);
    expect(kits[1].id).not.toBe('db');
    expect(kits[1].name).toBe('EZ bar');
    expect(Object.hasOwn(kits[1], 'extra')).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(kits[2].name).toBe('ez BAR 2');
    expect(kits[2].weights).toHaveLength(300);
    s.gyms[0].kits = [{ id: 'k', name: 'K', equipment: 'cable', weights: [] }];
    expect(() => roundTrip(s)).toThrow(/gyms\[0\]\.kits\[0\]\.equipment/);
  });

  it('normalises machines like kits', () => {
    const s = raw(starter());
    s.setups = [{
      gymId: 'gym', exerciseId: 'squat', note: '',
      machines: [
        { id: 'm', name: 'Plate-loaded', note: 'left one', weights: [61.3, 59, 59] },
        { id: 'm', name: 'plate-loaded', weights: [] },
      ],
    }];
    const [a, b] = roundTrip(s).setups[0].machines!;
    expect(a).toEqual({ id: 'm', name: 'Plate-loaded', note: 'left one', weights: [59, 61.3] });
    expect(b.id).not.toBe('m');
    expect(b.name).toBe('plate-loaded 2');
  });

  it('keeps the name of a de-duplicated kit within 40 characters', () => {
    const s = raw(starter());
    const long = 'x'.repeat(40);
    s.gyms[0].kits = [{ id: 'a', name: long, equipment: 'other', weights: [] }, { id: 'b', name: long, equipment: 'other', weights: [] }];
    const kits = roundTrip(s).gyms[0].kits;
    expect(kits[1].name.length).toBeLessThanOrEqual(40);
    expect(kits[1].name).not.toBe(kits[0].name);
    expect(roundTrip(roundTrip(s)).gyms[0].kits).toEqual(kits);
  });

  it('removes a kitId that is missing or for other equipment', () => {
    const s = raw(starter());
    s.gyms[0].kits.push({ id: 'db', name: 'Dumbbells', equipment: 'dumbbell', weights: [2, 4] });
    s.setups = [
      { gymId: 'gym', exerciseId: 'squat', note: '', kitId: 'barbell' },
      { gymId: 'gym', exerciseId: 'bench', note: '', kitId: 'nope' },
      { gymId: 'gym', exerciseId: 'incdb', note: '', kitId: 'barbell' },
    ];
    const setups = roundTrip(s).setups;
    expect(setups[0].kitId).toBe('barbell');
    expect(Object.hasOwn(setups[1], 'kitId')).toBe(false);
    expect(Object.hasOwn(setups[2], 'kitId')).toBe(false);
    expect(Object.hasOwn(parseExport(JSON.stringify(s)).setups[1], 'kitId')).toBe(false);
  });

  it('removes a machineId that is not in the setup for the exercise at the workout gym', () => {
    const snap = raw(seed(at));
    const session = snap.sessions[0];
    const item = session.blocks[0].items[0];
    snap.setups = snap.setups.filter((x: { exerciseId: string; gymId: string }) => !(x.exerciseId === item.exerciseId && x.gymId === session.gymId));
    snap.setups.push({ gymId: session.gymId, exerciseId: item.exerciseId, note: '', machines: [{ id: 'm1', name: 'Left', weights: [] }] });
    item.machineId = 'm1';
    const second = session.blocks[1].items[0];
    second.machineId = 'ghost';
    const back = roundTrip(snap).sessions.find((x) => x.id === session.id)!;
    expect(back.blocks[0].items[0].machineId).toBe('m1');
    expect(Object.hasOwn(back.blocks[1].items[0], 'machineId')).toBe(false);
    expect(Object.hasOwn(parseExport(JSON.stringify(snap)).sessions.find((x) => x.id === session.id)!.blocks[1].items[0], 'machineId')).toBe(false);
  });

  it('drops a dangling machineId from a finished workout and from the draft', () => {
    const snap = seed(at);
    const s = raw(snap.sessions[0]);
    s.blocks[0].items[0].machineId = 'ghost';
    expect(Object.hasOwn(parseSession(s, snap).blocks[0].items[0], 'machineId')).toBe(false);
    const draft = parseDraft({ session: s, rest: null }, snap)!;
    expect(Object.hasOwn(draft.session.blocks[0].items[0], 'machineId')).toBe(false);
    snap.setups.push({ gymId: s.gymId, exerciseId: s.blocks[0].items[0].exerciseId, note: '', machines: [{ id: 'ghost', name: 'Ghost', weights: [] }] });
    snap.setups.unshift(...snap.setups.splice(-1));
    expect(parseSession(s, snap).blocks[0].items[0].machineId).toBe('ghost');
  });

  it('round-trips data at the limits unchanged', () => {
    const snap = seed(at);
    const weights = Array.from({ length: LIMITS.weights }, (_, i) => (i + 1) * 0.5);
    snap.gyms[0].kits = Array.from({ length: LIMITS.kits }, (_, i) => ({
      id: `k${i}`, name: `Kit ${i}`, equipment: 'dumbbell' as const, weights,
    }));
    const ex = snap.exercises.find((e) => e.gymSpecific)!;
    snap.setups = snap.setups.filter((x) => !(x.exerciseId === ex.id && x.gymId === snap.gyms[0].id));
    snap.setups.push({
      gymId: snap.gyms[0].id, exerciseId: ex.id, note: '',
      machines: Array.from({ length: LIMITS.machines }, (_, i) => ({ id: `m${i}`, name: `Machine ${i}`, weights })),
    });
    expect(roundTrip(snap)).toEqual(raw(snap));
    const over = raw(snap);
    over.gyms[0].kits.push({ id: 'more', name: 'More', equipment: 'other', weights: [] });
    expect(roundTrip(over).gyms[0].kits).toHaveLength(LIMITS.kits);
  });
});
