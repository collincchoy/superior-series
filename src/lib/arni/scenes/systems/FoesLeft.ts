import type Phaser from "phaser";
import { withBoss } from "../../accolades.js";
import { behindGate, foesLeftCue, inGateWarnZone, foesLeftText, leftBehindText, reachable, stepGateWarning } from "../../foesLeft.js";
import { VIEW_WIDTH } from "../../constants.js";
import { centerX, type LevelContext } from "../context.js";
import { sound } from "../sound.js";
import type { Enemies } from "./Enemies.js";

const STYLE = { fontFamily: "system-ui, sans-serif", fontStyle: "bold", color: "#fff6e0", stroke: "#271f40", align: "center" };

/**
 * The enemies-left flashes ("10 left!", "5 left!", "LAST ONE!") and the LAST
 * ONE marker that floats over the last standing minion (Arni 2 preview). No
 * permanent counter. The marker hides when that minion dies, and the boss is
 * never marked.
 */
export class FoesLeft {
  private prev: number;
  private marker: Phaser.GameObjects.Text | null = null;
  private warned = false;
  /** Worked out once a frame in update(); the buddy's radar reads it. */
  private last: { x: number; y: number } | null = null;

  constructor(
    private ctx: LevelContext,
    private enemies: Enemies,
    private bossStanding: () => boolean | null,
    /** The boss arena's gate (boss levels): where it starts to rise and, once closed, its right edge. */
    private gate: () => { triggerX: number | null; gateRightX: number; closedX: number | null } | null = () => null,
  ) {
    this.prev = this.count().left;
  }

  /** The level's foe count, with the boss when this is a boss level (null = no boss). */
  private count() {
    const boss = this.bossStanding();
    return withBoss(this.enemies.foeCount, boss === null ? "none" : boss ? "standing" : "beaten");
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
      if (cue) this.flash(foesLeftText(cue), cue === "last");
    }
    this.warnAtGate(g);
    // Only one foe left can be "the last one": skip the pass over the minions otherwise.
    const last = left === 1 && !this.bossStanding() ? this.enemies.lastStanding(left) : null;
    this.last = last && reachable(last, g ? g.closedX : null) ? last : null;
    this.moveMarker(this.last);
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

  private moveMarker(at: { x: number; y: number } | null): void {
    if (!at) {
      if (this.marker) this.marker.setVisible(false);
      return;
    }
    if (!this.marker) {
      this.marker = this.ctx.host.add
        .text(at.x, at.y, "LAST ONE!", { ...STYLE, fontSize: "26px", color: "#ffd36a", strokeThickness: 6 })
        .setOrigin(0.5, 1)
        .setDepth(30);
    }
    // A gentle bob, worked out from the position (no tween to keep in step).
    this.marker.setPosition(at.x, at.y - 14 - Math.sin(this.ctx.host.time.now / 180) * 5).setVisible(true);
  }
}
