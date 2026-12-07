/**
 * Goat Keep's goats (Arni 2 preview only): the pure rules the Enemies
 * system needs beyond their AI (enemyAi.ts) — which texture each pose
 * uses, who can be hurt, the Screamer's shockwave rings, and the fainting
 * goat's platform.
 */
import type { Rect } from "./combat.js";
import { TILE_SIZE as T } from "./constants.js";
import { AI, type AiMode, type MinionKind } from "./enemyAi.js";
import { KEEP_ART, type KeepArtKey } from "./keepArt.js";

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
  if (kind === "fainter") return false;
  if (kind === "billyRam") return mode !== "stunned";
  return true;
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
}

/** The rings of one scream, from the goat's mouth at (x, y). */
export function newRings(x: number, y: number): Ring[] {
  const out: Ring[] = [];
  for (let i = 0; i < SCREAM.rings; i++) out.push({ x, y, radius: 0, delayMs: i * SCREAM.ringGapMs, pushed: false, done: false });
  return out;
}

export function stepRing(r: Ring, dtMs: number): Ring {
  if (r.done) return r;
  if (r.delayMs > 0) return { ...r, delayMs: Math.max(0, r.delayMs - dtMs) };
  const radius = r.radius + (SCREAM.ringSpeed * dtMs) / 1000;
  return { ...r, radius: Math.min(radius, SCREAM.ringMaxRadius), done: radius >= SCREAM.ringMaxRadius };
}

/** Which way this ring shoves Arni right now (-1 left, 1 right), or 0. Each ring shoves once. */
export function ringPush(r: Ring, arni: Rect): -1 | 0 | 1 {
  if (r.done || r.pushed || r.delayMs > 0 || r.radius <= 0) return 0;
  const nx = Math.max(arni.left, Math.min(r.x, arni.right));
  const ny = Math.max(arni.top, Math.min(r.y, arni.bottom));
  const d = Math.hypot(nx - r.x, ny - r.y);
  if (d > r.radius || d < r.radius - SCREAM.frontPx) return 0;
  const cx = (arni.left + arni.right) / 2;
  return cx >= r.x ? 1 : -1;
}

// ── Fainting goat ──────────────────────────────────────────────────

/** Arni landing this close, on (about) the goat's own floor, startles it. */
export function startledByLanding(dx: number, dy: number): boolean {
  return Math.abs(dx) <= 2.5 * T && Math.abs(dy) <= T / 2;
}

/** About to get up: it twitches for the last moment. */
export function fainterWaking(msLeft: number): boolean {
  return msLeft > 0 && msLeft < AI.fainter.wakeWarnMs;
}

/**
 * A fainted goat lies on its side: its flat back (keep-fainter-stiff: y=30, x 18–80 of 96×64)
 * is the platform. Drawn a bit bigger than standing so the step is ¾ of a tile: high enough
 * that a charged jump from it clears one more tile than from the floor.
 */
export const FAINTED = {
  stepPx: 48,
  artScale: 48 / 34,
  backWidthPx: 62 * (48 / 34),
} as const;

/** The platform a fainted goat makes, where its feet were. */
export function faintedRect(centerX: number, feetY: number): Rect {
  const half = FAINTED.backWidthPx / 2;
  return { left: centerX - half, right: centerX + half, top: feetY - FAINTED.stepPx, bottom: feetY };
}

// ── Kid goats ──────────────────────────────────────────────────────

/** A kid's first-hop delay from its column: neighbours hop one after another, like a wave. */
export function kidHopPhase(tx: number): number {
  return (tx * AI.kid.waveStepMs) % AI.kid.hopEveryMs;
}
