import type { WaterDef } from "../../water.js";

/**
 * World 4, level 2: Coral Drop (lagoon; Arni 2 preview only)
 *
 * A fall down a reef. Drop from ledge to ledge in the sun, splash into the
 * water halfway down (the line is row 32) and swim down past the coral
 * shelves to the nest on the bottom: a downward current helps, a jellyfish
 * bounces you off a shelf, and Peel Sharks patrol the deep. The last shelf
 * turns you back left past the checkpoint, so the final swim to the gate
 * (a shark and a coral patch) starts from it. Up top, dig
 * claws clear a sand-capped chamber with an egg (dig down through the cap,
 * or dig out its left wall), and a sword amber waits before the minions.
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, 3 eggs, the goal nest at the
 * bottom (it's a fall), at least one checkpoint, and everything reachable.
 */
export const LEVEL_W4_2: readonly string[] = [
  "##....................##",
  "##....................##",
  "##.....d..............##",
  "##....................##",
  "##.P.oo...............##",
  "#############.........##",
  "##....................##",
  "##....................##",
  "##....................##",
  "##..................z.##",
  "##........#####::::#####",
  "##...........:........##",
  "##...........:.oEo....##",
  "##...........###########",
  "##....................##",
  "##.......w............##",
  "##....................##",
  "##....................##",
  "##.C..^^....s.........##",
  "##############........##",
  "##....................##",
  "##....................##",
  "##....................##",
  "##....................##",
  "##.........b..o..m....##",
  "##......################",
  "##....................##",
  "##....................##",
  "##....................##",
  "##....................##",
  "##....................##",
  "##....................##",
  "##..............[[[...##",
  "##..............[[[...##",
  "##..............[[[...##",
  "##........T.....[[[...##",
  "##..............[[[...##",
  "##..E...........[[[...##",
  "######J########.[[[...##",
  "##..............[[[...##",
  "##..............[[[...##",
  "##......o..o....[[[...##",
  "##..............[[[...##",
  "##..............[[[E..##",
  "##.......###############",
  "##....................##",
  "##.o.o................##",
  "##..........T.........##",
  "##.......T............##",
  "##..........^^........##",
  "###############.......##",
  "##....................##",
  "##....................##",
  "##....................##",
  "##......C.....o.o.o...##",
  "##.....#################",
  "##....................##",
  "##.......o.o..........##",
  "##.............T......##",
  "##........^^........N.##",
  "########################",
  "########################",
];

/** Dry up top, wet from row 32 down. */
export const W4_2_WATER: WaterDef = { kind: "fixed", surface: 32 };
