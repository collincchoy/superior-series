import type Phaser from "phaser";
import { ROCCO_BEAM } from "../../babies.js";
import { BEAM_HALF_HEIGHT, ROCCO_COOLDOWN_MS, beamRect, roarAt, roarMouth, roarStep, tickCooldown, type RoarEvent } from "../../roccoBeam.js";
import { isPreview } from "../../preview.js";
import { loadPreviewSave } from "../../saveStore.js";
import { gameStorage } from "../../storage.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";
import type { Buddy } from "./Buddy.js";
import type { Enemies } from "./Enemies.js";

/** The flashing tummy lights blink this fast (ms). */
const FLASH_BLINK_MS = 90;
/** How fast the beam's stripes stream away from his mouth (px per second). */
const STREAM_PX_PER_S = 900;

/**
 * Rocco's roar beam (Arni 2 Milestone 7, preview only): the scene half. The
 * timing, the geometry and the rules are in roccoBeam.ts; this plays the
 * frames on the buddy, makes the sounds, draws the beam and beats the minions
 * in its path (Enemies.beam; never a boss).
 */
export class RoccoBeam {
  private t = -1;
  private on = false;
  private facing: 1 | -1 = 1;
  private beam: Phaser.GameObjects.TileSprite | null = null;
  /** Recharging after a roar (ms left); he can't start another until it is 0. */
  private cooling = 0;

  /** Goat mode draws Rocco as a goat kid, so the beam leaves from the goat's muzzle. */
  private goat = isPreview() && loadPreviewSave(gameStorage()).goatModeOn;

  constructor(
    private ctx: LevelContext,
    private buddy: Buddy,
    private enemies: Enemies,
  ) {}

  get running(): boolean {
    return this.on;
  }

  /** Milliseconds until the beam is charged again (0 when ready). */
  get cooldownMs(): number {
    return this.cooling;
  }

  /** SPECIAL was pressed: he fires the way he is facing right now (and holds that through the sequence). */
  start(): void {
    if (this.on || this.cooling > 0) return;
    this.on = true;
    this.t = 0;
    this.facing = this.buddy.facing;
    this.buddy.pose(null, this.facing);
    this.step(-1, 0, 0);
  }

  update(dtMs: number): void {
    this.cooling = tickCooldown(this.cooling, dtMs);
    if (!this.on) return;
    const prev = this.t;
    this.t = prev + dtMs;
    this.step(prev, this.t, dtMs);
  }

  private step(prev: number, now: number, dtMs: number): void {
    const { events, done } = roarStep(prev, now);
    for (const e of events) this.onEvent(e);
    if (done) return;
    const frame = roarAt(now);
    if (frame.phase === "flash") this.buddy.pose(Math.floor(now / FLASH_BLINK_MS) % 2 === 0 ? `rocco-lights-${ROCCO_BEAM.lights.length}` : null);
    if (frame.phase === "roar" || frame.phase === "beam") this.buddy.wobble(Math.sin(now / 18) * 4);
    if (frame.beam) this.fire(dtMs);
  }

  private onEvent(e: RoarEvent): void {
    const scene = this.ctx.host;
    switch (e) {
      case "light1":
      case "light2":
      case "light3": {
        const n = Number(e.slice(5));
        this.buddy.pose(`rocco-lights-${n}`);
        sound(scene).play("roccoPing", 1 + (n - 1) * 0.26);
        return;
      }
      case "flash":
        sound(scene).play("roccoPing", 1.8);
        return;
      case "roar":
        this.buddy.pose("rocco-roar");
        sound(scene).play("roccoRoar");
        scene.cameras.main.shake(ROCCO_BEAM.roarMs, 0.004);
        return;
      case "beam": {
        sound(scene).play("roccoBeam");
        scene.cameras.main.shake(ROCCO_BEAM.beamMs, 0.006);
        const tile = scene.add.tileSprite(0, 0, 8, BEAM_HALF_HEIGHT * 2, "rocco-beam").setDepth(14).setOrigin(this.facing === 1 ? 0 : 1, 0.5).setFlipX(this.facing < 0);
        this.beam = tile;
        return;
      }
      case "done":
        this.finish();
        return;
    }
  }

  /** The beam is live this frame: lay it from his mouth to the screen's edge, and beat what it touches. */
  private fire(dtMs: number): void {
    const tile = this.beam;
    if (!tile) return;
    const mouth = roarMouth(this.buddy.position, this.facing, this.goat);
    const view = this.ctx.host.cameras.main.worldView;
    const r = beamRect(mouth, this.facing, { left: view.left, right: view.right });
    tile.setPosition(mouth.x, mouth.y);
    tile.setSize(Math.max(1, r.right - r.left), BEAM_HALF_HEIGHT * 2);
    tile.tilePositionX -= this.facing * (STREAM_PX_PER_S * dtMs) / 1000;
    this.enemies.beam(r);
  }

  private finish(): void {
    this.on = false;
    this.cooling = ROCCO_COOLDOWN_MS;
    this.t = -1;
    this.beam?.destroy();
    this.beam = null;
    this.buddy.release();
  }
}
