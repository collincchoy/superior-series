import type Phaser from "phaser";
import { withBoss } from "../../accolades.js";
import { foesLeftCue, foesLeftText } from "../../foesLeft.js";
import { VIEW_WIDTH } from "../../constants.js";
import type { LevelContext } from "../context.js";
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

  constructor(
    private ctx: LevelContext,
    private enemies: Enemies,
    private bossStanding: () => boolean | null,
  ) {
    this.prev = this.count().left;
  }

  /** The level's foe count, with the boss when this is a boss level (null = no boss). */
  private count() {
    const boss = this.bossStanding();
    return withBoss(this.enemies.foeCount, boss === null ? "none" : boss ? "standing" : "beaten");
  }

  /** The last standing minion, if the boss isn't still to beat. */
  get lastMinion(): { x: number; y: number } | null {
    return this.bossStanding() ? null : this.enemies.lastStanding();
  }

  update(): void {
    const { left, total } = this.count();
    if (left !== this.prev) {
      const cue = foesLeftCue(this.prev, left, total);
      this.prev = left;
      if (cue) this.flash(foesLeftText(cue), cue === "last");
    }
    this.moveMarker(this.lastMinion);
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
