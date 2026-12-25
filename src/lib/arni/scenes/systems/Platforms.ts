import type Phaser from "phaser";
import { themed } from "../../assets.js";
import { TILE_SIZE } from "../../constants.js";
import { PLATFORM, platformOffset, platformVelocity, type PlatformKind } from "../../platforms.js";
import { ISLAND, islandCollides, islandOffset, islandPhaseMs, islandVelocity } from "../../sky.js";
import { SKY_ART } from "../../skyArt.js";
import { landsOnMovingTop, type LevelContext } from "../context.js";

/** How strongly (per second) a slab is pulled back onto its path if it drifts. */
const CORRECTION = 4;

interface Slab {
  kind: PlatformKind | "island";
  /** Bobbing islands (World 5) are solid on every side; stone slabs are one-way. */
  solid: boolean;
  /** Where in its bob an island starts (ms into its period); 0 for slabs. */
  phase: number;
  x0: number;
  y0: number;
  img: Phaser.GameObjects.Image;
  body: Phaser.Physics.Arcade.Body;
  /** Where the slab was after the previous frame's physics, and how far it moved this frame. */
  lastX: number;
  movedX: number;
}

export interface Ride {
  body: Phaser.Physics.Arcade.Body;
  /** Horizontal distance the slab moved this frame — the rider moves with it. */
  movedX: number;
  /** A solid island (World 5) rather than a one-way stone slab. */
  solid: boolean;
}

const W = PLATFORM.widthTiles * TILE_SIZE;

/** Moving stone slabs Arni can ride (one-way: jump up through them). */
export class Platforms {
  private slabs: Slab[] = [];
  /** The slab Arni touched during this frame's physics, if any. */
  private touched: Slab | null = null;
  private lastRiding: Slab | null = null;
  private t = 0;

  constructor(private ctx: LevelContext) {
    const { host: scene } = ctx;
    for (const s of ctx.level.spawns) {
      if (s.kind !== "platformH" && s.kind !== "platformV" && s.kind !== "island") continue;
      const island = s.kind === "island";
      const x0 = s.tx * TILE_SIZE;
      const y0 = s.ty * TILE_SIZE;
      const phase = island ? islandPhaseMs(s.tx) : 0;
      const start = island ? y0 + islandOffset(0, phase).dy : y0;
      const img = scene.add.image(x0, start, island ? SKY_ART.island : themed("platform", ctx.theme)).setOrigin(0, 0).setDepth(5);
      const body = scene.physics.add.body(x0, start, island ? ISLAND.widthTiles * TILE_SIZE : W, island ? ISLAND.heightPx : PLATFORM.heightPx);
      body.setAllowGravity(false).setImmovable(true);
      body.pushable = false;
      // We carry riders ourselves (see glue); Arcade's friction carry would double it.
      body.setFriction(0, 0);
      this.slabs.push({ kind: s.kind, solid: island, phase, x0, y0, img, body, lastX: x0, movedX: 0 });
    }
  }

  addArniCollider(): void {
    const { host: scene, arniBody } = this.ctx;
    for (const slab of this.slabs) {
      scene.physics.add.collider(
        arniBody,
        slab.body,
        () => {
          if (arniBody.touching.down) this.touched = slab;
        },
        () => (slab.solid ? this.islandStops(slab) : landsOnMovingTop(arniBody, slab.body)),
      );
    }
  }

  /** A solid island: does it stop Arni this step? (It never crushes him; see islandCollides.) */
  private islandStops(slab: Slab): boolean {
    const a = this.ctx.arniBody;
    const s = slab.body;
    const box = (x: number, y: number, w: number, h: number) => ({ left: x, top: y, right: x + w, bottom: y + h });
    return islandCollides(box(a.prev.x, a.prev.y, a.width, a.height), box(s.prev.x, s.prev.y, s.width, s.height), s.velocity.y, a.velocity.y, a.blocked.down || a.wasTouching.down);
  }

  /**
   * Keep a rider glued to the slab they're standing on. Physics contact on a
   * moving surface flickers; once riding, Arni stays on top until jumping or
   * walking off the edge. Returns the ride (slab + how far it moved), if any.
   */
  glue(arni: Phaser.Physics.Arcade.Body, jumping: boolean): Ride | null {
    const cand = this.touched ?? this.lastRiding;
    this.touched = null;
    // Movement since the last logic frame (accumulated across drawn frames).
    const moved = new Map(this.slabs.map((s) => [s, s.movedX]));
    for (const s of this.slabs) s.movedX = 0;
    if (!cand || jumping) {
      this.lastRiding = null;
      return null;
    }
    const b = cand.body;
    const onX = arni.right > b.left + 4 && arni.left < b.right - 4;
    const gap = arni.bottom - b.top;
    this.lastRiding = onX && gap > -24 && gap < 14 ? cand : null;
    return this.lastRiding && { body: b, movedX: moved.get(this.lastRiding) ?? 0, solid: this.lastRiding.solid };
  }

  /**
   * Steer each slab along its path with velocity: the path's true speed plus
   * a gentle pull back toward the path. Smooth even when physics runs a
   * varying number of substeps per frame.
   */
  update(dtMs: number): void {
    this.t += dtMs;
    for (const s of this.slabs) {
      const { dx, dy } = s.kind === "island" ? islandOffset(this.t, s.phase) : platformOffset(s.kind, this.t);
      const { vx, vy } = s.kind === "island" ? islandVelocity(this.t, s.phase) : platformVelocity(s.kind, this.t);
      s.body.setVelocity(vx + (s.x0 + dx - s.body.x) * CORRECTION, vy + (s.y0 + dy - s.body.y) * CORRECTION);
    }
  }

  /** The first rising slab's middle and top (the World Hub's way up), or null. */
  lift(): { x: number; top: number } | null {
    const s = this.slabs.filter((x) => x.kind === "platformV")[0];
    return s ? { x: s.body.x + W / 2, top: s.body.y } : null;
  }

  /** After physics: record how far each slab moved, and place its image. */
  syncViews(): void {
    for (const s of this.slabs) {
      s.movedX += s.body.x - s.lastX; // consumed (reset) by glue on the next logic frame
      s.lastX = s.body.x;
      s.img.setPosition(s.body.x, s.body.y);
    }
  }
}
