import type Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../../constants.js";
import { HELPER_SCALE } from "../../credits.js";
import { FAMILY_ART, PHOTO_SIZE } from "../../familyArt.js";
import { FAMILY, FINALE, FRAME_Y, PHOTO_TILES, finaleDone, finaleFrame, finalePose, tileAlpha } from "../../familyPhoto.js";
import { sound } from "../sound.js";
import { nightSky } from "./CreditsRoll.js";
import { framePlaque } from "./FramedPhoto.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;

/** The family hug that turns into a framed photo (familyPhoto.ts decides when and where). */
export class FamilyFinale {
  private readonly people: Phaser.GameObjects.Image[];
  private readonly rug: Phaser.GameObjects.Image;
  private readonly tiles: Phaser.GameObjects.Image[] = [];
  private readonly frame: Phaser.GameObjects.Image;
  private readonly helper: Phaser.GameObjects.Image;
  private ms = 0;
  private told = { flash: false, developed: false, caption: false };
  /** The photo is finished: time to save it. */
  onPhoto: (() => void) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly box: Phaser.GameObjects.Container,
  ) {
    const rug = scene.add.image(CX, 530, FAMILY_ART.rug).setScale(1.12).setAlpha(0);
    this.rug = rug;
    scene.tweens.add({ targets: rug, alpha: 1, duration: 700 });
    this.people = FAMILY.map((m) => {
      const p = finalePose(m, 0);
      return scene.add.image(p.x, p.y, p.frame).setOrigin(0.5, 1);
    });
    box.add([nightSky(scene), rug, ...this.people]);
    // The photo, cut into squares that appear one by one over the pixel people.
    const w = PHOTO_SIZE.width / PHOTO_TILES.cols;
    const h = PHOTO_SIZE.height / PHOTO_TILES.rows;
    for (let i = 0; i < PHOTO_TILES.cols * PHOTO_TILES.rows; i++) {
      const tile = scene.add.image(CX, FRAME_Y, FAMILY_ART.portrait).setAlpha(0).setVisible(false);
      tile.setCrop((i % PHOTO_TILES.cols) * w, Math.floor(i / PHOTO_TILES.cols) * h, w, h);
      this.tiles.push(tile);
    }
    this.helper = scene.add.image(-400, 655, FAMILY_ART.helperWalk1).setOrigin(0.5, 1).setScale(HELPER_SCALE);
    this.frame = scene.add.image(VIEW_WIDTH + 480, FRAME_Y, FAMILY_ART.frame);
    box.add([...this.tiles, this.helper, this.frame]);
  }

  /** Move on by `delta` ms. True once it's over. */
  update(delta: number): boolean {
    this.ms += delta;
    const t = this.ms;
    FAMILY.forEach((m, i) => {
      const p = finalePose(m, t);
      const img = this.people[i];
      if (img.texture.key !== p.frame) img.setTexture(p.frame).setOrigin(0.5, 1);
      img.setPosition(Math.round(p.x), Math.round(p.y));
    });
    const f = finaleFrame(t);
    this.frame.setX(f.x);
    const step = Math.floor(t / 150) % 2;
    this.helper.setTexture(step ? FAMILY_ART.helperWalk2 : FAMILY_ART.helperWalk1).setOrigin(0.5, 1).setX(f.helperX);
    if (t >= FINALE.developMs && !this.told.developed) {
      if (!this.told.flash) this.flash();
      this.tiles.forEach((tile, i) => {
        const a = tileAlpha(i, t);
        tile.setAlpha(a).setVisible(a > 0);
      });
      if (t >= FINALE.developedMs) this.developed();
    }
    if (t >= FINALE.captionMs && !this.told.caption) this.caption();
    return finaleDone(t);
  }

  private flash(): void {
    this.told.flash = true;
    const flash = this.scene.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0xffffff, 1).setOrigin(0);
    this.box.add(flash);
    this.scene.tweens.add({ targets: flash, alpha: 0, duration: 450, onComplete: () => flash.destroy() });
    sound(this.scene).play("glintSuper");
  }

  private developed(): void {
    this.told.developed = true;
    for (const p of [this.rug, ...this.people]) p.setVisible(false);
    this.onPhoto?.();
  }

  private caption(): void {
    this.told.caption = true;
    sound(this.scene).play("hatchFanfare");
    const plaque = framePlaque(this.scene, CX, FRAME_Y).setAlpha(0);
    const text = this.scene.add
      .text(CX, 671, "Find your family photo in the World Hub!", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6 })
      .setOrigin(0.5)
      .setAlpha(0);
    this.box.add([plaque, text]);
    this.scene.tweens.add({ targets: [plaque, text], alpha: 1, duration: 400 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const star = this.scene.add.image(CX + Math.cos(a) * 410, FRAME_Y + Math.sin(a) * 300, FAMILY_ART.star).setScale(0);
      this.box.add(star);
      this.scene.tweens.add({ targets: star, scale: 1, duration: 350, delay: i * 60, yoyo: true, hold: 200, onComplete: () => star.destroy() });
    }
  }
}
