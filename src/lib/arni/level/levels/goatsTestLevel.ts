/**
 * Dev sandbox for Goat Keep's goats (`?preview=on&level=goats`).
 * A Billy Ram (B) ambles over from the far end (a few seconds to look
 * around first), paws, then charges: jump over him so he rams the wall
 * behind you, then stomp him while he's stunned (twice). He charges right
 * off ledges too, and a fainted goat (Z) in his way stops him like a wall:
 * startle the one near the start and let him ram it. Past the low wall
 * a Screamer (Y) shoves you back into the pit with its shockwave rings
 * (walls block them), and its scream startles the fainting goat beside it.
 * Then a fainting goat (Z) wanders under a tower too tall to jump: land
 * next to it (or whip it) and climb on while it lies stiff. Down the other
 * side, a herd of kid goats (j) hops in a wave, and last a bramble pen
 * too wide to jump where two fainting goats graze in place (Goat Keep's
 * grazing rule): stomp-hop across their backs to the nest.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const GOATS_TEST_LEVEL: readonly string[] = [
  "#....................................................................................#",
  "#....................................................................................#",
  "#....................................................................................#",
  "#.................................................E..................................#",
  "#...............................................oooo.................................#",
  "#..............................................######................................#",
  "#.......................ooo....................######................................#",
  "#..............................................######................................#",
  "#...............#........==....................######................................#",
  "#.P....Z......B.#..C...........Y..Z.C...#...Z..######....jjjjjj........Z..Z.......N..#",
  "#######################.....#########################################^^^^^^^^#########",
  "#######################.....##########################################################",
  "######################################################################################",
];
