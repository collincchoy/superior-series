/**
 * Goat Keep's goats (Arni 2 preview only): the pure rules the Enemies
 * system needs beyond their AI (enemyAi.ts) — which texture each pose
 * uses, who can be hurt, the Screamer's shockwave rings, and the fainting
 * goat's platform.
 */
import type { Rect } from "./combat.js";
import { TILE_SIZE as T } from "./constants.js";
import { AI, type AiMode, type MinionKind } from "./enemyAi.js";
import { isLagoonMinion, lagoonContactHurts, lagoonStomp } from "./lagoonMinions.js";
import { KEEP_ART, type KeepArtKey } from "./keepArt.js";
import { isSolidTile, rectHitsSolid } from "./level/collision.js";
import type { Level, Spawn } from "./level/parseLevel.js";
import type { TileKind } from "./level/legend.js";
import { TUNING } from "./tuning.js";

export const GOAT_KINDS = ["billyRam", "screamer", "fainter", "kid"] as const;
export type GoatKind = (typeof GOAT_KINDS)[number];

export function isGoat(kind: MinionKind): kind is GoatKind {
  return (GOAT_KINDS as readonly string[]).indexOf(kind) >= 0;
}

/** The Keep texture for a goat in this pose (null: not a goat). */
export function goatTexture(kind: MinionKind, mode: AiMode, airborne: boolean): KeepArtKey | null {
  const K = KEEP_ART;
  switch (kind) {
    case "billyRam":
      return mode === "paw" ? K.billyRamPaw : mode === "charge" || mode === "skid" ? K.billyRamCharge : mode === "stunned" ? K.billyRamStunned : K.billyRam;
    case "screamer":
      return mode === "scream" ? K.screamerScream : K.screamer;
    case "fainter":
      return mode === "fainted" ? K.fainterStiff : K.fainter;
    case "kid":
      return airborne ? K.kidHop : K.kid;
    default:
      return null;
  }
}

/** Shrugs off hits: a Billy Ram unless he's stunned, and the fainting goat always (hits only startle it). */
export function goatArmored(kind: MinionKind, mode: AiMode): boolean {
  if (kind === "billyRam") return mode !== "stunned";
  return kind === "fainter";
}

/** Does walking into it hurt? Not the fainting goat (a puzzle prop), nor a dazed ram. */
export function contactHurts(kind: MinionKind, mode: AiMode): boolean {
  if (isLagoonMinion(kind)) return lagoonContactHurts(kind, mode);
  if (kind === "fainter") return false;
  if (kind === "billyRam") return mode !== "stunned";
  return true;
}

/**
 * What landing on a minion's head does. Arni bounces off, as off any stomp. A
 * walking fainting goat is startled rather than hit: the bounce keeps him in
 * the air through its stiff beat, so he comes down on its fainted back (not
 * in the brambles it grazes on). Stiff or down, it's scenery and its back a platform.
 */
export function stompEffect(kind: MinionKind, mode: AiMode): { bounce: boolean; effect: "hit" | "startle" | "hurt" | "none" } {
  if (isLagoonMinion(kind)) return lagoonStomp(kind, mode);
  if (kind !== "fainter") return { bounce: true, effect: "hit" };
  return mode === "walk" ? { bounce: true, effect: "startle" } : { bounce: false, effect: "none" };
}

/** How hard a touch knocks Arni back (1 = a normal hit). A charging ram sends him flying. */
export function contactKnock(kind: MinionKind, mode: AiMode): number {
  return kind === "billyRam" && mode === "charge" ? 2.2 : 1;
}

// ── Screamer's shockwave ───────────────────────────────────────────

export const SCREAM = {
  /** Rings per scream, `ringGapMs` apart. */
  rings: 2,
  ringGapMs: 220,
  /** How fast a ring grows (px/s) and how far it reaches before it fades. */
  ringSpeed: 480,
  ringMaxRadius: 5 * T,
  /** A ring catches Arni while its front is within this of him (a frame's growth, with room to spare). */
  frontPx: 40,
} as const;

export interface Ring {
  x: number;
  y: number;
  radius: number;
  /** Not out yet: waiting this long behind the ring before it. */
  delayMs: number;
  pushed: boolean;
  done: boolean;
  /** How far it reaches (default: a Screamer's SCREAM.ringMaxRadius). */
  maxRadius?: number;
  /** How hard it shoves (1: a Screamer's). */
  power?: number;
  /** How fast it grows, px/s (default SCREAM.ringSpeed). */
  speed?: number;
}

/** The rings of one scream, from the goat's mouth at (x, y). A bigger goat's (the Goat King's) reach further, grow faster and shove harder. */
export function newRings(x: number, y: number, big?: { maxRadius: number; power: number; speed: number }): Ring[] {
  const out: Ring[] = [];
  for (let i = 0; i < SCREAM.rings; i++) {
    const r: Ring = { x, y, radius: 0, delayMs: i * SCREAM.ringGapMs, pushed: false, done: false };
    out.push(big ? { ...r, ...big } : r);
  }
  return out;
}

/** How far this ring reaches. */
export function ringReach(r: Ring): number {
  return r.maxRadius ?? SCREAM.ringMaxRadius;
}

export function stepRing(r: Ring, dtMs: number): Ring {
  if (r.done) return r;
  if (r.delayMs > 0) return { ...r, delayMs: Math.max(0, r.delayMs - dtMs) };
  const max = ringReach(r);
  const radius = r.radius + ((r.speed ?? SCREAM.ringSpeed) * dtMs) / 1000;
  return { ...r, radius: Math.min(radius, max), done: radius >= max };
}

/** Is the ring's front passing over this rect right now? */
export function ringTouches(r: Ring, rect: Rect): boolean {
  if (r.done || r.delayMs > 0 || r.radius <= 0) return false;
  const nx = Math.max(rect.left, Math.min(r.x, rect.right));
  const ny = Math.max(rect.top, Math.min(r.y, rect.bottom));
  const d = Math.hypot(nx - r.x, ny - r.y);
  return d <= r.radius && d >= r.radius - SCREAM.frontPx;
}

/** Which way this ring shoves Arni right now (-1 left, 1 right), or 0. Each ring shoves once. */
export function ringPush(r: Ring, arni: Rect): -1 | 0 | 1 {
  if (r.pushed || !ringTouches(r, arni)) return 0;
  const cx = (arni.left + arni.right) / 2;
  return cx >= r.x ? 1 : -1;
}

/** Is the straight line from (x0, y0) to (x1, y1) clear of solid tiles? Walls separate goats. */
export function lineOfSight(level: Level, x0: number, y0: number, x1: number, y1: number): boolean {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (T / 4));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    if (isSolidTile(level, Math.floor((x0 + (x1 - x0) * t) / T), Math.floor((y0 + (y1 - y0) * t) / T))) return false;
  }
  return true;
}

/** Walls block rings: can the ring's centre see (x, y) through open tiles? */
export function ringReaches(level: Level, r: Ring, x: number, y: number): boolean {
  return lineOfSight(level, r.x, r.y, x, y);
}

// ── Fainting goat ──────────────────────────────────────────────────

/**
 * Grazing: a fainting goat whose floor is brambles (`^`, the thorns tile)
 * stands there eating, facing the way it spawned, until startled; it never
 * wanders off. Bramble pens and tufts keep their goats exactly where the map puts them.
 */
export function grazesOn(floor: TileKind | null | undefined): boolean {
  return floor === "thorns";
}

/** The tile under the middle of these feet (bottom edge at feetY). */
export function floorUnder(level: Level, centerX: number, feetY: number): TileKind | null {
  return level.tiles[Math.floor((feetY + 1) / T)]?.[Math.floor(centerX / T)] ?? null;
}

/**
 * Getting onto a goat (reachability): a standing fainter's top is about this
 * high (its body: 64 × 0.86), less the stomp tolerance, above its floor.
 */
export const GOAT_CLIMB_PX = Math.round(64 * 0.86) - TUNING.stompTolerance;
/** Room Arni needs over a goat's floor to stand on its fainted back: the step plus his own height. */
export const GOAT_HEADROOM_PX = 56 + 78;

/** Arni landing this close, on (about) the goat's own floor, startles it. */
export function startledByLanding(dx: number, dy: number): boolean {
  return Math.abs(dx) <= 2.5 * T && Math.abs(dy) <= T / 2;
}

/** A ground pound this close, on (about) the goat's own floor, startles it. */
export function poundStartles(dx: number, dy: number): boolean {
  return Math.abs(dx) <= 4 * T && Math.abs(dy) <= T / 2;
}

/** About to get up: it twitches for the last moment. */
export function fainterWaking(msLeft: number): boolean {
  return msLeft > 0 && msLeft < AI.fainter.wakeWarnMs;
}

/**
 * A fainted goat lies on its side: its flat back (keep-fainter-stiff: y=30, x 18–80 of 96×64)
 * is the platform. Drawn bigger than standing (and a bit taller still) so the step is 56 px:
 * a charged jump from it clears one more tile than from the floor, even at `chargeFraction`
 * of a full charge (reachability counts on that much, not a perfect charge).
 */
export const FAINTED = {
  stepPx: 56,
  artScaleX: 1.4,
  artScaleY: 56 / 34,
  backWidthPx: 62 * 1.4,
  chargeFraction: 0.85,
} as const;

export type FaintPlacement = { kind: "none" } | { kind: "move"; cx: number; bottom: number } | { kind: "wait" };

/**
 * A goat topples where Arni stands: where does he go? Onto its back if there's headroom,
 * else out to the nearer side that's free of terrain, else nowhere yet (the platform
 * waits until he's stepped off it). He never ends up inside terrain.
 */
export function faintPlacement(level: Level, arni: Rect, goat: Rect): FaintPlacement {
  const overlap = arni.left < goat.right && arni.right > goat.left && arni.top < goat.bottom && arni.bottom > goat.top;
  if (!overlap) return { kind: "none" };
  const w = arni.right - arni.left;
  const h = arni.bottom - arni.top;
  const cx = (arni.left + arni.right) / 2;
  const free = (x: number, bottom: number) => !rectHitsSolid(level, x - w / 2, bottom - h, x + w / 2, bottom - 1);
  if (free(cx, goat.top)) return { kind: "move", cx, bottom: goat.top };
  const left = goat.left - w / 2 - 1;
  const right = goat.right + w / 2 + 1;
  const sides = Math.abs(cx - left) <= Math.abs(cx - right) ? [left, right] : [right, left];
  for (const x of sides) if (free(x, arni.bottom)) return { kind: "move", cx: x, bottom: arni.bottom };
  return { kind: "wait" };
}

/** The platform a fainted goat makes, where its feet were. */
export function faintedRect(centerX: number, feetY: number): Rect {
  const half = FAINTED.backWidthPx / 2;
  return { left: centerX - half, right: centerX + half, top: feetY - FAINTED.stepPx, bottom: feetY };
}

/** Does an obstacle (a stiff fainting goat) stand right in front of a ram facing `facing`? */
export function blockedByObstacle(ram: Rect, facing: 1 | -1, obstacles: Rect[]): boolean {
  const reach = 6;
  return obstacles.some((o) => {
    if (o.bottom <= ram.top || o.top >= ram.bottom) return false;
    // A frame's charge (at a low frame rate) of overlap still counts, so he can't skip through.
    const into = 20;
    return facing > 0 ? o.left >= ram.right - into && o.left <= ram.right + reach : o.right <= ram.left + into && o.right >= ram.left - reach;
  });
}

// ── Ice breath on goats ────────────────────────────────────────────

/** Does ice breath freeze it? Not an armoured ram (it clangs off) nor a fainting goat (it startles). */
export function breathFreezes(kind: MinionKind, mode: AiMode): boolean {
  return !goatArmored(kind, mode);
}

/** Damage when a frozen minion is shattered: everything it has, except a ram takes one normal hit. */
export function shatterDamage(kind: MinionKind, hp: number): number {
  return kind === "billyRam" ? Math.min(1, hp) : hp;
}

// ── Kid goats ──────────────────────────────────────────────────────

/**
 * Herds of kids: each run of side-by-side kids on a row is one herd, and each kid's
 * first hop waits a beat more than its left neighbour's, so the herd ripples. A long
 * herd squeezes the beat so the wave never wraps within one hop. Keyed "tx,ty".
 */
export function kidHerds(spawns: readonly Spawn[]): Record<string, { herd: number; phaseMs: number }> {
  const kids = spawns.filter((s) => s.kind === "kid").sort((a, b) => a.ty - b.ty || a.tx - b.tx);
  const out: Record<string, { herd: number; phaseMs: number }> = {};
  let herd = -1;
  let i = 0;
  while (i < kids.length) {
    let j = i;
    while (j + 1 < kids.length && kids[j + 1].ty === kids[i].ty && kids[j + 1].tx === kids[j].tx + 1) j++;
    herd++;
    const n = j - i + 1;
    const step = Math.min(AI.kid.waveStepMs, AI.kid.hopEveryMs / n);
    for (let k = i; k <= j; k++) out[`${kids[k].tx},${kids[k].ty}`] = { herd, phaseMs: (k - i) * step };
    i = j + 1;
  }
  return out;
}
