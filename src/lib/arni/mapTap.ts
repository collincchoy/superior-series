/**
 * Tapping a level on a world's list. A mouse click plays it (as ever); on
 * touch the first tap only selects it (showing its trophies) and a second tap
 * on the same one plays. `armed` is the slot a touch tap selected last.
 */
export function tapOnLevel(o: { touch: boolean; armed: number | null; slot: number }): { play: boolean; armed: number | null } {
  if (!o.touch) return { play: true, armed: null };
  if (o.armed === o.slot) return { play: true, armed: null };
  return { play: false, armed: o.slot };
}
