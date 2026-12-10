/** Where the level map's region and world titles sit (y), pinned so the live map never moves. */
export const MAP_ROW_Y = [290, 556] as const;
/** The single-world map's row (Arni 2 preview only). */
export const WORLD_ROW_Y = 420;

/**
 * Live: a title sits 140 above its row (the world title above the single row, at 280). Preview: higher and at
 * the top row's height, so Arni's marker (lifted further in the preview) never covers it.
 */
export function mapTitleY(kind: "region0" | "region1" | "world", preview: boolean): number {
  if (!preview) return kind === "world" ? WORLD_ROW_Y - 140 : MAP_ROW_Y[kind === "region0" ? 0 : 1] - 140;
  return (kind === "region1" ? MAP_ROW_Y[1] : MAP_ROW_Y[0]) - 150;
}

/** The preview summary line under the map title (centre y, font 20px + stroke) and its bottom edge. */
export const SUMMARY_LINE_Y = 118;
export const SUMMARY_LINE_BOTTOM = SUMMARY_LINE_Y + 16;
/** A level stop's radius, its trophy medals' radius, and how far the medals' centres sit above the stop's edge. */
export const NODE_R = 46;
export const MEDAL_R = 20;
export const MEDAL_ABOVE = 28;
/** The top of the highest trophy medals (slot 2 of the first row sits at MAP_ROW_Y[0], with no offset). */
export const MEDAL_TOP = MAP_ROW_Y[0] - NODE_R - MEDAL_ABOVE - MEDAL_R;

/** "Move into the World Hub" button: height, outline width, and its pulse scale (it grows 6%). */
export const MOVE_IN_HEIGHT = 40;
export const MOVE_IN_STROKE = 5;
export const MOVE_IN_PULSE = 1.06;

/** Half the button's height at the top of its pulse, outline included. */
export function moveInHalfHeight(): number {
  return ((MOVE_IN_HEIGHT + MOVE_IN_STROKE) * MOVE_IN_PULSE) / 2;
}

/**
 * Centre y of the move-in button: it fits in the gap between the summary line and the first row's
 * medals, with the same margin above and below, even at the top of its pulse.
 */
export function moveInButtonY(): number {
  return Math.round((SUMMARY_LINE_BOTTOM + MEDAL_TOP) / 2);
}
