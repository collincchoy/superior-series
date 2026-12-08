import type Phaser from "phaser";
import { LAGOON_ART } from "../../lagoonArt.js";
import { currentStreakCount, currentZones, type CurrentZone } from "../../currents.js";
import { currentAt } from "../../currents.js";
import type { Rect } from "../../combat.js";
import type { LevelContext } from "../context.js";

interface Streak {
  img: Phaser.GameObjects.Image;
  zone: CurrentZone;
  /** Position along the flow (0…1 of the zone). */
  along: number;
  speed: number;
}

const FLOW_SPEED = 150;
const ANGLE: Record<CurrentZone["dir"], number> = { right: 0, left: 180, up: -90, down: 90 };

/**
 * Water currents (`}` `{` `]` `[`): the push is in currents.ts and player.ts;
 * this draws a few streaks drifting the way each zone flows (3 to 8 a zone).
 * Streaks only show where the cell is under the water line.
 */
export class Currents {
  private streaks: Streak[] = [];
  private zones: CurrentZone[];

  constructor(private ctx: LevelContext) {
    this.zones = currentZones(ctx.level);
    for (const zone of this.zones) {
      const n = currentStreakCount(zone);
      const w = zone.right - zone.left;
      const h = zone.bottom - zone.top;
      for (let i = 0; i < n; i++) {
        const img = ctx.host.add.image(0, 0, LAGOON_ART.currentStreak).setDepth(11).setScale(0.7).setAlpha(0).setAngle(ANGLE[zone.dir]);
        const across = (i + 0.5) / n;
        if (zone.dir === "up" || zone.dir === "down") img.x = zone.left + across * w;
        else img.y = zone.top + across * h;
        this.streaks.push({ img, zone, along: (i * 0.618) % 1, speed: 0.8 + ((i * 37) % 10) / 25 });
      }
    }
  }

  /** The current's push where Arni is (a unit vector), if he's under the water line. */
  pushAt(body: Rect, surfaceY: number | null): { x: number; y: number } | undefined {
    if (surfaceY === null) return undefined;
    return currentAt(this.ctx.level, body, surfaceY) ?? undefined;
  }

  update(dtMs: number): void {
    if (this.zones.length === 0) return;
    const view = this.ctx.host.cameras.main.worldView;
    for (const s of this.streaks) {
      const z = s.zone;
      const vertical = z.dir === "up" || z.dir === "down";
      const len = vertical ? z.bottom - z.top : z.right - z.left;
      s.along = (s.along + (FLOW_SPEED * s.speed * dtMs) / 1000 / Math.max(len, 1)) % 1;
      if (z.dir === "right") s.img.x = z.left + s.along * len;
      else if (z.dir === "left") s.img.x = z.right - s.along * len;
      else if (z.dir === "up") s.img.y = z.bottom - s.along * len;
      else s.img.y = z.top + s.along * len;
      const onScreen = z.right > view.x && z.left < view.x + view.width && z.bottom > view.y && z.top < view.y + view.height;
      const wet = onScreen && this.ctx.waterAt({ left: s.img.x - 1, right: s.img.x + 1, top: s.img.y - 1, bottom: s.img.y + 1 }).inWater;
      const edge = Math.min(s.along, 1 - s.along) * 5;
      s.img.setAlpha(wet ? 0.8 * Math.min(1, edge) : 0);
    }
  }
}
