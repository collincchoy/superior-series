/**
 * World 5, level 2: Skyfall (sky, tall backdrop; Arni 2 preview only)
 *
 * A fall through the clouds. Start on a rock at the top (the amber there offers
 * wings, to slow the fall and steer) and drop from cloud to cloud down a shaft:
 * every ledge has a Balloon Bunch to pop or a Bananacopter to dodge or stomp,
 * tailwinds push you across, and the nest is on the floor at the bottom. The
 * walls and the floor catch you, so nothing here is a pit. Egg 1 is at the first
 * ledge's far wall, egg 2 on a side cloud guarded by a copter (a tailwind
 * carries you there), egg 3 on a little cloud in the corner, under a copter.
 *
 * One cloud hangs in the middle of the wide gap near the bottom (a solid cloud tile, then two crumbly
 * tiles that fall away, a hole, and two more crumbly tiles, so don't dawdle): from the big cloud below, a (charged) jump reaches it,
 * and from it either ledge, so you can drop down
 * for the foes on one side and climb back up to the other.
 *
 * Retuned (Milestone 7.6, C4a): two Crownies, storm spikes on the end of the
 * start rock (in view before the drop), checkpoints a screen-and-a-bit apart.
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, 3 eggs, the goal nest at the
 * bottom (it's a fall), at least one checkpoint, and everything reachable.
 */
export const LEVEL_W5_2: readonly string[] = [
  "##......................##",
  "##...v..................##",
  "##......................##",
  "##....ooo...............##",
  "##.P....................##",
  "########^^..............##",
  "##########..............##",
  "##......................##",
  "##..............9.......##",
  "##........c..oo.........##",
  "##...................E..##",
  "##..........++++++++++..##",
  "##......................##",
  "##....e.................##",
  "##......................##",
  "##.oo...................##",
  "##..C...................##",
  "##++++++++>>>...........##",
  "##........>>>...........##",
  "##........>>>...........##",
  "##........>>>.....9.....##",
  "##........>>>.oo........##",
  "##........>>>...........##",
  "##...........++++++++++.##",
  "##......................##",
  "##......................##",
  "##.......e..............##",
  "##..........oo..........##",
  "##...b..................##",
  "##.++++++..++++.........##",
  "##......................##",
  "##............>>>>......##",
  "##............>>>>......##",
  "##............>>>>..e...##",
  "##............>>>>......##",
  "##............>>>>...E..##",
  "##............>>>>.++++.##",
  "##...........9>>>>......##",
  "##........oo..>>>>......##",
  "##.......b..............##",
  "##.....+++++++++++......##",
  "##......................##",
  "##......................##",
  "##..e..............9....##",
  "##..............oo...c..##",
  "##......................##",
  "##+++++........+++++++++##",
  "##......................##",
  "##......................##",
  "##.......+%%...%%.......##",
  "##..........oo..........##",
  "##.e......C...b.........##",
  "##.......+++++++++......##",
  "##.E....................##",
  "##+++.......h...........##",
  "##...............9......##",
  "##....ooo...............##",
  "##........g....y....N...##",
  "##########################",
  "##########################",
  "##########################",
  "##########################",
  "##########################",
  "##########################",
];
