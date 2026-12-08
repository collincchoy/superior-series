import type { WaterDef } from "../../water.js";

/**
 * Dev sandbox for the Lagoon's minions on a tide (`?preview=on&level=tides`; the
 * water sandbox's beach and pools, with the Lagoon's look). At low tide the
 * beach is dry: the Peel Shark (T) lying on it is stranded, flopping, harmless
 * and stompable. When the tide comes in it floods the beach and the shark
 * swims, and lunges if you swim ahead of it; when the tide goes out it's
 * stranded again. The pools hold two more sharks (they patrol, telegraph with
 * a lifted fin and open mouth, lunge, and tire out: stomp one from above while
 * it's tired, or whip it). Puffnanas (z) puff up into spikes when you get close:
 * stomping a spiky one hurts, so wait out the puff or whip it. Nothing needs
 * the fins (the amber).
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const TIDES_TEST_LEVEL: readonly string[] = [
  "..................................................",
  "..................................................",
  "..................................................",
  "..................................................",
  "..................................................",
  "..................................................",
  "..................................................",
  "......ooo.........................................",
  ".....#####.................l......................",
  "..................................................",
  "..P....T.z.................z....................N.",
  "############..........###########............#####",
  "############..........###########..oooooooo..#####",
  "############..o.T.o.o.###########.....T......#####",
  "############..........###########..........z.#####",
  "##################################################",
];

/** Low tide fills the pools (rows 11–14, level with the beach); high tide floods the beach up to the ledge (row 8). */
export const TIDES_TEST_DEF: WaterDef = {
  kind: "tide",
  low: 11,
  high: 8,
  lowMs: 5000,
  riseMs: 3000,
  highMs: 5000,
  fallMs: 3000,
  warnMs: 1500,
};
