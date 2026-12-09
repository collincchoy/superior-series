/**
 * Sky Rex's airship deck (airship theme; boss; Arni 2 preview only)
 *
 * The sandbox for World 5's final boss. Preview route: `?preview=on&level=skyrex`.
 * A short run along the deck (cols 0–39: two Bunchlings, coins and a checkpoint),
 * then the gate (`|`) into the arena. Sky Rex (K) charges and dashes into the
 * far wall (that leaves him dizzy), jumps, and from phase 2 fires cannonballs
 * you can whip back at him. Two gantry ledges hang above the deck, higher than
 * his head, each with a low step to hop up from: somewhere to dodge a dash or
 * a charge from above. The final level (Milestone 7, PR F) can reuse this arena.
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, a boss arena, a checkpoint on
 * the way, and everything reachable. A sandbox has no eggs.
 */
export const SKYREX_TEST_LEVEL: readonly string[] = [
  "................................................................######",
  "................................................................######",
  "................................................................######",
  "................................................................######",
  "................................................................######",
  "................................................................######",
  "................................................................######",
  "................................................................######",
  "..............................................=====....=====....######",
  "................................................................######",
  "............................................==..............==..######",
  "..P.......o.o.o.....g.....o.o.C...g.....|.................K.....######",
  "######################################################################",
  "######################################################################",
];
