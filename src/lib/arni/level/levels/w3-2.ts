/**
 * World 3, level 2: The Big Climb (peaks; Arni 2 preview only)
 *
 * Straight up a frozen cliff to the nest at the top. Claws from the amber
 * near the start: wall-kick up the shaft beside the pillar for an egg. An
 * updraft beside the right wall, thin-ice and icy ledges, icicles under the
 * rocks, a Snowpeel guarding the middle checkpoint. Rocks jut out of the
 * side walls every few rows, so claws can't just climb one side to the top.
 * The ledge under the middle checkpoint has a two-tile hole at its left end
 * (with the rock above it, a one-tile hole left no room to wall-kick clear
 * from a cling); the nook below it holds an egg and a trail of gems for
 * anyone who drops in or climbs the left wall. The nook's floor has a two-tile
 * gap at its left end: branches are one-way (jump up through, never drop
 * through), so without a gap to drop out of the nook was a soft lock. Branch steps zigzag up the
 * pit under the nook, so a missed jump for that egg can climb back out.
 * Small scaffold steps sit above the icy ledge and above each thin-ice strip:
 * ice is slippery, and thin ice gives way in 0.8 s (less than a charged jump
 * takes), so the way up from either is a normal jump, never a charged one.
 *
 * Milestone 7.6: the climb grew a base at the bottom (16 rows). An ice breath
 * amber over the start ledges, then an icy ledge where a Frostling slides: freeze
 * it where it passes under the walled alcove above and the frozen block is the
 * step up to that alcove's egg (a charged jump also makes it). Thorns in the
 * floor, a dozen foes, and two checkpoints 40 rows apart.
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, 3 eggs, the goal nest at the
 * end, at least one checkpoint, and everything reachable.
 */
export const LEVEL_W3_2: readonly string[] = [
  "##..................##",
  "##..................##",
  "##..................##",
  "##..................##",
  "##..................##",
  "##..........b....N..##",
  "##.......#############",
  "##..................##",
  "##E.o...............##",
  "#######.............##",
  "##..................##",
  "##.......b..........##",
  "##.....=====.......###",
  "##...........==.....##",
  "###............oW...##",
  "##...........IIIIII.##",
  "##........==........##",
  "##..........o.......##",
  "##........-----.....##",
  "###.................##",
  "##..C...............##",
  "##..####............##",
  "##.o.!.!............##",
  "##o.......b......==.##",
  "##.E....=====.......##",
  "##.o...............###",
  "##.o........==......##",
  "##..............o.''##",
  "##...##.......####''##",
  "##=..##...........''##",
  "##...##...........''##",
  "##.o=##...........''##",
  "##...##...........''##",
  "##=..##...........''##",
  "##...##...........''##",
  "##.o=##...........''##",
  "##...##.........o.''##",
  "##=..##........====.##",
  "##...##.............##",
  "##..=##...o.==......##",
  "##...##.W...........##",
  "#############......###",
  "##..................##",
  "##..............bo..##",
  "##.............====###",
  "##..........==......##",
  "###..........o......##",
  "##.........-----....##",
  "##..................##",
  "##....b.............##",
  "##..=====...........##",
  "##..................##",
  "##..................##",
  "##..........######.###",
  "##...........!......##",
  "###....b............##",
  "##...=====..........##",
  "##........k.........##",
  "##............o.....##",
  "##.......y..=====...##",
  "##.C..======........##",
  "#####...............##",
  "#########.....=====.##",
  "##......#....s....####",
  "##.oEo..#=====......##",
  "##..====#......b....##",
  "##...........=====..##",
  "##...F..............##",
  "##IIIIIII####.......##",
  "##..................##",
  "##...........=====..##",
  "##..................##",
  "##...i=====.........##",
  "####................##",
  "##.......o...=====####",
  "##..P.........b.....##",
  "########^^^###########",
  "######################",
];
