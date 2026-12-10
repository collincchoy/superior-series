import type Phaser from "phaser";
import type { Rect } from "../../combat.js";
import { PEAKS_ART } from "../../peaksArt.js";
import { gustStarted, gustStrength, gustWarning, pushStrength, streakAlpha, WIND_LOOK, streakCount, windAt, windZones, type WindZone } from "../../wind.js";
import { TILE_SIZE } from "../../constants.js";
import { updraftSigns } from "../../level/updraftLint.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";

interface Streak {
  img: Phaser.GameObjects.Image;
  zone: WindZone;
  /** Position along the wind (0…1 of the zone). */
  along: number;
  speed: number;
}

/** Streaks race along in a gust; the lull still shows a slow drift so the zone is visible. */
const STREAK_SPEED = 620;
const LULL_SPEED = 60;
/** Snow flurries blown through a zone in a gust (px/s along the wind, how often per zone). */
const FLURRY_SPEED = 520;
const FLURRY_EVERY_MS = 70;

const ANGLE: Record<WindZone["dir"], number> = { right: 0, left: 180, up: -90 };

/**
 * Wind zones (`>` `<` `'`): gusts on a shared clock push Arni (see wind.ts).
 * Bold streaks race the way it blows, snow flurries fly through in a gust, an
 * arrow flashes in the zone just before the next one, and each gust whooshes.
 */
export class Wind {
  private streaks: Streak[] = [];
  private zones: WindZone[];
  private arrows: Phaser.GameObjects.Image[] = [];
  /** The zone each arrow belongs to (parallel to `arrows`). */
  private arrowZones: WindZone[] = [];
  private flurries: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private t = 0;
  private strength = 0;
  private flurryAt = 0;

  constructor(
    private ctx: LevelContext,
    /** A chase whose updrafts never let up (ChaseDef.steadyUpdrafts). */
    private steadyUp = false,
  ) {
    const scene = ctx.host;
    this.zones = windZones(ctx.level);
    const streakKey = scene.textures.exists(PEAKS_ART.windStreak) ? PEAKS_ART.windStreak : PEAKS_ART.windGust;
    for (const zone of this.zones) {
      const w = zone.right - zone.left;
      const h = zone.bottom - zone.top;
      const n = streakCount(zone);
      for (let i = 0; i < n; i++) {
        const img = scene.add.image(0, 0, streakKey).setDepth(7).setScale(0.8).setAlpha(0);
        if (zone.dir === "up") img.setAngle(-90);
        if (zone.dir === "left") img.setFlipX(true);
        // Spread across the zone so they don't move in lockstep.
        const across = (i + 0.5) / n;
        if (zone.dir === "up") img.x = zone.left + across * w;
        else img.y = zone.top + across * h;
        this.streaks.push({ img, zone, along: (i * 0.618) % 1, speed: 0.8 + ((i * 37) % 10) / 25 });
      }
      if (scene.textures.exists(PEAKS_ART.windArrow)) {
        const arrow = scene.add
          .image((zone.left + zone.right) / 2, (zone.top + zone.bottom) / 2, PEAKS_ART.windArrow)
          .setDepth(7.5)
          .setAngle(ANGLE[zone.dir])
          .setAlpha(0);
        this.arrows.push(arrow);
        this.arrowZones.push(zone);
      }
    }
    // In the sky, a little arrow sign on the ledge beside each updraft's top, pointing onto the ledge.
    if (ctx.theme === "sky") {
      for (const sign of updraftSigns(ctx.level)) {
        const x = (sign.tx + 0.5) * TILE_SIZE;
        const y = (sign.ty + 1) * TILE_SIZE;
        const g = scene.add.graphics().setDepth(6);
        g.fillStyle(0x7a4a2b, 1).fillRect(x - 3, y - 34, 6, 34);
        g.fillStyle(0xffe28a, 1).fillRoundedRect(x - 24, y - 62, 48, 28, 5);
        g.lineStyle(3, 0x7a4a2b, 1).strokeRoundedRect(x - 24, y - 62, 48, 28, 5);
        const d = sign.dir;
        g.fillStyle(0xd2522b, 1).fillRect(x - d * 14, y - 52, d * 20, 8).fillTriangle(x + d * 6, y - 60, x + d * 6, y - 36, x + d * 18, y - 48);
      }
    }
    if (this.zones.length && scene.textures.exists(PEAKS_ART.windFlurry)) {
      this.flurries = scene.add
        .particles(0, 0, PEAKS_ART.windFlurry, {
          lifespan: 900,
          rotate: { min: 0, max: 360 },
          scale: { min: 0.6, max: 1.2 },
          alpha: { start: 0.95, end: 0 },
          frequency: -1,
        })
        .setDepth(7.2);
    }
  }

  /** The push on a body right now: the wind where it is, scaled by the gust. */
  pushAt(body: Rect): { x: number; y: number } | undefined {
    const w = windAt(this.ctx.level, body);
    if (!w) return undefined;
    const k = pushStrength(w.y < 0 ? "up" : "right", this.strength, this.steadyUp);
    return k === 0 ? undefined : { x: w.x * k, y: w.y * k };
  }

  update(dtMs: number): void {
    if (this.zones.length === 0) return;
    const prev = this.t;
    this.t += dtMs;
    this.strength = gustStrength(this.t);
    const alpha = streakAlpha(this.t);
    for (const s of this.streaks) {
      const z = s.zone;
      const steady = this.steadyUp && z.dir === "up";
      const v = LULL_SPEED + (STREAK_SPEED - LULL_SPEED) * (steady ? 1 : this.strength);
      const len = z.dir === "up" ? z.bottom - z.top : z.right - z.left;
      s.along = (s.along + (v * s.speed * dtMs) / 1000 / Math.max(len, 1)) % 1;
      if (z.dir === "right") s.img.x = z.left + s.along * len;
      else if (z.dir === "left") s.img.x = z.right - s.along * len;
      else s.img.y = z.bottom - s.along * len;
      // Fade in and out at the ends of the zone.
      const edge = Math.min(s.along, 1 - s.along) * 5;
      s.img.setAlpha((steady ? WIND_LOOK.gustAlpha : alpha) * Math.min(1, edge));
    }
    // The warning arrow: flashes and bobs the way the wind will blow, only before a gust.
    const warn = gustWarning(this.t);
    this.arrows.forEach((a, i) => {
      if (this.steadyUp && this.arrowZones[i].dir === "up") a.setAlpha(0);
      else a.setAlpha(warn ? 0.7 + 0.3 * Math.sin(this.t / 60) : 0).setScale(warn ? 1.4 + 0.2 * Math.sin(this.t / 90) : 1.4);
    });
    const flurrying = this.strength > 0.5;
    if ((flurrying || this.steadyUp) && this.flurries && this.t >= this.flurryAt) {
      this.flurryAt = this.t + FLURRY_EVERY_MS;
      for (const z of this.zones) if (flurrying || z.dir === "up") this.flurry(z);
    }
    if (gustStarted(prev, this.t) && this.zones.some((z) => this.onScreen(z))) sound(this.ctx.host).play("gust");
  }

  /** One snowflake blown through the zone from its upwind edge. */
  private flurry(z: WindZone): void {
    if (!this.flurries || !this.onScreen(z)) return;
    const r = Math.random();
    const x = z.dir === "up" ? z.left + r * (z.right - z.left) : z.dir === "right" ? z.left : z.right;
    const y = z.dir === "up" ? z.bottom : z.top + r * (z.bottom - z.top);
    const vx = z.dir === "right" ? FLURRY_SPEED : z.dir === "left" ? -FLURRY_SPEED : (Math.random() - 0.5) * 60;
    const vy = z.dir === "up" ? -FLURRY_SPEED : (Math.random() - 0.5) * 60;
    this.flurries.speedX = vx;
    this.flurries.speedY = vy;
    this.flurries.emitParticleAt(x, y, 1);
  }

  private onScreen(z: Rect): boolean {
    const v = this.ctx.host.cameras.main.worldView;
    return z.right > v.x && z.left < v.x + v.width && z.bottom > v.y && z.top < v.y + v.height;
  }
}
