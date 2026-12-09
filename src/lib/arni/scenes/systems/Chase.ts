import type Phaser from "phaser";
import { caughtByChase, chaseCameraLeft, chaseWarning, restartChase, startChase, stepChase, type ChaseDef, type ChaseState } from "../../chase.js";
import type { Rect } from "../../combat.js";
import { VIEW_HEIGHT } from "../../constants.js";
import { PEAKS_ART } from "../../peaksArt.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";

/** How far back the snow is drawn behind its front (px): always past the left edge of the screen. */
const BODY_PX = 900;
const RUMBLE_EVERY_MS = 1100;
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
  private gfx: Phaser.GameObjects.Graphics;
  private t = 0;
  private rumbleAt = 0;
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
    this.state = startChase(def, (a.left + a.right) / 2, (a.top + a.bottom) / 2);
    this.gfx = ctx.host.add.graphics().setDepth(14);
    this.warnGfx = ctx.host.add.graphics().setDepth(14.3);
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
    this.state = stepChase(this.state, this.def, dtMs, (arni.left + arni.right) / 2, (arni.top + arni.bottom) / 2);
    if (this.state.started) this.onGo?.();
    const moving = !this.state.waiting && this.state.ms >= this.def.startDelayMs;
    const cam = this.ctx.host.cameras.main;
    const warn = chaseWarning(this.state.front, cam.scrollX);
    if ((moving || warn > 0) && this.t >= this.rumbleAt) {
      // Off screen the rumble comes quicker the nearer it gets.
      this.rumbleAt = this.t + (moving && warn === 0 ? RUMBLE_EVERY_MS : RUMBLE_EVERY_MS * (1.6 - warn));
      sound(this.ctx.host).play("rumble");
    }
    this.draw(moving);
    this.drawWarning(warn, cam.scrollX, cam.scrollY);
    return caughtByChase(this.state, arni);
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
  private drawWarning(warn: number, camX: number, camY: number): void {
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
    g.fillStyle(dark, 0.35 * warn).fillRect(camX + shake, camY, 14 + 46 * warn, VIEW_HEIGHT);
    const n = 4 + Math.round(warn * 6);
    for (let i = 0; i < n; i++) {
      const phase = (this.t / (700 - 300 * warn) + i / n) % 1;
      const x = camX + phase * (30 + 150 * warn);
      const y = camY + ((i * 97) % VIEW_HEIGHT) * 0.9 + Math.sin(this.t / 130 + i * 2.3) * 14;
      g.fillStyle(col, (1 - phase) * (0.35 + 0.5 * warn)).fillCircle(x, y, (8 + 14 * warn) * (0.6 + phase));
    }
  }

  /** A wall of tumbling snow, its bumpy front churning. */
  private draw(moving: boolean): void {
    if (this.stormy) {
      this.drawStorm(moving);
      return;
    }
    if (this.art) {
      this.drawArt(moving);
      return;
    }
    const g = this.gfx;
    const cam = this.ctx.host.cameras.main;
    const top = cam.scrollY - 40;
    const bottom = cam.scrollY + VIEW_HEIGHT + 40;
    const x = this.state.front;
    g.clear();
    g.fillStyle(0xdfeefa, 1).fillRect(x - BODY_PX, top, BODY_PX - 30, bottom - top);
    // The churning front: a column of snowballs that wobble.
    for (let y = top, i = 0; y < bottom; y += 46, i++) {
      const wob = moving ? Math.sin(this.t / 90 + i * 1.7) * 10 : 0;
      g.fillStyle(i % 2 ? 0xffffff : 0xeaf4fc, 1).fillCircle(x - 34 + wob, y, 44);
    }
    g.fillStyle(0xb9d7ee, 0.6);
    for (let y = top + 20, i = 0; y < bottom; y += 70, i++) g.fillCircle(x - 120 + Math.sin(this.t / 140 + i) * 16, y, 30);
    if (moving && Math.floor(this.t / 80) % 2 === 0) this.ctx.dust(x - 10, cam.scrollY + VIEW_HEIGHT - 60 - Math.random() * 300, 1);
  }

  /** A wall of dark storm clouds with a bumpy front that churns, and the odd flash of lightning behind it. */
  private drawStorm(moving: boolean): void {
    const g = this.gfx;
    const cam = this.ctx.host.cameras.main;
    const top = cam.scrollY - 40;
    const bottom = cam.scrollY + VIEW_HEIGHT + 40;
    const x = this.state.front;
    g.clear();
    g.fillStyle(0x3b4262, 1).fillRect(x - BODY_PX, top, BODY_PX - 30, bottom - top);
    // Lightning: now and then the whole wall flashes (and a bolt zigzags down it).
    if (moving) {
      if (this.flashMs > 0) this.flashMs -= this.dt;
      else if (this.t >= this.nextFlashAt) {
        this.flashMs = 140;
        this.nextFlashAt = this.t + 2500 + Math.random() * 2500;
      }
    }
    if (this.flashMs > 0) {
      g.fillStyle(0xfff6c2, 0.55).fillRect(x - BODY_PX, top, BODY_PX - 30, bottom - top);
      g.lineStyle(6, 0xffffff, 0.9);
      let bx = x - 140;
      let by = top;
      g.beginPath().moveTo(bx, by);
      for (let i = 0; i < 6; i++) {
        bx += (i % 2 ? -1 : 1) * 36;
        by += (bottom - top) / 6;
        g.lineTo(bx, by);
      }
      g.strokePath();
    }
    // The churning front: a column of dark clouds that wobble.
    for (let y = top, i = 0; y < bottom; y += 50, i++) {
      const wob = moving ? Math.sin(this.t / 110 + i * 1.7) * 12 : 0;
      g.fillStyle(i % 2 ? 0x2a2f4a : 0x4a5278, 1).fillCircle(x - 30 + wob, y, 50);
    }
    g.fillStyle(0x1f2338, 0.55);
    for (let y = top + 20, i = 0; y < bottom; y += 80, i++) g.fillCircle(x - 130 + Math.sin(this.t / 160 + i) * 18, y, 34);
  }

  /** The drawn avalanche: the front's leading edge at the chase's front, rolling downward, flinging snow ahead. */
  private drawArt(moving: boolean): void {
    const art = this.art!;
    const cam = this.ctx.host.cameras.main;
    const x = this.state.front;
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
