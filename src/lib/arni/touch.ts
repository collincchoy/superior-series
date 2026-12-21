/**
 * On-screen touch controls: layout + "which buttons are pressed" from the
 * current finger positions. Pure (positions are in game coordinates,
 * 1280×720); the HUD draws the buttons and feeds pointer positions in.
 *
 * Each frame we look at where every finger is *now* (not where it first
 * touched), so a thumb sliding from ◀ to ▶ switches direction naturally.
 *
 * Two styles for the left thumb (a pause-menu switch, see touchSettings.ts):
 * - "pad" (the default with the Arni 2 preview on; off, it's always "buttons"): one move pad. The thumb lands anywhere on the left and
 *   pushes (the pad floats to it, but stays leashed to its corner); the angle picks left / right / down, and the diagonals press both,
 *   so slide (running + down) and a super jump with a heading (crawl-charge +
 *   JUMP) are one thumb roll instead of two buttons under one thumb. In the water, pushing up swims up like JUMP.
 * - "buttons": the original ◀ ▶ ▼ buttons.
 */
import { VIEW_HEIGHT } from "./constants.js";
import { emptyInput, type Action, type PlayerInput } from "./input.js";
import type { PlayerState } from "./player.js";

export interface TouchButton {
  id: Extract<Action, "left" | "right" | "down" | "jump" | "attack" | "special">;
  label: string;
  x: number;
  y: number;
  /** Drawn radius. */
  r: number;
  /** Touch radius — a little bigger than the art, for small, imprecise thumbs. */
  hitR: number;
}

const FORGIVE = 12;
const button = (id: TouchButton["id"], label: string, x: number, y: number, r: number): TouchButton => ({
  id,
  label,
  x,
  y,
  r,
  hitR: r + FORGIVE,
});

export const TOUCH_BUTTONS: readonly TouchButton[] = [
  // Left thumb: move + crouch
  button("left", "◀", 115, 610, 80),
  button("right", "▶", 305, 610, 80),
  button("down", "▼", 210, 455, 58),
  // Right thumb: jump (biggest), whip, SPECIAL (labelled for the current power)
  button("jump", "JUMP", 1165, 595, 92),
  button("attack", "WHIP", 975, 630, 66),
  button("special", "SPECIAL", 1010, 450, 56),
];

export function touchButtonAt(x: number, y: number, buttons: readonly TouchButton[] = TOUCH_BUTTONS): TouchButton | null {
  for (const b of buttons) {
    if (Math.hypot(x - b.x, y - b.y) <= b.hitR) return b;
  }
  return null;
}

export function inputFromTouches(
  points: readonly { x: number; y: number }[],
  /** specialEnabled: a SPECIAL power is active (otherwise the button is hidden and inert). */
  opts: { specialEnabled?: boolean } = {},
): PlayerInput {
  const input = emptyInput();
  for (const p of points) {
    const b = touchButtonAt(p.x, p.y);
    if (!b) continue;
    if (b.id === "special" && !opts.specialEnabled) continue;
    input[b.id] = true;
  }
  return input;
}

/** Combine keyboard and touch: an action is on if either says so. */
export function mergeInputs(a: PlayerInput, b: PlayerInput): PlayerInput {
  const out = emptyInput();
  for (const k of Object.keys(out) as Action[]) out[k] = a[k] || b[k];
  return out;
}

// ── Move pad ────────────────────────────────────────────────────

export type TouchStyle = "pad" | "buttons";

/** One finger: where it is now, and where it first touched down. */
export interface TouchPoint {
  id: number;
  x: number;
  y: number;
  downX: number;
  downY: number;
}

export type PadDir = "none" | "left" | "right" | "down" | "downLeft" | "downRight" | "up" | "upLeft" | "upRight";

/**
 * The pad while a thumb holds it: which finger (its pointer slot, and where that touch landed),
 * the centre it pushes from, and its current direction.
 */
export interface PadState {
  pointerId: number;
  /** Where this touch landed. Phaser reuses pointer slots, so a new touch in the same slot shows up as a new down point. */
  downX: number;
  downY: number;
  ax: number;
  ay: number;
  dir: PadDir;
}

export const PAD = {
  /** Where the pad is drawn while no thumb holds it. */
  restX: 200,
  restY: 560,
  /** Drawn radius of the base, and of the knob under the thumb. */
  r: 105,
  knobR: 46,
  /** Push this far from the centre to start moving… */
  deadIn: 22,
  /** …and come back this close to stop (a little stickier, so a resting thumb doesn't stutter). */
  deadOut: 14,
  /** Dragged further than this, the centre follows the thumb, so turning back is a short push. */
  follow: 90,
  /**
   * The leash: the centre floats (to where the thumb lands, and after a long drag) but only inside
   * this home area around the rest spot, so lifting and replanting can't walk the pad over Arni.
   * Left keeps the drawn pad on screen; right and top are about a pad-width from rest. The bottom is
   * the screen's edge: a thumb resting low sinks the pad partly off screen rather than landing pushed
   * ↓ (a fresh ↓ in the air is a ground pound).
   */
  homeMinX: 105,
  homeMaxX: 310,
  homeMinY: 450,
  homeMaxY: VIEW_HEIGHT,
  /** A finger that lands in this area takes the pad (left of the action buttons, below the hearts). */
  zoneMaxX: 560,
  zoneMinY: 170,
  /** How many degrees a held direction keeps past its edge before the next one takes over. */
  stickyDeg: 10,
} as const;

/**
 * Direction arcs, in degrees from pointing right, with screen y down (90 = straight down).
 * The diagonals are as wide as straight down, so a slide is as easy to hit as a crouch.
 * The arc straight up does nothing: on land the pad never jumps (JUMP is its own button).
 */
type PadArc = { dir: Exclude<PadDir, "none">; from: number; to: number };
const ARCS: readonly PadArc[] = [
  { dir: "right", from: -75, to: 22.5 },
  { dir: "downRight", from: 22.5, to: 67.5 },
  { dir: "down", from: 67.5, to: 112.5 },
  { dir: "downLeft", from: 112.5, to: 157.5 },
  { dir: "left", from: 157.5, to: 255 },
];

/** In the water: the same, with up and its diagonals cut out of the top. */
const SWIM_ARCS: readonly PadArc[] = [
  { dir: "right", from: -27.5, to: 22.5 },
  { dir: "downRight", from: 22.5, to: 67.5 },
  { dir: "down", from: 67.5, to: 112.5 },
  { dir: "downLeft", from: 112.5, to: 157.5 },
  { dir: "left", from: 157.5, to: 207.5 },
  { dir: "upLeft", from: 207.5, to: 247.5 },
  { dir: "up", from: 247.5, to: 292.5 },
  { dir: "upRight", from: 292.5, to: 332.5 },
];

/**
 * Whether the pad's up works now: while Arni swims, and (when up is already held) until the hop out of
 * the water stops rising, as letting go sooner would cut the hop short. Never on land.
 */
export function padSwimsUp(p: Pick<PlayerState, "swimming" | "rising">, upHeld: boolean): boolean {
  return p.swimming || (upHeld && p.rising);
}

const mod360 = (a: number) => ((a % 360) + 360) % 360;
const inArc = (deg: number, from: number, to: number) => mod360(deg - from) < mod360(to - from);

/** The direction for a push of `dist` px at `deg`, given the direction held last frame (for stickiness). */
export function padDirection(deg: number, dist: number, prev: PadDir, swimUp = false): PadDir {
  const arcs = swimUp ? SWIM_ARCS : ARCS;
  if (dist < (prev === "none" ? PAD.deadIn : PAD.deadOut)) return "none";
  if (prev !== "none") {
    const held = arcs.find((a) => a.dir === prev);
    if (held && inArc(deg, held.from - PAD.stickyDeg, held.to + PAD.stickyDeg)) return prev;
  }
  return arcs.find((a) => inArc(deg, a.from, a.to))?.dir ?? "none";
}

export function padInput(dir: PadDir): PlayerInput {
  const input = emptyInput();
  input.left = dir === "left" || dir === "downLeft" || dir === "upLeft";
  input.right = dir === "right" || dir === "downRight" || dir === "upRight";
  input.up = dir === "up" || dir === "upLeft" || dir === "upRight";
  input.down = dir === "down" || dir === "downLeft" || dir === "downRight";
  return input;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const leash = (pad: PadState) => {
  pad.ax = clamp(pad.ax, PAD.homeMinX, PAD.homeMaxX);
  pad.ay = clamp(pad.ay, PAD.homeMinY, PAD.homeMaxY);
};

const inPadZone = (p: TouchPoint) => p.downX <= PAD.zoneMaxX && p.downY >= PAD.zoneMinY;

/** Advance the pad one frame from the fingers on screen: keep its finger, or take a new one that landed in its zone. `swimUp`: see padSwimsUp. */
export function stepPad(prev: PadState | null, points: readonly TouchPoint[], swimUp = false): PadState | null {
  const held = prev ? points.find((p) => p.id === prev.pointerId && p.downX === prev.downX && p.downY === prev.downY) : undefined;
  const f = held ?? points.find(inPadZone);
  if (!f) return null;
  // A fresh touch pushes from where it landed. A finger that was already resting there when the
  // pad's thumb lifted takes over from where it is now, so its drift since landing isn't a push.
  const takeover = !!prev && !held;
  const pad: PadState =
    held && prev
      ? { ...prev }
      : { pointerId: f.id, downX: f.downX, downY: f.downY, ax: takeover ? f.x : f.downX, ay: takeover ? f.y : f.downY, dir: "none" };
  leash(pad);
  let dx = f.x - pad.ax;
  let dy = f.y - pad.ay;
  let dist = Math.hypot(dx, dy);
  if (dist > PAD.follow) {
    const k = (dist - PAD.follow) / dist;
    pad.ax += dx * k;
    pad.ay += dy * k;
    leash(pad);
    dx = f.x - pad.ax;
    dy = f.y - pad.ay;
    dist = Math.hypot(dx, dy);
  }
  pad.dir = padDirection((Math.atan2(dy, dx) * 180) / Math.PI, dist, pad.dir, swimUp);
  return pad;
}

const PAD_BUTTON_IDS: readonly TouchButton["id"][] = ["jump", "attack", "special"];

/** The buttons shown beside the pad (the right thumb's: JUMP, WHIP, SPECIAL). */
export function padButtons(): readonly TouchButton[] {
  return TOUCH_BUTTONS.filter((b) => PAD_BUTTON_IDS.indexOf(b.id) >= 0);
}

/** Whether a button is drawn in this style: all of them with buttons, only those beside the pad (the ones touchFrame reads) with the pad. */
export function buttonShownInStyle(id: TouchButton["id"], style: TouchStyle): boolean {
  return style === "buttons" || PAD_BUTTON_IDS.indexOf(id) >= 0;
}

/** One frame of touch input, in either style. Pass back the returned `pad` next frame. */
export function touchFrame(
  style: TouchStyle,
  points: readonly TouchPoint[],
  prevPad: PadState | null,
  /** swimUp: pushing the pad up swims up (padSwimsUp). */
  opts: { specialEnabled?: boolean; swimUp?: boolean } = {},
): { input: PlayerInput; pad: PadState | null } {
  if (style === "buttons") return { input: inputFromTouches(points, opts), pad: null };
  const pad = stepPad(prevPad, points, opts.swimUp);
  const input = padInput(pad?.dir ?? "none");
  const buttons = padButtons();
  for (const p of points) {
    if (pad && p.id === pad.pointerId) continue;
    const b = touchButtonAt(p.x, p.y, buttons);
    if (!b || (b.id === "special" && !opts.specialEnabled)) continue;
    input[b.id] = true;
  }
  return { input, pad };
}
