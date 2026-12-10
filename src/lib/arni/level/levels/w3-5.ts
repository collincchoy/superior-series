/**
 * World 3, level 5: Banana Split's Lake (peaks; boss; Arni 2 preview only)
 *
 * A last run past the ice, a Snowpeel and the icicles, then the frozen lake.
 * Banana Split slides at you and only stops by crashing into a wall; hit it
 * while it's dizzy and it splits in two. The lake is mostly solid ice, with
 * two patches of thin ice over the slush: they break under Arni a moment
 * after he stands on them and freeze over again a few seconds later. Two
 * ledges hang above the lake, higher than the banana's head, each with a
 * low step to hop up from: a place to dodge a slide from above.
 *
 * Milestone 7.6 (D2): an ice breath amber (i) hangs between the ledges, above
 * the banana's head, to freeze a half into a step and a hit; the run-up holds
 * seven minions (the budget's floor for 4.3 screens). Round 2 thins more of
 * the lake and shakes icicles loose when he crashes (lakeRound.ts).
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, 3 eggs, the goal nest at the
 * end, at least one checkpoint, and everything reachable.
 */
export const LEVEL_W3_5: readonly string[] = [
  "..................................................................................................................######",
  "..................................................................................................................######",
  "..................................................................................................................######",
  "........................................................................oE........................................######",
  "......................................................................'####.......................................######",
  ".........................................................E............'...........................................######",
  "..................................................#########...........'...........................................######",
  "....................................................!.!.!.............'...........................................######",
  "..........................E...........................................'...................======....i....======...######",
  "........................====.............W.....==.....................'...........................................######",
  "........o.o.o.......o.o........o.o......###...........................'.....o.o...o..............==...==..........######",
  "...P..........F.............F.......g...###...................g...F...'..F......C.....|...................K.......######",
  "##################IIIIIIIIIIIIIIIII####################################################IIIIII----IIIIIII----IIIIII######",
  "#############################################################################################~~~~#######~~~~############",
];
