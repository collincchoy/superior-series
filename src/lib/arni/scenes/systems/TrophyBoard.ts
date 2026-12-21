import type Phaser from "phaser";
import { ACCOLADES } from "../../accolades.js";
import { overlaps, type Rect } from "../../combat.js";
import { TROPHY_BOARD } from "../../hubLayout.js";
import { boardEntries } from "../../hubLines.js";
import type { SaveData } from "../../save.js";
import type { LevelContext } from "../context.js";
import { trophyMedal } from "./TrophyMedal.js";
import { TILE_SIZE } from "../../constants.js";

const FONT = "system-ui, sans-serif";

/**
 * The missing-trophies board by the nest (Arni 2 preview): a wooden board with
 * the three trophy medals and a count of levels that still miss one. Whip it to
 * open the picker (BoardScene), which starts the chosen level straight away.
 */
export class TrophyBoard {
  private readonly rect: Rect;
  private readonly count: number;
  private prompt: Phaser.GameObjects.Text;
  private wasPressed = true; // ignore a button still held from the screen before
  private note: Phaser.GameObjects.Text | null = null;
  /** Arni pressed WHIP at the board with trophies still to win. */
  onOpen: (() => void) | null = null;

  constructor(
    private ctx: LevelContext,
    save: SaveData,
  ) {
    const scene = ctx.host;
    const b = TROPHY_BOARD;
    const ground = (b.groundTy + 1) * TILE_SIZE;
    const left = b.x - b.width / 2;
    this.count = boardEntries(save).length;
    this.rect = { left, right: left + b.width, top: ground - b.height, bottom: ground };
    const g = scene.add.graphics().setDepth(4);
    g.fillStyle(0x5c3a1a).fillRect(b.x - 44, ground - 70, 10, 70).fillRect(b.x + 34, ground - 70, 10, 70);
    g.fillStyle(0x5c3a1a).fillRoundedRect(left, ground - b.height + 6, b.width, 100, 8);
    g.fillStyle(0xd99a55).fillRoundedRect(left + 5, ground - b.height + 11, b.width - 10, 90, 6);
    ACCOLADES.forEach((a, i) => {
      const m = trophyMedal(scene, b.x + (i - 1) * 38, ground - b.height + 38, a, false, 15);
      m.setDepth(4);
    });
    scene.add
      .text(b.x, ground - b.height + 80, this.count ? `${this.count} to win` : "All won!", { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: this.count ? "#5c3a1a" : "#2f7d1a" })
      .setOrigin(0.5)
      .setDepth(4);
    if (save.concertDone) {
      // Brent's VIP backstage pass, pinned to the corner of the board.
      const px = left + b.width + 6;
      const py = ground - b.height + 84;
      scene.add.rectangle(px, py - 16, 5, 18, 0xff6a8a).setDepth(4);
      scene.add.rectangle(px, py, 36, 26, 0xfff1c9).setStrokeStyle(2, 0xc9902a).setDepth(4);
      scene.add.text(px, py - 5, "VIP", { fontFamily: FONT, fontSize: "11px", fontStyle: "bold", color: "#7a2a8f" }).setOrigin(0.5).setDepth(4);
      scene.add.text(px, py + 6, "BACKSTAGE", { fontFamily: FONT, fontSize: "5px", fontStyle: "bold", color: "#3a2f66" }).setOrigin(0.5).setDepth(4);
    }
    this.prompt = scene.add
      .text(b.x, ground - b.height - 22, this.count ? "WHIP to pick a level" : "Every trophy is yours!", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6, align: "center" })
      .setOrigin(0.5)
      .setDepth(30)
      .setVisible(false);
  }

  /** `pressed`: WHIP held this frame. Opens on the press, not the hold. */
  update(pressed: boolean): boolean {
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    const here = overlaps(this.ctx.arniRect(), this.rect);
    this.prompt.setVisible(here);
    if (here && fresh && this.count > 0) this.onOpen?.();
    return here && fresh;
  }
}
