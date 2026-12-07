/**
 * Dev sandbox for World 3's ice (`?preview=on&level=ice`).
 * Slide along the ice (I) and stop before the thorn gap, then cross the
 * thin ice bridge (-): it cracks under you and breaks, so keep moving. A
 * hole freezes over again a few seconds later. Past the egg, the roof has
 * icicles (!) that drop when you walk under them and grow back. The goal
 * nest is at the end.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const ICE_TEST_LEVEL: readonly string[] = [
  "..................................................",
  "..................................................",
  "..................................................",
  "......................................##########..",
  "........................................!..!..!...",
  "........................ooo.......................",
  "..P..........C.......................E..........N.",
  "######IIIIIIIII###...####----------####IIIIIIII###",
  "##################^^^####..........###############",
  "##################################################",
];
