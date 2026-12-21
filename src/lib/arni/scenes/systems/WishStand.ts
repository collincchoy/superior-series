import type Phaser from "phaser";
import { overlaps, type Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { WISH_STAND } from "../../hubLayout.js";
import type { SaveData } from "../../save.js";
import { wishCount } from "../../wishBook.js";
import type { LevelContext } from "../context.js";
import { PROMPT_STYLE } from "./FramedPhoto.js";

const FONT = "system-ui, sans-serif";

/**
 * Barnaby's Wish Book, open on a wooden stand in the World Hub (Arni 2
 * preview), with how many decorations are won. Whip it to open WishBookScene.
 */
export class WishStand {
  private readonly rect: Rect;
  private readonly prompt: Phaser.GameObjects.Text;
  private wasPressed = true; // ignore a button still held from the screen before
  /** Arni pressed WHIP at the stand. */
  onOpen: (() => void) | null = null;

  constructor(
    private ctx: LevelContext,
    save: SaveData,
    showAll: boolean,
  ) {
    const scene = ctx.host;
    const { x, width, height, groundTy } = WISH_STAND;
    const ground = (groundTy + 1) * TILE_SIZE;
    const top = ground - height;
    this.rect = { left: x - width / 2, right: x + width / 2, top, bottom: ground };
    const g = scene.add.graphics().setDepth(4);
    // The post and its foot, then the book: blue covers, two cream pages and the fold.
    g.fillStyle(0x5c3a1a).fillRect(x - 7, top + 60, 14, height - 60).fillRoundedRect(x - 30, ground - 14, 60, 14, 5);
    g.fillStyle(0x24497a).fillRoundedRect(x - 48, top + 8, 96, 64, 8);
    g.fillStyle(0xfdf3dc).fillRoundedRect(x - 42, top + 13, 40, 53, 4).fillRoundedRect(x + 2, top + 13, 40, 53, 4);
    g.lineStyle(3, 0xc9b48a).lineBetween(x + 10, top + 28, x + 34, top + 28).lineBetween(x + 10, top + 40, x + 34, top + 40).lineBetween(x + 10, top + 52, x + 26, top + 52);
    scene.add.text(x - 22, top + 39, "★", { fontFamily: FONT, fontSize: "30px", color: "#e0a83a" }).setOrigin(0.5).setDepth(4);
    const count = wishCount(save, showAll);
    scene.add
      .text(x, top + 88, `${count.got}/${count.total}`, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#ffffff", stroke: "#24497a", strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(4);
    this.prompt = scene.add.text(x, top - 24, "WHIP for the Wish Book", PROMPT_STYLE).setOrigin(0.5).setDepth(30).setVisible(false);
  }

  /** `pressed`: WHIP held this frame. Opens on the press, not the hold. */
  update(pressed: boolean): boolean {
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    const here = overlaps(this.ctx.arniRect(), this.rect);
    this.prompt.setVisible(here);
    if (here && fresh) this.onOpen?.();
    return here && fresh;
  }
}
