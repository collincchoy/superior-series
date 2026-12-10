import type Phaser from "phaser";
import { BABY_LOAD_SIZE, babyKey } from "../../babyAssets.js";
import { TILE_SIZE } from "../../constants.js";
import { DECORATIONS } from "../../decorations.js";
import { babyStartX, perchSpots, roamBounds, roamStep, surfaceRow, unlockedIds, type Perch } from "../../hubLayout.js";
import { nestCrowd } from "../../nest.js";
import type { SaveData } from "../../save.js";
import type { LevelContext } from "../context.js";

/** Babies on screen at once (old iPads). */
const MAX_BABIES = 12;
/** In the hub a baby is 64px, like the art. */
const BABY_SCALE = 64 / BABY_LOAD_SIZE;
/** How far from the nest they start (the first walk takes them anywhere). */
const START_ROAM = 4 * TILE_SIZE;
/** A baby walks about this fast (ms per px). */
const MS_PER_PX = 12;

/**
 * The hatched babies in the World Hub (Arni 2 preview): they roam the whole
 * valley, over the Keep's hill too, and now and then hop up to sit on top of a
 * decoration the player has unlocked. The choices are pure (hubLayout.ts); this
 * only walks them. One tween per walk, no per-frame allocation.
 */
export class HubBabies {
  private readonly surface: number[];
  private readonly perches: Perch[];

  constructor(
    private ctx: LevelContext,
    save: SaveData,
    showAll: boolean,
    nest: { x: number; y: number },
  ) {
    this.surface = surfaceRow(ctx.level);
    this.perches = perchSpots(showAll ? DECORATIONS.map((d) => d.id) : unlockedIds(save));
    for (const b of nestCrowd(save, MAX_BABIES, Math.random)) this.addBaby(babyKey(b.id), nest);
  }

  /** The ground's top at this x. */
  private groundAt(x: number): number {
    const i = Math.min(Math.max(Math.floor(x / TILE_SIZE), 0), this.surface.length - 1);
    return this.surface[i];
  }

  private addBaby(key: string, nest: { x: number; y: number }): void {
    const scene = this.ctx.host;
    if (!scene.textures.exists(key)) return;
    const bounds = roamBounds(this.ctx.level);
    const startX = babyStartX(Math.random, nest.x, START_ROAM, bounds);
    const img = scene.add.image(startX, this.groundAt(startX), key).setOrigin(0.5, 1).setScale(BABY_SCALE).setDepth(6);
    const walk = () => {
      if (!img.active) return;
      const step = roamStep(Math.random, bounds, this.perches);
      const fromX = img.x;
      const fromY = img.y;
      img.setFlipX(step.x < fromX);
      const ms = Math.max(400, Math.abs(step.x - fromX) * MS_PER_PX);
      const hops = Math.max(1, Math.floor(ms / 280));
      scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: ms,
        ease: "Sine.inOut",
        onUpdate: (tw) => {
          const p = tw.getValue() ?? 0;
          const x = fromX + (step.x - fromX) * p;
          // Follows the ground (up and down the hill), hopping as it goes.
          const base = fromY + (this.groundAt(x) - fromY) * Math.min(1, p * 4);
          img.setPosition(x, base - Math.abs(Math.sin(p * hops * Math.PI)) * 10);
        },
        onComplete: () => {
          img.setY(this.groundAt(step.x));
          if (step.perchY === null) scene.time.delayedCall(step.waitMs, walk);
          else this.sit(img, step.x, step.perchY, step.waitMs, walk);
        },
      });
    };
    scene.time.delayedCall(Math.random() * 1500, walk);
  }

  /** Hop onto a decoration, sit a while (a little bob), hop back down. */
  private sit(img: Phaser.GameObjects.Image, x: number, perchY: number, waitMs: number, then: () => void): void {
    const scene = this.ctx.host;
    const down = this.groundAt(x);
    const arc = (to: number, done: () => void) => {
      const from = img.y;
      scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 450,
        onUpdate: (tw) => {
          const p = tw.getValue() ?? 0;
          img.setY(from + (to - from) * p - Math.sin(p * Math.PI) * 50);
        },
        onComplete: () => {
          img.setY(to);
          done();
        },
      });
    };
    arc(perchY, () => {
      const bob = scene.tweens.add({ targets: img, scaleY: BABY_SCALE * 1.06, duration: 600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
      scene.time.delayedCall(waitMs, () => {
        bob.stop();
        img.setScale(BABY_SCALE);
        if (!img.active) return;
        arc(down, then);
      });
    });
  }
}
