import type Phaser from "phaser";
import { overlaps } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { DEPTH, canDropDepth, depthBananaRect, depthDodgeable, spawnDepthBanana, stepDepthBanana, type DepthBanana } from "../../depthBananas.js";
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
/** A ripple at the surface: a banana will start to sink from there when it ends. */
interface Ripple {
  b: DepthBanana;
  img: Phaser.GameObjects.Image;
  ms: number;
}

export class DepthBananas {
  private live: Live[] = [];
  private ripples: Ripple[] = [];

  constructor(private ctx: LevelContext) {}

  /** One more ripple, if the cap allows and there's a spot Arni can dodge. */
  drop(surfaceY: number, arenaLeft: number, arenaRight: number, sink: number, max: number): void {
    if (!canDropDepth(this.live.length + this.ripples.length, max)) return;
    const b = spawnDepthBanana({ surfaceY, arni: this.ctx.arniRect(), arenaLeft, arenaRight, sink, rand: Math.random });
    if (!b) return;
    const img = this.ctx.host.add.image(b.x, b.y, PLANTAIN_ART.depthBanana).setDepth(9).setAlpha(0.35).setScale(0.6);
    this.ripples.push({ b, img, ms: 0 });
  }

  update(dtMs: number): void {
    const arni = this.ctx.arniRect();
    this.ripples = this.ripples.filter((r) => {
      r.ms += dtMs;
      // A pulsing ghost at the surface where it will start to sink.
      r.img.setAlpha(0.3 + 0.3 * Math.abs(Math.sin(r.ms / 90))).setScale(0.6 + 0.4 * (r.ms / DEPTH.telegraphMs));
      if (r.ms < DEPTH.telegraphMs) return true;
      // Arni may have swum to where it can't be dodged: then it fizzles instead of dropping.
      if (depthDodgeable(r.b, arni)) this.live.push({ b: r.b, img: r.img.setAlpha(1).setScale(1) });
      else {
        this.ctx.sparks(r.b.x, r.b.y, 4);
        r.img.destroy();
      }
      return false;
    });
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
    for (const r of this.ripples) r.img.destroy();
    this.ripples = [];
    for (const l of this.live) {
      this.ctx.sparks(l.b.x, l.b.y, 4);
      l.img.destroy();
    }
    this.live = [];
  }
}
