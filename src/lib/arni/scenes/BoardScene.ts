import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { boardEntries, type BoardEntry } from "../hubLines.js";
import { freshPress } from "../input.js";
import { clampTop, followTop } from "../listScroll.js";
import { LEVELS, worldLabel } from "../level/levels/index.js";
import { loadPreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";
import { sound } from "./sound.js";
import { wireDragList } from "./systems/DragList.js";
import { lightDismiss } from "./systems/lightDismiss.js";
import { trophyMedal } from "./systems/TrophyMedal.js";
import { onTap } from "./systems/tap.js";
import { ACCOLADES } from "../accolades.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
const ROWS = 7;
const ROW_H = 70;
const LIST_TOP = 190;

/**
 * The missing-trophies board's picker (Arni 2 preview), opened at the board in
 * the World Hub: every level you can play that still has a trophy to win, with
 * its three medals (dim = missing). ↑ ↓ choose, Enter, or one tap on a level, starts
 * the level straight away, Esc goes back to the hub.
 */
export class BoardScene extends Phaser.Scene {
  private entries: BoardEntry[] = [];
  private selected = 0;
  /** The first list row shown. */
  private top = 0;
  private list: Phaser.GameObjects.Container | null = null;
  private leaving = false;

  constructor() {
    super("board");
  }

  create(): void {
    this.leaving = false;
    this.list = null;
    this.selected = 0;
    this.top = 0;
    this.entries = boardEntries(loadPreviewSave(gameStorage()));

    const backdrop = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.85).setOrigin(0);
    const panel = this.add.rectangle(CX, VIEW_HEIGHT / 2, 1000, 680, 0xf3e3bf).setStrokeStyle(8, 0x8a5a2a);
    lightDismiss(this, backdrop, [panel], () => this.close());
    this.add.text(CX, 52, "Missing Trophies", { fontFamily: FONT, fontSize: "44px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5);
    this.add.text(CX, 112, "Pick a level and you're off!", { fontFamily: FONT, fontSize: "22px", color: "#8a5a2a" }).setOrigin(0.5);
    const back = this.add.text(CX - 470, 52, "◀ Back", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0, 0.5);
    back.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.close());
    this.draw();
    wireDragList(this, {
      cx: CX,
      width: 900,
      listTop: LIST_TOP,
      rowH: ROW_H,
      rows: ROWS,
      count: () => this.entries.length,
      getTop: () => this.top,
      setTop: (t) => this.scrollTo(t),
      onTap: (i) => this.start(i),
    });

    const kb = this.input.keyboard;
    if (kb) {
      kb.on("keydown-UP", () => this.move(-1));
      kb.on("keydown-DOWN", () => this.move(1));
      // Fresh presses only: WHIP/JUMP held from the hub must not start a level at once.
      kb.on("keydown-ENTER", freshPress(() => this.start(this.selected)));
      kb.on("keydown-SPACE", freshPress(() => this.start(this.selected)));
      kb.on("keydown-ESC", freshPress(() => this.close()));
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    }
  }

  private draw(): void {
    this.list?.destroy();
    const box = this.add.container(0, 0);
    this.list = box;
    const first = this.top;
    const shown = this.entries.slice(first, first + ROWS);
    shown.forEach((e, k) => {
      const i = first + k;
      const y = LIST_TOP + k * ROW_H;
      const on = i === this.selected;
      const row = this.add.rectangle(CX, y, 900, ROW_H - 8, on ? 0xffd36a : 0xfff6e0).setStrokeStyle(on ? 5 : 3, on ? 0x5c3a1a : 0xc8a76a);
      // A tap starts the level via wireDragList, which tells a tap from a scroll.
      row.setInteractive({ useHandCursor: true });
      box.add(row);
      box.add(this.add.text(CX - 430, y, `${worldLabel(e.world)}  ${e.name}`, { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0, 0.5));
      ACCOLADES.forEach((a, j) => {
        const missing = e.missing.indexOf(a) >= 0;
        box.add(trophyMedal(this, CX + 260 + j * 56, y, a, !missing, 22));
      });
    });
    if (first > 0) box.add(onTap(this.add.text(CX, LIST_TOP - 50, "▲", { fontFamily: FONT, fontSize: "26px", color: "#8a5a2a" }).setOrigin(0.5).setInteractive({ useHandCursor: true }), () => this.scrollTo(this.top - ROWS)));
    if (first + ROWS < this.entries.length) box.add(onTap(this.add.text(CX, LIST_TOP + ROWS * ROW_H - 14, "▼", { fontFamily: FONT, fontSize: "26px", color: "#8a5a2a" }).setOrigin(0.5).setInteractive({ useHandCursor: true }), () => this.scrollTo(this.top + ROWS)));
    if (!this.entries.length) box.add(this.add.text(CX, VIEW_HEIGHT / 2, "Every trophy is yours!", { fontFamily: FONT, fontSize: "36px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5));
  }

  private select(i: number): void {
    if (i < 0 || i >= this.entries.length || i === this.selected) return;
    this.selected = i;
    this.top = followTop(this.top, i, this.entries.length, ROWS);
    sound(this).play("menuMove");
    this.draw();
  }

  /** Scroll the list (drag, wheel, ▲ ▼), carrying the selection along so it stays on screen for the keys. */
  private scrollTo(t: number): void {
    const top = clampTop(t, this.entries.length, ROWS);
    if (top === this.top) return;
    this.top = top;
    this.selected = Math.min(top + ROWS - 1, Math.max(top, this.selected));
    this.draw();
  }

  private move(d: number): void {
    this.select(Math.min(this.entries.length - 1, Math.max(0, this.selected + d)));
  }

  /** Start the level straight away, from its beginning. */
  private start(i: number): void {
    const e = this.entries[i];
    if (!e || this.leaving) return;
    const index = LEVELS.findIndex((l) => l.id === e.levelId);
    if (index < 0) return;
    this.leaving = true;
    sound(this).play("menuSelect");
    this.scene.stop("hud");
    this.scene.stop("level");
    this.scene.start("level", { levelIndex: index } satisfies LevelStartData);
  }

  /** Back to the World Hub at the board. */
  private close(): void {
    if (this.leaving) return;
    this.leaving = true;
    sound(this).play("menuSelect");
    this.scene.stop("hud");
    this.scene.stop("level");
    this.scene.start("level", { hub: { atBoard: true } } satisfies LevelStartData);
  }
}
