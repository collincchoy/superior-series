import type Phaser from "phaser";
import { TILE_SIZE } from "../../constants.js";
import { DROOP, SUNFLOWER, droopIsSolid, newDroop, stemFoot, stepDroop, type Droop, type DroopState } from "../../droop.js";
import { GALLERY_ART } from "../../galleryArt.js";
import { landsOnTop, type LevelContext } from "../context.js";

interface Flower {
  /** Centre x and the head's surface y (top of the spawn cell), in world px. */
  cx: number;
  top: number;
  droop: Droop;
  img: Phaser.GameObjects.Image;
  body: Phaser.Physics.Arcade.Body;
  /** The state the view last showed, so a texture swap or pop happens once. */
  shown: DroopState;
}

const TEXTURE: Record<DroopState, string> = {
  upright: GALLERY_ART.sunflowerUpright,
  shaking: GALLERY_ART.sunflowerShaking,
  drooped: GALLERY_ART.sunflowerDrooped,
  recovering: GALLERY_ART.sunflowerUpright,
};

/**
 * Drooping sunflowers (Starry Encore, droop.ts): each flower head is a one-way platform while upright or
 * shaking. Standing on one starts the shake; then it droops, drops Arni, and springs back later.
 */
export class Sunflowers {
  private flowers: Flower[] = [];
  private t = 0;

  constructor(private ctx: LevelContext) {
    const { host: scene } = ctx;
    for (const s of ctx.level.spawns) {
      if (s.kind !== "sunflower") continue;
      const cx = s.tx * TILE_SIZE + (SUNFLOWER.widthTiles * TILE_SIZE) / 2;
      const top = s.ty * TILE_SIZE;
      const artBottom = top - SUNFLOWER.surfaceInArt + SUNFLOWER.artPx;
      const img = scene.add.image(cx, artBottom, TEXTURE.upright).setOrigin(0.5, 1).setDepth(5);
      // The stem goes on down to the ground (or out of sight, over a pit): never over the soil, and behind whoever walks past.
      const foot = stemFoot(ctx.level, s) * TILE_SIZE;
      if (foot < artBottom) img.setCrop(0, 0, SUNFLOWER.artPx, SUNFLOWER.artPx - (artBottom - foot));
      else if (foot > artBottom && scene.textures.exists(GALLERY_ART.sunflowerStem)) {
        scene.add.tileSprite(cx, artBottom - 1, TILE_SIZE, foot - artBottom + 1, GALLERY_ART.sunflowerStem).setOrigin(0.5, 0).setDepth(-5);
      }
      const body = scene.physics.add.body(cx - SUNFLOWER.bodyWidthPx / 2, top, SUNFLOWER.bodyWidthPx, SUNFLOWER.bodyHeightPx);
      body.setAllowGravity(false).setImmovable(true);
      body.pushable = false;
      this.flowers.push({ cx, top, droop: newDroop(), img, body, shown: "upright" });
    }
  }

  /** Arni lands on a flower head from above only (one-way), while it is solid. */
  addArniCollider(): void {
    const { host: scene, arniBody } = this.ctx;
    for (const f of this.flowers) {
      scene.physics.add.collider(arniBody, f.body, undefined, () => droopIsSolid(f.droop.state) && landsOnTop(arniBody, f.top));
    }
  }

  /** Feet on the head, not rising. */
  private standingOn(f: Flower): boolean {
    const a = this.ctx.arniBody;
    const onX = a.right > f.body.left + 4 && a.left < f.body.right - 4;
    const gap = a.bottom - f.top;
    return onX && gap > -3 && gap < 8 && a.velocity.y >= -1;
  }

  /** Arni's box is inside the head's box (so it can't turn solid under him). */
  private overlaps(f: Flower): boolean {
    const a = this.ctx.arniBody;
    return a.right > f.body.left && a.left < f.body.right && a.bottom > f.top + 2 && a.top < f.top + SUNFLOWER.bodyHeightPx;
  }

  update(dtMs: number): void {
    this.t += dtMs;
    for (const f of this.flowers) {
      const standing = f.droop.state === "upright" && this.standingOn(f);
      f.droop = stepDroop(f.droop, dtMs, standing, this.overlaps(f));
      f.body.enable = droopIsSolid(f.droop.state);
    }
  }

  /** Swap textures by state, shake the head while shaking, pop it up as it springs back. */
  syncViews(): void {
    for (const f of this.flowers) {
      const s = f.droop.state;
      if (s !== f.shown) {
        f.img.setTexture(TEXTURE[s]);
        if (s === "recovering") this.pop(f);
        f.shown = s;
      }
      const shake = s === "shaking" ? Math.sin((this.t / DROOP.shakeMs) * Math.PI * 8) * SUNFLOWER.shakePx : 0;
      f.img.x = f.cx + shake;
    }
  }

  private pop(f: Flower): void {
    f.img.setScale(1, 0.7);
    this.ctx.host.tweens.add({ targets: f.img, scaleY: 1, duration: DROOP.recoverMs, ease: "Back.Out" });
  }
}
