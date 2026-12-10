/**
 * The staged-boss sandbox (Arni 2 preview only): Sky Rex fought in two arenas, to try the
 * finale framework (bossStages.ts). Preview route: `?preview=on&level=stages`.
 *
 * A short run-up, then the first arena (gate `|` at col 12, Sky Rex `K` at col 34, the wall at col 36). Half of
 * his health takes the first stage: the camera pans to the second arena (gate at col 38, `K` at
 * col 62), Arni is set down just inside it and the fight goes on with his health and phase
 * as they were. A game over restarts the stage you are in, with Sky Rex's health back to where
 * the stage began. The walls between the arenas are solid, so the only way on is the stage change.
 *
 * Legend: see ../legend.ts (and testLevel.ts for a quick reference).
 * Rules (checked by tests): equal row lengths, an arena for every stage. A sandbox has no eggs.
 */
import type { StageDef } from "../../bossStages.js";

export const STAGES_TEST_LEVEL: readonly string[] = [
  "....................................##..........................######",
  "....................................##..........................######",
  "....................................##..........................######",
  "....................................##..........................######",
  "....................................##..........................######",
  "....................................##..........................######",
  "....................................##..........................######",
  "....................................##..........................######",
  "....................=====....=====..##........=====....=====....######",
  "....................................##..........................######",
  "..................==..............==##......==..............==..######",
  "..P..g.C..o.|.o...................K.##|.......................K.######",
  "######################################################################",
  "######################################################################",
];

/** The two stages: the first ends when he is at half health. The second's hook sparkles as it opens. */
export const STAGES_TEST_STAGES: readonly StageDef[] = [
  { id: "first", endsAt: 0.5, title: "Round one!" },
  { id: "second", title: "Round two!", hook: "sparkle" },
];
