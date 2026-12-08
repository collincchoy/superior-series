import type Phaser from "phaser";
import { CUTIE } from "../../cutie.js";
import { scoutPath, SCOUT, startScout, stepScout, type ScoutDef, type ScoutEvent } from "../../cutieScout.js";
import { GUIDE, guidePath, startGuide, stepGuide, type GuideDef, type GuideEvent } from "../../cutieGuide.js";
import { KEEP_ART } from "../../keepArt.js";
import type { TilePos } from "../../level/parseLevel.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";

const SCALE = CUTIE.size / 48;
const FONT = "system-ui, sans-serif";
/** Waving a hoof: swap between her two frames this often while she calls. */
const WAVE_MS = 240;
const HOP_ARC = 90;

/** One step of whichever state machine moves her: is she calling, which stop is she at, and what happened. */
type Stepper = (dtMs: number, arni: { x: number; y: number }, ready: boolean) => { calling: boolean; at: number; event?: ScoutEvent | GuideEvent };

/** How long her hops take: every hop, and (the guide's) the last one, a dive down a hole. */
interface HopTimes {
  hopMs: number;
  diveMs?: number;
}

/**
 * Cutie the scout (cutieScout.ts) in Avalanche Pass: bleats "this way!" when
 * Arni walks up to her, then hops up the hidden ledges ahead of Arni
 * and into the cave. The same Cutie is the guide (cutieGuide.ts) in The Ram
 * Halls' dead end: she leads Arni back to the chute and drops in. All the
 * timing is the pure state machines; this draws.
 */
export class CutieScout {
  private img: Phaser.GameObjects.Image;
  private bubble: Phaser.GameObjects.Text | null = null;
  private waveMs = 0;

  /** The scout: waits, calls, and hops the ledges into the cave. */
  static scout(ctx: LevelContext, def: ScoutDef, cave: TilePos): CutieScout {
    const path = scoutPath(def, cave);
    let s = startScout();
    return new CutieScout(ctx, path, { hopMs: SCOUT.hopMs }, (dtMs, arni) => {
      const r = stepScout(s, path, { arniX: arni.x, dtMs });
      s = r.state;
      return { calling: s.phase === "calling", at: s.at, event: r.event };
    });
  }

  /** The guide: sits in a dead end and, once Arni looks stuck, leads him to the hole. */
  static guide(ctx: LevelContext, def: GuideDef): CutieScout {
    const path = guidePath(def);
    let s = startGuide();
    return new CutieScout(ctx, path, { hopMs: GUIDE.hopMs, diveMs: GUIDE.diveMs }, (dtMs, arni, ready) => {
      const r = stepGuide(s, def, path, { arniX: arni.x, arniY: arni.y, ready, dtMs });
      s = r.state;
      return { calling: s.phase === "calling", at: s.at, event: r.event };
    });
  }

  private constructor(
    private ctx: LevelContext,
    private path: { x: number; y: number }[],
    private times: HopTimes,
    private step: Stepper,
  ) {
    const scene = ctx.host;
    const p = this.path[0];
    this.img = scene.add.image(p.x, p.y, KEEP_ART.cutie).setOrigin(0.5, 1).setScale(SCALE).setDepth(9.5);
    if (!scene.textures.exists(KEEP_ART.cutie)) this.img.setVisible(false);
  }

  /** `arni`: his feet (px). `ready`: nothing left for him to get where the guide waits (the scout ignores it). */
  update(dtMs: number, arni: { x: number; y: number }, ready = true): void {
    const r = this.step(dtMs, arni, ready);
    if (r.calling && r.at < this.path.length) this.wave(dtMs, arni.x);
    if (this.bubble) this.bubble.setPosition(this.img.x, this.img.y - CUTIE.size - 22);
    if (r.event === "call") this.call();
    else if (r.event === "hop") this.hopTo(r.at + 1);
    else if (r.event === "shout") this.shout(r.at + 1);
    else if (r.event === "leave") this.slipAway();
  }

  /** On the last ledge, facing the hole: "COWABUNGAAAH!", growing and wiggling (until the dive). */
  private shout(next: number): void {
    const scene = this.ctx.host;
    this.img.setFlipX(this.path[next].x > this.img.x);
    if (scene.textures.exists(KEEP_ART.cutie)) this.img.setTexture(KEEP_ART.cutie);
    sound(scene).play("cutieBleat");
    scene.time.delayedCall(260, () => sound(scene).play("cutieBleat"));
    scene.time.delayedCall(520, () => sound(scene).play("cutieBleat"));
    scene.tweens.add({ targets: this.img, scale: SCALE * 1.45, duration: 260, ease: "Back.Out" });
    scene.tweens.add({ targets: this.img, angle: { from: -14, to: 14 }, duration: 130, yoyo: true, repeat: -1, ease: "Sine.InOut" });
    this.bubble?.destroy();
    const t = scene.add
      .text(this.img.x, this.img.y - CUTIE.size - 22, "COWABUNGAAAH!", { fontFamily: FONT, fontSize: "34px", fontStyle: "bold", color: "#ffe066", stroke: "#271f40", strokeThickness: 8 })
      .setOrigin(0.5)
      .setDepth(30)
      .setScale(0.4);
    scene.tweens.add({ targets: t, scale: 1, duration: 240, ease: "Back.Out" });
    this.bubble = t;
  }

  /** Arni went on without her: she fades where she stands, quietly. */
  private slipAway(): void {
    this.bubble?.destroy();
    this.bubble = null;
    this.ctx.host.tweens.add({ targets: this.img, alpha: 0, duration: 350, onComplete: () => this.img.setVisible(false) });
  }

  /** Facing Arni, lifting a hoof every moment. */
  private wave(dtMs: number, arniX: number): void {
    this.img.setFlipX(arniX > this.img.x);
    this.waveMs += dtMs;
    const frame = Math.floor(this.waveMs / WAVE_MS) % 2 === 1;
    const key = frame ? KEEP_ART.cutieWalk : KEEP_ART.cutie;
    if (this.ctx.host.textures.exists(key)) this.img.setTexture(key);
  }

  private call(): void {
    const scene = this.ctx.host;
    sound(scene).play("cutieBleat");
    scene.tweens.add({ targets: this.img, scaleY: SCALE * 1.2, scaleX: SCALE * 0.88, duration: 110, yoyo: true, repeat: 1, onComplete: () => this.img.setScale(SCALE) });
    this.bubble?.destroy();
    const t = scene.add
      .text(this.img.x, this.img.y - CUTIE.size - 22, "this way!", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 7 })
      .setOrigin(0.5)
      .setDepth(30);
    this.bubble = t;
    scene.tweens.add({
      targets: t,
      alpha: 0,
      delay: 1300,
      duration: 500,
      onComplete: () => {
        if (this.bubble === t) this.bubble = null;
        t.destroy();
      },
    });
  }

  /** Hop (over hopMs) to path[i]: an arc; into the cave she fades out at the end. The guide's last hop is a dive. */
  private hopTo(i: number): void {
    const scene = this.ctx.host;
    const from = this.path[i - 1];
    const to = this.path[i];
    if (i === this.path.length - 1 && this.times.diveMs) {
      this.dive(from, to, this.times.diveMs);
      return;
    }
    this.img.setFlipX(to.x > from.x);
    sound(scene).play("cutieBleat");
    if (scene.textures.exists(KEEP_ART.cutieWalk)) this.img.setTexture(KEEP_ART.cutieWalk);
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: this.times.hopMs,
      onUpdate: (tw) => {
        const p = tw.getValue() ?? 0;
        this.img.setPosition(from.x + (to.x - from.x) * p, from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * HOP_ARC);
      },
      onComplete: () => {
        this.img.setPosition(to.x, to.y);
        if (i === this.path.length - 1) {
          scene.tweens.add({ targets: this.img, alpha: 0, scale: SCALE * 0.5, duration: 350, onComplete: () => this.img.setVisible(false) });
        } else {
          this.ctx.dust(to.x, to.y, 6);
        }
      },
    });
  }

  /**
   * The guide's dive: a leap out over the hole's mouth (a third of the time), then the fall straight
   * down, speeding up, all the way to the floor at the bottom, where she lands in a puff and is gone.
   */
  private dive(from: { x: number; y: number }, to: { x: number; y: number }, ms: number): void {
    const scene = this.ctx.host;
    const mouth = { x: to.x, y: from.y };
    const leapMs = ms / 3;
    scene.tweens.killTweensOf(this.img);
    this.img.setAngle(0).setScale(SCALE * 1.2).setFlipX(to.x > from.x);
    if (scene.textures.exists(KEEP_ART.cutieWalk)) this.img.setTexture(KEEP_ART.cutieWalk);
    const bubble = this.bubble;
    this.bubble = null;
    if (bubble) scene.tweens.add({ targets: bubble, alpha: 0, y: bubble.y - 30, delay: 300, duration: 400, onComplete: () => bubble.destroy() });
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: leapMs,
      onUpdate: (tw) => {
        const p = tw.getValue() ?? 0;
        this.img.setPosition(from.x + (mouth.x - from.x) * p, from.y - Math.sin(p * Math.PI) * HOP_ARC);
      },
      onComplete: () => {
        // Head first: a quarter turn as she drops.
        scene.tweens.add({ targets: this.img, angle: this.img.flipX ? 90 : -90, scale: SCALE, duration: 250 });
        scene.tweens.add({
          targets: this.img,
          y: to.y,
          duration: ms - leapMs,
          ease: "Quad.In",
          onComplete: () => {
            this.img.setAngle(0);
            this.ctx.dust(to.x, to.y, 10);
            scene.tweens.add({ targets: this.img, alpha: 0, duration: 200, onComplete: () => this.img.setVisible(false) });
          },
        });
      },
    });
  }
}
