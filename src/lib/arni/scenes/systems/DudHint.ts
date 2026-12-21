import type Phaser from "phaser";
import type { BossId } from "../../bossDef.js";
import { DUD_PROMPT, dudHintAfter, newDudHint, promptDud, promptStomp, STOMP_PROMPT } from "../../dudHint.js";
import type { LevelContext } from "../context.js";
import type { Cannonballs } from "./Cannonballs.js";

/** Draws the cannon fights' prompts: over a dud to whip, and over the stunned Captain (rules in dudHint.ts). */
export class DudHint {
  private state = newDudHint();
  private after: number;
  private stunMs = 0;
  private dudText: Phaser.GameObjects.Text | null = null;
  private stompText: Phaser.GameObjects.Text | null = null;

  constructor(
    private ctx: LevelContext,
    private boss: BossId,
    private balls: Cannonballs,
  ) {
    this.after = dudHintAfter(boss) ?? Infinity;
    balls.onDud = () => void this.state.landed++;
    balls.onWhipped = () => void (this.state.whipped = true);
  }

  /** Arni landed a hit that cost the boss health. */
  landedHit(): void {
    this.state.hit = true;
  }

  /** Every frame of the fight, before the balls move. (`x`, `top`): over the boss's head. */
  update(dtMs: number, mode: string, x: number, top: number): void {
    const point = promptDud(this.state, this.after);
    this.balls.holdDud = point;
    const dud = point ? this.balls.firstDud() : null;
    this.dudText = this.place(this.dudText, dud !== null, DUD_PROMPT, dud ? dud.x : 0, dud ? dud.y - 30 : 0);
    this.stunMs = mode === "stunned" ? this.stunMs + dtMs : 0;
    this.stompText = this.place(this.stompText, promptStomp(this.state, this.boss, mode, this.stunMs), STOMP_PROMPT, x, top - 16);
  }

  clear(): void {
    this.dudText?.destroy();
    this.stompText?.destroy();
    this.dudText = this.stompText = null;
  }

  /** Show `text` at (`x`, `y`), bobbing and kept on screen, or take it down. */
  private place(t: Phaser.GameObjects.Text | null, on: boolean, text: string, x: number, y: number): Phaser.GameObjects.Text | null {
    if (!on) {
      t?.destroy();
      return null;
    }
    const { host: scene } = this.ctx;
    const out =
      t ??
      scene.add
        .text(0, 0, text, { fontFamily: "system-ui, sans-serif", fontSize: "30px", fontStyle: "bold", color: "#bfeaff", stroke: "#271f40", strokeThickness: 6 })
        .setOrigin(0.5, 1)
        .setDepth(26);
    const view = scene.cameras.main.worldView;
    const half = out.width / 2 + 12;
    return out.setPosition(Math.max(view.x + half, Math.min(view.right - half, x)), y - 4 * Math.sin(scene.time.now / 120));
  }
}
