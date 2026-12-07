import type Phaser from "phaser";
import { afterRespawn, arriveHome, CUTIE, isLost, noticesArni, reachCutie, startCutie, type CutieState } from "../../cutie.js";
import { followStep, followTarget, Trail } from "../../follow.js";
import { KEEP_ART } from "../../keepArt.js";
import { spawnPoint, type TilePos } from "../../level/parseLevel.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";

/** Her art is 48 px: drawn a bit bigger so she reads next to Arni. */
const SCALE = CUTIE.size / 48;
/** Trotting: swap between her two frames this often while she moves. */
const TROT_MS = 140;

/** Arni's feet and facing. */
export interface ArniFeet {
  x: number;
  y: number;
  facing: 1 | -1;
}

/** A few hearts floating up from (x, y) (Cutie found, popping back, the guard melting). */
export function floatHearts(scene: Phaser.Scene, x: number, y: number, n: number, spread = 40): void {
  if (!scene.textures.exists(KEEP_ART.heart)) return;
  for (let i = 0; i < n; i++) {
    const h = scene.add.image(x + (Math.random() - 0.5) * spread, y, KEEP_ART.heart).setDepth(12).setScale(0.6);
    scene.tweens.add({
      targets: h,
      y: y - 70 - Math.random() * 50,
      x: h.x + (Math.random() - 0.5) * 30,
      scale: 1.3,
      alpha: { from: 1, to: 0 },
      delay: i * 70,
      duration: 900,
      ease: "Sine.out",
      onComplete: () => h.destroy(),
    });
  }
}

/**
 * Cutie the baby goat (Arni 2 preview, Goat Keep; rules in cutie.ts). She
 * waits where the level puts her, bleating for Arni when he's near; touch her
 * and she follows him along his path like the buddy (a little further back).
 * She doesn't collide with anything and nothing can hurt her. Lost or after
 * a respawn she pops back beside him; brought to the guard she goes home.
 */
export class Cutie {
  private img: Phaser.GameObjects.Image;
  private state: CutieState = startCutie();
  private trail = new Trail(CUTIE.lagMs);
  private calledAt = -Infinity;
  private trotMs = 0;
  private trotFrame = false;

  constructor(
    private ctx: LevelContext,
    at: TilePos,
  ) {
    const scene = ctx.host;
    const { x, y } = spawnPoint(at.tx, at.ty);
    this.img = scene.add.image(x, y, KEEP_ART.cutie).setOrigin(0.5, 1).setScale(SCALE).setDepth(9.5);
    if (!scene.textures.exists(KEEP_ART.cutie)) this.img.setVisible(false);
  }

  get cutie(): CutieState {
    return this.state;
  }

  get feet(): { x: number; y: number } {
    return { x: this.img.x, y: this.img.y };
  }

  update(now: number, dtMs: number, arni: ArniFeet): void {
    if (this.state.mode === "waiting") this.waitFor(now, arni);
    else if (this.state.mode === "following") this.follow(now, dtMs, arni);
  }

  private waitFor(now: number, arni: ArniFeet): void {
    const rect = this.ctx.arniRect();
    // Look at Arni (her art faces left).
    this.img.setFlipX(arni.x > this.img.x);
    if (noticesArni(this.state, rect, this.feet) && now - this.calledAt >= CUTIE.callEveryMs) {
      this.calledAt = now;
      this.hop();
    }
    const next = reachCutie(this.state, rect, this.feet);
    if (next === this.state) return;
    this.state = next;
    this.hop();
    floatHearts(this.ctx.host, this.img.x, this.img.y - CUTIE.size, 3);
  }

  private follow(now: number, dtMs: number, arni: ArniFeet): void {
    if (isLost(this.state, this.feet, arni)) {
      this.popBeside(arni);
      return;
    }
    this.trail.push({ t: now, x: arni.x, y: arni.y, facing: arni.facing });
    const head = this.trail.head();
    if (!head) return;
    const target = followTarget(head, CUTIE.behind);
    const dx = target.x - this.img.x;
    const next = followStep(this.img, target, dtMs);
    const moving = Math.abs(next.x - this.img.x) + Math.abs(next.y - this.img.y) > 0.6;
    this.img.setPosition(next.x, next.y);
    if (Math.abs(dx) > 2) this.img.setFlipX(dx > 0);
    this.trotMs = moving ? this.trotMs + dtMs : 0;
    const frame = moving && Math.floor(this.trotMs / TROT_MS) % 2 === 1;
    if (frame !== this.trotFrame && this.ctx.host.textures.exists(KEEP_ART.cutieWalk)) {
      this.trotFrame = frame;
      this.img.setTexture(frame ? KEEP_ART.cutieWalk : KEEP_ART.cutie);
    }
  }

  /** Arni came back at a checkpoint: once found, she pops in beside him. */
  respawned(arni: ArniFeet): void {
    const r = afterRespawn(this.state);
    this.state = r.state;
    if (r.popBack) this.popBeside(arni);
  }

  /** Behind Arni in a puff (lost, or after a respawn). */
  private popBeside(arni: ArniFeet): void {
    this.trail.reset();
    const at = followTarget({ t: 0, ...arni }, CUTIE.behind);
    this.img.setPosition(at.x, at.y).setFlipX(arni.facing > 0);
    this.ctx.dust(at.x, at.y, 10);
    floatHearts(this.ctx.host, at.x, at.y - CUTIE.size / 2, 2);
    const scene = this.ctx.host;
    scene.tweens.add({ targets: this.img, scale: { from: SCALE * 0.3, to: SCALE }, duration: 260, ease: "Back.out" });
    sound(scene).play("cutieBleat");
  }

  /** The melt: she trots over to the guard's side (over `ms`) and stays there. */
  goHome(spot: { x: number; y: number }, ms: number): void {
    this.state = arriveHome(this.state);
    const scene = this.ctx.host;
    this.img.setFlipX(spot.x > this.img.x);
    if (scene.textures.exists(KEEP_ART.cutieWalk)) this.img.setTexture(KEEP_ART.cutieWalk);
    scene.tweens.add({
      targets: this.img,
      x: spot.x,
      y: spot.y,
      duration: ms,
      ease: "Sine.inOut",
      onComplete: () => {
        if (scene.textures.exists(KEEP_ART.cutie)) this.img.setTexture(KEEP_ART.cutie);
        this.img.setFlipX(true); // facing the guard (right)
        this.hop();
      },
    });
  }

  /** A little squash-and-stretch hop and a bleat. */
  hop(): void {
    const scene = this.ctx.host;
    sound(scene).play("cutieBleat");
    scene.tweens.add({ targets: this.img, scaleY: SCALE * 1.2, scaleX: SCALE * 0.88, duration: 110, yoyo: true, repeat: 1, onComplete: () => this.img.setScale(SCALE) });
  }
}
