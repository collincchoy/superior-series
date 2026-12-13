/**
 * Target times ("ghost times"), in milliseconds, baked into the build (Arni 2
 * preview). Beat a level's target (best time at or under it) to win its
 * stopwatch badge. The badge gives no egg and never counts toward trophies.
 * A level with no entry here has no badge at all.
 *
 * How they get here: play the levels normally (preview on), then whip the
 * Best Times board in the World Hub and tap Share. The shared text has one
 * paste-ready line per level (`"w3-1": 45200, // Snowy Foothills 0:45`, from
 * levelTimes.shareText): hand it to Claude to paste below and commit.
 *
 * Later (not built): a visible ghost Arni replaying the run that set the
 * target. Recording it needs LevelScene to sample Arni each physics step or
 * so (elapsed ms, x, y, facing, pose, baby or full size), delta-encoded and
 * ending at the win (the seam: LevelScene.win, beside the best time). One run
 * is far too big for the save, so it would be shared like the times and baked
 * into its own module per level; a ghost scene would then draw a see-through
 * Arni following the samples by elapsed time.
 */
import type { LevelId } from "./levelId.js";

export const TARGET_TIMES: Partial<Record<LevelId, number>> = {};
