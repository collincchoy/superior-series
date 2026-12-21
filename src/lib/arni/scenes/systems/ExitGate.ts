import type Phaser from "phaser";
import { ASSETS, spawnTextureKey } from "../../assets.js";
import { overlaps, type Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { EXIT, FRAME_GOAL, eggsHome, framePortalRect, portalRect, type GoalArt } from "../../exit.js";
import { GALLERY_ART } from "../../galleryArt.js";
import { EXIT_ART, EXIT_SWIRL_OFFSET, exitAssetList } from "../../exitArt.js";
import { findNest } from "../../goal.js";
import { spawnPoint, type TilePos } from "../../level/parseLevel.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";
import { CAVE_ECHO, stepCaveEcho } from "../../goatBaas.js";

const FRAME = exitAssetList().filter((a) => a.key === EXIT_ART.portalFrame)[0];

/**
 * Where a level without a boss ends (Arni 2 preview; the level's `N`): a
 * glowing gate. Stepping in brings the eggs home: the scene freezes the
 * level (nothing can hurt Arni), each egg found this level flies into the
 * gate and is counted, Arni steps through, and then the level is won.
 * Without the gate's art (it's preview art) the old goal nest stands in.
 * A secret exit (`@`, `cave`) works the same way through a cave mouth.
 */
export class ExitGate {
  private rect: Rect | null = null;
  private reached = false;
  private centre = { x: 0, y: 0 };
  /** A secret cave: it echoes with bleats while Arni can hear it. */
  private cave = false;
  /** A painting frame stands here rather than the gate. */
  private frame = false;
  private echoMs = 0;
  /** Called the moment Arni steps in: freeze the level. */
  onEnter: (() => void) | null = null;
  /** Called once the eggs are home and Arni is through: win. */
  onReached: (() => void) | null = null;

  constructor(
    private ctx: LevelContext,
    at: TilePos | null = findNest(ctx.level),
    cave = false,
    /** "frame": a painting on an easel instead of the stone gate (LevelDef.goalArt). */
    art: GoalArt = "gate",
  ) {
    if (!at) return;
    const scene = ctx.host;
    const { x, y } = spawnPoint(at.tx, at.ty);
    if (art === "frame" && !cave && scene.textures.exists(GALLERY_ART.goalFrame)) {
      this.drawFrame(x, y);
      return;
    }
    if (cave) {
      this.drawCave(x, y);
      return;
    }
    if (!scene.textures.exists(EXIT_ART.portalFrame)) {
      const a = ASSETS["goal-nest"];
      scene.add.image(x, y, "goal-nest").setOrigin(a.originX, a.originY).setDepth(4);
      this.rect = { left: x - a.width / 2 + 12, right: x + a.width / 2 - 12, top: y - a.height, bottom: y };
      this.centre = { x, y: y - a.height / 2 };
      return;
    }
    // Frame feet on the ground; glow and swirl sit in its opening, behind the stone.
    const left = x - FRAME.width / 2;
    const top = y - FRAME.height;
    const cx = left + EXIT_SWIRL_OFFSET.x + 64;
    const cy = top + EXIT_SWIRL_OFFSET.y + 80;
    const glow = scene.add.image(cx, cy, EXIT_ART.portalGlow).setDepth(3.8);
    const swirl = scene.add.image(cx, cy, EXIT_ART.portalSwirl).setDepth(3.9);
    scene.add.image(x, y, EXIT_ART.portalFrame).setOrigin(0.5, 1).setDepth(4);
    scene.tweens.add({ targets: swirl, angle: 360, duration: 4000, repeat: -1 });
    scene.tweens.add({ targets: glow, alpha: 0.65, duration: 900, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    scene.add
      .particles(cx, cy, EXIT_ART.portalSparkle, {
        lifespan: 1200,
        speed: { min: 10, max: 40 },
        scale: { start: 0.9, end: 0 },
        alpha: { start: 1, end: 0 },
        frequency: 260,
        emitZone: { type: "random", source: { getRandomPoint: (p: Phaser.Types.Math.Vector2Like) => Object.assign(p, { x: (Math.random() - 0.5) * 100, y: (Math.random() - 0.5) * 140 }) } },
      })
      .setDepth(4.1);
    this.rect = portalRect(x, y);
    this.centre = { x: cx, y: cy };
  }

  /** The painting frame: it glows softly and the eggs fly into the picture. */
  private drawFrame(x: number, y: number): void {
    const scene = this.ctx.host;
    const img = scene.add.image(x, y, GALLERY_ART.goalFrame).setOrigin(0.5, 1).setDepth(4);
    scene.tweens.add({ targets: img, scale: 1.03, duration: 1200, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.rect = framePortalRect(x, y);
    this.centre = { x, y: y - FRAME_GOAL.height * 0.5 };
    this.frame = true;
  }

  /**
   * The cave mouth (keep-cave-mouth, 2×2 tiles), feet on the cave floor. Its
   * opening glows on its own, so it isn't pulsed like the gate.
   */
  private drawCave(x: number, y: number): void {
    const scene = this.ctx.host;
    const img = scene.add.image(x, y, spawnTextureKey("secretExit")).setOrigin(0.5, 1).setDepth(4);
    img.setScale((2 * TILE_SIZE) / img.height);
    const w = img.displayWidth;
    const h = img.displayHeight;
    this.rect = { left: x - w / 2 + 12, right: x + w / 2 - 12, top: y - h, bottom: y };
    this.centre = { x, y: y - h / 2 };
    this.cave = true;
    // The first echo comes soon after Arni gets in earshot.
    this.echoMs = CAVE_ECHO.everyMs * 0.6;
  }

  /** The cave bleats from afar: a hollow, far-off baa and a faint "Baa…?" drifting out of it. */
  private echo(): void {
    const scene = this.ctx.host;
    sound(scene).play("goatBaa", CAVE_ECHO.rate);
    const t = scene.add
      .text(this.centre.x, this.centre.y - 20, Math.random() < 0.5 ? "Baa…?" : "baa-aah…", { fontFamily: "system-ui, sans-serif", fontSize: "30px", fontStyle: "bold", color: "#fff3c4", stroke: "#271f40", strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(12)
      .setAlpha(0);
    scene.tweens.add({ targets: t, alpha: 0.9, duration: 300, yoyo: true, hold: 900, onComplete: () => t.destroy() });
    scene.tweens.add({ targets: t, y: t.y - 70, x: t.x - 30, duration: 1500, ease: "Sine.out" });
  }

  update(): void {
    if (!this.rect || this.reached) return;
    const arni = this.ctx.arniRect();
    if (this.cave) {
      const r = stepCaveEcho(this.echoMs, this.ctx.host.game.loop.delta, (arni.left + arni.right) / 2 - this.centre.x);
      this.echoMs = r.ms;
      if (r.echo) this.echo();
    }
    if (!overlaps(arni, this.rect)) return;
    this.reached = true;
    this.onEnter?.();
    this.bringEggsHome();
  }

  /** Each egg found flies from Arni into the gate and is counted; then Arni steps through. */
  private bringEggsHome(): void {
    const scene = this.ctx.host;
    const arni = this.ctx.arniRect();
    const from = { x: (arni.left + arni.right) / 2, y: arni.top - 10 };
    const found = this.ctx.eggsFound();
    const plan = eggsHome(found);
    const total = found.length;
    for (const f of plan.flights) {
      scene.time.delayedCall(f.atMs, () => {
        const glow = scene.textures.exists(EXIT_ART.eggGlow) ? scene.add.image(from.x, from.y, EXIT_ART.eggGlow).setDepth(11) : null;
        const egg = scene.add.image(from.x, from.y, "egg").setDepth(11.1).setScale(0.8);
        sound(scene).play("egg");
        const targets = glow ? [egg, glow] : [egg];
        // Up in an arc, then down into the middle of the gate.
        scene.tweens.add({ targets, y: Math.min(from.y, this.centre.y) - 90, duration: EXIT.flightMs * 0.45, ease: "Quad.out" });
        scene.tweens.add({ targets, x: this.centre.x, duration: EXIT.flightMs, ease: "Sine.inOut" });
        scene.tweens.add({ targets, y: this.centre.y, delay: EXIT.flightMs * 0.45, duration: EXIT.flightMs * 0.55, ease: "Quad.in" });
        scene.tweens.add({
          targets,
          scale: 0.3,
          delay: EXIT.flightMs * 0.6,
          duration: EXIT.flightMs * 0.4,
          onComplete: () => {
            egg.destroy();
            glow?.destroy();
            this.ctx.sparks(this.centre.x, this.centre.y, 14);
            sound(scene).play("eggPop");
            this.countUp(`${f.count}/${total}`);
          },
        });
      });
    }
    scene.time.delayedCall(plan.stepInMs, () => this.stepIn());
    scene.time.delayedCall(plan.doneMs, () => this.onReached?.());
  }

  /** "2/3" rising over the gate as an egg lands. */
  private countUp(text: string): void {
    const scene = this.ctx.host;
    const label = scene.add
      .text(this.centre.x, this.centre.y - 110, text, { fontFamily: "system-ui, sans-serif", fontSize: "34px", fontStyle: "bold", color: "#fff6e0", stroke: "#271f40", strokeThickness: 7 })
      .setOrigin(0.5)
      .setDepth(12);
    scene.tweens.add({ targets: label, y: label.y - 40, alpha: 0, delay: 250, duration: 600, onComplete: () => label.destroy() });
  }

  /**
   * Hook for the painting-frame goal: what happens once the eggs are home. The level ends with
   * Arni stepping through; the spin into the painting (a later change) replaces this.
   */
  protected intoPainting(): void {
    this.ctx.enterGate(this.centre.x, this.centre.y, EXIT.stepInMs);
  }

  /** Arni shrinks into the gate in a flash. */
  private stepIn(): void {
    const scene = this.ctx.host;
    this.ctx.sparks(this.centre.x, this.centre.y, 30);
    scene.cameras.main.flash(300, 255, 246, 214);
    sound(scene).play("powerUp");
    if (this.frame) this.intoPainting();
    else this.ctx.enterGate(this.centre.x, this.centre.y, EXIT.stepInMs);
  }
}
