import type Phaser from "phaser";
import { BRENT_ART, BRENT_NAME } from "../../brent.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../../constants.js";
import { advanceDialogue, currentLine, dialogueDone, lineFinished, skipDialogue, startDialogue, tickDialogue, visibleChars, type ArniPicture, type DialogueLine, type DialogueScript, type DialogueState } from "../../dialogue.js";
import { sound } from "../sound.js";

const FONT = "system-ui, sans-serif";
const BOX = { x: 60, y: VIEW_HEIGHT - 196, w: VIEW_WIDTH - 120, h: 160 };
const DEPTH = 60;
/** Brent's portrait: this part of his art (his head and shoulders) in a square frame. */
const PORTRAIT = { crop: { x: 14, y: 0, w: 100, h: 100 }, size: 110 };

/**
 * The dialogue box (the Encore bonus world, docs/arni-encore-spec.md): a box
 * along the bottom of the screen where a scripted talk plays a line at a time.
 * Brent's lines show his name and a small portrait and type on; stage lines are
 * italic captions with no name (and play their sound once); Arni never speaks,
 * so his line is a picture in a thought bubble over his head (the box hides).
 * WHIP, JUMP or a tap/click moves on. The caller feeds `update` the frame time
 * and whether JUMP/WHIP is held; the press that opened the box is ignored.
 */
export class DialogueBox {
  private state: DialogueState | null = null;
  private onClose: (() => void) | null = null;
  private wasHeld = true;
  private tapped = false;
  /** The line (index) whose sound has played and whose text is laid out. */
  private shownIndex = -1;
  private wrapped = "";

  private readonly panel: Phaser.GameObjects.Container;
  private readonly name: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly caption: Phaser.GameObjects.Text;
  private readonly portrait: Phaser.GameObjects.Image;
  private readonly frame: Phaser.GameObjects.Rectangle;
  private readonly more: Phaser.GameObjects.Text;
  private bubble: Phaser.GameObjects.Container | null = null;
  private readonly pointer: () => void;

  constructor(
    private scene: Phaser.Scene,
    /** Where Arni's head is, in the world (the thought bubble goes above). */
    private arniHead: () => { x: number; y: number },
  ) {
    const s = scene;
    const bg = s.add.graphics();
    bg.fillStyle(0x271f40, 0.94).fillRoundedRect(BOX.x, BOX.y, BOX.w, BOX.h, 18);
    bg.lineStyle(4, 0xffd36a, 1).strokeRoundedRect(BOX.x, BOX.y, BOX.w, BOX.h, 18);
    this.frame = s.add.rectangle(BOX.x + 24 + PORTRAIT.size / 2, BOX.y + BOX.h / 2, PORTRAIT.size + 8, PORTRAIT.size + 8, 0x3d3262).setStrokeStyle(3, 0xffd36a);
    this.portrait = s.add.image(0, 0, BRENT_ART.idle).setOrigin(0, 0);
    this.name = s.add.text(BOX.x + 24 + PORTRAIT.size + 28, BOX.y + 14, "", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffd36a" });
    this.body = s.add.text(0, BOX.y + 54, "", { fontFamily: FONT, fontSize: "28px", color: "#ffffff", lineSpacing: 6 });
    this.caption = s.add
      .text(BOX.x + BOX.w / 2, BOX.y + BOX.h / 2, "", { fontFamily: FONT, fontSize: "28px", fontStyle: "italic", color: "#d8d0f0", align: "center", wordWrap: { width: BOX.w - 80 } })
      .setOrigin(0.5);
    this.more = s.add.text(BOX.x + BOX.w - 36, BOX.y + BOX.h - 30, "▼", { fontFamily: FONT, fontSize: "22px", color: "#ffd36a" }).setOrigin(0.5);
    s.tweens.add({ targets: this.more, y: this.more.y + 6, duration: 420, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.panel = s.add.container(0, 0, [bg, this.frame, this.portrait, this.name, this.body, this.caption, this.more]).setScrollFactor(0).setDepth(DEPTH).setVisible(false);
    this.pointer = () => {
      if (this.state) this.tapped = true;
    };
    s.input.on("pointerdown", this.pointer);
  }

  get isOpen(): boolean {
    return this.state !== null;
  }

  /** Start a talk; `onClose` runs when its last line is dismissed. */
  show(script: DialogueScript, onClose: () => void): void {
    this.state = startDialogue(script);
    this.onClose = onClose;
    this.wasHeld = true; // the press that opened it doesn't count
    this.tapped = false;
    this.shownIndex = -1;
    this.layout();
  }

  /** `held`: JUMP or WHIP is down; `skip`: SPECIAL is. `dtMs`: frame time. */
  update(dtMs: number, held: boolean, skip = false): void {
    if (!this.state) return;
    const fresh = (held && !this.wasHeld) || this.tapped;
    this.wasHeld = held;
    this.tapped = false;
    if (skip) {
      this.state = skipDialogue(this.state);
    } else if (fresh) {
      this.state = advanceDialogue(this.state);
    } else {
      this.state = tickDialogue(this.state, dtMs);
    }
    if (dialogueDone(this.state)) return this.close();
    this.layout();
  }

  /** Show the current line (text typed so far, speaker, portrait, bubble). */
  private layout(): void {
    const s = this.state;
    if (!s) return;
    const line = currentLine(s);
    if (!line) return;
    if (s.index !== this.shownIndex) this.enter(line, s.index);
    if (line.speaker === "arni") return;
    const n = visibleChars(s);
    const total = line.text.length;
    const shown = total === 0 ? 0 : Math.ceil((n / total) * this.wrapped.length);
    const text = this.wrapped.slice(0, shown);
    if (line.speaker === "brent") this.body.setText(text);
    else this.caption.setText(text);
    this.more.setVisible(lineFinished(s));
  }

  /** A new line begins: lay it out, play its sound once, switch the bubble. */
  private enter(line: DialogueLine, index: number): void {
    this.shownIndex = index;
    this.clearBubble();
    this.name.setText("");
    this.body.setText("");
    this.caption.setText("");
    this.panel.setVisible(line.speaker !== "arni");
    this.frame.setVisible(line.speaker === "brent");
    this.portrait.setVisible(line.speaker === "brent");
    if (line.speaker === "brent") {
      const left = BOX.x + 24 + PORTRAIT.size + 28;
      const k = PORTRAIT.size / PORTRAIT.crop.w;
      const fx = this.frame.x - PORTRAIT.size / 2;
      const fy = this.frame.y - PORTRAIT.size / 2;
      this.portrait.setScale(k).setCrop(PORTRAIT.crop.x, PORTRAIT.crop.y, PORTRAIT.crop.w, PORTRAIT.crop.h).setPosition(fx - PORTRAIT.crop.x * k, fy - PORTRAIT.crop.y * k);
      this.name.setText(BRENT_NAME);
      this.body.setPosition(left, BOX.y + 54).setWordWrapWidth(BOX.x + BOX.w - 40 - left);
      this.wrapped = this.body.getWrappedText(line.text).join("\n");
    } else if (line.speaker === "stage") {
      this.wrapped = this.caption.getWrappedText(line.text).join("\n");
      if (line.sfx) sound(this.scene).play(line.sfx);
    } else {
      this.openBubble(line.picture);
    }
  }

  // ── Arni's thought bubble ───────────────────────────────────────

  private openBubble(picture: ArniPicture): void {
    const s = this.scene;
    const head = this.arniHead();
    // Up and to the left of his head (Brent is usually on his right), kept inside the screen.
    const view = s.cameras.main.worldView;
    const cy = Math.max(head.y - 140, view.y + 110);
    const cx = Math.max(head.x - 110, view.x + 190);
    const c = s.add.container(cx, cy).setDepth(DEPTH);
    const g = s.add.graphics();
    g.fillStyle(0xfff6e0, 1).lineStyle(4, 0x271f40, 1);
    g.fillEllipse(0, 0, 330, 190).strokeEllipse(0, 0, 330, 190);
    // The little trail of thought-circles down to his head.
    // (a diagonal from the bubble to his head, wherever the bubble ended up)
    const dx = head.x - cx;
    const dy = head.y - cy;
    const len = Math.max(1, Math.hypot(dx, dy));
    const tail = (d: number, r: number) => g.fillCircle((dx / len) * d, (dy / len) * d, r).strokeCircle((dx / len) * d, (dy / len) * d, r);
    tail(Math.min(len - 20, 118), 16);
    tail(Math.min(len - 6, 150), 9);
    c.add(g);
    if (picture === "way-home") {
      // A world door, an arrow, and Brent: "show me the way back".
      const door = s.textures.exists("hub-door") ? s.add.image(-100, 52, "hub-door").setOrigin(0.5, 1).setScale(0.5) : null;
      const arrow = s.add.text(-8, -4, "➜", { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#271f40" }).setOrigin(0.5);
      const brent = s.add.image(86, 66, BRENT_ART.idle).setOrigin(0.5, 1).setScale(0.62);
      if (door) c.add(door);
      c.add([arrow, brent]);
    }
    c.setScale(0.4).setAlpha(0);
    s.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: "Back.out" });
    s.tweens.add({ targets: c, y: c.y - 8, duration: 700, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.bubble = c;
  }

  private clearBubble(): void {
    if (!this.bubble) return;
    this.scene.tweens.killTweensOf(this.bubble);
    this.bubble.destroy();
    this.bubble = null;
  }

  private close(): void {
    const done = this.onClose;
    this.state = null;
    this.onClose = null;
    this.clearBubble();
    this.panel.setVisible(false);
    done?.();
  }

  destroy(): void {
    this.scene.input.off("pointerdown", this.pointer);
    this.clearBubble();
    this.panel.destroy();
  }
}
