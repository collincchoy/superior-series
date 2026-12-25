import type Phaser from "phaser";
import { TILE_SIZE } from "../../constants.js";
import { tileCenter, type TilePos } from "../../level/parseLevel.js";
import { poundHintNear, poundHintText, poundPlates } from "../../poundHint.js";
import type { LevelContext } from "../context.js";
import { isTouchMode } from "../HudScene.js";

/** How far over the plate the words float: clear of Arni's head when he stands on it. */
const RISE_PX = TILE_SIZE * 2.4;

/** The "Jump, then press ↓!" prompt over a pound switch. When to show it is decided in poundHint.ts. */
export class PoundHint {
  private readonly plates: TilePos[];
  private at: TilePos | null = null;
  private text: Phaser.GameObjects.Text | null = null;

  constructor(private ctx: LevelContext) {
    this.plates = poundPlates(ctx.level);
  }

  /** Every frame: show the prompt over a plate Arni is near, unless the gates are already open. */
  update(pressed: boolean): void {
    if (this.plates.length === 0) return;
    const arni = this.ctx.arniRect();
    let near: TilePos | null = null;
    if (!pressed) for (const p of this.plates) if (poundHintNear(p, arni)) near = p;
    if (near !== this.at) {
      this.text?.destroy();
      this.text = near ? this.draw() : null;
      this.at = near;
    }
    if (!near || !this.text) return;
    const { x, y } = tileCenter(near.tx, near.ty);
    this.text.setPosition(x, y - TILE_SIZE / 2 - RISE_PX - 5 * Math.sin(this.ctx.host.time.now / 200));
  }

  private draw(): Phaser.GameObjects.Text {
    const { host: scene } = this.ctx;
    return scene.add
      .text(0, 0, poundHintText(isTouchMode(scene.registry)), {
        fontFamily: "system-ui, sans-serif",
        fontSize: "30px",
        fontStyle: "bold",
        color: "#fff6e0",
        stroke: "#271f40",
        strokeThickness: 7,
      })
      .setOrigin(0.5, 1)
      .setDepth(26);
  }
}
