import type Phaser from "phaser";
import { ASSETS } from "../../assets.js";
import { overlaps, type Rect } from "../../combat.js";
import { shopkeeperLine } from "../../hubLines.js";
import { isPreview } from "../../preview.js";
import type { SaveData } from "../../save.js";
import { spawnPoint } from "../../level/parseLevel.js";
import type { LevelContext } from "../context.js";

const FONT = "system-ui, sans-serif";

/**
 * Barnaby's stall in the World Hub: stand at it and press WHIP to open
 * the shop. Walk up and he says what he has heard about the next trophy or
 * newly opened world (preview). He stays at his stall.
 */
export class ShopStall {
  private rect: Rect | null = null;
  private prompt: Phaser.GameObjects.Text | null = null;
  private wasPressed = true; // ignore a button still held from the screen before
  private bubble: Phaser.GameObjects.Text | null = null;
  onOpen: (() => void) | null = null;

  constructor(
    private ctx: LevelContext,
    save: SaveData,
  ) {
    const spot = ctx.level.spawns.filter((s) => s.kind === "shop")[0];
    if (!spot) return;
    const scene = ctx.host;
    const { x, y } = spawnPoint(spot.tx, spot.ty);
    const a = ASSETS["hub-shop"];
    scene.add.image(x, y, "hub-shop").setOrigin(a.originX, a.originY).setDepth(4);
    this.rect = { left: x - a.width / 2, right: x + a.width / 2, top: y - a.height, bottom: y };
    this.prompt = scene.add
      .text(x, y - a.height - 30, "WHIP to shop", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(30)
      .setVisible(false);
    if (isPreview()) {
      this.bubble = scene.add
        .text(x, y - a.height - 80, `Barnaby: "${shopkeeperLine(save)}"`, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#271f40", backgroundColor: "#fff6e0", padding: { x: 12, y: 6 }, align: "center", wordWrap: { width: 300 } })
        .setOrigin(0.5, 1)
        .setDepth(31)
        .setVisible(false);
    }
  }

  /** `pressed`: WHIP held this frame. Opens on the press, not the hold. */
  update(pressed: boolean): boolean {
    if (!this.rect) return false;
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    const here = overlaps(this.ctx.arniRect(), this.rect);
    this.prompt?.setVisible(here);
    this.bubble?.setVisible(here);
    if (here && fresh) this.onOpen?.();
    return here && fresh;
  }
}
