// Values typed into forms, kept within what the data check (repo/validate.ts) accepts. Saved data outside those
// limits would be refused the next time the app starts.

/** A number in [min, max]: out of range is clamped, empty or not a number gives `fallback`. */
export function clampNumber(value: number, min: number, max: number, fallback: number, integer = false): number {
  if (!Number.isFinite(value)) return fallback;
  const v = integer ? Math.round(value) : value;
  return Math.min(max, Math.max(min, v));
}

/** Trimmed, single-spaced and at most `max` characters; `fallback` when nothing is left. */
export function cleanText(text: string, max: number, fallback: string): string {
  const t = text.trim().replace(/\s+/g, ' ').slice(0, max).trim();
  return t || fallback;
}

/**
 * The most of each list that loads. Anything that adds to stored data (imports, store functions) must stay
 * within these, or the next start finds the data unreadable.
 */
export const LIMITS = {
  gyms: 50, exercises: 2000, setups: 20000, routines: 500, sessions: 20000, body: 20000,
  /** Per workout or routine. */
  blocks: 100,
  /** Exercises per block (a superset). */
  items: 10,
  /** Sets per exercise in a workout. */
  sets: 100,
  /** Equipment per gym. */
  kits: 20,
  /** Machines per gym setup. */
  machines: 12,
  /** Weights in one kit's or machine's list. */
  weights: 300,
} as const;

/** The longest gym, kit or machine name. */
export const NAME_MAX = 40;
