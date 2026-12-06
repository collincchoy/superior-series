import type Phaser from "phaser";
import type { Baby } from "../../babies.js";
import { BUDDY_REST_GAP, BUDDY_SIZE } from "../../buddy.js";
import { BABY_LOAD_SIZE, babyKey } from "../../babyAssets.js";
import { CHIRPS } from "../../audio/sfx.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";

const SCALE = BUDDY_SIZE / BABY_LOAD_SIZE;
/** The buddy is where Arni was this long ago (so it trails along the same path). */
const LAG_MS = 260;
/** …and behind him, clear of his tail (buddy.ts). */
const BEHIND = BUDDY_REST_GAP;
/** Arni standing still this long: the buddy plays its quirk. */
const IDLE_QUIRK_MS = 2200;
const RADAR_RANGE = 640;

interface Sample {
  t: number;
  x: number;
  y: number;
  facing: 1 | -1;
}

/**
 * The buddy baby that follows Arni (Arni 2 preview). It can't be hurt and
 * doesn't collide with anything: it trails Arni's path, hops, chirps when its
 * perk fires, and plays its quirk when Arni stands still. With the egg radar
 * (bolt-babies) it points at eggs on screen.
 */
export class Buddy {
  private img: Phaser.GameObjects.Image;
  private trail: Sample[] = [];
  private stillMs = 0;
  private lastX = 0;
  private lastY = 0;
  private radar: Phaser.GameObjects.Graphics | null = null;
  /** Eggs the radar has already chirped about this level (it points at them again, but only cheers once). */
  private announced: string[] = [];

  constructor(
    private ctx: LevelContext,
    private baby: Baby,
    start: { x: number; y: number },
    withRadar: boolean,
  ) {
    const scene = ctx.host;
    this.img = scene.add.image(start.x - BEHIND, start.y, babyKey(baby.id)).setOrigin(0.5, 1).setScale(SCALE).setDepth(9);
    if (!scene.textures.exists(babyKey(baby.id))) this.img.setVisible(false);
    if (withRadar) this.radar = scene.add.graphics().setDepth(31);
    this.lastX = start.x;
    this.lastY = start.y;
  }

  /** Arni's feet position and facing, every frame. `eggs`: uncollected eggs (radar). */
  update(now: number, dtMs: number, arni: { x: number; y: number; facing: 1 | -1 }, eggs: readonly { x: number; y: number; id: string }[]): void {
    this.trail.push({ t: now, x: arni.x, y: arni.y, facing: arni.facing });
    while (this.trail.length > 2 && this.trail[1].t <= now - LAG_MS) this.trail.shift();
    const s = this.trail[0];
    const tx = s.x - s.facing * BEHIND;
    const ty = s.y;
    const img = this.img;
    const k = Math.min(1, dtMs / 90);
    const dx = tx - img.x;
    img.x += dx * k;
    img.y += (ty - img.y) * k;
    if (Math.abs(dx) > 2) img.setFlipX(dx < 0);

    const moved = Math.abs(arni.x - this.lastX) + Math.abs(arni.y - this.lastY) > 1;
    this.lastX = arni.x;
    this.lastY = arni.y;
    this.stillMs = moved ? 0 : this.stillMs + dtMs;
    if (this.stillMs >= IDLE_QUIRK_MS) {
      this.stillMs = -4000; // then wait a while before the next one
      this.quirk();
    }
    if (this.radar) this.updateRadar(eggs);
  }

  /** A little double hop and a chirp: its quirk, or "my perk just helped!". */
  quirk(): void {
    const scene = this.ctx.host;
    sound(scene).play(CHIRPS[this.baby.species], this.baby.voice);
    scene.tweens.add({ targets: this.img, scaleY: SCALE * 1.15, scaleX: SCALE * 0.9, duration: 120, yoyo: true, repeat: 1 });
    scene.tweens.add({ targets: this.img, angle: { from: -10, to: 10 }, duration: 140, yoyo: true, repeat: 1, onComplete: () => this.img.setAngle(0) });
  }

  /** Perk fired (coin pulled in, hit blocked, fall caught): chirp and sparkle. */
  cheer(): void {
    this.quirk();
    this.ctx.sparks(this.img.x, this.img.y - 32, 10);
  }

  get position(): { x: number; y: number } {
    return { x: this.img.x, y: this.img.y };
  }

  /** Bolt-baby egg radar: an arrow over the buddy toward the nearest egg on screen. */
  private updateRadar(eggs: readonly { x: number; y: number; id: string }[]): void {
    const g = this.radar;
    if (!g) return;
    g.clear();
    const cam = this.ctx.host.cameras.main.worldView;
    let best: { x: number; y: number; id: string } | null = null;
    let bestD = RADAR_RANGE;
    for (const e of eggs) {
      if (e.x < cam.left || e.x > cam.right || e.y < cam.top || e.y > cam.bottom) continue;
      const d = Math.abs(e.x - this.img.x) + Math.abs(e.y - this.img.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (!best) return;
    if (this.announced.indexOf(best.id) < 0) {
      this.announced.push(best.id);
      this.cheer(); // an egg seen for the first time
    }
    const cx = this.img.x;
    const cy = this.img.y - 84;
    const a = Math.atan2(best.y - 30 - cy, best.x - cx);
    const tip = { x: cx + Math.cos(a) * 22, y: cy + Math.sin(a) * 22 };
    const l = { x: cx + Math.cos(a + 2.5) * 14, y: cy + Math.sin(a + 2.5) * 14 };
    const r = { x: cx + Math.cos(a - 2.5) * 14, y: cy + Math.sin(a - 2.5) * 14 };
    g.fillStyle(0x7df9ff, 0.95).lineStyle(3, 0x271f40, 1);
    g.fillTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
    g.strokeTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
  }
}
