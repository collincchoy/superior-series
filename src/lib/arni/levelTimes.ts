/**
 * Best times and the stopwatch badge (Arni 2 preview). Pure: the scenes only
 * draw what these return.
 *
 * - A level's **best time** is its fastest finished run (the goal or the secret
 *   exit), kept in the preview save's level record (`LevelRecord.bestMs`). A
 *   dev sandbox or a failed run never records one.
 * - A **target time** is baked in (targetTimes.ts). A best time at or under it
 *   wins the level's **stopwatch badge**, worked out from the save each time
 *   (nothing extra is stored). The badge gives no egg and stays out of every
 *   trophy count: levelTrophies, worldTrophyCount and the accolades never see it.
 */
import { ARNI_LEVEL_IDS, isLevelId, type LevelId } from "./levelId.js";
import { LEVELS, levelById, type WorldId } from "./level/levels/index.js";
import type { SaveData } from "./save.js";
import { levelTrophies, type Trophy } from "./trophyRow.js";

export type TargetTimes = Partial<Record<LevelId, number>>;

/** "m:ss", rounded to the second, as the end card has always shown a time. */
export function formatTime(ms: number): string {
  const secs = Math.round(Math.max(0, ms) / 1000);
  const s = secs % 60;
  return `${Math.floor(secs / 60)}:${s < 10 ? "0" : ""}${s}`;
}

/** A level's best finished time (ms), or null when it has none yet. */
export function bestTime(save: SaveData, levelId: string): number | null {
  const ms = save.levels[levelId]?.bestMs;
  return typeof ms === "number" ? ms : null;
}

export interface TimeLine {
  text: string;
  /** This run beat the best from before it ("New best!"). */
  newBest: boolean;
}

/**
 * The end card's time line: "Time: 0:57 · Best: 0:49". `prevBestMs` is the best
 * from *before* this run (null on a first finish, which shows just the time),
 * so a new best shows the time it beat.
 */
export function endTimeLine(timeMs: number, prevBestMs: number | null): TimeLine {
  const time = `Time: ${formatTime(timeMs)}`;
  if (prevBestMs === null) return { text: time, newBest: false };
  return { text: `${time} · Best: ${formatTime(prevBestMs)}`, newBest: timeMs < prevBestMs };
}

export interface Stopwatch {
  targetMs: number;
  earned: boolean;
}

/** A level's stopwatch badge, or null when it has no target time. */
export function stopwatch(save: SaveData, levelId: string, targets: TargetTimes): Stopwatch | null {
  const targetMs = isLevelId(levelId) ? targets[levelId] : undefined;
  if (typeof targetMs !== "number") return null;
  const best = bestTime(save, levelId);
  return { targetMs, earned: best !== null && best <= targetMs };
}

export interface StartMedals {
  trophies: Trophy[];
  stopwatch: Stopwatch | null;
}

/** The medals shown as a level starts: its 3 trophies and its stopwatch (if it has a target), until all are won. */
export function startMedals(save: SaveData, levelId: string, targets: TargetTimes): StartMedals | null {
  const trophies = levelTrophies(save, levelId);
  if (!trophies) return null;
  const sw = stopwatch(save, levelId, targets);
  const missing = trophies.some((t) => !t.earned) || (!!sw && !sw.earned);
  return missing ? { trophies, stopwatch: sw } : null;
}

/** x of each of `count` medals `gap` apart, the row centred on 0. */
export function medalRowXs(count: number, gap: number): number[] {
  const xs: number[] = [];
  for (let i = 0; i < count; i++) xs.push((i - (count - 1) / 2) * gap);
  return xs;
}

/** The level map's words for a level's times: "Best 0:49 · Under 0:45 ✓". Null with neither. */
export function timeSummary(save: SaveData, levelId: string, targets: TargetTimes): string | null {
  const parts: string[] = [];
  const best = bestTime(save, levelId);
  if (best !== null) parts.push(`Best ${formatTime(best)}`);
  const sw = stopwatch(save, levelId, targets);
  if (sw) parts.push(`Under ${formatTime(sw.targetMs)} ${sw.earned ? "✓" : "✗"}`);
  return parts.length ? parts.join(" · ") : null;
}

// ── The hub's Best Times board ─────────────────────────────────────

export interface BestTimeRow {
  levelId: string;
  world: WorldId;
  name: string;
  bestMs: number;
  stopwatch: Stopwatch | null;
}

/** Every level with a best time, in play order, with its stopwatch badge (if it has a target). */
export function bestTimesRows(save: SaveData, targets: TargetTimes): BestTimeRow[] {
  const out: BestTimeRow[] = [];
  for (const l of LEVELS) {
    const bestMs = bestTime(save, l.id);
    if (bestMs !== null) out.push({ levelId: l.id, world: l.world, name: l.name, bestMs, stopwatch: stopwatch(save, l.id, targets) });
  }
  return out;
}

/** Paste-ready lines for TARGET_TIMES, in play order: `  "w3-1": 52340, // Snowy Foothills 0:52`. */
export function exportTargets(times: TargetTimes): string {
  const lines: string[] = [];
  for (const id of ARNI_LEVEL_IDS) {
    const ms = times[id];
    if (typeof ms !== "number") continue;
    const def = levelById(id);
    lines.push(`  "${id}": ${ms}, // ${def ? def.name : id} ${formatTime(ms)}`);
  }
  return lines.join("\n");
}

/**
 * What the Best Times board's Share button sends (a text message, Claude,
 * Notes…): a title, then one line per level that is readable and also
 * paste-ready for targetTimes.ts, so a player's best times can become the
 * targets.
 */
export function shareText(save: SaveData): string {
  const times: TargetTimes = {};
  for (const id of ARNI_LEVEL_IDS) {
    const ms = bestTime(save, id);
    if (ms !== null) times[id] = ms;
  }
  const lines = exportTargets(times);
  return lines ? `Arni vs. Rex: my best times\n${lines}` : "Arni vs. Rex: no best times yet";
}
