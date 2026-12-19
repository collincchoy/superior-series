/**
 * Behaviour hooks for the stages of a staged boss fight (bossStages.ts). A stage names one in its
 * data (`StageDef.hook`); the arena runtime (Boss.ts) calls it as the stage opens, every frame
 * while it is on, and when it ends. A stage with no special behaviour needs none. Hooks are small
 * scene adapters: put the rules they follow in a pure module and test those.
 */
import type { Arena } from "../../arena.js";
import { PAN_MS, type StageDef } from "../../bossStages.js";
import { DECK_HOOK } from "../../airshipDeck.js";
import { isPreview } from "../../preview.js";
import type { LevelContext } from "../context.js";
import { ROOF_HOOK, JET_SIGN, jetSignSpot } from "../../airshipRoof.js";
import { DeckDressing } from "./DeckDressing.js";
import { RoofDressing } from "./RoofDressing.js";

export interface StageApi {
  ctx: LevelContext;
  stage: StageDef;
  /** Place in the stage list (0 = the first). */
  index: number;
  arena: Arena;
}

export interface StageHook {
  /** The camera has started moving to this stage's arena (it is not the stage yet, and nothing is updated while it moves): build scenery now so the move travels through it. */
  approach?(api: StageApi): void;
  /** The stage has opened: the camera has arrived and the boss is placed. */
  enter?(api: StageApi): void;
  /** Every frame the stage is on (the boss is not frozen), `dtMs` ms since the last. */
  update?(api: StageApi, dtMs: number): void;
  /** A game over: the stage starts over (the boss is back at the stage's start). Reset anything the hook changed. */
  restart?(api: StageApi): void;
  /** The stage's last hit has landed: it is about to hand over to the next one. */
  exit?(api: StageApi): void;
  /** The boss's last blow has landed (the last stage): the victory starts. */
  defeat?(api: StageApi): void;
  /** Arni landed a hit and the stage's crowd should cheer (the runtime has already rationed it: not over an announcement, not too often). */
  cheer?(api: StageApi): void;
}

/** The finale's deck dressing, per scene (a scene is reused on restart, and its old objects are gone with it). */
const dressings = new WeakMap<object, DeckDressing>();
/** The finale's roof dressing, per scene (same reasons). */
const roofs = new WeakMap<object, RoofDressing>();

/** The roof's dressing for this scene, built now if it is not there (or its objects are gone: a scene that restarts keeps its identity). `fade`: fade it in. */
function roofOf(ctx: StageApi["ctx"], arena: Arena, fade: boolean): RoofDressing | undefined {
  if (!isPreview()) return undefined;
  const have = roofs.get(ctx.host);
  if (have?.alive()) return have;
  const made = new RoofDressing(ctx.host, arena, fade);
  roofs.set(ctx.host, made);
  return made;
}

/** Hook ids a stage can name. */
export const STAGE_HOOKS: Record<string, StageHook> = {
  /** The sandbox's second stage: a burst of sparks at the arena's middle when it opens. */
  sparkle: {
    enter: ({ ctx, arena }) => ctx.sparks(((arena.leftTx + arena.rightTx + 1) / 2) * 64, arena.floorTy * 64, 40),
  },
  /**
   * The finale's deck (stage 2): hull planks, rail, masts and rigging, the balloon above and clouds
   * rushing past (airshipDeck.ts). Phases 1 and 2 play here as they always have; the stage ends on the
   * hit that opens phase 3 and the roof's `enter` takes the dressing down once the camera has arrived
   * (so the move up leaves the deck in view rather than a bare sky).
   */
  [DECK_HOOK]: {
    enter: ({ ctx, arena }) => {
      if (!isPreview() || dressings.get(ctx.host)?.alive()) return;
      dressings.set(ctx.host, new DeckDressing(ctx.host, arena));
    },
    update: ({ ctx }, dtMs) => dressings.get(ctx.host)?.update(dtMs),
  },
  /**
   * The finale's balloon roof (stage 3): the balloon's crown behind the fight, fabric on the floor and the
   * clouds rushing past (airshipRoof.ts). Phase 3 is the sky duel (skyRex.ts), and a sign points out Arni's jet pack. It is built as the camera
   * starts to rise (`approach`) and ensured again as the stage opens; a game over keeps it (no rebuild,
   * so no duplicates); the last blow pops the balloon.
   */
  [ROOF_HOOK]: {
    approach: ({ ctx, arena }) => {
      const had = roofs.get(ctx.host)?.alive();
      const roof = roofOf(ctx, arena, false);
      if (!roof || had) return;
      // The deck's sky fades out as the roof's comes in, so the move up never shows both (14 clouds, two balloons).
      roof.fadeIn(PAN_MS);
      dressings.get(ctx.host)?.fadeSky(PAN_MS);
    },
    enter: ({ ctx, arena }) => {
      // The deck is behind us now.
      dressings.get(ctx.host)?.destroy();
      dressings.delete(ctx.host);
      const roof = roofOf(ctx, arena, true);
      if (!roof || ctx.hasJetPack()) return;
      const at = jetSignSpot(ctx.level, arena);
      if (at) roof.showSign(at, JET_SIGN);
    },
    update: ({ ctx }, dtMs) => {
      const roof = roofs.get(ctx.host);
      if (!roof) return;
      if (ctx.hasJetPack()) roof.hideSign();
      roof.update(dtMs);
    },
    cheer: ({ ctx }) => roofs.get(ctx.host)?.cheer(false),
    defeat: ({ ctx }) => {
      const roof = roofs.get(ctx.host);
      if (!roof?.alive()) return;
      roof.cheer(true);
      roof.pop();
      ctx.sparks(roof.popAt.x, roof.popAt.y, 60);
    },
  },
};
