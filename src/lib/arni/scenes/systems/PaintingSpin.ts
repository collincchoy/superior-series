import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../../constants.js";
import { GALLERY_ART } from "../../galleryArt.js";
import { sound } from "../sound.js";

/** The whole spin, start to the stage: a bit over two seconds. */
export const SPIN_MS = 1500;
export const SPIN_WHITE_MS = 600;

/**
 * Spin into the painting and wake up at the concert (Starry Encore, preview
 * only). Call it from any scene (the painting frame at the end of 4b-2 does):
 * it launches a transparent overlay scene over it, which spins and zooms into
 * the swirling night sky, fades to white, then stops the calling scene and the
 * HUD and starts the concert.
 */
export function spinIntoConcert(scene: Phaser.Scene): void {
  scene.scene.launch("paintingSpin", { from: scene.scene.key });
  scene.scene.bringToTop("paintingSpin");
}

/**
 * The overlay behind spinIntoConcert. Plain sprite rotation and scaling (no
 * camera rotation), so it is the same on every browser, the old iPad included.
 */
export class PaintingSpinScene extends Phaser.Scene {
  private from = "level";

  constructor() {
    super("paintingSpin");
  }

  create(data: { from?: string } = {}): void {
    this.from = data.from || "level";
    const cx = VIEW_WIDTH / 2;
    const cy = VIEW_HEIGHT / 2;
    const cover = Math.sqrt(VIEW_WIDTH * VIEW_WIDTH + VIEW_HEIGHT * VIEW_HEIGHT);
    // The night sky, a disc that opens like an iris: a circle mask would need WebGL, so the sky and the swirl grow together.
    const sky = this.add.image(cx, cy, GALLERY_ART.bgNightSky).setDisplaySize(cover, cover * (VIEW_HEIGHT / VIEW_WIDTH)).setAlpha(0);
    const swirlA = this.add.image(cx, cy, GALLERY_ART.swirl1).setScale(0.3).setAlpha(0);
    const swirlB = this.add.image(cx, cy, GALLERY_ART.swirl2).setScale(0.2).setAlpha(0);
    const white = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0xffffff, 0).setOrigin(0);
    sound(this).play("transform");

    this.tweens.add({ targets: sky, alpha: 1, duration: SPIN_MS * 0.5, ease: "Quad.in" });
    this.tweens.add({ targets: sky, angle: 540, scale: sky.scale * 1.6, duration: SPIN_MS, ease: "Quad.in" });
    this.tweens.add({ targets: swirlA, alpha: 1, angle: 900, scale: 9, duration: SPIN_MS, ease: "Quad.in" });
    this.tweens.add({ targets: swirlB, alpha: 0.9, angle: -720, scale: 6, duration: SPIN_MS, ease: "Quad.in" });
    this.tweens.add({
      targets: white,
      fillAlpha: 1,
      delay: SPIN_MS - 200,
      duration: SPIN_WHITE_MS,
      onComplete: () => this.go(),
    });
  }

  private go(): void {
    const from = this.from;
    this.scene.stop("hud");
    this.scene.stop(from);
    sound(this).stopMusic();
    this.scene.start("concert", { transition: true });
  }
}
