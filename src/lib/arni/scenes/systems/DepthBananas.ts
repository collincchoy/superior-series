import type Phaser from "phaser";
import { overlaps } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { DEPTH, canDropDepth, depthBananaRect, spawnDepthBanana, stepDepthBanana, type DepthBanana } from "../../depthBananas.js";
import { isSolidTile } from "../../level/collision.js";
import { PLANTAIN_ART } from "../../plantainArt.js";
import type { LevelContext } from "../context.js";

interface Live {
  b: DepthBanana;
  img: Phaser.GameObjects.Image;
}

/**
 * Phase 3's depth bananas (Arni 2 preview only; rules in depthBananas.ts).
 * Slow sinkers that cost a heart on touch; they vanish on the deck, once
 * they have drifted too long, and when the Captain is beaten.
 */
export class DepthBananas {
  private live: Live[] = [];

  constructor(private ctx: LevelContext) {}

  /** One more, if the cap allows and Arni is in the water to threaten. */
  drop(surfaceY: number, arenaLeft: number, arenaRight: number, sink: number, max: number): void {
    if (!canDropDepth(this.live.length, max)) return;
    const b = spawnDepthBanana({ surfaceY, arni: this.ctx.arniRect(), arenaLeft, arenaRight, sink, rand: Math.random });
    if (!b) return;
    const img = this.ctx.host.add.image(b.x, b.y, PLANTAIN_ART.depthBanana).setDepth(9);
    this.live.push({ b, img });
  }

  update(dtMs: number): void {
    const arni = this.ctx.arniRect();
    this.live = this.live.filter((l) => {
      l.b = stepDepthBanana(l.b, dtMs);
      l.img.setPosition(l.b.x, l.b.y).setAngle(Math.sin(l.b.ageMs / 400) * 18);
      const gone = () => {
        l.img.destroy();
        return false;
      };
      if (l.b.ageMs >= DEPTH.maxAgeMs || isSolidTile(this.ctx.level, Math.floor(l.b.x / TILE_SIZE), Math.floor((l.b.y + DEPTH.size / 2) / TILE_SIZE))) {
        this.ctx.sparks(l.b.x, l.b.y, 4);
        return gone();
      }
      if (overlaps(depthBananaRect(l.b), arni)) {
        this.ctx.hurtArni(0);
        this.ctx.sparks(l.b.x, l.b.y, 10);
        return gone();
      }
      return true;
    });
  }

  clear(): void {
    for (const l of this.live) {
      this.ctx.sparks(l.b.x, l.b.y, 4);
      l.img.destroy();
    }
    this.live = [];
  }
}
