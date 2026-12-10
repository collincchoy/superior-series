/**
 * A one-time hint teaching the base slam (↓ in mid-air; Arni 2 preview, B2).
 * It is shown once, in the first level where a slam matters (something it can
 * break, crack or press), and remembered in the preview save (`slamHintSeen`).
 */
import { parseLevel } from "./level/parseLevel.js";
import { levelRows, levelsInPlay, type LevelDef } from "./level/levels/index.js";
import type { SaveData } from "./save.js";

/** Does a map hold something a slam works on: a crate, boulder, thin ice or pound switch? */
export function slamMatters(rows: readonly string[]): boolean {
  for (const row of parseLevel(rows).tiles)
    for (const t of row) if (t === "crate" || t === "boulder" || t === "thinIce" || t === "poundSwitch") return true;
  return false;
}

/** The first level (in play order, preview maps) where a slam matters. */
export function firstSlamLevelId(levels: readonly LevelDef[]): string | undefined {
  for (const l of levels) if (slamMatters(levelRows(l, true))) return l.id;
  return undefined;
}

/** The hint's words, with the controls the player really has (like powerHint). */
export function slamHintText(touch: boolean): string {
  return touch ? "Slam ▼ in the air\nto break what's below" : "Press ↓ in the air\nto slam what's below";
}

/** Is the slam hint due as this level starts? */
export function slamHintDue(save: SaveData, levelId: string, preview: boolean): boolean {
  if (!preview || save.slamHintSeen) return false;
  return levelId === firstSlamLevelId(levelsInPlay(true));
}

export function markSlamHintSeen(s: SaveData): SaveData {
  return s.slamHintSeen ? s : { ...s, slamHintSeen: true };
}
