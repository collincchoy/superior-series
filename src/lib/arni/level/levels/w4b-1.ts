/**
 * Starry Encore, level 1: Sunflowers (world 4-B, Arni 2 preview only; docs/arni-encore-spec.md §3).
 *
 * A walk through a Van Gogh sunflower field, one new idea at a time. The new thing is the drooping
 * sunflower (`8`, droop.ts): its head is a one-way platform that shakes after you stand on it for 0.7 of
 * a second, then droops and drops you, and springs back a couple of seconds later.
 *  1. The meadow: a lone bunchling, and a single flower over safe ground. Hop on it and on up to the
 *     branch for egg 1 (a charged jump from the ground reaches it too). Coin amber and a heart amber.
 *  2. The wide gap: five level flowers across a pit too wide to jump, four tiles apart so a hop works even from a
 *     standstill (sunflowerHop.test.ts); keep moving (the checkpoint is just behind you). Egg 2 hangs above
 *     the third flower.
 *  3. Company: a bunchling and a spotter, then a thorn pit with one flower over it and a peelback
 *     waiting on the far side: you can't stand and fight on a flower for long.
 *  4. Up and over: a bounce mushroom throws you to a high ledge and a row of three flowers (egg 3 on the
 *     far branch). A ground route runs underneath with a bunchling, a spotter and a peelback.
 *  5. The last gap: one more flower over thorns, a spotter by the nest.
 * Only bunchlings, peelbacks and spotters: they have painted looks in this world (galleryArt.ts).
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, 3 eggs, the goal nest at the end, at least one
 * checkpoint, and everything reachable (a flower counts as a one-way ledge).
 */
export const LEVEL_W4B_1: readonly string[] = [
  "..............................................................................................................................................................",
  "..............................................................................................................................................................",
  "..............................................................................................................................................................",
  ".....................................................................................................................oo...oo..................................",
  "....................................................................................................................................E.........................",
  "..............................................................................................................====...8...8...8....====........................",
  "..............................................................................................................................................................",
  "..............................................................................................................................................................",
  "..........oo..E............A.h...........oooo...E..oo.........................................................................................................",
  ".............===..............................................ooo...................o...........ooo..............................................oo...........",
  "......ooo................ooo.....................................................................................ooo..........................................",
  "...P......8.......#..g..#.......C............................#.g..#.C..#..g..#.s.........s..y..#..g..#..C..U.#..g..#..s......y....#..g..#..C..............s.N.",
  "####################################...8...8...8...8...8...#####################...8....#######################################################...8....#######",
  "####################################.......................#####################^^^^^^^^#######################################################^^^^^^^^#######",
];
