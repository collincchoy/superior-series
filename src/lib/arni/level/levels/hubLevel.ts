/**
 * The World Hub (Arni 2, preview only): a small safe level to walk around, on
 * two floors (2026-12-21), with the start in the middle.
 * Upstairs, a one-way floor of branches: a door into each world (`D`, World
 * 1-5 from left to right, Goat Keep's between 3 and 4 once it's found), each
 * with its boss's trophy beside it, Brent (once met on the ship) between the
 * World 4 and 5 doors, and the hard mode door.
 * Downstairs, left to right: the goat statue and the family photo, Barnaby's
 * shop (`$`), home (the babies' nest `n`, Nana Tess, the boards and the
 * start), the Wish Book and the baby rewards. The treehouse is as tall as the
 * gap between the floors, so it stands past the end of the upper one.
 * A mushroom (`U`) each side of home bounces Arni up through the upper floor;
 * he steps down off either end, or through the gap over home. Walking across
 * one doesn't launch him (hubLayout.ts hubSpringFires). A moving platform (`V`)
 * in that gap is the other way up: a plain jump gets on, and it stops level
 * with the upper floor.
 * No minions, hazards, pickups or goal; the bottom row is solid, so nobody
 * can fall out. Where each decoration stands: decorations.ts.
 * Legend: see ../legend.ts.
 */
export const HUB_LEVEL: readonly string[] = [
  "##....................................................##",
  "##....................................................##",
  "##....................................................##",
  "##....................................................##",
  "##....................................................##",
  "##....................................................##",
  "##...D.....D......D........D..D........D..............##",
  "##..====================..=====================.......##",
  "##....................................................##",
  "##....................................................##",
  "##......................V.............................##",
  "##...........$.....n........P.........................##",
  "################U##############U########################",
  "########################################################",
];
