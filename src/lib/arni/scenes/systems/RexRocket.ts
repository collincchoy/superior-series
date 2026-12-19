import type Phaser from "phaser";
import type { BossFlight } from "../../bossDef.js";
import { JETPACK_KEY } from "../../powerups.js";

/** The pack's art is Arni's (40x58), drawn to fit Rex: this much bigger, this far behind his middle and over his feet (px). */
const PACK = { scale: 1.7, behind: 40, up: 74 } as const;

/** Stuck after a dive, he is drawn this far into the floor (px), behind the balloon's fabric: his helmet is in it. */
export const STUCK_SINK = 26;
/** Just behind the fabric on the roof's floor (RoofDressing), in front of everything behind the fight. */
export const STUCK_DEPTH = 0.4;

/**
 * Sky Rex's rocket pack in the roof duel (Arni 2 preview only): the pack on his back, its flame while
 * it burns, and the mark on the floor where a dive is about to land. Made once, then only moved.
 */
export class RexRocket {
  private pack: Phaser.GameObjects.Image;
  private flame: Phaser.GameObjects.Ellipse;
  private core: Phaser.GameObjects.Ellipse;
  private mark: Phaser.GameObjects.Ellipse;

  constructor(private scene: Phaser.Scene) {
    this.flame = scene.add.ellipse(0, 0, 26, 56, 0xff7a2e, 0.9).setOrigin(0.5, 0).setDepth(7.8).setVisible(false);
    this.core = scene.add.ellipse(0, 0, 12, 34, 0xffe27a, 1).setOrigin(0.5, 0).setDepth(7.85).setVisible(false);
    this.pack = scene.add.image(0, 0, JETPACK_KEY).setScale(PACK.scale).setDepth(7.9);
    this.mark = scene.add.ellipse(0, 0, 130, 26, 0xc2253f, 0.55).setStrokeStyle(4, 0xfff6e0, 0.9).setDepth(6).setVisible(false);
  }

  /** On his back: he stands with his feet at (x, feetY), his body `height` tall. `floorY`: where a dive will land. */
  place(x: number, feetY: number, height: number, facing: 1 | -1, f: BossFlight, floorY: number): void {
    const now = this.scene.time.now;
    const up = f.upsideDown ? height - PACK.up : PACK.up;
    const px = x - facing * PACK.behind;
    const py = feetY - up;
    this.pack.setVisible(true).setPosition(px, py).setAngle(0).setFlip(facing > 0, f.upsideDown);
    const dir = f.upsideDown ? -1 : 1;
    const nozzle = py + dir * 46;
    const flicker = 0.8 + 0.35 * Math.abs(Math.sin(now / 38));
    this.flame.setVisible(f.thrust).setPosition(px, nozzle).setScale(1, dir * flicker);
    this.core.setVisible(f.thrust).setPosition(px, nozzle).setScale(1, dir * flicker);
    // The mark pulses, quick enough to read as "move!".
    this.mark.setVisible(f.mark).setPosition(x, floorY - 4).setScale(1 + 0.14 * Math.sin(now / 55), 1);
  }

  /** The last blow: the pack coughs (its flame on and off) as it drags him about. */
  sputter(x: number, feetY: number, height: number, facing: 1 | -1, angle: number): void {
    const lit = Math.floor(this.scene.time.now / 70) % 3 !== 0;
    this.place(x, feetY, height, facing, { thrust: lit, upsideDown: false, mark: false }, feetY);
    this.pack.setAngle(angle);
  }

  destroy(): void {
    for (const o of [this.pack, this.flame, this.core, this.mark]) o.destroy();
  }
}
