/**
 * The logic behind the Arni dev panel (devPanel.ts): what it can do, and the
 * hidden gesture that opens it. These used to be query params (?level=,
 * ?dev=, ?preview=), which nobody could remember and an installed app can't
 * reach. The params still work; the panel is the easy way in.
 *
 * Open it: hold the game picture's top-left corner for 2.5s (touch or mouse),
 * or press ` (backtick) on a keyboard.
 */
import type { DevAction } from "./hub.js";

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// ── Opening gesture ────────────────────────────────────────────────

/** How long to hold the corner. Long enough that tapping the hearts or a sound switch never opens it. */
export const DEV_HOLD_MS = 2500;
/** How far (CSS px) the finger may drift while holding. */
export const DEV_HOLD_SLOP = 12;
/** The corner zone: this share of the picture's width, but never smaller than a fingertip. */
const CORNER_SHARE = 0.08;
const CORNER_MIN_PX = 48;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Is (x, y) in the top-left corner of the game picture (`canvas`: its on-screen box)? */
export function inDevCorner(x: number, y: number, canvas: Box): boolean {
  const size = Math.max(CORNER_MIN_PX, canvas.width * CORNER_SHARE);
  const dx = x - canvas.left;
  const dy = y - canvas.top;
  return dx >= 0 && dy >= 0 && dx <= size && dy <= size;
}

export interface Point {
  x: number;
  y: number;
}

export function movedTooFar(start: Point, now: Point): boolean {
  return Math.abs(now.x - start.x) > DEV_HOLD_SLOP || Math.abs(now.y - start.y) > DEV_HOLD_SLOP;
}

/** A bare backtick: not used by the game, and not part of a browser shortcut. */
export function isDevKey(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; repeat: boolean }): boolean {
  return e.key === "`" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat;
}

// ── Jump to a level ────────────────────────────────────────────────

/** Dev sandbox levels (LevelScene's devLevel). */
export const DEV_SANDBOXES = ["test", "nest", "powers", "tall", "keys", "special", "ice", "wind", "breath", "frost", "chase", "goats", "cutie", "water", "lagoon", "tides", "plantain", "skyrex", "stages", "mega", "skyMinions", "sky", "pound", "oldPeaks", "oldLagoon", "oldSky"] as const;
export type DevSandbox = (typeof DEV_SANDBOXES)[number];

/** Sandboxes for Arni 2 mechanics: their art only loads with the preview on. */
export const PREVIEW_SANDBOXES: readonly DevSandbox[] = ["powers", "tall", "keys", "special", "ice", "wind", "breath", "frost", "chase", "goats", "cutie", "water", "lagoon", "tides", "plantain", "skyrex", "stages", "mega", "skyMinions", "sky", "pound", "oldPeaks", "oldLagoon", "oldSky"];

export function isDevSandbox(s: string): s is DevSandbox {
  return (DEV_SANDBOXES as readonly string[]).indexOf(s) >= 0;
}

export type LevelJump = { levelIndex: number; devLevel?: undefined } | { levelIndex: -1; devLevel: DevSandbox };

/** "3" → level 3 (clamped to the `levelCount` in play); "ice" → that sandbox; anything else → null. */
export function parseLevelJump(param: string, levelCount: number): LevelJump | null {
  if (isDevSandbox(param)) return { levelIndex: -1, devLevel: param };
  if (!/^\d+$/.test(param)) return null;
  const n = Number(param) - 1;
  return { levelIndex: Math.min(Math.max(n, 0), levelCount - 1) };
}

/** Session storage: a jump the panel asked for, taken by the next boot. */
export const DEV_JUMP_KEY = "arni-dev-jump";

/**
 * The panel's "Beat Sky Rex (play the ending)": rides the queued jump with its
 * own name, which is not a level or a sandbox (parseLevelJump ignores it).
 */
export const DEV_ENDING_JUMP = "ending";

export function isEndingJump(param: string | null): boolean {
  return param === DEV_ENDING_JUMP;
}

/** The panel's "Play the concert": opens the Encore concert directly (preview only; its art only loads with it). */
export const DEV_CONCERT_JUMP = "concert";

export function isConcertJump(param: string | null): boolean {
  return param === DEV_CONCERT_JUMP;
}

export function queueLevelJump(session: KeyValue, param: string): void {
  try {
    session.setItem(DEV_JUMP_KEY, param);
  } catch {
    // Blocked storage: the jump just won't happen.
  }
}

/** The queued jump, once: taking it clears it. */
export function takeLevelJump(session: KeyValue): string | null {
  try {
    const v = session.getItem(DEV_JUMP_KEY);
    if (v !== null) session.removeItem(DEV_JUMP_KEY);
    return v;
  } catch {
    return null;
  }
}

// ── Preview save ───────────────────────────────────────────────────

/** Session storage: the hub shows every decoration and song (see decorations.showsAllDecor). */
export const DEV_DECOR_KEY = "arni-dev-decor";

export function setShowAllDecor(session: KeyValue, on: boolean): void {
  try {
    if (on) session.setItem(DEV_DECOR_KEY, "on");
    else session.removeItem(DEV_DECOR_KEY);
  } catch {
    // Blocked storage: nothing to switch.
  }
}

/** The save shortcuts (hub.applyDevAction), as the panel labels them. */
export const DEV_SAVE_ACTIONS: readonly { action: DevAction; label: string }[] = [
  { action: "beat10", label: "Beat levels 1–10" },
  { action: "keep", label: "Find Goat Keep" },
  { action: "nokeep", label: "Forget Goat Keep" },
  { action: "goatking", label: "Beat the Goat King" },
  { action: "brent", label: "Meet Brent" },
  { action: "nobrent", label: "Lose Brent" },
  { action: "concert", label: "Concert done (VIP pass)" },
  { action: "noconcert", label: "Concert not done" },
  { action: "intros", label: "Replay hub introductions" },
  { action: "goat", label: "Goat mode on" },
  { action: "nogoat", label: "Goat mode off" },
];

// ── Reloading ──────────────────────────────────────────────────────

const DEV_PARAMS = ["preview", "dev", "level"];

/** The query string without ?preview= / ?dev= / ?level=, so a reload can't undo what the panel just did. */
export function withoutDevParams(search: string): string {
  const kept = search
    .replace(/^\?/, "")
    .split("&")
    .filter((p) => p !== "" && DEV_PARAMS.indexOf(p.split("=")[0]) < 0);
  return kept.length ? "?" + kept.join("&") : "";
}
