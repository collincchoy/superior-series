import type Phaser from "phaser";
import type { Baby } from "../../babies.js";
import { BUDDY_REST_GAP, BUDDY_SIZE, radarGoal, type RadarKind } from "../../buddy.js";
import { ACCESSORY_LOAD_SCALE, accessoryAnchor, accessoryById, accessoryKey, accessoryPlacement, accessorySpecies, type BuddyAccessory } from "../../buddyAccessories.js";
import { babyKey, babyScale, walkKeys } from "../../babyAssets.js";
import { CHIRPS } from "../../audio/sfx.js";
import type { Spot } from "../../foesLeft.js";
import { followStep, followTarget, Trail } from "../../follow.js";
import { goatSkinLoaded } from "../BootScene.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";

/** The buddy is where Arni was this long ago (so it trails along the same path). */
const LAG_MS = 260;
/** …and behind him, clear of his tail (buddy.ts). */
const BEHIND = BUDDY_REST_GAP;
/** Arni standing still this long: the buddy plays its quirk. */
const IDLE_QUIRK_MS = 2200;
/** A walking frame of the special-edition buddies shows this long. */
const STEP_MS = 140;

/** The radar arrow's colour for what it points at. */
const RADAR_COLOR: Record<RadarKind, number> = { egg: 0x7df9ff, minion: 0xff9a3c, exit: 0x8cff8c };

/**
 * The buddy baby that follows Arni (Arni 2 preview). It can't be hurt and
 * doesn't collide with anything: it trails Arni's path, hops, chirps when its
 * perk fires, and plays its quirk when Arni stands still. With the egg radar
 * (bolt-babies) it points at the trophy still missing (eggs, the last minion, the exit).
 */
export class Buddy {
  private img: Phaser.GameObjects.Image;
  /** Its usual size. */
  private readonly scale: number;
  /** The special-edition buddies' two walking frames (the babies have just the one sprite). */
  private readonly steps: readonly string[] | null;
  private trail = new Trail(LAG_MS);
  private stillMs = 0;
  private lastX = 0;
  private lastY = 0;
  /** Rocco's roar: he faces the way Arni does while it plays (otherwise he faces the way he walks). */
  private heldFacing: 1 | -1 | null = null;
  private radar: Phaser.GameObjects.Graphics | null = null;
  /** The shop accessory it wears (a layer that rides on the sprite), and where on this kind of baby it sits. */
  private acc: { def: BuddyAccessory; img: Phaser.GameObjects.Image; at: { x: number; y: number } } | null = null;
  /** Rocco's open-mouthed roar frame is a different drawing of him: the accessory sits out while it shows. */
  private posed = false;
  /** Eggs the radar has already chirped about this level (it points at them again, but only cheers once). */
  private announced: string[] = [];

  constructor(
    private ctx: LevelContext,
    private baby: Baby,
    start: { x: number; y: number },
    withRadar: boolean,
    accessoryId: string | null = null,
  ) {
    const scene = ctx.host;
    this.scale = babyScale(baby.id, BUDDY_SIZE);
    this.steps = walkKeys(baby.id);
    this.img = scene.add.image(start.x - BEHIND, start.y, babyKey(baby.id)).setOrigin(0.5, 1).setScale(this.scale).setDepth(9);
    if (!scene.textures.exists(babyKey(baby.id))) this.img.setVisible(false);
    if (withRadar) this.radar = scene.add.graphics().setDepth(31);
    const def = accessoryById(accessoryId);
    if (def && scene.textures.exists(accessoryKey(def.id))) {
      const at = accessoryAnchor(accessorySpecies(baby.species, goatSkinLoaded(scene)), def.anchor, baby.art.feature, baby.art.size);
      const img = scene.add.image(0, 0, accessoryKey(def.id)).setOrigin(def.originX, def.originY).setDepth(def.behind ? 8.9 : 9.1);
      this.acc = { def, img, at };
      this.syncAccessory();
    }
    this.lastX = start.x;
    this.lastY = start.y;
  }

  /** Arni's feet position and facing, every frame. `eggs`: uncollected eggs (radar). */
  update(now: number, dtMs: number, arni: { x: number; y: number; facing: 1 | -1 }, eggs: readonly { x: number; y: number; id: string }[], lastMinion: Spot | null = null, exit: Spot | null = null): void {
    this.trail.push({ t: now, x: arni.x, y: arni.y, facing: arni.facing });
    const img = this.img;
    const target = followTarget(this.trail.head()!, BEHIND);
    const dx = target.x - img.x;
    const next = followStep(img, target, dtMs);
    const stepped = Math.abs(next.x - img.x) > 0.5;
    img.setPosition(next.x, next.y);
    if (this.steps) {
      const key = stepped ? this.steps[Math.floor(now / STEP_MS) % this.steps.length] : babyKey(this.baby.id);
      if (img.texture.key !== key) img.setTexture(key);
    }
    if (this.heldFacing === null && Math.abs(dx) > 2) img.setFlipX(dx < 0);

    const moved = Math.abs(arni.x - this.lastX) + Math.abs(arni.y - this.lastY) > 1;
    this.lastX = arni.x;
    this.lastY = arni.y;
    this.stillMs = moved ? 0 : this.stillMs + dtMs;
    if (this.stillMs >= IDLE_QUIRK_MS) {
      this.stillMs = -4000; // then wait a while before the next one
      this.quirk();
    }
    this.syncAccessory();
    if (this.radar) this.updateRadar(eggs, lastMinion, exit);
  }

  /** Keep the accessory on the buddy: it moves, mirrors, squashes and wiggles with it. */
  private syncAccessory(): void {
    const a = this.acc;
    if (!a) return;
    const img = this.img;
    const size = this.baby.art.size ?? 1;
    const p = accessoryPlacement(a.at, { x: img.x, y: img.y, flip: img.flipX, angle: img.angle, sx: Math.abs(img.scaleX) / this.scale, sy: Math.abs(img.scaleY) / this.scale });
    a.img
      .setPosition(p.x, p.y)
      .setFlipX(p.flip)
      .setAngle(p.angle)
      .setScale((p.sx * size) / ACCESSORY_LOAD_SCALE, (p.sy * size) / ACCESSORY_LOAD_SCALE)
      .setVisible(img.visible && !this.posed);
  }

  /** A little double hop and a chirp: its quirk, or "my perk just helped!". */
  quirk(): void {
    const scene = this.ctx.host;
    sound(scene).play(CHIRPS[this.baby.species], this.baby.voice);
    scene.tweens.add({ targets: this.img, scaleY: this.scale * 1.15, scaleX: this.scale * 0.9, duration: 120, yoyo: true, repeat: 1 });
    scene.tweens.add({ targets: this.img, angle: { from: -10, to: 10 }, duration: 140, yoyo: true, repeat: 1, onComplete: () => this.img.setAngle(0) });
  }

  /** Arni whipped it in the hub: a happy wiggle, a chirp and a heart floating up (no damage, no perk). */
  pet(): void {
    this.quirk();
    const scene = this.ctx.host;
    const heart = scene.add
      .text(this.img.x, this.img.y - BUDDY_SIZE - 6, "♥", { fontFamily: "system-ui, sans-serif", fontSize: "34px", fontStyle: "bold", color: "#ff5a7a", stroke: "#ffffff", strokeThickness: 5 })
      .setOrigin(0.5, 1)
      .setDepth(31);
    scene.tweens.add({ targets: heart, y: heart.y - 46, alpha: 0, duration: 900, ease: "Quad.out", onComplete: () => heart.destroy() });
  }

  /** Perk fired (coin pulled in, hit blocked, fall caught): chirp and sparkle. */
  cheer(): void {
    this.quirk();
    this.ctx.sparks(this.img.x, this.img.y - 32, 10);
  }

  /** Rocco's roar: show another frame of him (null: back to his usual look), and face this way until released. */
  pose(key: string | null, facing?: 1 | -1): void {
    if (facing !== undefined) {
      this.heldFacing = facing;
      this.img.setFlipX(facing < 0);
    }
    this.img.setTexture(key ?? babyKey(this.baby.id));
    this.posed = key !== null && key.indexOf("roar") >= 0;
    this.syncAccessory();
  }

  /** The roar is over: he goes back to facing the way he walks. */
  release(): void {
    this.heldFacing = null;
    this.posed = false;
    this.img.setAngle(0).setTexture(babyKey(this.baby.id));
  }

  /** A shake while he roars (degrees off upright). */
  wobble(deg: number): void {
    this.img.setAngle(deg);
  }

  /** The way he is facing now (1 right, -1 left). */
  get facing(): 1 | -1 {
    return this.img.flipX ? -1 : 1;
  }

  get position(): { x: number; y: number } {
    return { x: this.img.x, y: this.img.y };
  }

  /** Bolt-baby radar: an arrow over the buddy toward the trophy still missing (eggs, then the last minion, then the exit). */
  private updateRadar(eggs: readonly { x: number; y: number; id: string }[], lastMinion: Spot | null, exit: Spot | null): void {
    const g = this.radar;
    if (!g) return;
    g.clear();
    const goal = radarGoal(this.baby.rarity, eggs, lastMinion, exit, this.ctx.host.cameras.main.worldView, this.img);
    if (!goal) return;
    // Only an egg that's actually on screen gets a chirp; the rest is silent.
    if (goal.kind === "egg" && goal.onScreen && goal.id !== undefined && this.announced.indexOf(goal.id) < 0) {
      this.announced.push(goal.id);
      this.cheer(); // an egg seen for the first time
    }
    this.arrow(g, { x: goal.at.x, y: goal.at.y - (goal.kind === "egg" ? 30 : 0) }, this.img.y - 84, RADAR_COLOR[goal.kind]);
  }

  /** A small arrow over the buddy at height `cy`, pointing at `to`. */
  private arrow(g: Phaser.GameObjects.Graphics, to: Spot, cy: number, color: number): void {
    const cx = this.img.x;
    const a = Math.atan2(to.y - cy, to.x - cx);
    const tip = { x: cx + Math.cos(a) * 22, y: cy + Math.sin(a) * 22 };
    const l = { x: cx + Math.cos(a + 2.5) * 14, y: cy + Math.sin(a + 2.5) * 14 };
    const r = { x: cx + Math.cos(a - 2.5) * 14, y: cy + Math.sin(a - 2.5) * 14 };
    g.fillStyle(color, 0.95).lineStyle(3, 0x271f40, 1);
    g.fillTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
    g.strokeTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
  }
}
