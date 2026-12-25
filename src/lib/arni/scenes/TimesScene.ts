import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { freshPress } from "../input.js";
import { clampTop, followTop } from "../listScroll.js";
import { LEVELS, worldLabel } from "../level/levels/index.js";
import { bestTimesRows, formatTime, shareText, TARGET_SETTER, type BestTimeRow } from "../levelTimes.js";
import { loadPreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import { TARGET_TIMES } from "../targetTimes.js";
import type { LevelStartData } from "./LevelScene.js";
import { sound } from "./sound.js";
import { wireDragList } from "./systems/DragList.js";
import { lightDismiss } from "./systems/lightDismiss.js";
import { shareOut, type ShareResult } from "./systems/share.js";
import { stopwatchMedal } from "./systems/TrophyMedal.js";
import { onTap } from "./systems/tap.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
const ROWS = 6;
const ROW_H = 70;
const LIST_TOP = 190;
/** The column headers: Level · You · Collin. */
const HEAD_Y = 146;
const SHARE_Y = 640;

const SHARE_NOTE: Record<ShareResult, string> = {
  shared: "Shared!",
  copied: "Copied! Paste it anywhere.",
  cancelled: "",
  failed: "Couldn't share from this browser",
};

/**
 * The Best Times board's screen (Arni 2 preview), opened at the board in the
 * World Hub: each level's best time beside Collin's time (its stopwatch, lit once beaten),
 * and a Share button (the share sheet, else the clipboard) whose text can be
 * pasted into targetTimes.ts. ↑ ↓ choose, Enter or a tap plays that level to
 * beat its time, Esc goes back to the hub.
 */
export class TimesScene extends Phaser.Scene {
  private rows: BestTimeRow[] = [];
  private selected = 0;
  /** The first list row shown. */
  private top = 0;
  private list: Phaser.GameObjects.Container | null = null;
  private note: Phaser.GameObjects.Text | null = null;
  private leaving = false;
  private sharing = false;

  constructor() {
    super("times");
  }

  create(): void {
    this.leaving = false;
    this.sharing = false;
    this.list = null;
    this.selected = 0;
    this.top = 0;
    const save = loadPreviewSave(gameStorage());
    this.rows = bestTimesRows(save, TARGET_TIMES);

    const backdrop = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.85).setOrigin(0);
    const panel = this.add.rectangle(CX, VIEW_HEIGHT / 2, 1000, 680, 0xf3e3bf).setStrokeStyle(8, 0x8a5a2a);
    lightDismiss(this, backdrop, [panel], () => this.close());
    this.add.text(CX, 52, "Best Times", { fontFamily: FONT, fontSize: "44px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5);
    const anyTarget = this.rows.some((r) => !!r.stopwatch);
    // Only a perfect run (every egg and baddie, one run) sets a time.
    const sub = !this.rows.length ? "Get every egg and baddie in a level to start racing!" : anyTarget ? `Every egg and baddie in one run. Can you beat ${TARGET_SETTER}?` : "Every egg and baddie in one run sets a time!";
    if (this.rows.length) {
      const head = { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#a07a4a" };
      this.add.text(CX - 430, HEAD_Y, "Level", head).setOrigin(0, 0.5);
      this.add.text(CX + 150, HEAD_Y, "Your time", head).setOrigin(1, 0.5);
      this.add.text(CX + 178, HEAD_Y, `${TARGET_SETTER}'s time`, head).setOrigin(0, 0.5);
    }
    this.add.text(CX, 100, sub, { fontFamily: FONT, fontSize: "22px", color: "#8a5a2a" }).setOrigin(0.5);
    const back = this.add.text(CX - 470, 52, "◀ Back", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0, 0.5);
    back.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.close());
    this.draw();
    wireDragList(this, {
      cx: CX,
      width: 900,
      listTop: LIST_TOP,
      rowH: ROW_H,
      rows: ROWS,
      count: () => this.rows.length,
      getTop: () => this.top,
      setTop: (t) => this.scrollTo(t),
      onTap: (i) => this.start(i),
    });
    if (this.rows.some((r) => r.bestMs !== null)) this.drawShare(shareText(save));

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
    this.rows.slice(first, first + ROWS).forEach((r, k) => {
      const i = first + k;
      const y = LIST_TOP + k * ROW_H;
      const on = i === this.selected;
      const row = this.add.rectangle(CX, y, 900, ROW_H - 8, on ? 0xffd36a : 0xfff6e0).setStrokeStyle(on ? 5 : 3, on ? 0x5c3a1a : 0xc8a76a);
      // A tap starts the level via wireDragList, which tells a tap from a scroll.
      row.setInteractive({ useHandCursor: true });
      box.add(row);
      box.add(this.add.text(CX - 430, y, `${worldLabel(r.world)}  ${r.name}`, { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0, 0.5));
      const time = r.bestMs === null ? this.add.text(CX + 150, y, "Go for it!", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#a07a4a" }) : this.add.text(CX + 150, y, formatTime(r.bestMs), { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#5c3a1a" });
      box.add(time.setOrigin(1, 0.5));
      // Collin's time: the stopwatch, lit once beaten; a dash where he set none.
      if (r.stopwatch) {
        box.add(stopwatchMedal(this, CX + 200, y, r.stopwatch.earned, 22));
        box.add(this.add.text(CX + 232, y, formatTime(r.stopwatch.targetMs), { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: r.stopwatch.earned ? "#2f7d1a" : "#8a5a2a" }).setOrigin(0, 0.5));
      } else {
        box.add(this.add.text(CX + 232, y, "–", { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#c8a76a" }).setOrigin(0, 0.5));
      }
    });
    if (first > 0) box.add(onTap(this.add.text(CX + 420, HEAD_Y, "▲", { fontFamily: FONT, fontSize: "26px", color: "#8a5a2a" }).setOrigin(0.5).setInteractive({ useHandCursor: true }), () => this.scrollTo(this.top - ROWS)));
    if (first + ROWS < this.rows.length) box.add(onTap(this.add.text(CX, LIST_TOP + ROWS * ROW_H - 26, "▼", { fontFamily: FONT, fontSize: "26px", color: "#8a5a2a" }).setOrigin(0.5).setInteractive({ useHandCursor: true }), () => this.scrollTo(this.top + ROWS)));
    if (!this.rows.length) box.add(this.add.text(CX, VIEW_HEIGHT / 2, "Nothing to race yet", { fontFamily: FONT, fontSize: "36px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5));
  }

  /** The Share button. It shares on the tap's release (pointerup), which the browser counts as the player's own action. */
  private drawShare(text: string): void {
    const btn = this.add.rectangle(CX, SHARE_Y, 260, 56, 0x5c3a1a).setStrokeStyle(4, 0xffd36a).setInteractive({ useHandCursor: true });
    this.add.text(CX, SHARE_Y, "Share my times", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);
    this.note = this.add.text(CX + 150, SHARE_Y, "", { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#2f7d1a" }).setOrigin(0, 0.5);
    btn.on("pointerover", () => btn.setScale(1.04));
    btn.on("pointerout", () => btn.setScale(1));
    onTap(btn, () => {
      if (this.sharing || this.leaving) return;
      this.sharing = true;
      sound(this).play("menuSelect");
      shareOut("Arni best times", text).then((result) => {
        this.sharing = false;
        if (this.sys.isActive()) this.note?.setText(SHARE_NOTE[result]).setColor(result === "failed" ? "#b23a2a" : "#2f7d1a");
      });
    });
  }

  private select(i: number): void {
    if (i < 0 || i >= this.rows.length || i === this.selected) return;
    this.selected = i;
    this.top = followTop(this.top, i, this.rows.length, ROWS);
    sound(this).play("menuMove");
    this.draw();
  }

  /** Scroll the list (drag, wheel, ▲ ▼), carrying the selection along so it stays on screen for the keys. */
  private scrollTo(t: number): void {
    const top = clampTop(t, this.rows.length, ROWS);
    if (top === this.top) return;
    this.top = top;
    this.selected = Math.min(top + ROWS - 1, Math.max(top, this.selected));
    this.draw();
  }

  private move(d: number): void {
    this.select(Math.min(this.rows.length - 1, Math.max(0, this.selected + d)));
  }

  /** Play the level straight away, from its beginning, to beat its time. */
  private start(i: number): void {
    const r = this.rows[i];
    if (!r || this.leaving) return;
    const index = LEVELS.findIndex((l) => l.id === r.levelId);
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
    this.scene.start("level", { hub: { atTimes: true } } satisfies LevelStartData);
  }
}
