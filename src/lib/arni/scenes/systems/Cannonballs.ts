import type Phaser from "phaser";
import { overlaps, type Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { ballDangerous, ballExpired, ballRect, ballTrail, trailEveryMs, bombDue, bombWarning, burstBomb, canReflect, CANNON, launchBall, lobBomb, reflectBall, rollBall, skipBall, stepBall, type Ball } from "../../cannon.js";
import { isSolidTile } from "../../level/collision.js";
import { PLANTAIN_ART } from "../../plantainArt.js";
import { centerX, centerY, type LevelContext } from "../context.js";
import { sound } from "../sound.js";

interface Live {
  ball: Ball;
  img: Phaser.GameObjects.Image;
  /** Sunk balls fade out over this long. */
  fade: number;
  /** A bomb's shards, when it bursts. */
  burst?: BurstSpec;
  /** Ms until its next puff of trail smoke. */
  trail: number;
}

const FADE_MS = 900;
/** The first trail puff comes this soon after launch (ms). */
const FIRST_TRAIL_MS = 70;

export interface BurstSpec {
  n: number;
  speed: number;
  lifeMs: number;
}

/** How a boss's cannonballs look. Captain Plantain's are the default (no smoke, no bombs). */
export interface CannonStyle {
  ball: string;
  bomb?: string;
  bombLit?: string;
  shard?: string;
  /** Smoke for the muzzle and the trail in the air; none without it. */
  puff?: string;
  /** Bubbles for the trail underwater; none without it. */
  bubble?: string;
}

/**
 * Captain Plantain's cannonballs (Arni 2 preview only): flight rules are in
 * cannon.ts. A ball that reaches Arni hurts him; his whip sends a live ball
 * back at the Captain (`target`), and a whipped ball that reaches him calls
 * `onStrike` (it stuns him). Balls vanish on solid tiles, once sunk, or when
 * they run out of time.
 */
export class Cannonballs {
  private live: Live[] = [];
  /** A roller that leaves these x bounds (the arena's walls, px) breaks there. */
  rollBounds: { left: number; right: number } | null = null;

  constructor(
    private ctx: LevelContext,
    /** The Captain's hitbox and middle, while he is in the fight. */
    private target: () => Rect | null,
    /** A whipped ball hit him. */
    private onStrike: () => void,
    /** Boss personality (preview): a ball hurt Arni, or was spent (ran out, sank, hit a wall) without reaching him. */
    private note?: { hurt(): void; spent(): void },
    private style: CannonStyle = { ball: PLANTAIN_ART.cannonball },
  ) {}

  fire(from: { x: number; y: number }, to: { x: number; y: number }, speed: number, muzzleSmoke = true): void {
    this.add(launchBall(from, to, speed), this.style.ball);
    if (muzzleSmoke) this.smoke(from.x, from.y, 0.9, 420);
  }

  /** A roller, set rolling along the floor toward `dir` (Captain Plantain's dry deck). */
  roll(from: { x: number; y: number }, dir: -1 | 1, speed: number): void {
    this.add(rollBall(from, dir, speed), this.style.ball);
    this.smoke(from.x, from.y, 0.9, 420);
  }

  /** A skipper, fired at the water's surface at `to`: it skips off it `skips` times (Captain Plantain's flood). */
  skip(from: { x: number; y: number }, to: { x: number; y: number }, speed: number, skips: number): void {
    this.add(skipBall(from, to, speed, skips), this.style.ball);
    this.smoke(from.x, from.y, 0.9, 420);
  }

  /** The top of the solid floor right under a roller (px), or null over a gap. */
  private floorUnder(b: Ball): number | null {
    if (!b.roll) return null;
    const ty = Math.floor((b.y + CANNON.size / 2 + 1) / TILE_SIZE);
    return isSolidTile(this.ctx.level, Math.floor(b.x / TILE_SIZE), ty) ? ty * TILE_SIZE : null;
  }

  /** A bomb (in a style that has one), lobbed to burst at `at` when its fuse runs out. */
  lob(from: { x: number; y: number }, at: { x: number; y: number }, fuseMs: number, burst: BurstSpec): void {
    const l = this.add(lobBomb(from, at, fuseMs), this.style.bomb ?? this.style.ball);
    l.burst = burst;
    this.smoke(from.x, from.y, 1.1, 480);
  }

  private add(ball: Ball, texture: string): Live {
    const img = this.ctx.host.add.image(ball.x, ball.y, texture).setDepth(10);
    const l: Live = { ball, img, fade: 0, trail: FIRST_TRAIL_MS };
    this.live.push(l);
    return l;
  }

  /** A puff of smoke that swells and fades (a style without smoke shows none). */
  private smoke(x: number, y: number, scale: number, ms: number): void {
    const key = this.style.puff;
    if (!key) return;
    const scene = this.ctx.host;
    const img = scene.add.image(x, y, key).setDepth(9).setScale(scale * 0.5).setAlpha(0.85);
    scene.tweens.add({ targets: img, scale, alpha: 0, y: y - 10, duration: ms, ease: "Quad.out", onComplete: () => img.destroy() });
  }

  /** A bubble that wobbles up and pops (a style without bubbles shows none). */
  private bubble(x: number, y: number): void {
    const key = this.style.bubble;
    if (!key) return;
    const scene = this.ctx.host;
    const img = scene.add.image(x + (Math.random() - 0.5) * 10, y, key).setDepth(9).setScale(0.7 + Math.random() * 0.4).setAlpha(0.9);
    scene.tweens.add({ targets: img, y: y - 26 - Math.random() * 16, x: img.x + (Math.random() - 0.5) * 12, alpha: 0, duration: 520, ease: "Sine.out", onComplete: () => img.destroy() });
  }

  /** The bomb goes off: a flash, a boom, and its shards fly out. */
  private explode(l: Live): void {
    const b = l.ball;
    const spec = l.burst!;
    sound(this.ctx.host).play("cannon");
    this.ctx.sparks(b.x, b.y, 18);
    this.smoke(b.x, b.y, 1.8, 520);
    for (const s of burstBomb(b, spec.n, spec.speed, spec.lifeMs)) this.add(s, this.style.shard ?? this.style.ball);
  }

  /** Arni's whip sweeps: every live ball it touches goes back at the Captain. */
  whip(rect: Rect | null): void {
    const foe = this.target();
    if (!rect || !foe) return;
    for (const l of this.live) {
      if (!canReflect(l.ball) || !overlaps(rect, ballRect(l.ball))) continue;
      l.ball = reflectBall(l.ball, { x: centerX(foe), y: centerY(foe) });
      sound(this.ctx.host).play("reflect");
      this.ctx.sparks(l.ball.x, l.ball.y, 14);
    }
  }

  /** Pop every ball in the air (the Captain is beaten: nothing may hang there or hurt Arni). */
  clear(): void {
    for (const l of this.live) {
      this.ctx.sparks(l.ball.x, l.ball.y, 6);
      l.img.destroy();
    }
    this.live = [];
  }

  update(dtMs: number): void {
    const arni = this.ctx.arniRect();
    const foe = this.target();
    // Shards from bombs that burst this frame join the list after the pass (they start next frame).
    const before = this.live;
    this.live = [];
    const kept = before.filter((l) => {
      const wasSunk = l.ball.sunk;
      const wet = this.ctx.waterAt(ballRect(l.ball)).inWater;
      const skipsBefore = l.ball.skips;
      let b = stepBall(l.ball, dtMs, wet, this.floorUnder(l.ball));
      l.ball = b;
      // A skip off the water: a splash and a plip.
      if (skipsBefore !== undefined && b.skips !== undefined && b.skips < skipsBefore) {
        this.bubble(b.x, b.y + 8);
        this.bubble(b.x, b.y + 8);
        sound(this.ctx.host).play("plunk");
      }
      l.img.setPosition(b.x, b.y).setAngle(b.ageMs * (b.size !== undefined ? 1.2 : 0.4));
      const gone = () => {
        l.img.destroy();
        return false;
      };
      // Smoke streams behind a ball in the air, bubbles underwater (thinning as it slows to sink): cannon.ts ballTrail.
      const trail = ballTrail(b, wet);
      if (trail) {
        l.trail -= dtMs;
        if (l.trail <= 0) {
          l.trail = trailEveryMs(b, trail);
          const tx = b.x - b.vx * 0.03;
          const ty = b.y - b.vy * 0.03;
          if (trail === "smoke") this.smoke(tx, ty, 0.45, 360);
          else this.bubble(tx, ty);
        }
      }
      if (l.burst) {
        if (this.style.bombLit) l.img.setTexture(bombWarning(b) ? this.style.bombLit : (this.style.bomb ?? this.style.ball));
        const hitWall = isSolidTile(this.ctx.level, Math.floor(b.x / TILE_SIZE), Math.floor(b.y / TILE_SIZE));
        const hitArni = overlaps(ballRect(b), arni);
        // It goes off when its fuse runs out, or early on a wall or on Arni (whose shards then fly from him).
        if (bombDue(b) || hitWall || hitArni) {
          if (hitArni && this.ctx.hurtArni((Math.sign(b.vx) || 1) as -1 | 1)) this.note?.hurt();
          this.explode(l);
          return gone();
        }
        return true;
      }
      if (b.sunk) {
        if (!wasSunk) sound(this.ctx.host).play("plunk");
        l.fade += dtMs;
        l.img.setAlpha(Math.max(0, 1 - l.fade / FADE_MS));
        if (l.fade >= FADE_MS) {
          if (!b.reflected) this.note?.spent();
          return gone();
        }
      }
      const outOfBounds = b.roll === true && this.rollBounds !== null && (b.x < this.rollBounds.left || b.x > this.rollBounds.right);
      if (outOfBounds || ballExpired(b) || isSolidTile(this.ctx.level, Math.floor(b.x / TILE_SIZE), Math.floor(b.y / TILE_SIZE))) {
        this.ctx.sparks(b.x, b.y, 6);
        if (!b.reflected && !b.sunk) this.note?.spent();
        return gone();
      }
      const r = ballRect(b);
      if (ballDangerous(b) && overlaps(r, arni)) {
        if (this.ctx.hurtArni((Math.sign(b.vx) || 1) as -1 | 1)) this.note?.hurt();
        this.ctx.sparks(b.x, b.y, 12);
        return gone();
      }
      if (b.reflected && foe && overlaps(r, foe)) {
        this.onStrike();
        return gone();
      }
      b = l.ball;
      return true;
    });
    this.live = kept.concat(this.live);
  }
}
