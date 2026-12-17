import type Phaser from "phaser";
import { BRACE_HINT_MS, braceHintDue, braceHintText, braceLearned } from "../../braceHint.js";
import { centerX, type LevelContext } from "../context.js";
import { isTouchMode } from "../HudScene.js";

/**
 * The Goat King's "⬇ Brace!" prompt: floats over Arni on each scream windup until he has braced
 * (grounded crouch) during a scream once in this fight. What to show is decided in braceHint.ts.
 */
export class BraceHint {
  private learned = false;
  private text: Phaser.GameObjects.Text | null = null;
  private ms = 0;

  constructor(private ctx: LevelContext) {}

  /** The boss's events this frame: a scream windup raises the prompt. */
  onEvents(events: readonly string[]): void {
    for (let i = 0; i < events.length; i++) if (braceHintDue(events[i], this.learned)) this.show();
  }

  /** Every frame the fight runs: follow Arni, learn when he braces, drop the prompt when its time is up. */
  update(dtMs: number, mode: string): void {
    const p = this.ctx.player;
    if (braceLearned(mode, p.grounded, p.pose)) this.learned = true;
    const t = this.text;
    if (!t) return;
    this.ms -= dtMs;
    if (this.learned || this.ms <= 0 || (mode !== "screamWindup" && mode !== "scream")) {
      this.clear();
      return;
    }
    const r = this.ctx.arniRect();
    t.setPosition(centerX(r), r.top - 18 - 4 * Math.sin(this.ctx.host.time.now / 120));
  }

  clear(): void {
    if (!this.text) return;
    this.text.destroy();
    this.text = null;
  }

  private show(): void {
    this.clear();
    const { host: scene } = this.ctx;
    this.ms = BRACE_HINT_MS;
    this.text = scene.add
      .text(0, 0, braceHintText(isTouchMode(scene.registry)), {
        fontFamily: "system-ui, sans-serif",
        fontSize: "30px",
        fontStyle: "bold",
        color: "#bfeaff",
        stroke: "#271f40",
        strokeThickness: 6,
      })
      .setOrigin(0.5, 1)
      .setDepth(26);
  }
}
