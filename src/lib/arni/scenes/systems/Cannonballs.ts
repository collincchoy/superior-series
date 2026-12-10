import type Phaser from "phaser";
import { overlaps, type Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { ballDangerous, ballExpired, ballRect, canReflect, launchBall, reflectBall, stepBall, type Ball } from "../../cannon.js";
import { isSolidTile } from "../../level/collision.js";
import { PLANTAIN_ART } from "../../plantainArt.js";
import { centerX, centerY, type LevelContext } from "../context.js";
import { sound } from "../sound.js";

interface Live {
  ball: Ball;
  img: Phaser.GameObjects.Image;
  /** Sunk balls fade out over this long. */
  fade: number;
}

const FADE_MS = 900;

/**
 * Captain Plantain's cannonballs (Arni 2 preview only): flight rules are in
 * cannon.ts. A ball that reaches Arni hurts him; his whip sends a live ball
 * back at the Captain (`target`), and a whipped ball that reaches him calls
 * `onStrike` (it stuns him). Balls vanish on solid tiles, once sunk, or when
 * they run out of time.
 */
export class Cannonballs {
  private live: Live[] = [];

  constructor(
    private ctx: LevelContext,
    /** The Captain's hitbox and middle, while he is in the fight. */
    private target: () => Rect | null,
    /** A whipped ball hit him. */
    private onStrike: () => void,
    /** Boss personality (preview): a ball hurt Arni, or was spent (ran out, sank, hit a wall) without reaching him. */
    private note?: { hurt(): void; spent(): void },
  ) {}

  fire(from: { x: number; y: number }, to: { x: number; y: number }, speed: number): void {
    const ball = launchBall(from, to, speed);
    const img = this.ctx.host.add.image(ball.x, ball.y, PLANTAIN_ART.cannonball).setDepth(10);
    this.live.push({ ball, img, fade: 0 });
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
    this.live = this.live.filter((l) => {
      const wasSunk = l.ball.sunk;
      let b = stepBall(l.ball, dtMs, this.ctx.waterAt(ballRect(l.ball)).inWater);
      l.ball = b;
      l.img.setPosition(b.x, b.y).setAngle(b.ageMs * 0.4);
      const gone = () => {
        l.img.destroy();
        return false;
      };
      if (b.sunk) {
        if (!wasSunk) sound(this.ctx.host).play("plunk");
        l.fade += dtMs;
        l.img.setAlpha(Math.max(0, 1 - l.fade / FADE_MS));
        if (l.fade >= FADE_MS) {
          if (!b.reflected) this.note?.spent();
          return gone();
        }
      }
      if (ballExpired(b) || isSolidTile(this.ctx.level, Math.floor(b.x / TILE_SIZE), Math.floor(b.y / TILE_SIZE))) {
        this.ctx.sparks(b.x, b.y, 6);
        if (!b.reflected && !b.sunk) this.note?.spent();
        return gone();
      }
      const r = ballRect(b);
      if (ballDangerous(b) && overlaps(r, arni)) {
        this.ctx.hurtArni((Math.sign(b.vx) || 1) as -1 | 1);
        this.note?.hurt();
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
  }
}
