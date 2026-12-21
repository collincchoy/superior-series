import type Phaser from "phaser";
import { VIEW_WIDTH } from "../../constants.js";
import { INTROS, atIntro, guidePoint, type GuidePoint, type IntroId } from "../../hubIntros.js";
import type { LevelContext } from "../context.js";
import { HINT_Y, guideArrow, guideHint } from "./TourGuide.js";

/**
 * Someone in the World Hub calls Arni over to something new (hubIntros.ts): a
 * bouncing arrow at it, or at the screen's edge pointing the way, and the line
 * pinned between the floors. When he gets there it opens by itself, this once.
 */
export class IntroGuide {
  private readonly arrow: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  /** Arni has reached it. */
  onReached: (() => void) | null = null;

  constructor(
    private ctx: LevelContext,
    readonly id: IntroId,
    /** Where he has to get to. */
    private readonly spot: { x: number },
    private readonly target: GuidePoint,
    /** Wait for the hub's "Welcome home" banner to clear. */
    delayMs: number,
  ) {
    this.arrow = guideArrow(ctx.host, target);
    this.hint = guideHint(ctx.host, VIEW_WIDTH / 2, HINT_Y, INTROS[id].line, delayMs).setWordWrapWidth(1160); // on one line, clear of the arrow
  }

  update(arni: { x: number; bottom: number; grounded: boolean }): void {
    const to = guidePoint(this.target, this.ctx.host.cameras.main.scrollX);
    this.arrow.setPosition(to.x, to.y).setText(to.arrow);
    if (atIntro(this.spot, arni)) this.onReached?.();
  }

  destroy(): void {
    for (const t of [this.arrow, this.hint]) {
      this.ctx.host.tweens.killTweensOf(t);
      t.destroy();
    }
  }
}
