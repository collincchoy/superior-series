import type Phaser from "phaser";
import { overlaps, type Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { TIME_BOARD } from "../../hubLayout.js";
import { bestTimesRows } from "../../levelTimes.js";
import type { SaveData } from "../../save.js";
import { TARGET_TIMES } from "../../targetTimes.js";
import type { LevelContext } from "../context.js";
import { stopwatchMedal } from "./TrophyMedal.js";

const FONT = "system-ui, sans-serif";

/**
 * The Best Times board beside the trophy board (Arni 2 preview): a big
 * stopwatch on a post with a sign. Whip it to open TimesScene, which lists
 * each level's best time and shares them.
 */
export class TimeBoard {
  private readonly rect: Rect;
  private prompt: Phaser.GameObjects.Text;
  private wasPressed = true; // ignore a button still held from the screen before
  /** Arni pressed WHIP at the board. */
  onOpen: (() => void) | null = null;

  constructor(
    private ctx: LevelContext,
    save: SaveData,
  ) {
    const scene = ctx.host;
    const b = TIME_BOARD;
    const ground = (b.groundTy + 1) * TILE_SIZE;
    const left = b.x - b.width / 2;
    this.rect = { left, right: left + b.width, top: ground - b.height, bottom: ground };
    const rows = bestTimesRows(save, TARGET_TIMES);
    const g = scene.add.graphics().setDepth(4);
    // A post, and a sign board under the stopwatch.
    g.fillStyle(0x5c3a1a).fillRect(b.x - 6, ground - 100, 12, 100);
    g.fillStyle(0x5c3a1a).fillRoundedRect(left, ground - 62, b.width, 40, 8);
    g.fillStyle(0xd99a55).fillRoundedRect(left + 4, ground - 58, b.width - 8, 32, 6);
    stopwatchMedal(scene, b.x, ground - b.height + 50, rows.length > 0, 46, false).setDepth(4);
    scene.add.text(b.x, ground - 42, "Best times", { fontFamily: FONT, fontSize: "17px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5).setDepth(4);
    this.prompt = scene.add
      .text(b.x, ground - b.height - 22, "WHIP to see your best times", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6, align: "center" })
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
    if (here && fresh) this.onOpen?.();
    return here && fresh;
  }
}
