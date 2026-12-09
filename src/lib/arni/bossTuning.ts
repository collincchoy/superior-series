/**
 * The one input every boss is tuned by: the level's difficulty (1–15; today's
 * levels use 1–10) and whether this is a hard-mode fight (Milestone 8; nothing
 * sets it yet). Pure, shared by every boss's config.
 *
 * At `hard: false` and a difficulty of 10 or less every boss is exactly as it
 * was before this input existed: the "push" below is 0 there. Above that (or
 * in hard mode) the fixed numbers tighten, always inside the floors and caps
 * each boss documents, so a fight stays beatable by a kid.
 */
export interface BossTuning {
  difficulty: number;
  hard: boolean;
}

/** A bare number is a difficulty, not hard (how the older call sites and tests spell it). */
export type TuningInput = number | BossTuning;

/** Bosses scale up to here; levels today use 1–10. */
export const MAX_BOSS_DIFFICULTY = 15;
/** Today's cap: nothing changes at or below it with `hard` false. */
export const TODAY_MAX_DIFFICULTY = 10;

export function tuningOf(input: TuningInput): BossTuning {
  return typeof input === "number" ? { difficulty: input, hard: false } : input;
}

/** The difficulty clamped to `min`–15 (rounded unless `round` is false). */
export function clampDifficulty(difficulty: number, min = 1, round = true): number {
  return Math.max(min, Math.min(MAX_BOSS_DIFFICULTY, round ? Math.round(difficulty) : difficulty));
}

/** How far past today's fights this is: each difficulty above 10 counts 1, hard mode adds 3 (0 to 8). */
export function pushOf(t: BossTuning, min = 1, round = true): number {
  return Math.max(0, clampDifficulty(t.difficulty, min, round) - TODAY_MAX_DIFFICULTY) + (t.hard ? 3 : 0);
}

/**
 * The difficulty the linear formulas (windups, speeds, throw rates) are fed:
 * up to 10 as is, then half a step per push, so a 15 is a 12.5 and not a 15.
 */
export function rampOf(t: BossTuning, min = 1, round = true): number {
  return Math.min(clampDifficulty(t.difficulty, min, round), TODAY_MAX_DIFFICULTY) + pushOf(t, min, round) / 2;
}
