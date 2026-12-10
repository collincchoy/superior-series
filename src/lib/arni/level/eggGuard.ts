import { parseLevel } from "./parseLevel.js";

/**
 * The egg ids a map holds: an egg's id is its index in spawn order (see Pickups),
 * so a level's saved eggs line up only if both maps hold the same number of them.
 */
export function eggIds(rows: readonly string[]): string[] {
  const ids: string[] = [];
  let n = 0;
  for (const s of parseLevel(rows).spawns) if (s.kind === "egg") ids.push(String(n++));
  return ids;
}

/** Why a level's `previewRows` would break its saved eggs, or null when they match `rows`. */
export function previewEggMismatch(def: { rows: readonly string[]; previewRows?: readonly string[] }): string | null {
  if (!def.previewRows) return null;
  const live = eggIds(def.rows);
  const preview = eggIds(def.previewRows);
  if (live.length !== preview.length) return `previewRows has ${preview.length} eggs, rows has ${live.length}`;
  if (live.join(",") !== preview.join(",")) return `egg ids differ: rows ${live.join(",")}, previewRows ${preview.join(",")}`;
  return null;
}
