import Phaser from "phaser";
import type { Arena } from "../../arena.js";
import { overlaps } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { icicleFloorY, icicleRect, newIcicle, shatterIcicle, stepIcicle, type Icicle } from "../../icicles.js";
import { crashIcicleColumns, iceOpenings, lakeRound, type LakeRound } from "../../lakeRound.js";
import type { BossTuning } from "../../bossTuning.js";
import { PEAKS_ART } from "../../peaksArt.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";
import type { Blocks } from "./Blocks.js";

interface Falling {
  ic: Icicle;
  floorY: number;
  img: Phaser.GameObjects.Image;
}

/** How long a lake tile cracks before it turns to thin ice (ms). */
const OPEN_WARN_MS = 900;

/**
 * Banana Split's lake from round 2 (Arni 2 preview only; the rules are lakeRound.ts): when the second round
 * starts some solid ice cracks and thins out, and each crash into a wall shakes icicles loose over the tiles
 * by that wall. They shake (a warning), drop, hurt on a hit and shatter on whatever is below, a ledge included.
 */
export class BananaLake {
  private round = 0;
  /** The current round's rules (worked out once per round, not per frame). */
  private cfg: LakeRound = lakeRound(0, 0);
  private falling: Falling[] = [];

  constructor(
    private ctx: LevelContext,
    private blocks: Blocks,
    private arena: Arena,
    private tuning: BossTuning,
    private say: (text: string) => void,
  ) {}

  /** Once a frame while the fight is on: `events` are the boss's, `facing` the wall he is sliding at. */
  update(dtMs: number, events: readonly string[], round: number, facing: -1 | 1): void {
    if (round > this.round) {
      this.round = round;
      this.startRound(round);
    }
    if (this.round > 0) for (const e of events) if (e === "crash") this.crash(facing);
    if (this.falling.length > 0) this.stepIcicles(dtMs);
  }

  /** The fight is over (or restarting): icicles in the air go. */
  clear(): void {
    for (const f of this.falling) f.img.destroy();
    this.falling.length = 0;
  }

  private startRound(round: number): void {
    const lake = (this.cfg = lakeRound(round, this.tuning));
    if (!lake.openIce) return;
    const a = this.arena;
    const row = this.ctx.level.tiles[a.floorTy + 1];
    const floor = row.slice(a.leftTx, a.rightTx + 1);
    const open = iceOpenings(floor);
    for (const i of open) this.blocks.openIce(a.leftTx + i, a.floorTy + 1, OPEN_WARN_MS);
    if (open.length > 0) this.say("The lake is melting!");
  }

  /** He hit the wall at `facing`'s side: icicles come loose over the tiles by it. */
  private crash(facing: -1 | 1): void {
    const a = this.arena;
    const lake = this.cfg;
    const cam = this.ctx.host.cameras.main;
    // They start in view: the top of the screen, but never closer than 5 tiles above the floor.
    const topTy = Math.max(0, Math.min(Math.ceil(cam.worldView.y / TILE_SIZE), a.floorTy - 5));
    for (const tx of crashIcicleColumns(a.leftTx, a.rightTx, facing, lake.icicles)) {
      const ic = { ...newIcicle(tx, topTy), phase: "shaking" as const };
      const img = this.ctx.host.add.image(ic.x, ic.y, PEAKS_ART.icicle).setOrigin(0.5, 0).setDepth(9);
      this.falling.push({ ic, floorY: icicleFloorY(this.ctx.level, tx, topTy), img });
      sound(this.ctx.host).play("icicleCrack");
    }
  }

  private stepIcicles(dtMs: number): void {
    const warnMs = this.cfg.warnMs;
    const arni = this.ctx.arniRect();
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.ic = stepIcicle(f.ic, dtMs, false, f.floorY, warnMs);
      const hurts = icicleRect(f.ic);
      if (hurts && overlaps(hurts, arni)) {
        f.ic = shatterIcicle(f.ic);
        this.ctx.hurtArni(0);
      }
      if (f.ic.justShattered) {
        this.shatter(f.ic.x, f.ic.y + 40);
        f.img.destroy();
        this.falling.splice(i, 1);
      } else if (f.ic.phase === "shaking") f.img.setPosition(f.ic.x + Math.sin(f.ic.ms / 22) * 3, f.ic.y);
      else f.img.setPosition(f.ic.x, f.ic.y);
    }
  }

  private shatter(x: number, y: number): void {
    const scene = this.ctx.host;
    sound(scene).play("icicleShatter");
    for (let i = 0; i < 5; i++) {
      const shard = scene.add.image(x, y, PEAKS_ART.icicleShard).setDepth(12);
      scene.tweens.add({
        targets: shard,
        x: x + Phaser.Math.Between(-70, 70),
        y: y - Phaser.Math.Between(10, 60),
        angle: Phaser.Math.Between(-300, 300),
        alpha: 0,
        duration: 450,
        ease: "Quad.out",
        onComplete: () => shard.destroy(),
      });
    }
  }
}
