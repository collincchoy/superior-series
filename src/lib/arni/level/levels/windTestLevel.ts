/**
 * Dev sandbox for wind (`?preview=on&level=wind`; World 3, reused by Sky).
 * Wait for a gust (>) to carry you over the thorn pit: it's too wide to
 * jump in still air. Step into the updraft (') to ride up to the egg on
 * the high ledge. Then walk into the headwind (<) to the goal nest; it's
 * easier in the lulls. Streaks flicker just before each gust.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const WIND_TEST_LEVEL: readonly string[] = [
  "..................................................",
  "........................o.oo......................",
  ".........................E........................",
  "......................'######.....................",
  "......................'...........................",
  "......................'...........................",
  "......................'...........................",
  "......................'...........................",
  ".........>>>>>>>>.....'.........<<<ooo<<<.........",
  ".........>>>>>>>>.....'.........<<<<<<<<<.........",
  ".........>>>>>>>>.....'.........<<<<<<<<<.........",
  "..P......>>>>>>>>..C..'.........<<<<<<<<<.....N...",
  "##########.....###################################",
  "##########^^^^^###################################",
];
