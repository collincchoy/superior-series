import type Phaser from "phaser";
import type { Arena } from "../../arena.js";
import { CLOUD_COUNT, makeCloudPool, stepClouds, type CloudSlot } from "../../airshipDeck.js";
import { DECK_ART } from "../../airshipDeckArt.js";
import { POP_MS, roofDressing, scrapPlan, SCRAP_COUNT } from "../../airshipRoof.js";
import { ROOF_ART } from "../../airshipRoofArt.js";

/** How long the dressing fades in when it is built as the stage opens (ms). */
const FADE_IN_MS = 700;

/**
 * The balloon roof's scenery (the finale's stage 3; preview only; layout and the pop in airshipRoof.ts).
 * Everything is made once per stage entry: the clouds are the deck's fixed pool of images moved each
 * frame, the pop's scraps are made hidden up front, and nothing is created or destroyed while the fight
 * runs. The dome sits behind the tiles; the fabric covers the floor slab.
 */
export class RoofDressing {
  private objects: Phaser.GameObjects.GameObject[] = [];
  private fading: { setAlpha(alpha: number): unknown }[] = [];
  private pool: CloudSlot[] = makeCloudPool();
  private clouds: Phaser.GameObjects.Image[] = [];
  private dome: Phaser.GameObjects.Image;
  private scraps: Phaser.GameObjects.Image[] = [];
  private center: { x: number; y: number };
  private ms = 0;
  private popped = false;

  /** `fade`: fade in once the stage is on (not when it was built early, under the camera's move up). */
  constructor(
    private scene: Phaser.Scene,
    arena: Arena,
    fade: boolean,
  ) {
    const d = roofDressing(arena);
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.objects.push(o);
      return o;
    };
    // Far scenery sits above the backdrop (depth -10) and behind the tiles and every sprite (clouds -8, dome -7).
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const s = this.pool[i];
      const img = keep(scene.add.image(s.x, s.y, s.variant === 0 ? DECK_ART.cloudA : DECK_ART.cloudB)).setScrollFactor(0).setDepth(-8).setScale(s.scale).setAlpha(s.alpha);
      this.clouds.push(img);
      this.fading.push(img);
    }
    this.dome = keep(scene.add.image(d.dome.x, d.dome.bottom, ROOF_ART.dome)).setOrigin(0, 1).setDisplaySize(d.dome.width, d.dome.height).setDepth(-7);
    this.fading.push(this.dome);
    const fabric = keep(scene.add.tileSprite(d.fabric.x, d.fabric.y, d.fabric.width, d.fabric.height, ROOF_ART.fabric)).setOrigin(0, 0).setDepth(0.5);
    this.fading.push(fabric);
    this.center = { x: d.dome.x + d.dome.width / 2, y: d.dome.bottom - d.dome.height * 0.55 };
    for (let i = 0; i < SCRAP_COUNT; i++) this.scraps.push(keep(scene.add.image(this.center.x, this.center.y, ROOF_ART.scrap)).setDepth(20).setVisible(false));
    if (fade) {
      this.ms = 0;
      for (const o of this.fading) o.setAlpha(0);
    } else this.ms = FADE_IN_MS;
  }

  /** Every frame: the clouds rush past, and the fade-in runs. */
  update(dtMs: number): void {
    stepClouds(this.pool, dtMs);
    for (let i = 0; i < this.clouds.length; i++) this.clouds[i].setPosition(this.pool[i].x, this.pool[i].y);
    if (this.ms < FADE_IN_MS) {
      this.ms += dtMs;
      const t = Math.min(1, this.ms / FADE_IN_MS);
      for (let i = 0; i < this.fading.length; i++) this.fading[i].setAlpha((i < CLOUD_COUNT ? this.pool[i].alpha : 1) * t);
    }
  }

  /** Fade in over `ms` by tweens (it was built as the camera starts to rise, while the world is held, so `update` isn't running). */
  fadeIn(ms: number): void {
    for (let i = 0; i < this.fading.length; i++) {
      this.fading[i].setAlpha(0);
      this.scene.tweens.add({ targets: this.fading[i], alpha: i < CLOUD_COUNT ? this.pool[i].alpha : 1, duration: ms });
    }
  }

  /** The last blow: the dome is gone in a burst and its scraps fly off. Once only. */
  pop(): void {
    if (this.popped) return;
    this.popped = true;
    this.dome.setVisible(false);
    const plan = scrapPlan();
    for (let i = 0; i < this.scraps.length; i++) {
      const s = plan[i];
      this.scraps[i].setPosition(this.center.x, this.center.y).setVisible(true).setAlpha(1).setAngle(0);
      this.scene.tweens.add({ targets: this.scraps[i], x: this.center.x + s.dx, y: this.center.y + s.dy, angle: s.angle, alpha: 0, delay: s.delay, duration: POP_MS - s.delay, ease: "Quad.out" });
    }
  }

  /** The middle of the dome, where the pop's burst goes. */
  get popAt(): { x: number; y: number } {
    return this.center;
  }

  /** Its objects still exist (a scene that restarts destroys them but keeps its own identity). */
  alive(): boolean {
    return this.objects.length > 0 && this.objects[0].scene !== undefined;
  }

  destroy(): void {
    for (const o of this.objects) o.destroy();
    this.objects = [];
    this.fading = [];
    this.clouds = [];
    this.scraps = [];
  }
}
