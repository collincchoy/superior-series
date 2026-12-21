/**
 * Next Level goes by way of the level map (Arni 2 preview): Arni walks from
 * the beaten level's stop to the next one's, then that level starts.
 */

/** Indexes into LEVELS: the level just beaten and the one after it. */
export interface MapAdvance {
  from: number;
  to: number;
}

export const MAP_ADVANCE = {
  /** On the beaten level's stop before he sets off. */
  waitMs: 600,
  walkMs: 1000,
  /** On the next stop before its level starts. */
  arriveMs: 550,
} as const;

/** The walk as places on the map shown; null when either stop isn't on it, or the next is locked. */
export function advanceSlots(shown: readonly number[], a: MapAdvance | undefined, open: (levelIndex: number) => boolean): MapAdvance | null {
  if (!a) return null;
  const from = shown.indexOf(a.from);
  const to = shown.indexOf(a.to);
  return from >= 0 && to >= 0 && open(a.to) ? { from, to } : null;
}
