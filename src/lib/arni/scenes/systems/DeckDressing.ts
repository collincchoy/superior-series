import type Phaser from "phaser";
import type { Arena } from "../../arena.js";
import { CLOUD_COUNT, deckDressing, makeCloudPool, stepClouds, type CloudSlot } from "../../airshipDeck.js";
import { DECK_ART } from "../../airshipDeckArt.js";
import { TILE_SIZE } from "../../constants.js";

/** How long the dressing fades in when the deck stage opens (ms). */
const FADE_IN_MS = 700;
const BALLOON_BOB_PX = 6;
const BALLOON_BOB_MS = 3200;

/**
 * The airship deck's scenery (the finale's stage 2; preview only; layout and cloud rules in
 * airshipDeck.ts). Everything is made once, when the stage opens: the clouds are a fixed pool of
 * images moved each frame, with nothing created or destroyed while the fight runs. Hull and rail
 * sit over the deck tiles; masts, rigging, balloon and clouds sit behind the tiles.
 */
export class DeckDressing {
  private objects: Phaser.GameObjects.GameObject[] = [];
  private pool: CloudSlot[] = makeCloudPool();
  private clouds: Phaser.GameObjects.Image[] = [];
  private balloon: Phaser.GameObjects.Image;
  private balloonY: number;
  private ms = 0;

  constructor(
    private scene: Phaser.Scene,
    arena: Arena,
  ) {
    const d = deckDressing(arena);
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.objects.push(o);
      return o;
    };
    // Far scenery sits above the backdrop (depth -10) and behind the tiles and every sprite (clouds -8, balloon -7, masts and stays -6).
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const s = this.pool[i];
      const img = keep(scene.add.image(s.x, s.y, s.variant === 0 ? DECK_ART.cloudA : DECK_ART.cloudB)).setScrollFactor(0).setDepth(-8).setScale(s.scale).setAlpha(s.alpha);
      this.clouds.push(img);
    }
    this.balloonY = d.balloon.bottom;
    this.balloon = keep(scene.add.image(d.balloon.x, d.balloon.bottom, DECK_ART.balloon)).setOrigin(0.5, 1).setDepth(-7);
    for (const m of d.masts) {
      keep(scene.add.image(m.x, m.bottom, DECK_ART.mast)).setOrigin(0.5, 1).setDepth(-6);
      // The stays run from the mast's head (about 440px up) down to the deck.
      const rig = keep(scene.add.image(m.x, m.bottom, DECK_ART.rigging)).setOrigin(m.flip ? 1 : 0, 1).setFlipX(m.flip).setDepth(-6);
      rig.setPosition(m.x + (m.flip ? -2 : 2), m.bottom);
    }
    keep(scene.add.tileSprite(d.hull.x, d.hull.y, d.hull.width, d.hull.height, DECK_ART.hull)).setOrigin(0, 0).setDepth(0.5);
    keep(scene.add.tileSprite(d.rail.x, d.rail.y, d.rail.width, TILE_SIZE, DECK_ART.rail)).setOrigin(0, 0).setDepth(4);
    // Fade in rather than pop.
    for (const o of this.objects) (o as Phaser.GameObjects.Image).setAlpha(0);
  }

  /** Every frame: the clouds rush past, the balloon bobs, and the fade-in runs. */
  update(dtMs: number): void {
    this.ms += dtMs;
    stepClouds(this.pool, dtMs);
    for (let i = 0; i < this.clouds.length; i++) this.clouds[i].setPosition(this.pool[i].x, this.pool[i].y);
    this.balloon.y = this.balloonY + Math.sin((this.ms / BALLOON_BOB_MS) * Math.PI * 2) * BALLOON_BOB_PX;
    if (this.ms < FADE_IN_MS + dtMs) {
      const t = Math.min(1, this.ms / FADE_IN_MS);
      for (let i = 0; i < this.objects.length; i++) (this.objects[i] as Phaser.GameObjects.Image).setAlpha(this.finalAlpha(i) * t);
    }
  }

  private finalAlpha(i: number): number {
    return i < CLOUD_COUNT ? this.pool[i].alpha : 1;
  }

  /** The sky part (clouds and balloon) fades out over `ms` (the camera is rising to the roof, whose own come in). Tweens, so it runs while the world is held for the move. */
  fadeSky(ms: number): void {
    this.scene.tweens.add({ targets: this.clouds.concat(this.balloon), alpha: 0, duration: ms });
  }

  /** Its objects still exist (a scene that restarts destroys them but keeps its own identity). */
  alive(): boolean {
    return this.objects.length > 0 && this.objects[0].scene !== undefined;
  }

  destroy(): void {
    for (const o of this.objects) o.destroy();
    this.objects = [];
    this.clouds = [];
  }
}
