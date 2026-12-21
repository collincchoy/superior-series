import type Phaser from "phaser";
import type { Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { GALLERY_ART } from "../../galleryArt.js";
import { swirlPushAt } from "../../swirl.js";
import type { LevelContext } from "../context.js";

/** The marker art is 192×192 and covers the whole disc. */
const ART_SIZE = 192;
/** One slow turn, in ms. */
const TURN_MS = 9000;

/**
 * Swirl currents (Starry Encore; legend `(` `)` `/` `\`): each is a translucent
 * painted whirl turning the way it pushes, over the level so the ground and
 * minions read through it. The push itself is swirl.ts's; this draws the
 * markers and answers `pushAt` for Arni's step (player.ts adds it to his own
 * speed, so he can still steer and jump out).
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
      const layers: [string, number, number][] = [
        [GALLERY_ART.swirl1, 0.5, TURN_MS],
        [GALLERY_ART.swirl2, 0.3, TURN_MS * 1.6],
      ];
      for (const [key, alpha, ms] of layers) {
        if (!scene.textures.exists(key)) continue;
        const img = scene.add.image(x, y, key).setScale(scale).setAlpha(alpha).setDepth(6.5).setFlipX(s.spin === "ccw");
        scene.tweens.add({ targets: img, angle: turn, duration: ms, repeat: -1 });
      }
    }
  }

  /** The push where Arni's middle is (x and y in about -1…1), or undefined outside every swirl. */
  pushAt(body: Rect): { x: number; y: number } | undefined {
    const swirls = this.ctx.level.swirls;
    if (swirls.length === 0) return undefined;
    return swirlPushAt(swirls, (body.left + body.right) / 2, (body.top + body.bottom) / 2) ?? undefined;
  }
}
