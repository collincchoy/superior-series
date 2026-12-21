import type Phaser from "phaser";
import { BRENT_ART, brentCue, type BrentCue } from "../../brent.js";
import { TILE_SIZE } from "../../constants.js";
import { spawnPoint, type TilePos } from "../../level/parseLevel.js";
import type { LevelContext } from "../context.js";

const FONT = "system-ui, sans-serif";

/**
 * Brent Smith on Captain Plantain's ship (the Encore bonus world, docs/arni-encore-spec.md):
 * he stands on a branch of his own. A "!" bounces over him when Arni is near,
 * then "WHIP to talk" once he's in reach. The scene runs the talk (`onTalk`),
 * and `vanish` sends him off in a puff of music notes. He is only built while
 * Arni hasn't met him (brent.brentShowsOnShip), so he never comes back.
 */
export class BrentShip {
  private img: Phaser.GameObjects.Image;
  private bang: Phaser.GameObjects.Text;
  private prompt: Phaser.GameObjects.Text;
  private cue: BrentCue = "far";
  private wasPressed = true; // ignore a button still held from before
  private gone = false;
  private readonly foot: { x: number; y: number };
  /** Arni pressed WHIP in reach. */
  onTalk: (() => void) | null = null;

  constructor(
    private ctx: LevelContext,
    at: TilePos,
  ) {
    const scene = ctx.host;
    this.foot = spawnPoint(at.tx, at.ty);
    this.img = scene.add.image(this.foot.x, this.foot.y, BRENT_ART.idle).setOrigin(0.5, 1).setDepth(9.5);
    const top = this.foot.y - this.img.height;
    this.bang = scene.add
      .text(this.foot.x, top - 14, "!", { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 9 })
      .setOrigin(0.5)
      .setDepth(30)
      .setVisible(false);
    scene.tweens.add({ targets: this.bang, y: this.bang.y - 10, duration: 380, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.prompt = scene.add
      .text(this.foot.x, top - 16, "WHIP to talk", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6, align: "center" })
      .setOrigin(0.5)
      .setDepth(30)
      .setVisible(false);
  }

  /** `pressed`: WHIP held this frame. True when it started the talk. */
  update(pressed: boolean): boolean {
    if (this.gone) return false;
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    const cue = brentCue(this.ctx.arniRect(), this.foot);
    if (cue !== this.cue) {
      this.cue = cue;
      this.bang.setVisible(cue === "notice");
      this.prompt.setVisible(cue === "talk");
    }
    if (cue === "talk" && fresh) {
      this.bang.setVisible(false);
      this.prompt.setVisible(false);
      this.onTalk?.();
      return true;
    }
    return false;
  }

  /** The talk is over: he's gone in a puff of music notes. */
  vanish(): void {
    if (this.gone) return;
    this.gone = true;
    const scene = this.ctx.host;
    this.bang.destroy();
    this.prompt.destroy();
    const x = this.foot.x;
    const y = this.foot.y - this.img.height / 2;
    const marks = ["♪", "♫", "♬", "♩"];
    const colors = ["#ffd36a", "#ff8fb8", "#8fd8ff", "#ffffff"];
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const t = scene.add
        .text(x, y, marks[i % marks.length], { fontFamily: FONT, fontSize: `${30 + (i % 3) * 8}px`, fontStyle: "bold", color: colors[i % colors.length], stroke: "#271f40", strokeThickness: 5 })
        .setOrigin(0.5)
        .setDepth(31);
      scene.tweens.add({
        targets: t,
        x: x + Math.cos(ang) * (70 + (i % 4) * 22),
        y: y + Math.sin(ang) * (70 + (i % 4) * 22) - 50,
        alpha: { from: 1, to: 0 },
        angle: (i % 2 ? 1 : -1) * 40,
        delay: i * 20,
        duration: 900,
        ease: "Sine.out",
        onComplete: () => t.destroy(),
      });
    }
    this.ctx.sparks(x, y, 12);
    scene.tweens.add({ targets: this.img, scale: 0.2, alpha: 0, y: this.img.y - TILE_SIZE / 2, duration: 320, ease: "Quad.in", onComplete: () => this.img.destroy() });
  }
}
