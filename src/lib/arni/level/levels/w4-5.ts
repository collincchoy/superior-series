import type { WaterDef } from "../../water.js";

/**
 * World 4, level 5: Captain Plantain's Ship (lagoon; boss; Arni 2 preview only)
 *
 * World 4's boss. Preview sandbox route: `?preview=on&level=plantain`.
 * A dock first (cols 0–49, dry: 3 eggs, a jellyfish to a high shelf, Bunchlings,
 * a pair of thorn barnacles to hop and a checkpoint just past them), then a
 * Peelback, a Spotter and the swim fins (the amber, the fast way through the last
 * phase; nothing needs them), a second checkpoint 36 columns on, then the gang
 * plank (the gate `|`) onto the ship: 6 minions over the 3.2-screen run-up
 * (level/budget.ts). The ship (cols 64-83) is one full-width main deck with a raised stern a
 * step up at the back (cols 77-83), where Captain Plantain (K) has his post. Two crates on the
 * deck stop his cannonballs (two hits each; rollers and skippers smash through; back after every flood), and the mast's
 * rigging (planks on rows 10 and 8) is a way up over his rope.
 * He fires straight up close and lobs high onto a marked spot from afar; a ball that misses lies
 * on the deck as a dud. Whip a ball or a dud back at him, or stomp him off his rope, to stun him,
 * then stomp or whip him. Every second shot he swings to the bow (cols 64-69) or back; on the dry
 * deck every third shot is a roller (jump it), once it floods a skipper hops across the water.
 * In phase 2 his crew (banana pirates, a boss summon: crew.ts) swings in on ropes and lands on the
 * main deck while he keeps firing; whip or stomp them. The flood to phase 3 washes any left overboard.
 * The flood (WATER below) goes in three steps: dry, knee-deep over the whole main deck (the stern
 * stays dry), then everything underwater with the Captain up in the crow's nest (row 8).
 *
 * Brent Smith (`&`, col 22) waits on a branch of his own (row 4, cols 20-24), a hop
 * across from the jelly shelf, until Arni meets him (brent.ts). Optional: nothing needs him.
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, 3 eggs, a boss arena, a
 * checkpoint, and everything reachable at every water step.
 */
export const LEVEL_W4_5: readonly string[] = [
  "....................................................................................####",
  "....................................................................................####",
  "....................................................................................####",
  "......................&.............................................................####",
  "....................=====...........................................................####",
  ".............oEo....................................................................####",
  "............=====...................................................................####",
  ".............................oEo....................................................####",
  ".......oEo..................=====.......................l...............===.........####",
  "......=====.............................................................ooo.........####",
  "......................................................oo.oo.............===.....K...####",
  "..P..............oo.g.^^C....g.g..o.....y.....g...s.........C..|.......X...X.###########",
  "##############J#########################################################################",
  "########################################################################################",
  "########################################################################################",
  "########################################################################################",
];

export const W4_5_ID = "w4-5";

/** Surface rows: dry (the map's bottom), knee-deep on the main deck, the whole deck under water. */
export const W4_5_WATER: WaterDef = { kind: "steps", surfaces: [16, 11.7, 8.5], moveMs: 3200 };
