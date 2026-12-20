import type { Kit } from '../model';
import { clampNumber, cleanText } from './limits';
import { uniqueName } from './machines';
import { cleanWeights } from './weights';

/** Limits for a gym's kits (same numbers as validate.ts). */
const MAX_KITS = 20;
const MAX_WEIGHTS = 300;

/**
 * A gym's kits as they may be stored: at most 20, names trimmed and unique (ignoring case), ids unique (a
 * missing or repeated id gets `newId()`), `bar` rounded to 0.01 within 0–100, weights ascending and unique.
 */
export function cleanKits(kits: readonly Kit[], newId: () => string): Kit[] {
  const ids = new Set<string>();
  const names: string[] = [];
  return kits.slice(0, MAX_KITS).map((k) => {
    let id = typeof k.id === 'string' ? k.id : '';
    while (!id || ids.has(id)) id = newId();
    ids.add(id);
    const name = uniqueName(cleanText(k.name, 40, 'Equipment'), names);
    names.push(name);
    return {
      id,
      name,
      equipment: k.equipment,
      ...(k.bar === undefined ? {} : { bar: Math.round(clampNumber(k.bar, 0, 100, 20) * 100) / 100 }),
      weights: cleanWeights(k.weights, MAX_WEIGHTS),
    };
  });
}
