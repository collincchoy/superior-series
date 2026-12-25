import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { showsAllDecor } from "../decorations.js";
import { freshPress } from "../input.js";
import type { SaveData } from "../save.js";
import { loadPreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import { wishBook, wishCount, type WishEntry } from "../wishBook.js";
import type { LevelScene } from "./LevelScene.js";
import { sound } from "./sound.js";
import { lightDismiss } from "./systems/lightDismiss.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
const CARD_W = 150;
const CARD_H = 132;
const GAP = 14;
/** Each page's heading y; its row of cards sits under it. */
const SECTION_Y = [118, 290, 462];
const ART_BOX = { w: 110, h: 72 };

/**
 * Barnaby's Wish Book (Arni 2 preview), opened at its stand in the World Hub or
 * from the hub's pause menu: a sticker book of
 * every hub decoration. Got ones in colour with a ★, wishes as a dark
 * silhouette with a counter where there is one, and secrets as "???" cards.
 * The picked card's line at the bottom says how to get it. ← → ↑ ↓ pick,
 * Esc (or ◀ Back) goes back to the hub.
 */
export class WishBookScene extends Phaser.Scene {
  private save!: SaveData;
  private entries: WishEntry[] = [];
  /** Each card's frame and where it sits (for ↑ ↓). */
  private cards: { frame: Phaser.GameObjects.Rectangle; row: number; x: number }[] = [];
  private selected = 0;
  private detail!: Phaser.GameObjects.Text;
  private closing = false;

  constructor() {
    super("wishBook");
  }

  create(): void {
    this.closing = false;
    this.cards = [];
    this.selected = 0;
    this.save = loadPreviewSave(gameStorage());
    const showAll = typeof window !== "undefined" && showsAllDecor(window.location.search, window.sessionStorage);
    const book = wishBook(this.save, showAll);
    this.entries = book.flatMap((sec) => sec.entries);

    const backdrop = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.85).setOrigin(0);
    const panel = this.add.rectangle(CX, VIEW_HEIGHT / 2, 1040, 680, 0xfdf3dc).setStrokeStyle(8, 0x3f6fb0);
    lightDismiss(this, backdrop, [panel], () => this.close());
    this.add.text(CX, 52, "Barnaby's Wish Book", { fontFamily: FONT, fontSize: "42px", fontStyle: "bold", color: "#24497a" }).setOrigin(0.5);
    const count = wishCount(this.save, showAll);
    this.add.text(CX + 490, 52, `★ ${count.got} / ${count.total}`, { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#24497a" }).setOrigin(1, 0.5);
    const back = this.add.text(CX - 490, 52, "◀ Back", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#24497a" }).setOrigin(0, 0.5);
    back.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.close());

    let i = 0;
    book.forEach((sec, row) => {
      const y = SECTION_Y[row];
      this.add.text(CX - 490, y, sec.title, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#7a3510" }).setOrigin(0, 0.5);
      const n = sec.entries.length;
      sec.entries.forEach((e, j) => {
        const x = CX + (j - (n - 1) / 2) * (CARD_W + GAP);
        this.card(e, i, row, x, y + 22 + CARD_H / 2);
        i++;
      });
    });

    this.detail = this.add.text(CX, 660, "", { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#5c3a1a", align: "center" }).setOrigin(0.5);
    this.select(0, false);

    const kb = this.input.keyboard;
    if (kb) {
      kb.on("keydown-LEFT", () => this.select(this.selected - 1));
      kb.on("keydown-RIGHT", () => this.select(this.selected + 1));
      kb.on("keydown-UP", () => this.jumpRow(-1));
      kb.on("keydown-DOWN", () => this.jumpRow(1));
      kb.on("keydown-ESC", freshPress(() => this.close()));
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    }
  }

  /** One sticker: the decoration (in colour, or as a silhouette), its name and its counter or ★. */
  private card(e: WishEntry, i: number, row: number, x: number, y: number): void {
    const got = e.state === "got";
    const frame = this.add.rectangle(x, y, CARD_W, CARD_H, got ? 0xfffbea : 0xefe4cc).setStrokeStyle(4, got ? 0xe0a83a : 0xc9b48a);
    frame.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.select(i));
    this.cards.push({ frame, row, x });
    const artY = y - 18;
    if (e.state === "secret" || !this.textures.exists(e.asset)) {
      this.add.text(x, artY, "?", { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#b8a47a" }).setOrigin(0.5);
    } else {
      const img = this.add.image(x, artY, e.asset);
      img.setScale(Math.min(ART_BOX.w / img.width, ART_BOX.h / img.height));
      if (!got) img.setTint(0x5a4a6a).setTintMode(Phaser.TintModes.FILL).setAlpha(0.75);
    }
    this.add.text(x, y + 30, e.name, { fontFamily: FONT, fontSize: "14px", fontStyle: "bold", color: "#4a2f1a", align: "center", wordWrap: { width: CARD_W - 12 } }).setOrigin(0.5, 0.5);
    const tag = got ? "★ Got it!" : e.progress ? `${e.progress.have} / ${e.progress.need}` : "";
    if (tag) this.add.text(x, y + 52, tag, { fontFamily: FONT, fontSize: "14px", fontStyle: "bold", color: got ? "#3f8a2a" : "#7a3510" }).setOrigin(0.5);
  }

  private select(i: number, blip = true): void {
    if (i < 0 || i >= this.entries.length) return;
    if (blip && i !== this.selected) sound(this).play("menuMove");
    this.selected = i;
    this.cards.forEach((c, j) => c.frame.setScale(j === i ? 1.06 : 1).setStrokeStyle(4, j === i ? 0xff8a00 : this.entries[j].state === "got" ? 0xe0a83a : 0xc9b48a));
    const e = this.entries[i];
    const how = e.state === "got" ? `★ ${e.hint}` : e.state === "secret" ? e.hint : `How to get it: ${e.hint}`;
    this.detail.setText(e.state === "secret" ? how : `${e.name} — ${how}`);
  }

  /** ↑ ↓: the nearest card on the page above or below. */
  private jumpRow(dir: number): void {
    const cur = this.cards[this.selected];
    if (!cur) return;
    let best = -1;
    let bestDx = Infinity;
    this.cards.forEach((c, j) => {
      if (c.row !== cur.row + dir) return;
      const dx = Math.abs(c.x - cur.x);
      if (dx < bestDx) {
        bestDx = dx;
        best = j;
      }
    });
    if (best >= 0) this.select(best);
  }

  /** Back to the hub, still paused underneath: it just carries on. */
  private close(): void {
    if (this.closing) return;
    this.closing = true;
    sound(this).play("menuSelect");
    const level = this.scene.get("level") as LevelScene;
    this.scene.stop();
    level.resumeFromPause();
  }
}
