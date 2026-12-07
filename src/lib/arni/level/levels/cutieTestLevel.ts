/**
 * Dev sandbox for Cutie and the goat guard (`?preview=on&level=cutie`).
 * Walk up to the guard by the main door (M): he shakes his head and shoves
 * you back. Hop up the scaffolds to Cutie (u) on the top one; touch her and
 * she follows you. Drop back down (the pit after the checkpoint is
 * bottomless: fall in and she pops back beside you) and bring her to the
 * guard: he melts, the door opens, and the nest is inside.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const CUTIE_TEST_LEVEL: readonly string[] = [
  "#.......................................",
  "#.........................##############",
  "#.......oo................##############",
  "#..........u..............##############",
  "#........=====............##############",
  "#.........................##############",
  "#....===..................##############",
  "#.........................##############",
  "#........===..............##...........#",
  "#......................................#",
  "#....===.............ooo...............#",
  "#.P.............C.........M........N...#",
  "##################..####################",
  "##################..####################",
];
