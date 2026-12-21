/**
 * Every level's id, as a typed union, in play order. `levels/index.ts` keys
 * levels by plain strings (its save keys predate this); tables that are typed
 * by hand, like the baked target times (targetTimes.ts), use `LevelId` so a
 * typo fails typecheck. `levelTimes.test.ts` keeps this list equal to LEVEL_IDS.
 */
export const ARNI_LEVEL_IDS = [
  "w1-1", "w1-2", "w1-3", "w1-4", "w1-5",
  "w2-1", "w2-2", "w2-3", "w2-4", "w2-5",
  "w3-1", "w3-2", "w3-3", "w3-4", "w3-5",
  "w4-1", "w4-2", "w4-3", "w4-4", "w4-5",
  "w5-1", "w5-2", "w5-3", "w5-4", "w5-5",
  "w3b-1", "w3b-2", "w3b-3", "w3b-4",
  "w4b-1", "w4b-2",
] as const;

export type LevelId = (typeof ARNI_LEVEL_IDS)[number];

export function isLevelId(id: string): id is LevelId {
  return (ARNI_LEVEL_IDS as readonly string[]).indexOf(id) >= 0;
}
