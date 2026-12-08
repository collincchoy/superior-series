import type { WaterDef } from "../../water.js";

/**
 * Dev sandbox for the Lagoon's terrain (`?preview=on&level=lagoon`; World 4):
 * the water is fixed at the beach line. A right current (}) carries you
 * along the first stretch, an updraft (]) lifts you to the surface, and a
 * left current ({) pushes back against you in the middle: the doggy-paddle
 * barely holds its own there (go over or under it), fins swim straight
 * through. Jellyfish (J) bounce you high, under water and on the right
 * beach (it reaches the high shelf). The sand (:) at the right end hides a
 * coin: dig claws (the amber on the left beach) clear it. Fins are in the
 * other amber; nothing here needs either.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const LAGOON_TEST_LEVEL: readonly string[] = [
  "........................................................",
  "........................................................",
  ".................................................ooo....",
  ".................................................===....",
  ".....l.d................................................",
  "........................................................",
  "............................ooooo.......................",
  "..P.........................=====...................N...",
  "############................................##J#########",
  "############.............]].................############",
  "############..}}}}}}}}}..]].......{{{{{{{{..############",
  "############..}}}}}}}}}..]].......{{{{{{{{..############",
  "############..}}}}}}}}}..]].......{{{{{{{{::############",
  "############...o.o.o.o...]]...J....o.o.o..:o############",
  "########################################################",
  "########################################################",
];

/** The beach is row 8 (water fills rows 8–13 between the beaches). */
export const LAGOON_TEST_DEF: WaterDef = { kind: "fixed", surface: 8 };
