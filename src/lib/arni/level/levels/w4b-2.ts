/**
 * Starry Encore, level 2: Starry Night (starry; Arni 2 preview only; docs/arni-encore-spec.md §3)
 *
 * A night walk up through a Van Gogh sky over a sleeping village: the world's
 * finale, a little harder than Sunflowers. One new thing, the swirl currents
 * (`(` `)` clockwise and anticlockwise, `/` `\\` their large kind; the char marks
 * the centre, see ../legend.ts and ../../swirl.ts), taught one idea at a time:
 *
 * 1. A single small swirl by the start, over safe ground: walk into its left
 *    (rising) side, jump as it lifts you, ride over the top, and it sets you on a
 *    ledge (a one-way branch: it never blocks the way up) with egg 1. Nothing hunts you yet.
 * 2. The village: rooftops (one-way branches), a Bunchling and a Peelback in the
 *    street and a Spotter on the high roof. Checkpoint 1.
 * 3. Swirls across a thorn pit: a large one lifts you off the near side and over,
 *    a low branch under its far side is somewhere to land and jump again, and a
 *    small one leans over the far bank to set you down on it. Egg 2 floats at the
 *    top of the large one. No Spotter in range: the ride is the challenge (starryGap.test.ts rides it).
 * 4. Checkpoint 2 on the far lip, then a small anticlockwise swirl (it rises on the
 *    right and carries you left) to a hidden ledge with egg 3.
 * 5. The cypress: a big swirl lifts you from the street to the first bough of a
 *    flame-shaped tree; three boughs climb it (one-way branches, a jump apart) to
 *    a crown where a Spotter lobs peels. From the third bough a hop over a
 *    wall-post drops into a little pen with a Bunchling, then a stepped branch
 *    down to checkpoint 3 and the last street.
 * 6. The painting frame: the goal (LevelDef.goalArt "frame").
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, 3 eggs, the goal at the end, at least
 * one checkpoint, and everything reachable.
 */
export const LEVEL_W4B_2: readonly string[] = [
  "............................................................................................................................................",
  "............................................................................................................................................",
  "............................................................................................................................................",
  ".................................................................................................................s..........................",
  "................................................................................................................===.........................",
  "................................................................................................................o.o.........................",
  "...............................................................................................................=====..#.g..#................",
  ".......................................................s.................E............................................######................",
  "....................................................=======..................................................=====............oo............",
  "..............................................oo.s........................................E..............o.o....###..........====...........",
  "............................o.o.E............======......................./.............=====...........=====...###.........................",
  "........................(..=======................................................(..........)......../.......#######.......................",
  "....................................................................oo........................................#######.......................",
  "..P...o.o.o.............................C.............y..s..y.o............=====.....C........s..y............#######.....C........y..s..N..",
  "#######################################################################^^^^^^^^^^^^#########################################################",
  "############################################################################################################################################",
];
