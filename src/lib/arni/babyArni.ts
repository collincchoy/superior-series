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
import { rectHitsSolid } from "./level/collision.js";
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

/**
 * Where to put a Baby Arni who is about to become normal Arni, so the big
 * standing body (`width` × `height`, feet at `bottom`) overlaps nothing:
 * where he is if it fits, else the nearest spot on the same ground, looking
 * outward both ways (the nearer side wins; the left on a tie). Null when
 * there's no room within BABY.pushOutMaxPx.
 */
export function pushOutOfTight(
  level: Level,
  cx: number,
  bottom: number,
  width: number = bodyFor("stand").width,
  height: number = bodyFor("stand").height,
): { cx: number; bottom: number } | null {
  const hw = width / 2;
  const fits = (x: number) => x - hw >= 0 && x + hw <= level.width * TILE_SIZE && !rectHitsSolid(level, x - hw, bottom - height, x + hw, bottom - 1);
  if (fits(cx)) return { cx, bottom };
  const STEP = 2;
  for (let d = STEP; d <= BABY.pushOutMaxPx; d += STEP) {
    if (fits(cx - d)) return { cx: cx - d, bottom };
    if (fits(cx + d)) return { cx: cx + d, bottom };
  }
  return null;
}
