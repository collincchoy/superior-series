/**
 * Goats baa (Arni 2 preview only). Each goat in Goat Keep baas on its own
 * every few seconds while Arni is near enough to hear it, in its own voice
 * (a deep ram, a high kid), with a word over its head; one goat at a time, so
 * a herd is a chorus rather than a din. And Avalanche Pass's secret cave
 * echoes with bleats from afar, to lure Arni up the climb.
 * Pure: the Enemies system and the ExitGate cave play the sounds.
 */
import { TILE_SIZE as T } from "./constants.js";
import type { GoatKind } from "./goats.js";

export const BAA = {
  /** Between one goat's baas (ms): a random wait in this range. */
  minGapMs: 2600,
  maxGapMs: 6500,
  /** Between any two goats' baas (ms). */
  globalGapMs: 550,
  /** A goat is heard this far from Arni (px), across or up. */
  hearPx: 11 * T,
} as const;

/** How fast each goat's baa plays (lower is deeper). */
export const BAA_RATE: Record<GoatKind, number> = { billyRam: 0.7, fainter: 0.9, screamer: 1.05, kid: 1.45 };

const WORDS: Record<GoatKind, readonly string[]> = {
  billyRam: ["BAAH!", "BAAAH!", "MEHH!"],
  fainter: ["Baa?", "Meh…", "Baaa~"],
  screamer: ["BAAA!", "Mehhh!", "Baa-aah!"],
  kid: ["baa!", "meh!", "baa baa!"],
};

/** The next wait (ms) before a goat baas again; `r` is a random number in [0, 1). */
export function nextBaaMs(r: number): number {
  return Math.round(BAA.minGapMs + r * (BAA.maxGapMs - BAA.minGapMs));
}

/** The word over a goat's head when it baas; `r` is a random number in [0, 1). */
export function baaWord(kind: GoatKind, r: number): string {
  const w = WORDS[kind];
  return w[Math.min(w.length - 1, Math.floor(r * w.length))];
}

/** Is a goat this far from Arni (px) near enough to hear? */
export function canHearBaa(dx: number, dy: number): boolean {
  return Math.abs(dx) <= BAA.hearPx && Math.abs(dy) <= BAA.hearPx;
}

/**
 * One goat's baa clock, one frame. `ms` counts down; when it runs out the goat
 * baas if Arni can hear it and no other goat just baaed (`othersQuiet`),
 * otherwise it waits at 0 and tries again next frame. After a baa the caller
 * sets a new wait (nextBaaMs).
 */
export function stepBaa(ms: number, dtMs: number, hear: boolean, othersQuiet: boolean): { ms: number; baa: boolean } {
  const left = Math.max(0, ms - dtMs);
  if (left > 0) return { ms: left, baa: false };
  return { ms: 0, baa: hear && othersQuiet };
}

// ── The secret cave's echo ─────────────────────────────────────────

export const CAVE_ECHO = {
  /** The cave bleats this often (ms) while Arni can hear it. */
  everyMs: 3800,
  /** …from this far away (px): from the nest below and well before it. */
  hearPx: 32 * T,
  /** Its echo plays slower (a far-off, hollow baa). */
  rate: 0.8,
} as const;

/** The cave's echo clock, one frame. `dx`: Arni's distance from the cave (px). */
export function stepCaveEcho(ms: number, dtMs: number, dx: number): { ms: number; echo: boolean } {
  if (Math.abs(dx) > CAVE_ECHO.hearPx) return { ms, echo: false };
  const next = ms + dtMs;
  return next >= CAVE_ECHO.everyMs ? { ms: next - CAVE_ECHO.everyMs, echo: true } : { ms: next, echo: false };
}
