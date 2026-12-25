import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { FRAME_SIZE } from "../familyArt.js";
import type { EndingStartData } from "./EndingScene.js";
import type { LevelStartData } from "./LevelScene.js";
import { sound } from "./sound.js";
import { framedPhoto } from "./systems/FramedPhoto.js";
import { lightDismiss } from "./systems/lightDismiss.js";
import { menuButtons } from "./systems/MenuButtons.js";

const CX = VIEW_WIDTH / 2;
/** The framed photo is shown a bit smaller here, to leave room for the buttons. */
const PHOTO_SCALE = 0.82;
const PHOTO_Y = 278;

/** The family photo up close, opened at its easel in the World Hub: watch the credits again, or go back. */
export class PhotoScene extends Phaser.Scene {
  private leaving = false;

  constructor() {
    super("photo");
  }

  create(): void {
    this.leaving = false;
    const backdrop = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.88).setOrigin(0);
    // No panel is drawn here: the photo, and the strip its buttons sit in, count as the inside.
    const frame = this.add.zone(CX, PHOTO_Y, FRAME_SIZE.width * PHOTO_SCALE, FRAME_SIZE.height * PHOTO_SCALE);
    const strip = this.add.zone(CX, 615, 440, 140);
    lightDismiss(this, backdrop, [frame, strip], () => this.close());
    const photo = framedPhoto(this, 0, 0).setPosition(CX, PHOTO_Y).setScale(PHOTO_SCALE).setAlpha(0);
    this.tweens.add({ targets: photo, alpha: 1, duration: 250 });
    menuButtons(
      this,
      [
        { id: "credits", label: "▶ Watch the credits", x: CX, y: 582, w: 400, h: 54 },
        { id: "back", label: "Back", x: CX, y: 648, w: 400, h: 54 },
      ],
      (id) => (id === "credits" ? this.watchCredits() : this.close()),
      () => this.close(),
    );
  }

  /** The level under this one is paused: it goes, whichever way out. */
  private leave(): boolean {
    if (this.leaving) return false;
    this.leaving = true;
    sound(this).play("menuSelect");
    this.scene.stop("hud");
    this.scene.stop("level");
    return true;
  }

  private watchCredits(): void {
    if (this.leave()) this.scene.start("ending", { rewatch: true } satisfies EndingStartData);
  }

  private close(): void {
    if (this.leave()) this.scene.start("level", { hub: { atPhoto: true } } satisfies LevelStartData);
  }
}
