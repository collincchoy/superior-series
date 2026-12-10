import type Phaser from "phaser";
import type { Rect } from "../../combat.js";
import { doorRect, GUARD, guardRect, guardShove, homeSpot, MELT, meetsGuard, meltTimeline } from "../../cutie.js";
import { TILE_SIZE } from "../../constants.js";
import { KEEP_ART } from "../../keepArt.js";
import type { TilePos } from "../../level/parseLevel.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";
import { floatHearts, type Cutie } from "./Cutie.js";

/** In front of Arni (depth 10), so he passes through the open arch rather than over it. */
const OPEN_FRAME_DEPTH = 11;
const FONT = "system-ui, sans-serif";

/**
 * The Keep's main door and its goat guard (Arni 2 preview, Goat Keep; rules
 * in cutie.ts). The door is solid while shut. The guard stands just left of
 * it: walk into him and he shakes his head, says "No dinos!" and shoves Arni
 * gently back (no damage). When Cutie, following Arni, comes near him, he
 * melts: the scene holds the level still (onMeltStart) while hearts float
 * up, he bleats happily and the door opens; then control comes back
 * (onMeltEnd) and Cutie stays at his side.
 */
export class KeepDoor {
  private guardImg: Phaser.GameObjects.Image;
  private door: Phaser.Types.Physics.Arcade.ImageWithStaticBody;
  private guard: Rect;
  private mood: "blocking" | "melting" | "open" = "blocking";
  private shovedAt = -Infinity;
  private saidAt = -Infinity;
  private bubble: Phaser.GameObjects.Text | null = null;
  /** The melt starts: hold the level still and look here. */
  onMeltStart: ((focus: { x: number; y: number }) => void) | null = null;
  /** The door is open: give control back. */
  onMeltEnd: (() => void) | null = null;

  constructor(
    private ctx: LevelContext,
    at: TilePos,
  ) {
    const scene = ctx.host;
    const d = doorRect(at);
    this.door = scene.physics.add.staticImage((d.left + d.right) / 2, (d.top + d.bottom) / 2, KEEP_ART.door).setDepth(3);
    this.door.body.setSize(d.right - d.left, d.bottom - d.top);
    scene.physics.add.collider(ctx.arniBody, this.door);
    this.guard = guardRect(at);
    this.guardImg = scene.add.image((at.tx - 1) * TILE_SIZE, this.guard.bottom, KEEP_ART.guard).setOrigin(0.5, 1).setDepth(8);
    // Breathing slowly, on duty.
    scene.tweens.add({ targets: this.guardImg, scaleY: 1.025, duration: 1300, yoyo: true, repeat: -1, ease: "Sine.inOut" });
  }

  get melting(): boolean {
    return this.mood === "melting";
  }

  /** Every frame the level runs (not during the melt). `grounded`: Arni is on the ground. */
  update(now: number, cutie: Cutie | null, grounded: boolean): void {
    if (this.mood !== "blocking") return;
    // Cutie's with Arni: the guard only has eyes for her (he melts as soon as Arni lands).
    if (cutie && meetsGuard(cutie.cutie, cutie.feet, this.guard, true)) {
      if (grounded) this.melt(cutie);
      return;
    }
    const dir = guardShove(this.ctx.arniRect(), this.guard);
    if (dir === 0 || now - this.shovedAt < GUARD.shoveEveryMs) return;
    this.shovedAt = now;
    this.ctx.shoveArni(dir);
    this.shakeHead();
    if (now - this.saidAt >= GUARD.sayEveryMs) {
      this.saidAt = now;
      this.say("No dinos!");
    }
  }

  /** A stamp and a "no" head shake. */
  private shakeHead(): void {
    const scene = this.ctx.host;
    const g = this.guardImg;
    scene.tweens.killTweensOf(g);
    g.setScale(1).setAngle(0);
    scene.tweens.add({ targets: g, angle: { from: -6, to: 6 }, duration: 90, yoyo: true, repeat: 2, onComplete: () => g.setAngle(0) });
    scene.tweens.add({ targets: g, scaleY: 0.94, duration: 80, yoyo: true });
    scene.tweens.add({ targets: g, scaleY: 1.025, delay: 600, duration: 1300, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.ctx.dust(g.x - 30, g.y, 5);
    sound(scene).play("guardNo");
  }

  /** A one-line speech bubble over his head. */
  private say(text: string): void {
    const scene = this.ctx.host;
    this.bubble?.destroy();
    const t = scene.add
      .text(this.guardImg.x, this.guard.top - 36, text, { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 7 })
      .setOrigin(0.5)
      .setDepth(30);
    this.bubble = t;
    scene.tweens.add({ targets: t, y: t.y - 30, alpha: 0, delay: 1100, duration: 500, onComplete: () => t.destroy() });
  }

  /** Cutie's here: the melt moment (cutie.ts MELT for the beats). */
  private melt(cutie: Cutie): void {
    this.mood = "melting";
    this.bubble?.destroy();
    const scene = this.ctx.host;
    const g = this.guardImg;
    const arni = this.ctx.arniRect();
    this.onMeltStart?.({ x: (g.x + (arni.left + arni.right) / 2) / 2, y: this.guard.bottom - 120 });
    const tl = meltTimeline();
    cutie.goHome(homeSpot(this.guard), MELT.hopMs);
    const headY = this.guard.top + 20;
    for (const at of tl.hearts) scene.time.delayedCall(at, () => floatHearts(scene, g.x - 20, headY, 1, 60));
    scene.time.delayedCall(tl.meltMs, () => {
      scene.tweens.killTweensOf(g);
      g.setAngle(0).setScale(1);
      if (scene.textures.exists(KEEP_ART.guardMelted)) g.setTexture(KEEP_ART.guardMelted);
      scene.tweens.add({ targets: g, scaleY: { from: 0.86, to: 1 }, scaleX: { from: 1.1, to: 1 }, duration: 420, ease: "Back.out" });
      this.ctx.sparks(g.x, headY, 14);
      sound(scene).play("guardMelt");
    });
    scene.time.delayedCall(tl.doorMs, () => this.open());
    scene.time.delayedCall(tl.doneMs, () => {
      this.mood = "open";
      this.onMeltEnd?.();
    });
  }

  /** The door swings open and stops blocking. */
  private open(): void {
    const scene = this.ctx.host;
    if (scene.textures.exists(KEEP_ART.doorOpen)) {
      // A passage behind Arni, the frame in front of him: he walks in under the arch and out the other side.
      if (scene.textures.exists(KEEP_ART.doorPassage)) scene.add.image(this.door.x, this.door.y, KEEP_ART.doorPassage).setDepth(3);
      this.door.setTexture(KEEP_ART.doorOpen).setDepth(OPEN_FRAME_DEPTH);
    }
    this.door.body.enable = false;
    this.ctx.dust(this.door.x, this.guard.bottom, 14);
    scene.cameras.main.shake(140, 0.004);
    sound(scene).play("unlock");
  }
}
