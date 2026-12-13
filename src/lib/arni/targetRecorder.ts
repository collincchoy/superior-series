/**
 * Recording target times (dev only, Arni 2 preview). The site is static, so
 * targets are baked into targetTimes.ts; this is how the user records them.
 *
 * 1. Switch recording on: `?preview=on&dev=record`, or the dev panel's "Record
 *    target times" (this visit only, like "Show every decoration").
 * 2. Finish a level: a run faster than the level's target (or the first
 *    one, when it has none) is kept as the target by itself
 *    (autoRecordTarget); a slower one can still be kept with "Save 0:52 as
 *    target" under the end card. Kept times stay on this device
 *    (RECORDED_TARGETS_KEY), apart from both saves. While recording, recorded times stand in for the baked ones, so
 *    the stopwatch badge can be tried at once.
 * 3. The dev panel's "Target times" box holds paste-ready lines
 *    (exportTargets) with a Copy button: hand them to Claude to commit into
 *    targetTimes.ts.
 *
 * Seam for a later ghost Arni (not built): `recordTarget` is where the run's
 * replay would be kept beside its time. Recording it needs LevelScene to
 * sample Arni each physics step or so (elapsed ms, x, y, facing, pose, baby or
 * full size), delta-encoded to stay small, ending at the win. One run is far
 * too big for the save, so it would be exported like the times (or as a file)
 * and baked into its own module per level; a GhostScene would then draw a
 * see-through Arni following the samples by elapsed time.
 */
import { LEVELS } from "./level/levels/index.js";
import { ARNI_LEVEL_IDS, isLevelId, type LevelId } from "./levelId.js";
import { formatTime, type TargetTimes } from "./levelTimes.js";
import { isPreview } from "./preview.js";
import { gameStorage, sessionStore } from "./storage.js";
import { TARGET_TIMES } from "./targetTimes.js";

/** Session storage: target recording is on for this visit. */
export const DEV_RECORD_KEY = "arni-dev-record";
/** Local storage: the target times recorded on this device (level id → ms). Never part of a save. */
export const RECORDED_TARGETS_KEY = "arni-dev-targets";

interface Readable {
  getItem(key: string): string | null;
}
interface KeyValue extends Readable {
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Recording is on: `?dev=record` in the URL, or switched on in the dev panel for this visit (`session`). */
export function recordsTargets(search: string, session: Readable): boolean {
  if (/[?&]dev=record(?:&|$)/.test(search)) return true;
  try {
    return session.getItem(DEV_RECORD_KEY) === "on";
  } catch {
    return false;
  }
}

export function setRecording(session: KeyValue, on: boolean): void {
  try {
    if (on) session.setItem(DEV_RECORD_KEY, "on");
    else session.removeItem(DEV_RECORD_KEY);
  } catch {
    // Blocked storage: nothing to switch.
  }
}

/** The times recorded on this device; junk (unknown levels, bad numbers, corrupt JSON) is dropped. */
export function loadRecorded(storage: Readable): TargetTimes {
  const out: TargetTimes = {};
  try {
    const raw = storage.getItem(RECORDED_TARGETS_KEY);
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (typeof data !== "object" || data === null || Array.isArray(data)) return out;
    const rec = data as Record<string, unknown>;
    for (const id of Object.keys(rec)) {
      const ms = rec[id];
      if (isLevelId(id) && typeof ms === "number" && isFinite(ms) && ms > 0) out[id] = Math.round(ms);
    }
  } catch {
    // Corrupt or blocked: nothing recorded.
  }
  return out;
}

/** Keep `ms` as this level's recorded target (replacing any earlier one). */
export function recordTarget(storage: KeyValue, levelId: LevelId, ms: number): TargetTimes {
  const next: TargetTimes = { ...loadRecorded(storage), [levelId]: Math.round(ms) };
  try {
    storage.setItem(RECORDED_TARGETS_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: it just won't be kept.
  }
  return next;
}

export interface AutoRecord {
  /** This run became the level's recorded target. */
  saved: boolean;
  /** The target in force before this run (recorded, else baked), or null when there was none. */
  previousMs: number | null;
}

/**
 * While recording, a finished run becomes the level's target by itself when
 * the level has none yet or the run beats the one in force (a recorded time,
 * else the baked one). A slower run leaves it alone: "Save as target" on the
 * end card still takes it on purpose (to loosen a target).
 */
export function autoRecordTarget(storage: KeyValue, levelId: LevelId, runMs: number, baked: TargetTimes): AutoRecord {
  const current = activeTargets(baked, loadRecorded(storage), true)[levelId];
  const previousMs = typeof current === "number" ? current : null;
  const ms = Math.round(runMs);
  if (previousMs !== null && ms >= previousMs) return { saved: false, previousMs };
  recordTarget(storage, levelId, ms);
  return { saved: true, previousMs };
}

export function clearRecorded(storage: KeyValue): void {
  try {
    storage.removeItem(RECORDED_TARGETS_KEY);
  } catch {
    // Blocked storage: nothing was kept.
  }
}

/** The targets in force: the baked ones, with recorded ones on top while recording. */
export function activeTargets(baked: TargetTimes, recorded: TargetTimes, recording: boolean): TargetTimes {
  return recording ? { ...baked, ...recorded } : baked;
}

/** Paste-ready lines for TARGET_TIMES, in play order: `  "w3-1": 52340, // Snowy Foothills 0:52`. */
export function exportTargets(recorded: TargetTimes): string {
  const lines: string[] = [];
  for (const id of ARNI_LEVEL_IDS) {
    const ms = recorded[id];
    if (typeof ms !== "number") continue;
    const def = LEVELS.filter((l) => l.id === id)[0];
    lines.push(`  "${id}": ${ms}, // ${def ? def.name : id} ${formatTime(ms)}`);
  }
  return lines.join("\n");
}

// ── In the game ────────────────────────────────────────────────────

/** Recording is on right now (preview only). */
export function recordingNow(): boolean {
  return isPreview() && recordsTargets(location.search, sessionStore());
}

/** The target times the scenes use: baked, or with this device's recorded ones on top while recording. */
export function targetsInPlay(): TargetTimes {
  return activeTargets(TARGET_TIMES, recordingNow() ? loadRecorded(gameStorage()) : {}, recordingNow());
}
