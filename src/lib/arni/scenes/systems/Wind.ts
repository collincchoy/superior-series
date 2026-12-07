import type Phaser from "phaser";
import type { Rect } from "../../combat.js";
import { PEAKS_ART } from "../../peaksArt.js";
import { gustStrength, gustWarning, windAt, windZones, type WindZone } from "../../wind.js";
import type { LevelContext } from "../context.js";

interface Streak {
  img: Phaser.GameObjects.Image;
  zone: WindZone;
  /** Position along the wind (0…1 of the zone) and across it (px from the zone's edge). */
  along: number;
  speed: number;
}

/** Streaks drift faster in a gust; the lull still shows a faint drift so the zone is visible. */
const STREAK_SPEED = 520;
const LULL_SPEED = 60;

/**
 * Wind zones (`>` `<` `'`): gusts on a shared clock push Arni (see wind.ts),
 * and streaks show where and which way it blows, flickering before a gust.
 */
export class Wind {
  private streaks: Streak[] = [];
  private t = 0;
  private strength = 0;

  constructor(private ctx: LevelContext) {
    const scene = ctx.host;
    for (const zone of windZones(ctx.level)) {
      const w = zone.right - zone.left;
      const h = zone.bottom - zone.top;
      const n = Math.max(2, Math.min(10, Math.round((w * h) / (64 * 64 * 3))));
      for (let i = 0; i < n; i++) {
        const img = scene.add.image(0, 0, PEAKS_ART.windGust).setDepth(7).setScale(0.5).setAlpha(0);
        if (zone.dir === "up") img.setAngle(-90);
        if (zone.dir === "left") img.setFlipX(true);
        // Spread across the zone so they don't move in lockstep.
        const across = (i + 0.5) / n;
        if (zone.dir === "up") img.x = zone.left + across * w;
        else img.y = zone.top + across * h;
        this.streaks.push({ img, zone, along: (i * 0.618) % 1, speed: 0.8 + ((i * 37) % 10) / 25 });
      }
    }
  }

  /** The push on a body right now: the wind where it is, scaled by the gust. */
  pushAt(body: Rect): { x: number; y: number } | undefined {
    if (this.strength === 0) return undefined;
    const w = windAt(this.ctx.level, body);
    return w ? { x: w.x * this.strength, y: w.y * this.strength } : undefined;
  }

  update(dtMs: number): void {
    if (this.streaks.length === 0) return;
    this.t += dtMs;
    this.strength = gustStrength(this.t);
    const warn = gustWarning(this.t);
    const flicker = warn ? 0.25 + 0.2 * Math.sin(this.t / 40) : 0;
    const alpha = Math.max(0.12 + 0.6 * this.strength, flicker);
    const v = LULL_SPEED + (STREAK_SPEED - LULL_SPEED) * this.strength;
    for (const s of this.streaks) {
      const z = s.zone;
      const len = z.dir === "up" ? z.bottom - z.top : z.right - z.left;
      s.along = (s.along + (v * s.speed * dtMs) / 1000 / Math.max(len, 1)) % 1;
      if (z.dir === "right") s.img.x = z.left + s.along * len;
      else if (z.dir === "left") s.img.x = z.right - s.along * len;
      else s.img.y = z.bottom - s.along * len;
      // Fade in and out at the ends of the zone.
      const edge = Math.min(s.along, 1 - s.along) * 5;
      s.img.setAlpha(alpha * Math.min(1, edge));
    }
  }
}
