/**
 * Dev sandbox for World 5's terrain (`?preview=on&level=sky`): a staircase of
 * clouds (+) you jump up through and stand on (they squash a little and puff,
 * no bounce), a row of balloon platforms (0) over a pit (stand on one and it
 * wobbles for a second, pops, and grows back after about 4 s: keep moving!), a
 * bobbing island (Q) that carries you across a second pit, and more clouds
 * before the nest. Nothing here needs any power.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const SKY_TEST_LEVEL: readonly string[] = [
  "........................................................",
  "........................................................",
  "........................................................",
  "........................................................",
  "........................................................",
  ".............o..........................................",
  "............+++.........................................",
  ".........o.................................oo...........",
  "........+++...............................++++..........",
  ".....o............o..o..o..o.......o....................",
  "....+++...........0..0..0..0......Q.....................",
  "..P.............C..............C............ooo...N.....",
  "#################..............##......#################",
  "#################..............##......#################",
  "#################^^^^^^^^^^^^^^##^^^^^^#################",
];
