/**
 * Starry Encore, level 2: Starry Night (starry; Arni 2 preview only; docs/arni-encore-spec.md §3)
 *
 * A night walk up through a Van Gogh sky over a sleeping village: the world's
 * finale, a little harder than Sunflowers. One new thing, the swirl currents
 * (`(` `)` clockwise and anticlockwise, `/` `\\` their large kind; the char marks
 * the centre, see ../legend.ts and ../../swirl.ts), taught one idea at a time:
 *
 * A swirl carries Arni round for as long as he likes; holding a direction breaks
 * out on that side, and JUMP throws him out the way he is going.
 *
 * 1. A single small swirl by the start, over safe ground: run into it and it carries you
 *    over and sets you down on a low ledge (a one-way branch) with egg 1. Nothing hunts you yet.
 * 2. The village: rooftops (one-way branches), Peelbacks in the
 *    street and a Spotter on the high roof. Checkpoint 1.
 * 3. Swirls across a thorn pit: a large one, then a small one over the far bank. Holding
 *    right always gets you across, and letting go just rides round, safe above the thorns
 *    (starryGap.test.ts); a low branch between them catches a bad jump. Timing earns egg 2:
 *    JUMP on the large one's rising side throws you up a line of coins to it.
 * 4. Checkpoint 2 on the far lip, then a small anticlockwise swirl (it rises on the
 *    right and carries you left): JUMP as it turns over throws you onto a ledge, egg 3 a hop above it.
 * 5. The cypress: a big swirl lifts you from the street to the first bough of a
 *    flame-shaped tree (its trunk is too tall to jump); three boughs climb it (one-way branches, a jump apart) to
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
  ".......................................................................E........................................o.o.........................",
  ".......................................................................o.......................................=====..#.g..#................",
  ".......................................................s...............o..................E...........................######................",
  "....................................................=======..............................................o.o.=====............oo............",
  "..............................................oo.s......................................=====...........=====.#####..........====...........",
  ".............................................======......................./.........................../.......#####.........................",
  "........................(...o.o.E.................................................(..........)................#######.......................",
  "...........................=======..................................oo........................................#######.......................",
  "..P...o.o.o.............................C.............y..s..y.o.y.............==.....C...........s............#######.....C........y..s..N..",
  "#######################################################################^^^^^^^^^^^^#########################################################",
  "############################################################################################################################################",
];
