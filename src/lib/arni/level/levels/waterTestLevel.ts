import type { WaterDef } from "../../water.js";

/**
 * Dev sandbox for water (`?preview=on&level=water`; World 4: Lagoon).
 * The tide comes in and goes out on a timer: at low tide only the pool in
 * the middle holds water; at high tide it floods the beach up to the
 * ledges. Swimming comes later: for now water is just the line and its
 * overlay, so Arni walks the pool floor and jumps out as on land.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const WATER_TEST_LEVEL: readonly string[] = [
  "..................................................",
  "..................................................",
  "..................................................",
  "..................................................",
  "..................................................",
  "..................................................",
  "............o.o.o.................................",
  "..................................................",
  "...........######..............######.............",
  "..................................................",
  "..P..............................................N",
  "###############............#######################",
  "###############....o..o....#######################",
  "##################################################",
];

/** Low tide fills the pool (rows 11–12); high tide floods the beach up to the ledges (row 8). */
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
