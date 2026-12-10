/**
 * Baby Arni (Arni 2 Milestone 6; preview only): the `baby` transform. Tiny
 * Arni in a diaper, with a pacifier, fits through mouse holes (`O`). Pure
 * rules live here; tuning is BABY (tuning.ts), the body per pose is
 * player.bodyFor(pose, true), and mouse holes' collision is level/collision.
 *
 * Art is in public/arni/assets/baby-arni/ (the same 96×96 frame and bottom-edge
 * feet as Arni's own sprites, so the hat anchors work from the head tops
 * named in each file) and goat/arni-baby-*.svg (the goat-mode kid).
 * Keys never collide with the live manifest.
 */
import { TILE_SIZE } from "./constants.js";
import { BABY } from "./tuning.js";
import { isInvulnerable, type Health } from "./health.js";
import { isEnemyKind, type Rect } from "./combat.js";
import { bumpedFromSide } from "./mechanisms.js";
import { rectHitsSolid } from "./level/collision.js";
import { TILE_PROPS } from "./level/legend.js";
import { holeRoomCells } from "./level/reachability.js";
import type { Level } from "./level/parseLevel.js";
import { bodyFor } from "./player.js";
import { hasPower, type Powers } from "./powerups.js";

export const BABY_ART = {
  idle: "arni-baby-idle",
  crouch: "arni-baby-crouch",
  mouseHole: "baby-t-mousehole",
} as const;

export interface BabyArniAsset {
  key: string;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Baby Arni's sprites and the mouse hole tile, ready for a loader (preview only). */
export function babyArniAssetList(): BabyArniAsset[] {
  return [
    { key: BABY_ART.idle, file: "baby-arni/idle.svg", width: 96, height: 96 },
    { key: BABY_ART.crouch, file: "baby-arni/crouch.svg", width: 96, height: 96 },
    { key: BABY_ART.mouseHole, file: "baby-arni/mousehole.svg", width: 64, height: 64 },
  ];
}

/**
 * A hit while he's Baby Arni: he pops back to normal Arni, and no heart is
 * lost (a blink protects him for BABY.popInvulnMs). A hit during a blink
 * does nothing, as for anyone. Normal Arni's hits aren't `popped`: the caller
 * does the usual damage.
 */
export function popBaby(powers: Powers, health: Health): { powers: Powers; health: Health; popped: boolean } {
  if (!hasPower(powers, "baby") || isInvulnerable(health)) return { powers, health, popped: false };
  return {
    powers: { ...powers, timers: { ...powers.timers, baby: 0 } },
    health: { ...health, invulnMs: BABY.popInvulnMs },
    popped: true,
  };
}

/** The pose normal Arni takes up when a hit turns him back: his crouch fits any one-tile tunnel. */
export type PopPose = "stand" | "crouch";

/**
 * Where to put a Baby Arni who is about to become normal Arni (feet at `bottom`): where he is if the
 * standing body fits, else crouching right there if that fits (any one-tile tunnel), else the nearest
 * such spot along the same ground, walking outward both ways (nearer wins, the left on a tie) and
 * stopping at the first solid wall or at any mouse hole he wasn't already in: it never jumps through
 * a wall and never takes him through a hole to the other side.
 *
 * Null (the hit glances off: he stays a baby) when nowhere reachable has room within BABY.pushOutMaxPx,
 * and when the spot is inside a room reached only through mouse holes: normal Arni couldn't walk out
 * of it again, and the soft-lock is worse than a hit that does nothing.
 */
export function pushOutOfTight(level: Level, cx: number, bottom: number): { cx: number; bottom: number; pose: PopPose } | null {
  const rooms = holeRoomCells(level);
  const baby = bodyFor("stand", true);
  const cellsOf = (x: number, w: number, h: number): { tx: number; ty: number }[] => {
    const out: { tx: number; ty: number }[] = [];
    const tx0 = Math.floor((x - w / 2) / TILE_SIZE);
    const tx1 = Math.ceil((x + w / 2) / TILE_SIZE) - 1;
    const ty0 = Math.floor((bottom - h) / TILE_SIZE);
    const ty1 = Math.ceil(bottom / TILE_SIZE) - 1;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) out.push({ tx, ty });
    return out;
  };
  const isHole = (c: { tx: number; ty: number }) => {
    const kind = level.tiles[c.ty]?.[c.tx];
    return kind != null && TILE_PROPS[kind].babyPass;
  };
  const holeKeys = (x: number) => cellsOf(x, baby.width, baby.height).filter(isHole).map((c) => c.tx + "," + c.ty);
  const own = holeKeys(cx);
  /** Can a baby stand here, without crossing a wall or a hole other than his own? */
  const passable = (x: number) => {
    if (x - baby.width / 2 < 0 || x + baby.width / 2 > level.width * TILE_SIZE) return false;
    if (rectHitsSolid(level, x - baby.width / 2, bottom - baby.height, x + baby.width / 2, bottom - 1, true)) return false;
    return holeKeys(x).every((k) => own.indexOf(k) >= 0);
  };
  const fitting = (x: number): PopPose | null => {
    for (const pose of ["stand", "crouch"] as const) {
      const { width, height } = bodyFor(pose);
      if (x - width / 2 < 0 || x + width / 2 > level.width * TILE_SIZE) continue;
      if (!rectHitsSolid(level, x - width / 2, bottom - height, x + width / 2, bottom - 1)) return pose;
    }
    return null;
  };
  const land = (x: number): { cx: number; bottom: number; pose: PopPose } | null => {
    const pose = fitting(x);
    if (!pose) return null;
    const { width, height } = bodyFor(pose);
    // The room test is on the body he'd have: a room he couldn't walk out of again.
    return cellsOf(x, width, height).some((c) => rooms.has(c.tx + "," + c.ty)) ? null : { cx: x, bottom, pose };
  };
  const first = fitting(cx);
  if (first) return land(cx);
  const STEP = 2;
  const open = { left: true, right: true };
  for (let d = STEP; d <= BABY.pushOutMaxPx && (open.left || open.right); d += STEP) {
    for (const side of ["left", "right"] as const) {
      if (!open[side]) continue;
      const x = side === "left" ? cx - d : cx + d;
      if (!passable(x)) {
        open[side] = false;
        continue;
      }
      if (fitting(x)) {
        // A room side is no way out: keep looking on the other side for the nearest valid spot.
        const spot = land(x);
        if (spot) return spot;
        open[side] = false;
      }
    }
  }
  return null;
}

/**
 * Anything that could hit Baby Arni inside, or touching, a room reached only through mouse holes (an
 * enemy, a spike drip, a thorn or lava tile). A hit there would leave normal Arni sealed in
 * (pushOutOfTight lets it glance off instead), so levels keep those rooms quiet: a level test runs this.
 */
export function hazardsInHoleRooms(level: Level): { what: string; tx: number; ty: number }[] {
  const rooms = holeRoomCells(level);
  const out: { what: string; tx: number; ty: number }[] = [];
  if (rooms.size === 0) return out;
  for (const sp of level.spawns) {
    if ((isEnemyKind(sp.kind) || sp.kind === "icicle") && rooms.has(sp.tx + "," + sp.ty)) out.push({ what: sp.kind, tx: sp.tx, ty: sp.ty });
  }
  level.tiles.forEach((row, ty) =>
    row.forEach((kind, tx) => {
      if (kind === null || !TILE_PROPS[kind].hazard) return;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (rooms.has(tx + dx + "," + (ty + dy))) return void out.push({ what: kind, tx, ty });
    }),
  );
  return out.sort((a, b) => a.ty - b.ty || a.tx - b.tx);
}

/** What a mouse hole tells full-size Arni who bumps into it. */
export const HOLE_HINT = "Only Baby Arni fits!";
const HOLE_HINT_EVERY_MS = 2500;

/** Should a mouse hole's hint show now? Full-size Arni pressing against its side, and not more often than every couple of seconds. */
export function holeHintDue(o: { baby: boolean; arni: Rect; hole: Rect; nowMs: number; lastMs: number }): boolean {
  return !o.baby && bumpedFromSide(o.arni, o.hole) && o.nowMs - o.lastMs >= HOLE_HINT_EVERY_MS;
}
