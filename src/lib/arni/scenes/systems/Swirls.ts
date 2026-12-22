import type { Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { GALLERY_ART } from "../../galleryArt.js";
import { SWIRL, swirlRideAt, type SwirlPull } from "../../swirl.js";
import type { LevelContext } from "../context.js";

/** The marker art is 384×384 and covers the whole disc. */
const ART_SIZE = 384;
/** The whirl turns lazily, like the painted sky; the flecks on it go at the speed of the ride. */
const WHIRL_MS = 4500;

/**
 * Swirl currents (Starry Encore; legend `(` `)` `/` `\`): each is a painted whirl of cream and gold
 * dabs, like the ones in the sky, with flecks going round at the speed it carries Arni. It sits behind the
 * tiles, so the ground, the branches and the minions stay clear. What it does to him is swirl.ts's
 * (`pullAt` answers for Arni's step in player.ts).
 */
export class Swirls {
  constructor(private ctx: LevelContext) {
    const scene = ctx.host;
    if (!scene.textures.exists(GALLERY_ART.swirl1)) return;
    for (const s of ctx.level.swirls) {
      const x = (s.tx + 0.5) * TILE_SIZE;
      const y = (s.ty + 0.5) * TILE_SIZE;
      const scale = (2 * s.r * TILE_SIZE) / ART_SIZE;
      const turn = s.spin === "cw" ? 360 : -360;
      const rideMs = ((2 * Math.PI * s.r * SWIRL.ring * TILE_SIZE) / SWIRL.rideSpeed) * 1000;
      const layers: [string, number, number][] = [
        [GALLERY_ART.swirl1, 0.95, WHIRL_MS],
        [GALLERY_ART.swirl2, 0.9, rideMs],
      ];
      for (const [key, alpha, ms] of layers) {
        if (!scene.textures.exists(key)) continue;
        const img = scene.add.image(x, y, key).setScale(scale).setAlpha(alpha).setDepth(-5).setFlipX(s.spin === "ccw");
        scene.tweens.add({ targets: img, angle: turn, duration: ms, repeat: -1 });
      }
    }
  }

  /** What the swirls do where Arni's middle is, or undefined outside every one. */
  pullAt(body: Rect): SwirlPull | undefined {
    const swirls = this.ctx.level.swirls;
    if (swirls.length === 0) return undefined;
    return swirlRideAt(swirls, (body.left + body.right) / 2, (body.top + body.bottom) / 2) ?? undefined;
  }
}
