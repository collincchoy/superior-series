import type Phaser from "phaser";
import type { Arena } from "../../arena.js";
import { CLOUD_COUNT, makeCloudPool, stepClouds, type CloudSlot } from "../../airshipDeck.js";
import { DECK_ART } from "../../airshipDeckArt.js";
import { MAX_CHEER_BABIES, POP_MS, roofCrewSpots, roofDressing, scrapPlan, SCRAP_COUNT } from "../../airshipRoof.js";
import { ROOF_ART } from "../../airshipRoofArt.js";
import { CHIRPS, type SoundId } from "../../audio/sfx.js";
import { CHEER_LINES } from "../../bossReactions.js";
import { BABY_LOAD_SIZE, SHELL_SCALE, babyKey } from "../../babyAssets.js";
import { nestCrowd } from "../../nest.js";
import { loadPreviewSave } from "../../saveStore.js";
import { gameStorage } from "../../storage.js";
import { sound } from "../sound.js";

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
  /** The cheering crew: Rocco's egg and the player's babies (no per-frame work; they only move when they cheer). */
  private crew: { img: Phaser.GameObjects.Image; scale: number; chirp: SoundId; voice: number }[] = [];
  private cheers = 0;
  /** The sign over the jet pack amber, until Arni has the pack. */
  private sign: Phaser.GameObjects.Text | null = null;
  private signY = 0;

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
    this.addCrew(arena, keep);
    this.center = { x: d.dome.x + d.dome.width / 2, y: d.dome.bottom - d.dome.height * 0.55 };
    for (let i = 0; i < SCRAP_COUNT; i++) this.scraps.push(keep(scene.add.image(this.center.x, this.center.y, ROOF_ART.scrap)).setDepth(20).setVisible(false));
    if (fade) {
      this.ms = 0;
      for (const o of this.fading) o.setAlpha(0);
    } else this.ms = FADE_IN_MS;
  }

  /** Rocco's egg and the babies the player has hatched stand along the roof, behind the fight. */
  private addCrew(arena: Arena, keep: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    const scene = this.scene;
    const babies = nestCrowd(loadPreviewSave(gameStorage()), MAX_CHEER_BABIES, Math.random);
    let next = 0;
    for (const spot of roofCrewSpots(arena, babies.length)) {
      const baby = spot.kind === "baby" ? babies[next++] : null;
      const key = baby ? babyKey(baby.id) : "shell-egg-golden";
      if (!scene.textures.exists(key)) continue;
      const scale = baby ? 64 / BABY_LOAD_SIZE : 56 / (52 * SHELL_SCALE);
      const img = keep(scene.add.image(spot.x, spot.bottom, key)).setOrigin(0.5, 1).setScale(scale).setDepth(5);
      this.crew.push({ img, scale, chirp: baby ? CHIRPS[baby.species] : "chirpRocco", voice: baby ? baby.voice : 1 });
      this.fading.push(img);
    }
  }

  /** The crew cheers: a hop each and a word over one baby and the egg (all of them, and louder, for the last blow). */
  cheer(big: boolean): void {
    if (this.crew.length === 0) return;
    const scene = this.scene;
    const n = this.cheers++;
    for (const c of this.crew) {
      if (!c.img.active) continue;
      scene.tweens.add({ targets: c.img, y: c.img.y - 34, scaleY: c.scale * 1.12, duration: 160, yoyo: true, repeat: big ? 2 : 0, ease: "Quad.out", onComplete: () => c.img.setScale(c.scale) });
    }
    // Rocco's egg is first in the crew; one baby (a different one each time) joins it.
    const egg = this.crew[0];
    const pick = this.crew.length > 1 ? this.crew[1 + (n % (this.crew.length - 1))] : null;
    this.shout(egg, CHEER_LINES.egg[n % CHEER_LINES.egg.length]);
    if (pick) this.shout(pick, CHEER_LINES.babies[n % CHEER_LINES.babies.length]);
    if (big) for (let i = 1; i < this.crew.length; i++) if (this.crew[i] !== pick) sound(scene).play(this.crew[i].chirp, this.crew[i].voice);
  }

  private shout(c: { img: Phaser.GameObjects.Image; chirp: SoundId; voice: number }, line: string): void {
    const scene = this.scene;
    sound(scene).play(c.chirp, c.voice);
    const t = scene.add
      .text(c.img.x, c.img.y - c.img.displayHeight - 8, line, { fontFamily: "system-ui, sans-serif", fontSize: "24px", fontStyle: "bold", color: "#fff6e0", stroke: "#271f40", strokeThickness: 5 })
      .setOrigin(0.5, 1)
      .setDepth(24);
    scene.tweens.add({ targets: t, y: t.y - 28, alpha: 0, delay: 900, duration: 500, onComplete: () => t.destroy() });
  }

  /** Point out the jet pack: Rex has just taken off, and Arni can follow. */
  showSign(at: { x: number; bottom: number }, text: string): void {
    if (this.sign) return;
    this.signY = at.bottom;
    this.sign = this.scene.add
      .text(at.x, at.bottom, text, { fontFamily: "system-ui, sans-serif", fontSize: "26px", fontStyle: "bold", color: "#ffe27a", stroke: "#271f40", strokeThickness: 6, align: "center" })
      .setOrigin(0.5, 1)
      .setDepth(6);
    this.objects.push(this.sign);
  }

  hideSign(): void {
    this.sign?.setVisible(false);
  }

  /** Every frame: the clouds rush past, and the fade-in runs. */
  update(dtMs: number): void {
    stepClouds(this.pool, dtMs);
    this.sign?.setY(this.signY - 6 * Math.abs(Math.sin(this.scene.time.now / 220)));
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
    this.crew = [];
    this.clouds = [];
    this.scraps = [];
    this.sign = null;
  }
}
