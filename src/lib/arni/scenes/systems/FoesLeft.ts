import type Phaser from "phaser";
import { behindGate, foesLeftCue, inGateWarnZone, pointerPlacement, foesLeftText, leftBehindText, reachable, stepGateWarning } from "../../foesLeft.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../../constants.js";
import { centerX, type LevelContext } from "../context.js";
import { sound } from "../sound.js";
import type { Enemies } from "./Enemies.js";

const STYLE = { fontFamily: "system-ui, sans-serif", fontStyle: "bold", color: "#fff6e0", stroke: "#271f40", align: "center" };

/**
 * The enemies-left flashes ("10 enemies remain!", "3 enemies remain!") and the
 * flashing "last standing" chevron over the last minion, or on the screen edge
 * toward it while it is off screen (Arni 2 preview). No permanent counter. The
 * pointer hides when that minion dies. The boss is never counted or marked.
 */
export class FoesLeft {
  private prev: number;
  private label: Phaser.GameObjects.Text | null = null;
  private chevron: Phaser.GameObjects.Graphics | null = null;
  private warned = false;
  /** Worked out once a frame in update(); the buddy's radar reads it. */
  private last: { x: number; y: number } | null = null;

  constructor(
    private ctx: LevelContext,
    private enemies: Enemies,
    /** The boss arena's gate (boss levels): where it starts to rise and, once closed, its right edge. */
    private gate: () => { triggerX: number | null; gateRightX: number; closedX: number | null } | null = () => null,
  ) {
    this.prev = this.count().left;
  }

  /** The level's minion count. The boss is a mandatory fight, so it is never counted here. */
  private count() {
    return this.enemies.foeCount;
  }

  /** The last standing minion (reachable, and not the boss), as of this frame. */
  get lastMinion(): { x: number; y: number } | null {
    return this.last;
  }

  update(): void {
    const g = this.gate();
    const { left, total } = this.count();
    if (left !== this.prev) {
      const cue = foesLeftCue(this.prev, left, total);
      this.prev = left;
      if (cue) this.flash(foesLeftText(cue), false);
    }
    this.warnAtGate(g);
    // Only one foe left can be "the last one": skip the pass over the minions otherwise.
    const last = left === 1 ? this.enemies.lastStanding(left) : null;
    this.last = last && reachable(last, g ? g.closedX : null) ? last : null;
    this.movePointer(this.last);
  }

  /** Before the boss gate can rise, say how many bananas it would shut out. */
  private warnAtGate(g: { triggerX: number | null; gateRightX: number } | null): void {
    if (!g || g.triggerX === null) return;
    const arniX = centerX(this.ctx.arniRect());
    // Only count the minions when a warning could actually fire.
    const outside = !this.warned && inGateWarnZone(arniX, g.triggerX) ? behindGate(this.enemies.standingFoes(), g.gateRightX) : 0;
    const step = stepGateWarning(this.warned, arniX, g.triggerX, outside);
    this.warned = step.warned;
    if (step.warn) this.flash(leftBehindText(outside), true);
  }

  private flash(text: string, last: boolean): void {
    const scene = this.ctx.host;
    sound(scene).play(last ? "lastOne" : "foesLeft");
    const t = scene.add
      .text(VIEW_WIDTH / 2, 150, text, { ...STYLE, fontSize: last ? "64px" : "56px", strokeThickness: 10 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(41)
      .setScale(0.4);
    scene.tweens.add({ targets: t, scale: 1, duration: 180, ease: "Back.Out" });
    scene.tweens.add({ targets: t, alpha: 0, y: 120, delay: 900, duration: 400, onComplete: () => t.destroy() });
  }

  private movePointer(at: { x: number; y: number } | null): void {
    if (!at) {
      this.label?.setVisible(false);
      this.chevron?.setVisible(false);
      return;
    }
    const scene = this.ctx.host;
    if (!this.chevron || !this.label) {
      this.chevron = scene.add.graphics().setScrollFactor(0).setDepth(30);
      this.label = scene.add
        .text(0, 0, "LAST STANDING", { ...STYLE, fontSize: "24px", color: "#ffd36a", strokeThickness: 6 })
        .setOrigin(0.5, 1)
        .setScrollFactor(0)
        .setDepth(30);
      sound(scene).play("lastOne");
    }
    const cam = scene.cameras.main;
    const p = pointerPlacement({ x: at.x, y: at.y - 14 }, { scrollX: cam.scrollX, scrollY: cam.scrollY, width: VIEW_WIDTH, height: VIEW_HEIGHT }, 50);
    const t = scene.time.now;
    // Flash (a soft blink) and, on screen, a gentle bob.
    const alpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t / 130));
    const bob = p.onScreen ? Math.sin(t / 180) * 5 : 0;
    // A chevron drawn pointing right, then turned toward the foe.
    const c = Math.cos(p.angle);
    const s = Math.sin(p.angle);
    const pt = (x: number, y: number) => ({ x: p.x + x * c - y * s, y: p.y + bob + x * s + y * c });
    const [a, b, d] = [pt(-12, -16), pt(8, 0), pt(-12, 16)];
    this.chevron.clear().setVisible(true).setAlpha(alpha);
    this.chevron.lineStyle(10, 0x271f40, 1).beginPath().moveTo(a.x, a.y).lineTo(b.x, b.y).lineTo(d.x, d.y).strokePath();
    this.chevron.lineStyle(5, 0xffd36a, 1).beginPath().moveTo(a.x, a.y).lineTo(b.x, b.y).lineTo(d.x, d.y).strokePath();
    // The words sit above the chevron, kept on screen when it is on an edge.
    const lx = Math.min(VIEW_WIDTH - 130, Math.max(130, p.x));
    this.label.setVisible(true).setAlpha(alpha).setPosition(lx, Math.max(40, p.y + bob - 34));
  }
}
