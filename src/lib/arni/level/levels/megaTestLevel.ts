/**
 * Dev sandbox for Mega Arni (`?preview=on&level=mega`; Milestone 7): giant for
 * 10 s from an amber (`x`, three of them, so you can go again). Touch a
 * Bunchling, Peelback or Bruiser and it's beaten; walk through the crates (X)
 * and boulders (R) and they smash; the amber at the far end is Mega's too. The
 * ground never breaks. The low tunnel near the end is two tiles high (128 px):
 * normal Arni walks through it, but Mega Arni is 156 px tall, so he can't
 * stand there and shrinks back early (and he can't grow while he's in it).
 * Nothing here needs Mega: every crate can be whipped and every coin is in reach.
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 */
export const MEGA_TEST_LEVEL: readonly string[] = [
  "................................................................",
  "................................................................",
  "................................................................",
  "................................................................",
  "................................................................",
  "................................................................",
  "........x..A.....ooo......x.............x.......................",
  ".................XXX........................##########..........",
  "............................R.XX................................",
  "..P...........g...y...b.....R.XX..X.gy........o.ogo.......N.....",
  "################################################################",
  "################################################################",
];
