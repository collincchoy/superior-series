import type Phaser from "phaser";
import { caughtByChase, chaseCameraLeft, restartChase, startChase, stepChase, type ChaseDef, type ChaseState } from "../../chase.js";
import type { Rect } from "../../combat.js";
import { VIEW_HEIGHT } from "../../constants.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";

/** How far back the snow is drawn behind its front (px): always past the left edge of the screen. */
const BODY_PX = 900;
const RUMBLE_EVERY_MS = 1100;

/**
 * A scrolling chase in the level (chase.ts): here, World 3's avalanche.
 * Sky's airship chase reuses the logic with its own look (`draw`).
 */
export class Chase {
  private state: ChaseState;
  private gfx: Phaser.GameObjects.Graphics;
  private t = 0;
  private rumbleAt = 0;

  constructor(
    private ctx: LevelContext,
    private def: ChaseDef,
  ) {
    this.state = startChase(def, (ctx.arniRect().left + ctx.arniRect().right) / 2);
    this.gfx = ctx.host.add.graphics().setDepth(14);
  }

  get front(): number {
    return this.state.front;
  }

  /** The leftmost the camera may scroll. */
  get cameraLeft(): number {
    return chaseCameraLeft(this.state.front);
  }

  /** Advance; true if it caught Arni this frame. */
  update(dtMs: number, arni: Rect): boolean {
    this.t += dtMs;
    const moving = this.state.ms >= this.def.startDelayMs;
    this.state = stepChase(this.state, this.def, dtMs, (arni.left + arni.right) / 2);
    if (moving && this.t >= this.rumbleAt) {
      this.rumbleAt = this.t + RUMBLE_EVERY_MS;
      sound(this.ctx.host).play("rumble");
    }
    this.draw(moving);
    return caughtByChase(this.state, arni);
  }

  /** Arni is back at a checkpoint: start over behind him. */
  restart(arniX: number): void {
    this.state = restartChase(this.def, arniX);
  }

  /** A wall of tumbling snow, its bumpy front churning. */
  private draw(moving: boolean): void {
    const g = this.gfx;
    const cam = this.ctx.host.cameras.main;
    const top = cam.scrollY - 40;
    const bottom = cam.scrollY + VIEW_HEIGHT + 40;
    const x = this.state.front;
    g.clear();
    g.fillStyle(0xdfeefa, 1).fillRect(x - BODY_PX, top, BODY_PX - 30, bottom - top);
    // The churning front: a column of snowballs that wobble.
    for (let y = top, i = 0; y < bottom; y += 46, i++) {
      const wob = moving ? Math.sin(this.t / 90 + i * 1.7) * 10 : 0;
      g.fillStyle(i % 2 ? 0xffffff : 0xeaf4fc, 1).fillCircle(x - 34 + wob, y, 44);
    }
    g.fillStyle(0xb9d7ee, 0.6);
    for (let y = top + 20, i = 0; y < bottom; y += 70, i++) g.fillCircle(x - 120 + Math.sin(this.t / 140 + i) * 16, y, 30);
    if (moving && Math.floor(this.t / 80) % 2 === 0) this.ctx.dust(x - 10, cam.scrollY + VIEW_HEIGHT - 60 - Math.random() * 300, 1);
  }
}
