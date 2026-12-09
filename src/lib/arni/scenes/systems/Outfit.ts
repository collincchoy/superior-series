import Phaser from "phaser";
import { HATS, TRAILS, TRAIL_FX, arniTexture, hatAnchor, hatKey, hatScale, trailAnchor, trailKey, type Hat, type Trail } from "../../cosmetics.js";
import { goatLook, plainArniKey } from "../../goatArt.js";
import type { SaveData } from "../../save.js";
import { cosmeticId, equippedItem } from "../../shop.js";

export interface Look {
  color: string | null;
  hat: string | null;
  trail: string | null;
}

/**
 * What Arni is wearing (the cosmetics' own ids). Goat Arni keeps just the hat.
 * `goatSkin` is the skin this tab has loaded (goatSkinLoaded), not the save's
 * setting: another tab may have changed the save since this one booted.
 */
export function lookOf(s: SaveData, goatSkin: boolean): Look {
  const look = { color: cosmeticId(equippedItem(s, "color")), hat: cosmeticId(equippedItem(s, "hat")), trail: cosmeticId(equippedItem(s, "trail")) };
  return goatSkin ? goatLook(look) : look;
}

const hatById = (id: string | null): Hat | null => HATS.filter((h) => h.id === id)[0] ?? null;
const trailById = (id: string | null): Trail | null => TRAILS.filter((t) => t.id === id)[0] ?? null;

/** Texture exists check, so a missing cosmetic (preview art not loaded) just isn't drawn. */
const has = (scene: Phaser.Scene, key: string) => scene.textures.exists(key);

/**
 * Arni's shop cosmetics in a level or the hub (Arni 2, preview only): his
 * colour, a hat drawn as a layer at a head anchor (so one hat sprite fits
 * every pose), and a particle trail while he moves.
 */
export class Outfit {
  private hat: Phaser.GameObjects.Image | null = null;
  private hatDef: Hat | null;
  private trail: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  readonly color: string | null;

  constructor(
    private scene: Phaser.Scene,
    look: Look,
  ) {
    this.color = look.color && has(scene, arniTexture(look.color, "stand")) ? look.color : null;
    this.hatDef = hatById(look.hat);
    if (this.hatDef && has(scene, hatKey(this.hatDef.id))) {
      this.hat = scene.add.image(0, 0, hatKey(this.hatDef.id)).setOrigin(this.hatDef.originX, this.hatDef.originY).setDepth(10.5);
    } else this.hatDef = null;
    const t = trailById(look.trail);
    if (t && has(scene, trailKey(t.id))) {
      this.trail = scene.add.particles(0, 0, trailKey(t.id), {
        lifespan: TRAIL_FX.lifespanMs,
        frequency: 40,
        speed: { min: 5, max: 30 },
        gravityY: t.id === "leaves" ? 60 : -25,
        rotate: { min: 0, max: 360 },
        scale: { start: 1.2, end: 0.4 },
        alpha: { start: 0.95, end: 0 },
        tint: t.tints.slice(),
        emitting: false,
      });
      this.trail.setDepth(9);
    }
  }

  /** The texture for Arni's pose in his colour. */
  texture(pose: "stand" | "crouch"): string {
    return arniTexture(this.color, pose);
  }

  /**
   * Call after Arni's view is placed for the frame. `moving`: running or in the air (the trail shows).
   * `baby`: Baby Arni (his own anchors, a smaller hat). `size`: how many times Arni's own size the view is
   * drawn (Mega Arni's art is a 192 px frame shown at scale 1, so he passes 2).
   */
  sync(view: Phaser.GameObjects.Image, pose: "stand" | "crouch", facing: 1 | -1, moving: boolean, dying: boolean, baby = false, size = 1): void {
    const sx = view.scaleX * size;
    const sy = view.scaleY * size;
    if (this.hat && this.hatDef) {
      const a = hatAnchor(this.hatDef.anchor, pose, facing, view.angle, baby);
      const hs = hatScale(baby);
      this.hat
        .setPosition(view.x + a.x * sx, view.y + a.y * sy)
        .setFlipX(a.flip)
        .setAngle(a.angle)
        .setScale(sx * hs, sy * hs)
        .setAlpha(view.alpha)
        .setVisible(view.visible);
    }
    if (this.trail) {
      const a = trailAnchor(pose, facing, baby);
      this.trail.setPosition(view.x + a.x * sx, view.y + a.y * sy);
      this.trail.gravityX = -facing * TRAIL_FX.driftBack;
      this.trail.emitting = moving && !dying && view.visible;
    }
  }
}

/**
 * A still picture of Arni dressed up (the shop's try-on cards). Feet at (x, y).
 * `plainColor`: in goat mode, show the colour on the dino (its plain-arni art) rather than goat Arni.
 */
export function dressedArni(scene: Phaser.Scene, x: number, y: number, look: Look, scale: number, plainColor = false): Phaser.GameObjects.Container {
  const box = scene.add.container(x, y);
  const color = look.color && has(scene, arniTexture(look.color, "stand")) ? look.color : null;
  const plain = plainColor && color ? plainArniKey(color) : null;
  box.add(scene.add.image(0, 0, plain && has(scene, plain) ? plain : arniTexture(color, "stand")).setOrigin(0.5, 1).setScale(scale));
  const hat = hatById(look.hat);
  if (hat && has(scene, hatKey(hat.id))) {
    const a = hatAnchor(hat.anchor, "stand", 1, 0);
    box.add(scene.add.image(a.x * scale, a.y * scale, hatKey(hat.id)).setOrigin(hat.originX, hat.originY).setScale(scale));
  }
  return box;
}
