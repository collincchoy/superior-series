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
