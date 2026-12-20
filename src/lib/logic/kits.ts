import type { Kit } from '../model';
import { LIMITS, NAME_MAX, clampNumber, cleanText } from './limits';
import { uniqueName } from './machines';
import { cleanWeights } from './weights';

/**
 * A gym's kits as they may be stored: at most `LIMITS.kits`, names trimmed and unique (ignoring case), ids unique (a
 * missing or repeated id gets `newId()`), `bar` rounded to 0.01 within 0–100, weights ascending and unique.
 */
export function cleanKits(kits: readonly Kit[], newId: () => string): Kit[] {
  const ids = new Set<string>();
  const names: string[] = [];
  return kits.slice(0, LIMITS.kits).map((k) => {
    let id = typeof k.id === 'string' ? k.id : '';
    while (!id || ids.has(id)) id = newId();
    ids.add(id);
    const name = uniqueName(cleanText(k.name, NAME_MAX, 'Equipment'), names);
    names.push(name);
    return {
      id,
      name,
      equipment: k.equipment,
      ...(k.bar === undefined ? {} : { bar: Math.round(clampNumber(k.bar, 0, 100, 20) * 100) / 100 }),
      weights: cleanWeights(k.weights, LIMITS.weights),
    };
  });
}
