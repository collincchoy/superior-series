/**
 * Best times and the stopwatch badge (Arni 2 preview). Pure: the scenes only
 * draw what these return.
 *
 * - Only a **perfect run** counts for time: the goal (never the secret exit)
 *   with every egg and every baddie, all in that one run. A level's **best
 *   time** is its fastest perfect run, kept in the preview save's level record
 *   (`LevelRecord.perfectMs`). A dev sandbox or a failed run never records one.
 * - The **stopwatch** stays hidden until the level's three trophies are earned
 *   (over any number of runs), which every perfect run does at once. Then its
 *   **target time** (targetTimes.ts) shows, and a best time at or under it wins
 *   the badge, worked out from the save each time.
 * - The first unlock in the whole game, on a level with a target, explains the
 *   challenge on the end card, once (`SaveData.stopwatchIntroSeen`).
 * - The badge gives no egg and stays out of every trophy count: levelTrophies,
 *   worldTrophyCount and the accolades never see it.
 */
import { ARNI_LEVEL_IDS, isLevelId, type LevelId } from "./levelId.js";
import { LEVELS, levelById, type WorldId } from "./level/levels/index.js";
import type { SaveData } from "./save.js";
import type { Trophies } from "./victory.js";
import { levelTrophies, type Trophy } from "./trophyRow.js";

export type TargetTimes = Partial<Record<LevelId, number>>;

/** "m:ss", rounded to the second, as the end card has always shown a time. */
export function formatTime(ms: number): string {
  const secs = Math.round(Math.max(0, ms) / 1000);
  const s = secs % 60;
  return `${Math.floor(secs / 60)}:${s < 10 ? "0" : ""}${s}`;
}

/** A level's best perfect run (ms), or null when it has none yet. */
export function bestTime(save: SaveData, levelId: string): number | null {
  const ms = save.levels[levelId]?.perfectMs;
  return typeof ms === "number" ? ms : null;
}

/** The goal, every egg and every baddie in this one run; never out through the secret exit. */
export function isPerfect(t: Trophies, secret: boolean): boolean {
  return !secret && t.goal && t.eggs && t.foes;
}

/** All three of a level's trophies are earned (over any runs), so its stopwatch shows. */
export function stopwatchUnlocked(save: SaveData, levelId: string): boolean {
  const row = levelTrophies(save, levelId);
  return !!row && row.every((t) => t.earned);
}

/** The end card has explained the stopwatch: it never does again. */
export function markStopwatchIntro(s: SaveData): SaveData {
  return s.stopwatchIntroSeen ? s : { ...s, stopwatchIntroSeen: true };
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

/** One run, as the end card counts it. */
export interface EndRun {
  timeMs: number;
  eggs: number;
  eggsTotal: number;
  foesLeft: number;
  foesTotal: number;
  /** Out through the secret exit, which never counts for time. */
  secret: boolean;
}

/** "Missed 1 egg, 2 baddies", or null when the run got everything. */
export function missedText(run: EndRun): string | null {
  const parts: string[] = [];
  const eggs = Math.max(0, run.eggsTotal - run.eggs);
  if (eggs) parts.push(`${eggs} egg${eggs === 1 ? "" : "s"}`);
  if (run.foesLeft > 0) parts.push(`${run.foesLeft} badd${run.foesLeft === 1 ? "ie" : "ies"}`);
  return parts.length ? `Missed ${parts.join(", ")}` : null;
}

export interface EndTimes {
  /** "Time: 0:45 · Best: 0:49", or "Time: 0:41 · Missed 1 egg". */
  text: string;
  newBest: boolean;
  /** The stopwatch beside the time; `pop` when it appeared or lit up on this run. */
  stopwatch: (Stopwatch & { pop: boolean }) | null;
  /** The one-time explanation, shown in place of the card's blurb. */
  intro: string | null;
}

/**
 * Everything the end card's time row shows, from the save before and after
 * this run was recorded. The layout is the card's usual one: the time, a
 * "New best!" tag, and the stopwatch with its target.
 */
export function endTimes(before: SaveData, after: SaveData, levelId: string, run: EndRun, targets: TargetTimes): EndTimes {
  const time = `Time: ${formatTime(run.timeMs)}`;
  const wasUnlocked = stopwatchUnlocked(before, levelId);
  const perfect = !run.secret && run.eggsTotal > 0 && run.eggs >= run.eggsTotal && run.foesTotal > 0 && run.foesLeft === 0;
  let text = time;
  let newBest = false;
  if (perfect) {
    const line = endTimeLine(run.timeMs, bestTime(before, levelId));
    text = line.text;
    newBest = line.newBest;
  } else if (wasUnlocked && !run.secret) {
    const missed = missedText(run);
    if (missed) text = `${time} · ${missed}`;
  }
  const was = stopwatch(before, levelId, targets);
  const now = stopwatch(after, levelId, targets);
  const sw = now ? { ...now, pop: !was || (now.earned && !was.earned) } : null;
  const intro =
    now && !was && !before.stopwatchIntroSeen
      ? `New challenge! Every egg and baddie in one run, under ${formatTime(now.targetMs)}${now.earned ? "… and you did it!" : ""}`
      : null;
  return { text, newBest, stopwatch: sw, intro };
}

export interface Stopwatch {
  targetMs: number;
  earned: boolean;
}

/** A level's stopwatch badge, or null when it has no target time or isn't unlocked yet. */
export function stopwatch(save: SaveData, levelId: string, targets: TargetTimes): Stopwatch | null {
  const targetMs = isLevelId(levelId) ? targets[levelId] : undefined;
  if (typeof targetMs !== "number" || !stopwatchUnlocked(save, levelId)) return null;
  const best = bestTime(save, levelId);
  return { targetMs, earned: best !== null && best <= targetMs };
}

export interface StartMedals {
  trophies: Trophy[];
  stopwatch: Stopwatch | null;
}

/** The medals shown as a level starts: its 3 trophies and its stopwatch (once unlocked, with a target), until all are won. */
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
  /** Its best perfect run, or null when it has none yet ("Go for it!"). */
  bestMs: number | null;
  stopwatch: Stopwatch | null;
}

/** Every level whose stopwatch is unlocked (or that has a time), in play order, with its best perfect run and stopwatch. */
export function bestTimesRows(save: SaveData, targets: TargetTimes): BestTimeRow[] {
  const out: BestTimeRow[] = [];
  for (const l of LEVELS) {
    const bestMs = bestTime(save, l.id);
    if (bestMs !== null || stopwatchUnlocked(save, l.id)) out.push({ levelId: l.id, world: l.world, name: l.name, bestMs, stopwatch: stopwatch(save, l.id, targets) });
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
