import type Phaser from "phaser";
import type { Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { isSolidTile } from "../../level/collision.js";
import { tideWarning, tideWarningStarted, waterContact, waterSurfaceY, type WaterContact, type WaterDef } from "../../water.js";
import type { LevelContext } from "../context.js";
import type { Level } from "../../level/parseLevel.js";
import { sound } from "../sound.js";
import { copyWaterFillKey, newWaterFillKey, waterFillChanged, waterFillKeyInto } from "../../redraw.js";

/** A translucent overlay: over the world, under the HUD (its own scene). */
const DEPTH = 12;
const FILL = 0x1d6fc4;
const FILL_ALPHA = 0.45;
const LINE = 0xd8f4ff;
const LINE_ALPHA = 0.85;
/** The surface ripples a few px, just for looks: water is still the straight line. */
const WAVE_PX = 3;

/**
 * Water (World 4: Lagoon; Arni 2 preview only): the level's surface line
 * (see water.ts), drawn as a cheap translucent fill over the open cells
 * below it, with a rippling line on top. Only the cells on screen are
 * drawn. `at()` is the hook swim physics and swimmers read.
 */
export class Water {
  /** The translucent fill: redrawn only when the surface, the tiles in view or the level's tiles change. */
  private gfx: Phaser.GameObjects.Graphics;
  /** The rippling line: it animates every frame, so it is the only part drawn every frame. */
  private lineGfx: Phaser.GameObjects.Graphics;
  private drawnFill: ReturnType<typeof newWaterFillKey> | null = null;
  private fillKey = newWaterFillKey();
  /** The level clock (tide), or the time since the flood last moved (steps). */
  private t = 0;
  private step = 0;
  private surface: number;
  private vy = 0;
  /** Where the line was (rows) when the flood last advanced; undefined before any move. */
  private fromRow: number | undefined;
  /** A boss's flood is about to move: the surface pulses (a tide's own warning is in its program). */
  private warning = false;

  constructor(
    private ctx: LevelContext,
    private def: WaterDef,
  ) {
    this.gfx = ctx.host.add.graphics().setDepth(DEPTH);
    this.lineGfx = ctx.host.add.graphics().setDepth(DEPTH);
    this.surface = waterSurfaceY(def, 0, 0);
  }

  /** The surface's y right now (px). */
  surfaceY(): number {
    return this.surface;
  }

  /** How fast the surface is moving (px/s, negative = rising): a tide carries swimmers. */
  surfaceVelocity(): number {
    return this.vy;
  }

  /** How a body sits in the water right now. */
  at(r: Rect): WaterContact {
    return waterContact(this.ctx.level, this.surface, r);
  }

  /** A stepped flood moves on to its next step (the boss runtime calls this). */
  advance(): void {
    if (this.def.kind !== "steps" || this.step >= this.def.surfaces.length - 1) return;
    this.fromRow = this.surface / TILE_SIZE;
    this.warning = false;
    this.step++;
    this.t = 0;
  }

  /** The surface pulses until the flood advances. */
  warn(): void {
    this.warning = true;
  }

  update(dtMs: number): void {
    const prevT = this.t;
    this.t += dtMs;
    // The tide's warning rumbles once as it starts (the boss flood's own rumble is the boss runtime's).
    if (tideWarningStarted(this.def, prevT, this.t)) sound(this.ctx.host).play("floodRumble");
    const before = this.surface;
    this.surface = waterSurfaceY(this.def, this.t, this.step, this.fromRow);
    this.vy = dtMs > 0 ? ((this.surface - before) * 1000) / dtMs : 0;
    this.draw();
  }

  private draw(): void {
    const level = this.ctx.level;
    const view = this.ctx.host.cameras.main.worldView;
    const s = this.surface;
    const key = waterFillKeyInto(this.fillKey, level, view, s);
    if (waterFillChanged(this.drawnFill, key)) {
      this.drawFill(key, level, s);
      if (!this.drawnFill) this.drawnFill = newWaterFillKey();
      copyWaterFillKey(this.drawnFill, key);
    }
    this.drawLine(key, level, view, s);
  }

  private drawFill(key: ReturnType<typeof newWaterFillKey>, level: Level, s: number): void {
    const g = this.gfx;
    g.clear();
    if (key.empty) return;
    const { tx0, tx1, ty0, ty1 } = key;

    // Fill: one rect per run of open cells down each column, from the line.
    g.fillStyle(FILL, FILL_ALPHA);
    for (let tx = tx0; tx <= tx1; tx++) {
      let runTop = -1;
      for (let ty = ty0; ty <= ty1 + 1; ty++) {
        const open = ty <= ty1 && !isSolidTile(level, tx, ty);
        if (open && runTop < 0) runTop = Math.max(ty * TILE_SIZE, s);
        if (!open && runTop >= 0) {
          g.fillRect(tx * TILE_SIZE, runTop, TILE_SIZE, ty * TILE_SIZE - runTop);
          runTop = -1;
        }
      }
    }
  }

  private drawLine(key: ReturnType<typeof newWaterFillKey>, level: Level, view: Phaser.Geom.Rectangle, s: number): void {
    const g = this.lineGfx;
    g.clear();
    if (key.empty) return;
    const { tx0, tx1 } = key;
    // The surface line, over open cells only; it brightens as the tide is about to come in.
    const surfaceRow = Math.floor(s / TILE_SIZE);
    if (s < view.y - WAVE_PX || surfaceRow >= level.height) return;
    const warn = this.warning || tideWarning(this.def, this.t);
    g.lineStyle(4, LINE, warn ? 0.6 + 0.4 * Math.abs(Math.sin(this.t / 120)) : LINE_ALPHA);
    const seg = TILE_SIZE / 4;
    for (let tx = tx0; tx <= tx1; tx++) {
      if (isSolidTile(level, tx, surfaceRow)) continue;
      g.beginPath();
      for (let i = 0; i <= 4; i++) {
        const x = tx * TILE_SIZE + i * seg;
        const y = s + WAVE_PX * Math.sin(x / 40 + this.t / 300);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokePath();
    }
  }
}
