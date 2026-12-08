import type { WaterDef } from "../../water.js";

/**
 * Dev sandbox for water and swimming (`?preview=on&level=water`; World 4: Lagoon).
 * The tide comes in and goes out on a timer: at low tide only the two pools
 * hold water; at high tide it floods the beach up to the ledge. Paddle down
 * for the coins in the first pool without fins (JUMP strokes up; at the
 * surface it hops you out). Bonk the amber between the pools for swim fins,
 * then swim fast in any direction with the arrows: the coin line and the egg
 * in the second pool come quickly. Nothing needs the fins.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const WATER_TEST_LEVEL: readonly string[] = [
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
  "..P.............................................N.",
  "############..........###########............#####",
  "############..........###########..oooooooo..#####",
  "############..o.o.o.o.###########............#####",
  "############..........###########..........E.#####",
  "##################################################",
];

/** Low tide fills the pools (rows 11–14, level with the beach); high tide floods the beach up to the ledge (row 8). */
export const WATER_TEST_DEF: WaterDef = {
  kind: "tide",
  low: 11,
  high: 8,
  lowMs: 5000,
  riseMs: 3000,
  highMs: 5000,
  fallMs: 3000,
  warnMs: 1500,
};
