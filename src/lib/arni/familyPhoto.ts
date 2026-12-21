/**
 * The end of the credits: the pixel family walks in, lines up, and leans in
 * for a hug; the little helper pushes a gold frame round them, and square by
 * square they turn from pixels into a smooth photograph. The photo is then a
 * collectable: it stands on an easel in the World Hub (decorations.ts,
 * "familyPhoto") and WHIP opens it big (PhotoScene). Pure: the scenes draw it.
 */
import { VIEW_WIDTH } from "./constants.js";
import { LOWER_TY } from "./hubFloors.js";
import type { SaveData } from "./save.js";

export type FamilyMember = "dad" | "mom" | "madi" | "makayla" | "ella";

interface Place {
  who: FamilyMember;
  /** Offset from the middle of the screen when lined up, and in the hug (px). */
  line: number;
  hug: number;
  /** Where the feet are, down the screen. The back row stands further up. */
  y: number;
  from: "left" | "right";
}

/** Back row first (the drawing order). */
export const FAMILY: readonly Place[] = [
  { who: "dad", line: -270, hug: -115, y: 462, from: "left" },
  { who: "mom", line: 15, hug: 15, y: 473, from: "right" },
  { who: "ella", line: 285, hug: 122, y: 543, from: "right" },
  { who: "madi", line: -140, hug: -102, y: 549, from: "left" },
  { who: "makayla", line: 25, hug: 14, y: 573, from: "right" },
];

/** When each beat happens (ms from the finale's start). */
export const FINALE = {
  /** They've walked in and lined up. */
  linedUpMs: 2800,
  /** They start leaning in; the hug is complete. */
  leanMs: 4600,
  hugMs: 5700,
  /** The frame rolls in; it's round them. */
  frameMs: 6300,
  framedMs: 8300,
  /** The pixels turn into the photo. */
  developMs: 9000,
  developedMs: 11200,
  /** The caption: what you've won. */
  captionMs: 11600,
  doneMs: 16500,
} as const;

/** Middle of the frame, down the screen. */
export const FRAME_Y = 335;

const CX = VIEW_WIDTH / 2;
const OFF = 170;
const share = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (t - from) / (to - from)));
const ease = (p: number) => p * p * (3 - 2 * p);

/** Where one of them is, `tMs` into the finale. */
export function finalePose(m: Place, tMs: number): { x: number; y: number; frame: string } {
  const spot = CX + m.line;
  const start = m.from === "left" ? -OFF : VIEW_WIDTH + OFF;
  const walk = share(tMs, 0, FINALE.linedUpMs);
  const lean = ease(share(tMs, FINALE.leanMs, FINALE.hugMs));
  const x = walk < 1 ? start + (spot - start) * walk : spot + (m.hug - m.line) * lean;
  // One happy hop each once they're in line, and a little squeeze in the hug.
  const hop = share(tMs, FINALE.linedUpMs + 300, FINALE.linedUpMs + 800);
  const y = m.y - Math.sin(hop * Math.PI) * 26 - (lean === 1 && tMs < FINALE.frameMs ? Math.abs(Math.sin((tMs - FINALE.hugMs) / 190)) * 5 : 0);
  const pose = walk < 1 ? `walk-${(Math.floor(tMs / 180) % 2) + 1}` : lean > 0.5 ? "hug" : "stand";
  return { x, y, frame: `family-${m.who}-${pose}` };
}

/** The frame's middle, and the helper pushing it (then walking off, job done). */
export function finaleFrame(tMs: number): { x: number; helperX: number; pushing: boolean } {
  const start = VIEW_WIDTH + 480;
  const x = start + (CX - start) * ease(share(tMs, FINALE.frameMs, FINALE.framedMs));
  const away = share(tMs, FINALE.framedMs + 300, FINALE.framedMs + 2000);
  return { x, helperX: x + 424 + away * 400, pushing: away === 0 };
}

// ── Pixels to photo ─────────────────────────────────────────────────

/** The photo appears in this many squares. */
export const PHOTO_TILES = { cols: 16, rows: 12 } as const;

/** How far square `i` (row by row) has turned into the photo: the middle ones first. */
export function tileAlpha(i: number, tMs: number): number {
  const { cols, rows } = PHOTO_TILES;
  const dx = ((i % cols) + 0.5) / cols - 0.5;
  const dy = (Math.floor(i / cols) + 0.5) / rows - 0.5;
  const far = Math.sqrt(dx * dx + dy * dy) / Math.SQRT1_2;
  const fade = 260;
  const starts = FINALE.developMs + far * (FINALE.developedMs - FINALE.developMs - fade);
  return share(tMs, starts, starts + fade);
}

export function finaleDone(tMs: number): boolean {
  return tMs >= FINALE.doneMs;
}

// ── The collectable ─────────────────────────────────────────────────

/** The photo has developed: it's the player's, and stands in the World Hub. The same save back if they had it. */
export function awardFamilyPhoto(s: SaveData): SaveData {
  return s.familyPhoto ? s : { ...s, familyPhoto: true };
}

/** The tile Arni stands on to look at the photo (and comes back to after): below its easel. */
export const PHOTO_SPOT = { tx: 7, ty: LOWER_TY } as const;

/** Just right of the easel: where Arni stands at the end of the credits, so the new photo is in full view. */
export const PHOTO_BESIDE_SPOT = { tx: 8, ty: LOWER_TY } as const;
