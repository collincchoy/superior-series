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

/**
 * Collin's concert score to beat, or null while none is set (the results card
 * then doesn't mention one). It is the "Score" on the concert's results card.
 */
export const TARGET_CONCERT_SCORE: number | null = 15158;

export const TARGET_TIMES: Partial<Record<LevelId, number>> = {
  "w1-1": 28182, // Sunny Start 0:28
  "w1-2": 47176, // Branch Hop 0:47
  "w1-3": 54172, // Thorny Trail 0:54
  "w1-4": 92386, // Lava Lake 1:32
  "w1-5": 65794, // Volcano Peak 1:06
  "w2-1": 52801, // Factory Gates 0:53
  "w2-2": 80190, // Crate Canyon 1:20
  "w2-3": 139787, // Peel Plant 2:20
  "w2-4": 112006, // Rotten Row 1:52
  "w2-5": 86032, // Rex's Throne 1:26
  "w3-1": 45503, // Snowy Foothills 0:46
  "w3-2": 62944, // The Big Climb 1:03
  "w3-3": 64310, // Icicle Caverns 1:04
  "w3-4": 61813, // Avalanche Pass 1:02
  "w3-5": 42783, // Banana Split's Lake 0:43
  "w4-1": 39335, // Banana Beach 0:39
  "w4-2": 68747, // Coral Drop 1:09
  "w4-3": 91617, // Sunken Ship 1:32
  "w4-4": 57312, // Tide Pools 0:57
  "w4-5": 108842, // Captain Plantain's Ship 1:49
  "w5-1": 39911, // Cloud Steps 0:40
  "w5-2": 70279, // Skyfall 1:10
  "w5-3": 66728, // Storm Tower 1:07
  "w5-4": 75872, // The Airship Chase 1:16
  "w5-5": 156293, // Rex's Airship 2:36
  "w3b-1": 72928, // The Goat Trail 1:13
  "w3b-2": 111562, // The Ram Halls 1:52
  "w3b-3": 146654, // The Screaming Tower 2:27
  "w4b-1": 54000, // Sunflowers 0:54
  "w4b-2": 64000, // Starry Night 1:04
};
