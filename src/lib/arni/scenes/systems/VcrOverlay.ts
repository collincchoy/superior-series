import type Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../../constants.js";
import { tapeCounter, vcrBands } from "../../vcr.js";

const DEPTH = 90;
const FONT = '"Courier New", Courier, monospace';
/** The static is redrawn this often, not every frame: chunkier, like the real thing. */
const STATIC_EVERY_MS = 45;

/** An old video recorder's fast-forward picture, over the credits (vcr.ts has the numbers). */
export class VcrOverlay {
  private readonly parts: (Phaser.GameObjects.Graphics | Phaser.GameObjects.Text)[];
  private readonly noise: Phaser.GameObjects.Graphics;
  private readonly counter: Phaser.GameObjects.Text;
  private ms = 0;
  private drawnAt = -Infinity;

  constructor(scene: Phaser.Scene) {
    // The screen's lines and a cold tint, drawn once.
    const lines = scene.add.graphics();
    lines.fillStyle(0x6fa8ff, 0.07).fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    lines.fillStyle(0x000000, 0.24);
    for (let y = 0; y < VIEW_HEIGHT; y += 5) lines.fillRect(0, y, VIEW_WIDTH, 2);
    this.noise = scene.add.graphics();
    // ▶▶ is drawn, not typed: a tablet may turn the character into an emoji.
    const label = scene.add.graphics();
    const arrows = (dx: number, color: number, alpha: number) => {
      label.fillStyle(color, alpha);
      for (const x of [196, 236]) label.fillTriangle(x + dx, 44, x + dx, 88, x + dx + 36, 66);
    };
    arrows(-3, 0xff3b5c, 0.6);
    arrows(3, 0x3bd6ff, 0.6);
    arrows(0, 0xffffff, 1);
    const words = (x: number, text: string, origin: number) =>
      scene.add
        .text(x, 66, text, { fontFamily: FONT, fontSize: "60px", fontStyle: "bold", color: "#ffffff" })
        .setOrigin(origin, 0.5)
        .setShadow(4, 0, "#3bd6ff", 0);
    this.counter = words(VIEW_WIDTH - 48, tapeCounter(0), 1);
    this.parts = [lines, this.noise, label, words(48, "FF", 0), this.counter];
    for (const p of this.parts) p.setDepth(DEPTH).setVisible(false);
  }

  hide(): void {
    if (this.ms === 0) return;
    this.ms = 0;
    this.drawnAt = -Infinity;
    for (const p of this.parts) p.setVisible(false);
  }

  /** Fast-forwarding: `delta` real ms have gone by, and the tape is at `tapeMs`. How long it's been running (ms). */
  show(delta: number, tapeMs: number): number {
    if (this.ms === 0) for (const p of this.parts) p.setVisible(true);
    this.ms += delta;
    const count = tapeCounter(tapeMs);
    if (this.counter.text !== count) this.counter.setText(count);
    if (this.ms - this.drawnAt >= STATIC_EVERY_MS) {
      this.drawnAt = this.ms;
      this.drawNoise();
    }
    return this.ms;
  }

  private drawNoise(): void {
    const g = this.noise.clear();
    const streaks = (y: number, h: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const w = 20 + Math.random() * 190;
        g.fillStyle(0xffffff, 0.2 + Math.random() * 0.45).fillRect(Math.random() * (VIEW_WIDTH + w) - w, y + Math.random() * h, w, 2 + Math.floor(Math.random() * 3));
      }
    };
    for (const b of vcrBands(this.ms)) {
      g.fillStyle(0xc9d2e6, b.alpha).fillRect(0, b.y, VIEW_WIDTH, b.h);
      g.fillStyle(0x000000, 0.35).fillRect(0, b.y + b.h, VIEW_WIDTH, 5);
      streaks(b.y, b.h, Math.round(b.h / 2));
    }
    // The torn strip along the bottom edge.
    streaks(VIEW_HEIGHT - 16, 16, 12);
    // A few specks of dust anywhere.
    for (let i = 0; i < 14; i++) g.fillStyle(0xffffff, 0.5).fillRect(Math.random() * VIEW_WIDTH, Math.random() * VIEW_HEIGHT, 4 + Math.random() * 14, 2);
  }
}
