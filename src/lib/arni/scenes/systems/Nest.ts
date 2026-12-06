import { ASSETS } from "../../assets.js";
import { overlaps, type Rect } from "../../combat.js";
import { findNest } from "../../goal.js";
import { spawnPoint } from "../../level/parseLevel.js";
import type { LevelContext } from "../context.js";

/**
 * The goal nest that ends a level without a boss: touch it and the level is
 * won on the spot. There's deliberately no delay, so Arni can't die between
 * reaching the nest and the win; the victory screen is the celebration.
 */
export class Nest {
  private rect: Rect | null = null;
  private reached = false;
  /** Called the moment Arni touches the nest. */
  onReached: (() => void) | null = null;

  constructor(private ctx: LevelContext) {
    const at = findNest(ctx.level);
    if (!at) return;
    const { host: scene } = ctx;
    const { x, y } = spawnPoint(at.tx, at.ty);
    const a = ASSETS["goal-nest"];
    const img = scene.add.image(x, y, "goal-nest").setOrigin(a.originX, a.originY).setDepth(4);
    scene.tweens.add({ targets: img, scaleY: 1.03, duration: 800, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.rect = { left: x - a.width / 2 + 12, right: x + a.width / 2 - 12, top: y - a.height, bottom: y };
  }

  update(): void {
    if (!this.rect || this.reached || !overlaps(this.ctx.arniRect(), this.rect)) return;
    this.reached = true;
    const { host: scene } = this.ctx;
    const r = this.rect;
    this.ctx.sparks((r.left + r.right) / 2, r.top + 30, 40);
    scene.cameras.main.flash(300, 255, 246, 214);
    this.onReached?.();
  }
}
