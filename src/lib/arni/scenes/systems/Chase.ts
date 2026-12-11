import type Phaser from "phaser";
import { caughtByChase, chaseAmbience, chaseCameraLeft, chaseWarning, restartChase, startChase, stepChase, type ChaseDef, type ChaseState } from "../../chase.js";
import type { Rect } from "../../combat.js";
import { TILE_SIZE, VIEW_HEIGHT } from "../../constants.js";
import { PEAKS_ART } from "../../peaksArt.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";
import { chaseBodyChanged, chaseFrontVisible, copyChaseBodyKey, newChaseBodyKey, type ChaseBodyKey } from "../../redraw.js";

/** How far back the snow is drawn behind its front (px): always past the left edge of the screen. */
const BODY_PX = 900;
/** Storm puffs sit on rows this far apart in the world (so they don't slide when the camera moves up or down). */
const STORM_ROW = 56;
/** A steady pseudo-random 0..1 for a puff (its size and offset never flicker). */
const hash = (n: number): number => {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
};
/** The front sprite's leading lumps reach this far across it (px); the spray goes a little past. */
const FRONT_REACH = 176;
const FRONT_W = 192;
const FRONT_H = 256;

/**
 * A scrolling chase in the level (chase.ts): World 3's avalanche, or in the
 * sky theme (The Airship Chase) a wall of storm clouds with lightning, drawn
 * from shapes (`drawStorm`) so it needs no art of its own.
 */
export class Chase {
  private state: ChaseState;
  /** The wall's body (and lightning wash): redrawn only when the front or the view top moved, or the flash toggled. */
  private gfx: Phaser.GameObjects.Graphics;
  /** The churning lumps: they wobble with the clock, so they are redrawn every frame (while the wall can be seen). */
  private frontGfx: Phaser.GameObjects.Graphics;
  private bodyDrawn: ChaseBodyKey | null = null;
  private drawnAny = false;
  private t = 0;
  /** The drawn avalanche (when its art loaded): a tiled body, a churning front, and flung chunks and powder. */
  private art: {
    body: Phaser.GameObjects.TileSprite;
    front: Phaser.GameObjects.TileSprite;
    chunks: Phaser.GameObjects.Particles.ParticleEmitter[];
    puffs: Phaser.GameObjects.Particles.ParticleEmitter;
  } | null = null;
  private nextChunkMs = 0;
  private nextPuffMs = 0;
  /** The sky's storm instead of the avalanche. */
  private stormy: boolean;
  /** Time left in the current lightning flash (ms). */
  private flashMs = 0;
  private nextFlashAt = 0;
  /** Where this flash's bolt strikes (px behind the front) and how it zigzags. */
  private boltBack = 160;
  private boltSeed = 0;
  private dt = 16;
  /** Drawn at the left edge of the view while the front is still off screen. */
  private warnGfx: Phaser.GameObjects.Graphics;
  private warnShown = false;
  /** Called once when the chase gets going (Arni moved, or the wait ran out): show the "RUN!" cue. */
  onGo: (() => void) | null = null;

  constructor(
    private ctx: LevelContext,
    private def: ChaseDef,
  ) {
    const a = ctx.arniRect();
    this.state = startChase(def, (a.left + a.right) / 2, a.bottom);
    this.gfx = ctx.host.add.graphics().setDepth(14);
    this.frontGfx = ctx.host.add.graphics().setDepth(14);
    this.warnGfx = ctx.host.add.graphics().setDepth(14.3).setScrollFactor(0);
    this.stormy = ctx.theme === "sky";
    const scene = ctx.host;
    const P = PEAKS_ART;
    if (!this.stormy && [P.avalancheFront, P.avalancheBody, P.avalancheChunk1, P.avalanchePuff].every((k) => scene.textures.exists(k))) {
      const h = VIEW_HEIGHT + FRONT_H;
      const body = scene.add.tileSprite(0, 0, BODY_PX, h, P.avalancheBody).setOrigin(1, 0).setDepth(14);
      const front = scene.add.tileSprite(0, 0, FRONT_W, h, P.avalancheFront).setOrigin(0, 0).setDepth(14.1);
      const puffs = scene.add.particles(0, 0, P.avalanchePuff, {
        lifespan: 900,
        speedX: { min: 40, max: 160 },
        speedY: { min: -60, max: 20 },
        scale: { start: 0.6, end: 1.4 },
        alpha: { start: 0.85, end: 0 },
        frequency: -1,
      }).setDepth(14.2);
      const chunks = [P.avalancheChunk1, P.avalancheChunk2, P.avalancheChunk3]
        .filter((k) => scene.textures.exists(k))
        .map((k) =>
          scene.add
            .particles(0, 0, k, {
              lifespan: 1100,
              speedX: { min: 120, max: 320 },
              speedY: { min: -420, max: -160 },
              gravityY: 1100,
              rotate: { start: 0, end: 540 },
              scale: { min: 0.7, max: 1.1 },
              frequency: -1,
            })
            .setDepth(14.2),
        );
      this.art = { body, front, chunks, puffs };
    }
  }

  get front(): number {
    return this.state.front;
  }

  /** The leftmost the camera may scroll. */
  get cameraLeft(): number {
    return chaseCameraLeft(this.state.front);
  }

  /** Advance; true if it caught Arni this frame. */
  update(dtMs: number, arni: Rect): boolean {
    this.t += dtMs;
    this.dt = dtMs;
    this.state = stepChase(this.state, this.def, dtMs, (arni.left + arni.right) / 2, arni.bottom);
    if (this.state.started) this.onGo?.();
    const moving = !this.state.waiting && this.state.ms >= this.def.startDelayMs;
    const cam = this.ctx.host.cameras.main;
    const stopX = this.def.stopCol * TILE_SIZE;
    const warn = chaseWarning(this.state.front, cam.scrollX, stopX);
    // A low, soft rumble under everything: it swells as the wall nears, and is gone once it stops.
    const onScreen = chaseFrontVisible(this.state.front, cam.scrollX);
    const stopped = this.state.front >= stopX;
    sound(this.ctx.host).ambience(chaseAmbience({ moving, warn, onScreen, stopped }));
    this.draw(moving, this.state.front, onScreen ? 1 : warn);
    this.drawWarning(warn);
    return caughtByChase(this.state, arni);
  }

  /**
   * The level's intro: the wall drawn with its front at `x` (chaseIntroFrame),
   * churning, so the player sees what's coming. The chase itself hasn't started.
   */
  showIntro(dtMs: number, x: number, seen: boolean): void {
    this.t += dtMs;
    this.dt = dtMs;
    sound(this.ctx.host).ambience(seen ? 1 : 0.3);
    this.draw(true, x, seen ? 1 : 0);
  }

  /** Nothing is moving (the exit, a pause in the action): let the rumble die away. */
  hush(): void {
    sound(this.ctx.host).ambience(0);
  }

  /** Arni is back at a checkpoint: start over behind him. */
  restart(arniX: number, arniY = 0): void {
    this.state = restartChase(this.def, arniX, arniY);
  }

  /**
   * Before the front is on screen: a shaking edge and a spray of snow (storm
   * puffs in the sky) at the left of the view, bigger as it nears. A few
   * circles on one reused Graphics: nothing is allocated per frame.
   */
  private drawWarning(warn: number): void {
    const g = this.warnGfx;
    if (warn <= 0) {
      if (this.warnShown) g.clear();
      this.warnShown = false;
      return;
    }
    this.warnShown = true;
    g.clear();
    const col = this.stormy ? 0x4a5278 : 0xf2f8ff;
    const dark = this.stormy ? 0x2a2f4a : 0xc9def0;
    // A soft edge that thickens, and shudders a little.
    const shake = Math.sin(this.t / 45) * 3 * warn;
    g.fillStyle(dark, 0.35 * warn).fillRect(shake, 0, 14 + 46 * warn, VIEW_HEIGHT);
    const n = 4 + Math.round(warn * 6);
    for (let i = 0; i < n; i++) {
      const phase = (this.t / (700 - 300 * warn) + i / n) % 1;
      const x = phase * (30 + 150 * warn);
      const y = ((i * 97) % VIEW_HEIGHT) * 0.9 + Math.sin(this.t / 130 + i * 2.3) * 14;
      g.fillStyle(col, (1 - phase) * (0.35 + 0.5 * warn)).fillCircle(x, y, (8 + 14 * warn) * (0.6 + phase));
    }
  }

  /** A wall of tumbling snow, its bumpy front churning. `near` (0..1): how loud its thunder is. */
  private draw(moving: boolean, x: number, near: number): void {
    if (this.stormy) {
      this.drawStorm(moving, x, near);
      return;
    }
    if (this.art) {
      this.drawArt(moving, x);
      return;
    }
    const g = this.frontGfx;
    const cam = this.ctx.host.cameras.main;
    const top = cam.scrollY - 40;
    const bottom = cam.scrollY + VIEW_HEIGHT + 40;
    if (this.cull(x, cam.scrollX)) {
      if (moving && Math.floor(this.t / 80) % 2 === 0) this.ctx.dust(x - 10, cam.scrollY + VIEW_HEIGHT - 60 - Math.random() * 300, 1);
      return;
    }
    if (chaseBodyChanged(this.bodyDrawn, x, top, false)) {
      this.gfx.clear().fillStyle(0xdfeefa, 1).fillRect(x - BODY_PX, top, BODY_PX - 30, bottom - top);
      this.markBody(x, top, false);
    }
    g.clear();
    // The churning front: a column of snowballs that wobble.
    for (let y = top, i = 0; y < bottom; y += 46, i++) {
      const wob = moving ? Math.sin(this.t / 90 + i * 1.7) * 10 : 0;
      g.fillStyle(i % 2 ? 0xffffff : 0xeaf4fc, 1).fillCircle(x - 34 + wob, y, 44);
    }
    g.fillStyle(0xb9d7ee, 0.6);
    for (let y = top + 20, i = 0; y < bottom; y += 70, i++) g.fillCircle(x - 120 + Math.sin(this.t / 140 + i) * 16, y, 30);
    if (moving && Math.floor(this.t / 80) % 2 === 0) this.ctx.dust(x - 10, cam.scrollY + VIEW_HEIGHT - 60 - Math.random() * 300, 1);
  }

  /** True (after clearing what was drawn, once) while no part of the wall can be on screen. */
  private cull(front: number, scrollX: number): boolean {
    if (chaseFrontVisible(front, scrollX)) {
      this.drawnAny = true;
      return false;
    }
    if (this.drawnAny) {
      this.gfx.clear();
      this.frontGfx.clear();
      this.bodyDrawn = null;
      this.drawnAny = false;
    }
    return true;
  }

  private markBody(x: number, top: number, flash: boolean): void {
    if (!this.bodyDrawn) this.bodyDrawn = newChaseBodyKey();
    copyChaseBodyKey(this.bodyDrawn, x, top, flash);
  }

  /**
   * A towering wall of black thunderheads: a dark body that deepens away from
   * the front, a leading edge of big billows (each with a lit top and a
   * shadowed belly), rain sheeting down inside it, torn wisps blown out ahead,
   * and now and then a forked bolt that lights the whole wall.
   */
  private drawStorm(moving: boolean, x: number, near: number): void {
    const g = this.gfx;
    const cam = this.ctx.host.cameras.main;
    const top = cam.scrollY - 60;
    const bottom = cam.scrollY + VIEW_HEIGHT + 60;
    if (moving) {
      if (this.flashMs > 0) this.flashMs -= this.dt;
      else if (this.t >= this.nextFlashAt) {
        this.flashMs = 170;
        this.nextFlashAt = this.t + 2200 + Math.random() * 2600;
        this.boltBack = 90 + Math.random() * 260;
        this.boltSeed = Math.floor(Math.random() * 1000);
        if (near > 0) sound(this.ctx.host).thunder(near);
      }
    }
    if (this.cull(x, cam.scrollX)) return;
    // A double blink: on, off for a beat, on again.
    const flash = this.flashMs > 0 && !(this.flashMs > 70 && this.flashMs < 110);
    if (chaseBodyChanged(this.bodyDrawn, x, top, flash)) {
      g.clear();
      // The body: darkest deep inside, a little lighter toward the front.
      const bands = [0x0f1220, 0x141829, 0x191d31, 0x1e233a, 0x232842];
      const w = (BODY_PX - 40) / bands.length;
      bands.forEach((c, i) => g.fillStyle(c, 1).fillRect(x - BODY_PX + i * w, top, w + 1, bottom - top));
      if (flash) {
        g.fillStyle(0xc8d4ff, 0.28).fillRect(x - BODY_PX, top, BODY_PX - 40, bottom - top);
        this.drawBolt(g, x - this.boltBack, top, bottom);
      }
      this.markBody(x, top, flash);
    }
    const f = this.frontGfx;
    f.clear();
    const t = this.t;
    const r0 = Math.floor(top / STORM_ROW) - 1;
    const r1 = Math.ceil(bottom / STORM_ROW) + 1;
    // Rain sheeting down inside the wall, slanting forward.
    f.lineStyle(2, flash ? 0xdfe6ff : 0x7d89b4, flash ? 0.5 : 0.28);
    const h = bottom - top;
    for (let i = 0; i < 22; i++) {
      const rx = x - 40 - hash(i * 3.1) * 420;
      const ry = top + ((hash(i * 7.7) * h + t * (0.9 + hash(i) * 0.5)) % h);
      f.lineBetween(rx, ry, rx + 9, ry + 34);
    }
    // Back row: huge, near-black thunderheads behind the front.
    for (let r = r0; r <= r1; r++) {
      const y = r * STORM_ROW + STORM_ROW / 2;
      const rad = 70 + hash(r) * 30;
      const wob = moving ? Math.sin(t / 420 + r * 1.3) * 10 : 0;
      f.fillStyle(0x161a2c, 1).fillCircle(x - 95 + wob, y, rad);
    }
    // The leading billows: lumpy cauliflower heads, each lit only on its upper, leading rim (bright in a flash).
    const rim = flash ? 0xb8c4f2 : 0x56609a;
    for (let r = r0; r <= r1; r++) {
      const y = r * STORM_ROW + (hash(r + 50) - 0.5) * 22;
      const rad = 46 + hash(r + 9) * 26;
      const wob = moving ? Math.sin(t / 300 + r * 1.7) * 9 + Math.sin(t / 700 + r) * 5 : 0;
      // The wall leans and bulges: some heights push further out than others.
      const lean = Math.sin(y / 260) * 22;
      const cx = x - 36 - hash(r + 21) * 22 + wob + lean;
      // A soft haze just ahead of the head, so the edge isn't a hard line.
      f.fillStyle(0x2c3252, 0.35).fillCircle(cx + rad * 0.3, y, rad * 0.9);
      this.billow(f, cx, y, rad, rim);
      // Most heads carry a smaller lump on their shoulder, breaking up the outline.
      if (hash(r + 33) > 0.3) this.billow(f, cx + rad * 0.62, y + rad * (0.2 + hash(r + 3) * 0.3), rad * (0.45 + hash(r + 4) * 0.2), rim);
    }
    // Torn wisps blown out ahead of the wall, thinning as they go.
    if (moving) {
      for (let i = 0; i < 9; i++) {
        const phase = (t / 1500 + hash(i * 5.3)) % 1;
        const row = Math.floor(hash(i * 2.9) * (r1 - r0)) + r0;
        const wx = x + 14 + phase * 130;
        const wy = row * STORM_ROW + Math.sin(t / 300 + i) * 10 - phase * 20;
        f.fillStyle(0x2c3252, (1 - phase) * 0.75).fillCircle(wx, wy, 6 + (1 - phase) * 16);
      }
    }
  }

  /** One cloud head: a rim-coloured disc mostly covered by the body colour, leaving a lit crescent on its upper right, and a dark belly. */
  private billow(f: Phaser.GameObjects.Graphics, cx: number, y: number, rad: number, rim: number): void {
    f.fillStyle(rim, 1).fillCircle(cx, y, rad);
    f.fillStyle(0x2c3252, 1).fillCircle(cx - rad * 0.1, y + rad * 0.1, rad * 0.95);
    f.fillStyle(0x1d2137, 0.85).fillCircle(cx - rad * 0.28, y + rad * 0.4, rad * 0.62);
  }

  /** A forked bolt from the top of the view down through the wall: a soft glow under a white core. */
  private drawBolt(g: Phaser.GameObjects.Graphics, x0: number, top: number, bottom: number): void {
    const steps = 7;
    const pts: { x: number; y: number }[] = [{ x: x0, y: top }];
    for (let i = 1; i <= steps; i++) pts.push({ x: x0 + (hash(this.boltSeed + i) - 0.5) * 90, y: top + ((bottom - top) * i) / steps });
    const fork = pts[3];
    const forkEnd = { x: fork.x - 70 - hash(this.boltSeed + 40) * 60, y: fork.y + (bottom - top) * 0.22 };
    for (const [width, color, alpha] of [[16, 0x9fb4ff, 0.3], [5, 0xffffff, 1]] as const) {
      g.lineStyle(width, color, alpha);
      g.beginPath().moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
      g.strokePath();
      g.beginPath().moveTo(fork.x, fork.y).lineTo((fork.x + forkEnd.x) / 2 + 14, (fork.y + forkEnd.y) / 2).lineTo(forkEnd.x, forkEnd.y);
      g.strokePath();
    }
  }

  /** The drawn avalanche: the front's leading edge at the chase's front, rolling downward, flinging snow ahead. */
  private drawArt(moving: boolean, x: number): void {
    const art = this.art!;
    const cam = this.ctx.host.cameras.main;
    const top = cam.scrollY - FRONT_H / 2;
    // A little surge back and forth so the wall never looks parked.
    const surge = moving ? Math.sin(this.t / 260) * 8 : 0;
    const left = x - FRONT_REACH + surge;
    art.front.setPosition(left, top);
    art.body.setPosition(left + 2, top);
    // Rolling: the lumps tumble over and down (tiles seamlessly in y).
    if (moving) art.front.tilePositionY = -this.t * 0.12;
    art.body.tilePositionY = -this.t * 0.03;
    if (!moving) return;
    const floorY = cam.scrollY + VIEW_HEIGHT;
    if (this.t >= this.nextChunkMs) {
      this.nextChunkMs = this.t + 140;
      const emitter = art.chunks[Math.floor(Math.random() * art.chunks.length)];
      emitter.emitParticleAt(x - 10, floorY - 80 - Math.random() * (VIEW_HEIGHT - 160), 1);
    }
    if (this.t >= this.nextPuffMs) {
      this.nextPuffMs = this.t + 90;
      art.puffs.emitParticleAt(x, floorY - 40 - Math.random() * VIEW_HEIGHT, 1);
    }
  }
}
