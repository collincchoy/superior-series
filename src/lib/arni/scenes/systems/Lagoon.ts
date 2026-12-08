import type Phaser from "phaser";
import { BUBBLES, bubbleAlive, bubbleX, spawnBubble, type Bubble } from "../../bubbles.js";
import { TILE_SIZE } from "../../constants.js";
import { decorSpots } from "../../lagoonDecor.js";
import { LAGOON_ART } from "../../lagoonArt.js";
import type { LevelContext } from "../context.js";

interface Live {
  img: Phaser.GameObjects.Image;
  b: Bubble | null;
}

/**
 * The Lagoon's looks (Arni 2 preview only): seaweed and coral standing on the
 * sand (a fixed, capped set), and a small pool of air bubbles that rise
 * through the water in view and pop at the surface. Both are decoration:
 * nothing collides with them or reads them.
 */
export class Lagoon {
  private pool: Live[] = [];
  private t = 0;

  constructor(
    private ctx: LevelContext,
    /** The water line (px) right now, or null on a level without water. */
    private surfaceY: () => number | null,
  ) {
    const scene = ctx.host;
    for (const s of decorSpots(ctx.level)) {
      const key = s.kind === "seaweed" ? LAGOON_ART.seaweed : LAGOON_ART.coral;
      scene.add.image(s.tx * TILE_SIZE + TILE_SIZE / 2, (s.ty + 1) * TILE_SIZE, key).setOrigin(0.5, 1).setDepth(1);
    }
    for (let i = 0; i < BUBBLES.cap; i++) this.pool.push({ img: scene.add.image(0, 0, LAGOON_ART.bubble).setDepth(12.5).setVisible(false), b: null });
  }

  update(dtMs: number): void {
    const surface = this.surfaceY();
    if (surface === null) return;
    this.t += dtMs;
    const view = this.ctx.host.cameras.main.worldView;
    for (const p of this.pool) {
      if (p.b) {
        p.b.y -= (p.b.speed * dtMs) / 1000;
        const x = bubbleX(p.b, this.t);
        const out = x < view.x - 20 || x > view.x + view.width + 20 || p.b.y > view.y + view.height + 20 || p.b.y < view.y - 20;
        if (out || !bubbleAlive(this.ctx.level, surface, p.b)) {
          p.b = null;
          p.img.setVisible(false);
        } else p.img.setPosition(x, p.b.y);
      } else if (Math.random() < 0.04) {
        p.b = spawnBubble(this.ctx.level, surface, view, Math.random);
        if (p.b) p.img.setVisible(true).setScale(0.5 + (p.b.speed % 7) / 10).setPosition(p.b.x, p.b.y);
      }
    }
  }
}
