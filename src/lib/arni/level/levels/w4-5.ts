import type { WaterDef } from "../../water.js";

/**
 * World 4, level 5: Captain Plantain's Ship (lagoon; boss; Arni 2 preview only)
 *
 * The boss arena only: NO eggs, and it is in no world list or hub door yet
 * (the levels PR wires it up). Preview route: `?preview=on&level=plantain`.
 * A short dock with the swim fins (the amber, the fast way through the last
 * phase; nothing needs them), a checkpoint, then the gang plank (the gate
 * `|`) onto the ship. Captain Plantain (K) fires banana cannonballs from the
 * stern: whip one back at him to stun him, then stomp or whip him.
 * The flood (WATER below) goes in three steps: dry deck, knee-deep with the
 * low deck (the hold, cols 20–24) flooded, then the whole deck underwater
 * with the Captain up in the crow's nest (the platform on row 8).
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, no eggs, a boss arena, a
 * checkpoint, and everything reachable at every water step.
 */
export const LEVEL_W4_5: readonly string[] = [
  "..................................####",
  "..................................####",
  "..................................####",
  "..................................####",
  "..................................####",
  "..................................####",
  "..................................####",
  "..................................####",
  "......l..................###......####",
  "..................................####",
  "....oo.oo.........................####",
  "..P.......C..|................K...####",
  "####################.....#############",
  "####################.ooo.#############",
  "######################################",
  "######################################",
];

export const W4_5_ID = "w4-5";

/** Surface rows: dry (the map's bottom), knee-deep on the deck (the hold below it is flooded), the whole deck under water. */
export const W4_5_WATER: WaterDef = { kind: "steps", surfaces: [16, 11.7, 8.5], moveMs: 3200 };
