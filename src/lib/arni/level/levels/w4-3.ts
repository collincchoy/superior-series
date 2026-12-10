import type { WaterDef } from "../../water.js";

/**
 * World 4, level 3: Sunken Ship (lagoon; keys; Arni 2 preview only)
 *
 * Redesigned in Milestone 7.6 (C3b) as a wreck stood on end: a tall hull of
 * stacked decks (28 wide, 56 tall) with the key in the flooded bilge at the
 * bottom and the locked door at the top, so the way in and the way out are
 * different trips.
 *
 *   rows  0-8   quarterdeck: you start here. The captain's cabin (the nest) is
 *               behind the locked door on the right; a Puffnana guards the
 *               hatch on the left; a Spotter lobs from the cabin roof.
 *   rows  9-19  upper deck: a hatch down (right), the Baby Arni amber (right),
 *               a mouse hole into a crawlspace with an egg (left wall), a
 *               berth of rotten planks with an egg (right), and the rigging
 *               ladder back up (middle).
 *   rows 20-30  cargo deck: a hatch down to the bilge (left), a jelly and a
 *               stair of crates back up (middle), swim fins and a fire amber.
 *   rows 31-53  the bilge, flooded to the cargo deck's floor (the line is row
 *               31): two baffles to zig-zag through, a down-current lane to
 *               dive in and an up-current lane to come home, Peel Sharks, an
 *               egg, sea urchins (thorns) and the key in the bottom-right nook.
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, 3 eggs, the goal nest at the
 * top, at least one checkpoint, a key for the door, and everything reachable.
 * One key, one door: keys open any door, so a second door could be spent in
 * the wrong order and strand a player.
 */
export const LEVEL_W4_3: readonly string[] = [
  "##........................##",
  "##........................##",
  "##....................ooo.##",
  "##.......................s##",
  "##...................#######",
  "##...................L....##",
  "##.........ooo....===L....##",
  "##......z.......P....L..N.##",
  "##.....###=====#############",
  "##............===.........##",
  "##........................##",
  "##..........===......c....##",
  "##....................ob.E##",
  "##............===..%%%====##",
  "##........................##",
  "#####.......===...r.......##",
  "#####.....................##",
  "##..#.oo.oo...===.........##",
  "##EoO......C..............##",
  "############=====##.....####",
  "##........................##",
  "##..........===...........##",
  "##..............o.........##",
  "##.............===........##",
  "##........................##",
  "##...........===..........##",
  "##..........l........f....##",
  "##........................##",
  "##........................##",
  "##........z...J.........m.##",
  "##.....#####################",
  "##........................##",
  "##..................]]..[[##",
  "##..................]]..[[##",
  "##............T.....]]..[[##",
  "##..................]]..[[##",
  "##.......oooooo.....]]..[[##",
  "##..................]]..[[##",
  "####################]]..[[##",
  "####################]]..[[##",
  "##..]][[............]]..[[##",
  "##oE]][[............]]..[[##",
  "####]][[..T.........]]..[[##",
  "##..]][[............]]..[[##",
  "##..]][[............]]..[[##",
  "##..]][[####################",
  "##..]][[####################",
  "##..]][[..................##",
  "##..]][[..................##",
  "##..]][[..................##",
  "##..]][[......T...........##",
  "##..]]....................##",
  "##..]]....................##",
  "##..C].....^^^.......^^.q.##",
  "############################",
  "############################",
];

/** Dry decks above, flooded from the cargo deck's floor down. */
export const W4_3_WATER: WaterDef = { kind: "fixed", surface: 31 };
