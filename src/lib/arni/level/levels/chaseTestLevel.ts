import type { ChaseDef } from "../../chase.js";

/**
 * Dev sandbox for the avalanche chase (`?preview=on&level=chase`).
 * An avalanche rolls in from the left after a moment: run! Hop the thorn
 * gaps, grab the egg on the rock, slide over the ice and reach safe ground
 * before the goal nest, where the snow stops. If it catches you, you lose
 * a heart and go back to the checkpoint, and it starts again behind you.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const CHASE_TEST_LEVEL: readonly string[] = [
  "......................................................................",
  "......................................................................",
  "......................................................................",
  "......................................................................",
  "......................................................................",
  "......................................................................",
  "......................................................................",
  "............ooo............E................ooo.......................",
  "..........................####........................................",
  "...P..........................C......#...#........................N...",
  "##################...#################...#######IIIIIIII##############",
  "##################^^^#################^^^#############################",
];

/** Gentle for a sandbox: well under Arni's run speed (340). */
export const CHASE_TEST_DEF: ChaseDef = { speed: 190, startDelayMs: 1500, startGapPx: 420, maxGapPx: 760, stopCol: 62 };
