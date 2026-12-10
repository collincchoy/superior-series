/**
 * Behaviour hooks for the stages of a staged boss fight (bossStages.ts). A stage names one in its
 * data (`StageDef.hook`); the arena runtime (Boss.ts) calls it as the stage opens, every frame
 * while it is on, and when it ends. A stage with no special behaviour needs none. Hooks are small
 * scene adapters: put the rules they follow in a pure module and test those.
 */
import type { Arena } from "../../arena.js";
import type { StageDef } from "../../bossStages.js";
import type { LevelContext } from "../context.js";

export interface StageApi {
  ctx: LevelContext;
  stage: StageDef;
  /** Place in the stage list (0 = the first). */
  index: number;
  arena: Arena;
}

export interface StageHook {
  /** The stage has opened: the camera has arrived and the boss is placed. */
  enter?(api: StageApi): void;
  /** Every frame the stage is on (the boss is not frozen), `dtMs` ms since the last. */
  update?(api: StageApi, dtMs: number): void;
  /** A game over: the stage starts over (the boss is back at the stage's start). Reset anything the hook changed. */
  restart?(api: StageApi): void;
  /** The stage's last hit has landed: it is about to hand over to the next one. */
  exit?(api: StageApi): void;
}

/** Hook ids a stage can name. */
export const STAGE_HOOKS: Record<string, StageHook> = {
  /** The sandbox's second stage: a burst of sparks at the arena's middle when it opens. */
  sparkle: {
    enter: ({ ctx, arena }) => ctx.sparks(((arena.leftTx + arena.rightTx + 1) / 2) * 64, arena.floorTy * 64, 40),
  },
};
