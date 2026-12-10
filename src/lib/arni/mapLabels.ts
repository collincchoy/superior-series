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
/** "Move into the World Hub" button: height, and its pulse scale (it grows 6%). */
export const MOVE_IN_HEIGHT = 64;
export const MOVE_IN_PULSE = 1.06;

/** Centre y of the move-in button: its pulsing top edge clears the summary line by a margin. */
export function moveInButtonY(): number {
  return Math.ceil(SUMMARY_LINE_BOTTOM + 8 + (MOVE_IN_HEIGHT * MOVE_IN_PULSE) / 2);
}
