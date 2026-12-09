/**
 * Dev sandbox for World 5's minions (`?preview=on&level=skyMinions`).
 * Bananacopters (e) patrol the air in a wave, back and forth over the
 * ground: stomp one from above or whip it; touching it from the side hurts.
 * Balloon Bunches (9) hang in the air under 2 balloons: a whip, a fire roar
 * (the amber on the left) or a stomp pops one, and when both are gone the
 * Bunchling drops and walks like a normal one. Ice breath freezes either in
 * the air. Nothing here needs a power.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const SKY_MINIONS_TEST_LEVEL: readonly string[] = [
  "..............................................................",
  "..............................................................",
  "..............................................................",
  "..............................................................",
  "..............................................................",
  "..............................................................",
  "....f..............e.......................e..................",
  "...............9............9.......9.........................",
  "..............................................................",
  "..P.......o.....C..............o.........................N....",
  "##############################################################",
  "##############################################################",
];
