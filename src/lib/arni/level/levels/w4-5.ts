import type { WaterDef } from "../../water.js";

/**
 * World 4, level 5: Captain Plantain's Ship (lagoon; boss; Arni 2 preview only)
 *
 * World 4's boss. Preview sandbox route: `?preview=on&level=plantain`.
 * A dock first (cols 0–35, dry: 3 eggs, a jellyfish to a high shelf, three
 * Bunchlings, a pair of thorn barnacles to hop and a checkpoint), then a short
 * run with a Peelback, a Spotter and the swim fins (the amber, the fast way
 * through the last phase; nothing needs them), a checkpoint 36 columns on,
 * then the gang plank (the gate `|`) onto the ship: 5 minions over the 2.5-screen
 * run-up, the budget's floor (level/budget.ts). Captain Plantain (K) fires banana
 * cannonballs from the stern: whip one back at him to stun him, then stomp or whip him.
 * In phase 2 his crew (banana pirates, a boss summon: crew.ts) swings in on ropes
 * and lands on the deck while he keeps firing; whip or stomp them.
 * The flood (WATER below) goes in three steps: dry deck, knee-deep with the
 * low deck (the hold, cols 56–60) flooded, then the whole deck underwater
 * with the Captain up in the crow's nest (the platform on row 8).
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, 3 eggs, a boss arena, a
 * checkpoint, and everything reachable at every water step.
 */
export const LEVEL_W4_5: readonly string[] = [
  "......................................................................####",
  "......................................................................####",
  "......................................................................####",
  "......................................................................####",
  "......................................................................####",
  ".............oEo......................................................####",
  "............=====.....................................................####",
  ".............................oEo......................................####",
  ".......oEo..................=====.........l..................###......####",
  "......=====...........................................................####",
  "........................................oo.oo.........................####",
  "..P......C.......oo.g.^^...g..g...o.y.....s...C..|................K...####",
  "##############J#########################################.....#############",
  "########################################################.ooo.#############",
  "##########################################################################",
  "##########################################################################",
];

export const W4_5_ID = "w4-5";

/** Surface rows: dry (the map's bottom), knee-deep on the deck (the hold below it is flooded), the whole deck under water. */
export const W4_5_WATER: WaterDef = { kind: "steps", surfaces: [16, 11.7, 8.5], moveMs: 3200 };
