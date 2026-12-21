import type Phaser from "phaser";
import type { BossId } from "../../bossDef.js";
import { DUD_PROMPT, dudHintAfter, newDudHint, promptDud, promptStomp, STOMP_PROMPT } from "../../dudHint.js";
import type { LevelContext } from "../context.js";
import type { Cannonballs } from "./Cannonballs.js";
import { floatPrompt } from "./floatPrompt.js";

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
    this.dudText = floatPrompt(this.ctx, this.dudText, dud !== null, DUD_PROMPT, dud ? dud.x : 0, dud ? dud.y - 30 : 0);
    this.stunMs = mode === "stunned" ? this.stunMs + dtMs : 0;
    this.stompText = floatPrompt(this.ctx, this.stompText, promptStomp(this.state, this.boss, mode, this.stunMs), STOMP_PROMPT, x, top - 16);
  }

  clear(): void {
    this.dudText?.destroy();
    this.stompText?.destroy();
    this.dudText = this.stompText = null;
  }
}
