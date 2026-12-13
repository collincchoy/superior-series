/**
 * Target times ("ghost times"), in milliseconds, baked into the build (Arni 2
 * preview). Beat a level's target (best time at or under it) to win its
 * stopwatch badge. The badge gives no egg and never counts toward trophies.
 * A level with no entry here has no badge at all.
 *
 * How they get here: play with `?preview=on&dev=record` (or the dev panel's
 * "Record target times" switch), finish a level, and tap "Save as target" on
 * the end card. The dev panel's "Target times" box then holds paste-ready
 * lines; hand them to Claude to paste below and commit.
 *
 * Later (not built): a visible ghost Arni replaying the run that set the
 * target. See targetRecorder.ts for what recording that run would need.
 */
import type { LevelId } from "./levelId.js";

export const TARGET_TIMES: Partial<Record<LevelId, number>> = {};
