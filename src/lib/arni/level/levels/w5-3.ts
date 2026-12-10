/**
 * World 5, level 3: Storm Tower (sky, tall backdrop; keys; Arni 2 preview only)
 *
 * A climb up a storm tower of five floors. On the first three, a locked door
 * blocks the way to an updraft that carries you up through a hole to the next
 * floor, and the key is up a puzzle: a cloud ladder (floor 1), balloon platforms
 * (floor 2) and a bobbing island (floor 3). Floors 4 and 5 are a gauntlet of
 * copters, Balloon Bunches and a balloon bridge to the nest at the top. The jet
 * pack's amber (floor 2) is optional: with it, egg 3 (a high cloud on floor 4)
 * is in reach. Egg 1 rides an island on floor 1, egg 2 waits at the top of a
 * cloud ladder on floor 2. Mega Arni's amber (floor 3) smashes the crates and
 * the minions past the door.
 *
 * Retuned (Milestone 7.6, C4a): 12 minions (down from 22), with a Crownie on the
 * top floor. A wall of switch gates (col 12) shuts floor 4 off from its updraft;
 * a pound plate in the floor on the arrival side opens it (slam on it from the
 * air). Storm spikes sit between the gate and the updraft, over a double-thick
 * ceiling so they can't be hit from floor 3. One checkpoint, on floor 3.
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, 3 eggs, the goal nest at the
 * top (it's a climb), at least one checkpoint, a key for every door, and
 * everything reachable.
 */
export const LEVEL_W5_3: readonly string[] = [
  "##..............................##",
  "##..............................##",
  "##................c.............##",
  "##........ooo........9..........##",
  "##..............................##",
  "##.......................y....N.##",
  "###''#############################",
  "##.''.......G...................##",
  "##.''.......G..E................##",
  "##.''.......G.+++...............##",
  "##.''.......G...................##",
  "##.''.......G...................##",
  "##.''.......G.........e.........##",
  "##.''.......G...9...............##",
  "##.''....oo.G..........oo.......##",
  "##.''.......G...................##",
  "########^^#########000#_####''####",
  "##......##......#...........''..##",
  "##..............#...........''..##",
  "##..............#...........''..##",
  "##.......q......#...........''..##",
  "##......Q.......#...........''..##",
  "##..........+++.L....x....e.''..##",
  "##..............L...........''..##",
  "##...........+++L......oo...''..##",
  "##.....y........L.C..y.XX...''..##",
  "###''#############################",
  "##.''............#..............##",
  "##.''............#..............##",
  "##.''....E.......#.........q....##",
  "##.''...+++......#.........0....##",
  "##.''............#..............##",
  "##.''.....+++....L......0.....t.##",
  "##.''..9....oo...L..............##",
  "##.''.......+++..L...0..........##",
  "##.''............L..y...........##",
  "############################''####",
  "##..............#...........''..##",
  "##..............#...........''..##",
  "##....q.........#...........''..##",
  "##...+++........#...........''..##",
  "##........o.....#....E......''..##",
  "##.......+++....L...Q.......''e.##",
  "##....o...o.....L...........''..##",
  "##...+++........L++.....oo..''..##",
  "##.P............L.......g...''..##",
  "##################################",
  "##################################",
];
