/**
 * Mega Arni (Arni 2 Milestone 7; preview only): the `mega` transform from an
 * amber `x`. Twice Arni's size for 10 s (a timed power, so the plesiosaur perk
 * and the shop upgrade stretch it), invincible, and he beats every minion he
 * touches and smashes breakable blocks, never terrain. Against a boss a stomp
 * is one normal hit and the boss can't hurt him. He grows only where there's
 * room and shrinks back early where it gets too tight (bodyFit.ts).
 *
 * Pure rules live here; tuning is MEGA (tuning.ts), the body per pose is
 * player.bodyFor(pose, false, true), and the scene is a thin adapter. Levels
 * never need him: the reachability model doesn't count him as an ability.
 *
 * Art is public/arni/assets/mega-arni/ (Arni's own sprites at twice the size,
 * in a golden glow, in a 192×192 frame with the feet at the bottom edge) and
 * goat/mega-arni-*.svg (the giant goat Arni). Keys never collide with the live manifest.
 */
import { tilesInRect, type TileHit } from "./blocks.js";
import type { ContactResult, Rect } from "./combat.js";
import { fitBodyX, megaRoomX, megaTooTight } from "./level/bodyFit.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";
import { bodyFor, type Pose } from "./player.js";
import { POWER } from "./powerups.js";
import { MEGA } from "./tuning.js";

export const MEGA_ART = {
  idle: "mega-arni-idle",
  crouch: "mega-arni-crouch",
} as const;

export interface MegaArniAsset {
  key: string;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Mega Arni's sprites, ready for a loader (preview only). The pickup icon is in powerups.powerAssetList. */
export function megaArniAssetList(): MegaArniAsset[] {
  return [
    { key: MEGA_ART.idle, file: "mega-arni/idle.svg", width: 192, height: 192 },
    { key: MEGA_ART.crouch, file: "mega-arni/crouch.svg", width: 192, height: 192 },
  ];
}

/**
 * How long Mega Arni lasts, from the usual power-up time (buddy.powerDuration:
 * 20 s, longer with the plesiosaur perk and the shop upgrade): the same stretch on his 10 s.
 */
export function megaDuration(powerUpMs: number): number {
  return (powerUpMs * MEGA.durationMs) / POWER.durationMs;
}

export type MegaStep = { action: "none" } | { action: "grow"; cx: number } | { action: "shrink" };

/**
 * What the form should do this frame. `power`: the timer is running; `grown`:
 * the body is the big one now. With the power and room he grows (on `cx`, slid
 * clear of any wall); with the power and no room he waits small; a big Mega
 * Arni who finds the space too tight, or whose power ran out, shrinks.
 */
export function megaStep(level: Level, cx: number, bottom: number, power: boolean, grown: boolean): MegaStep {
  if (grown) return power && !megaTooTight(level, cx, bottom) ? { action: "none" } : { action: "shrink" };
  if (!power) return { action: "none" };
  const x = megaRoomX(level, cx, bottom);
  return x === null ? { action: "none" } : { action: "grow", cx: x };
}

/**
 * Where normal Arni goes when Mega Arni shrinks (feet at `bottom`): his pose where that body fits (slid
 * clear of a wall), else crouching, which fits any one-tile tunnel. Normal Arni's boxes sit inside Mega's, so
 * this is only ever a nudge; if nothing fits at all he stays put crouching (he was in a wall already).
 */
export function megaShrinkTo(level: Level, cx: number, bottom: number, pose: Pose): { cx: number; pose: Pose } {
  const tries: Pose[] = pose === "stand" ? ["stand", "crouch"] : [pose, "crouch"];
  for (const p of tries) {
    const { width, height } = bodyFor(p);
    const x = fitBodyX(level, cx, bottom, width, height);
    if (x !== null) return { cx: x, pose: p };
  }
  return { cx, pose: "crouch" };
}

/**
 * Blocks Mega Arni smashes while he touches them (his body, a few pixels
 * wider): breakables, amber and crumbly rock. Never terrain.
 */
export function megaSmashTargets(level: Level, body: Rect): TileHit[] {
  const r = MEGA.smashReach;
  const hits = tilesInRect(level, { left: body.left - r, right: body.right + r, top: body.top - r, bottom: body.bottom + r });
  return hits.filter((t) => TILE_PROPS[t.kind].breakable || t.kind === "amber" || t.kind === "crumble");
}

/**
 * Arni against a boss while he's Mega: a stomp or a whip is the normal hit
 * (never more than one), and touching the boss doesn't hurt him.
 */
export function megaBossContact(result: ContactResult): ContactResult {
  return result === "hurt" ? "none" : result;
}
