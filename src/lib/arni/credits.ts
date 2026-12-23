/**
 * The credits after the ending (ending.ts): the words scroll up the middle
 * while pixel people, bosses and minions act along the sides, each beside its
 * own line. Everything here is pure: `creditsPlan` says who does what,
 * `actorPose` where they are at a moment, and scenes/EndingScene.ts only draws
 * them. When the last line has left the screen, the family finale plays
 * (familyPhoto.ts).
 *
 * An actor's clock starts when its row's top edge comes onto the screen
 * (`rowAgeMs`), and its position is relative to that row, so it scrolls with it.
 */
import { BABIES, GOLDEN_BABY } from "./babies.js";
import { babyKey } from "./babyAssets.js";
import { FINAL_BOSS, type BossId } from "./bossDef.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "./constants.js";
import { FAMILY_ART } from "./familyArt.js";
import { KEEP_ART } from "./keepArt.js";
import { LAGOON_ART } from "./lagoonArt.js";
import { hatchedBabies } from "./nest.js";
import { PEAKS_ART } from "./peaksArt.js";
import { PLANTAIN_ART } from "./plantainArt.js";
import type { SaveData } from "./save.js";
import { SKY_MINION_ART } from "./skyMinionArt.js";
import { SKY_REX_ART } from "./skyRexArt.js";

// ── The words ───────────────────────────────────────────────────────

/** Who made it. */
export const CREDITS_MADE_BY = "Collin";

/** The girls who gave ideas and tested the game, in the order they roll. Each acts out a scene beside her name. */
export const CREDITS_TESTERS = ["Makayla Maas", "Ella Maas", "Madi Maas"] as const;
type Tester = (typeof CREDITS_TESTERS)[number];

// ── Actors ──────────────────────────────────────────────────────────

/** How an actor arrives: each has its own path (actorPose). */
export type EnterStyle = "walk" | "stomp" | "slide" | "swing" | "swoop" | "charge" | "rise" | "pop";
export type Side = "left" | "right";

export interface ActorAct {
  /** From when (ms on the row's clock). The last one begun is playing. */
  atMs: number;
  /** Texture keys, shown in turn, `ms` each. */
  frames: readonly string[];
  ms: number;
}

export interface CreditsActor {
  /** Where the feet rest: across the screen, and down from the row's top (px). */
  x: number;
  y: number;
  scale?: number;
  flipX?: boolean;
  enter: { style: EnterStyle; from: Side; atMs: number; ms: number };
  acts: readonly ActorAct[];
  /** Little jumps once it's there. */
  hop?: { atMs: number; untilMs: number; height: number; ms: number };
  exit?: { atMs: number; ms: number; to: Side };
}

export type CreditsEntry =
  | { kind: "title"; text: string }
  /** A title the helper paints in (paintedShare). */
  | { kind: "painted"; text: string }
  | { kind: "heading"; text: string; actors?: readonly CreditsActor[] }
  | { kind: "line"; text: string }
  /** A big name with a scene beside it. */
  | { kind: "star"; text: string; actors: readonly CreditsActor[] }
  /** A boss making an entrance; its name goes on the other side. */
  | { kind: "boss"; boss: BossId; textX: number; actors: readonly CreditsActor[] }
  /** Nothing but a chase across the screen. */
  | { kind: "chase"; actors: readonly CreditsActor[] }
  /** A row where the babies parade across. */
  | { kind: "parade" }
  | { kind: "gap"; px: number };

/** Row heights (px); a gap has its own. */
const ENTRY_HEIGHT: Record<Exclude<CreditsEntry["kind"], "gap">, number> = { title: 100, painted: 160, heading: 66, line: 50, star: 330, boss: 250, chase: 170, parade: 220 };
/** A heading with someone holding it up needs room below. */
const LIFTED_HEIGHT = 110;

/** The helper is little: this much of its art's size, everywhere in the credits. */
export const HELPER_SCALE = 0.35;

const F = FAMILY_ART;
/** Off screen by this much (px): the widest actor's half. */
const OFF = 170;
const still = (frame: string, atMs = 0): ActorAct => ({ atMs, frames: [frame], ms: 1000 });
const loop = (atMs: number, ms: number, ...frames: string[]): ActorAct => ({ atMs, frames, ms });

/** Something small that pops up beside a scene (a star, a note) and bobs. */
const sparkle = (texture: string, x: number, y: number, atMs: number): CreditsActor => ({
  x,
  y,
  enter: { style: "pop", from: "left", atMs, ms: 300 },
  acts: [still(texture)],
  hop: { atMs: atMs + 300, untilMs: 1e9, height: 10, ms: 700 },
});

const TESTER_SCENES: Record<Tester, readonly CreditsActor[]> = {
  // Makayla strides in, the claws snap out, and she swipes; a Bunchling who wandered in thinks better of it.
  "Makayla Maas": [
    {
      x: 260,
      y: 310,
      enter: { style: "walk", from: "left", atMs: 900, ms: 1900 },
      acts: [loop(0, 170, F.makaylaWalk1, F.makaylaWalk2), still(F.makaylaStand, 2800), still(F.makaylaClaws1, 3400), loop(4300, 260, F.makaylaClaws2, F.makaylaClaws1), still(F.makaylaClaws1, 6400)],
      hop: { atMs: 3400, untilMs: 3700, height: 26, ms: 300 },
    },
    {
      x: 1010,
      y: 310,
      scale: 1.5,
      enter: { style: "walk", from: "right", atMs: 1200, ms: 1900 },
      acts: [still("banana-bunchling")],
      hop: { atMs: 3500, untilMs: 4100, height: 40, ms: 300 },
      exit: { atMs: 4200, ms: 700, to: "right" },
    },
  ],
  // Brent is singing. Ella comes in, sees him, goes shy, then stars in her eyes.
  "Ella Maas": [
    { x: 890, y: 310, enter: { style: "rise", from: "right", atMs: 400, ms: 900 }, acts: [loop(0, 420, F.brentIdle, F.brentSing), still(F.brentIdle, 5200)] },
    {
      x: 1090,
      y: 310,
      enter: { style: "walk", from: "right", atMs: 1700, ms: 1700 },
      acts: [loop(0, 170, F.ellaWalk1, F.ellaWalk2), still(F.ellaStand, 3400), still(F.ellaShy, 3800), still(F.ellaStar, 5200)],
      hop: { atMs: 5300, untilMs: 1e9, height: 14, ms: 420 },
    },
    sparkle(F.note, 990, 110, 2200),
    sparkle(F.star, 1180, 90, 5400),
    sparkle(F.star, 1005, 60, 5700),
    { x: 280, y: 310, scale: 1.4, enter: { style: "rise", from: "left", atMs: 1500, ms: 700 }, acts: [loop(0, 420, LAGOON_ART.puffnana, LAGOON_ART.puffnanaPuffed)], hop: { atMs: 2300, untilMs: 1e9, height: 18, ms: 420 } },
  ],
  // Madi in her goat-head hat, cheering; the real goats hop in to see the big new goat.
  "Madi Maas": [
    {
      x: 260,
      y: 310,
      enter: { style: "walk", from: "left", atMs: 900, ms: 1900 },
      acts: [loop(0, 170, F.madiGoatWalk1, F.madiGoatWalk2), loop(2800, 360, F.madiGoat1, F.madiGoat2)],
      hop: { atMs: 2900, untilMs: 1e9, height: 24, ms: 360 },
    },
    { x: 960, y: 310, scale: 2, enter: { style: "stomp", from: "right", atMs: 2000, ms: 1700 }, acts: [loop(0, 220, KEEP_ART.cutie, KEEP_ART.cutieWalk), still(KEEP_ART.cutie, 3700)], hop: { atMs: 4000, untilMs: 1e9, height: 20, ms: 360 } },
    { x: 1070, y: 310, scale: 2, enter: { style: "stomp", from: "right", atMs: 2400, ms: 1700 }, acts: [loop(0, 220, KEEP_ART.kid, KEEP_ART.kidHop), still(KEEP_ART.kid, 4100)], hop: { atMs: 4300, untilMs: 1e9, height: 20, ms: 380 } },
  ],
};

/** The bosses take turns by side, each with an entrance of its own. */
const BOSS_ENTRANCES: Record<BossId, { style: EnterStyle; frames: readonly ActorAct[]; scale: number; y: number }> = {
  rex: { style: "stomp", frames: [still("rex")], scale: 1.3, y: 235 },
  bananaSplit: { style: "slide", frames: [still(PEAKS_ART.bananaSplit)], scale: 1, y: 235 },
  plantain: { style: "swing", frames: [still(PLANTAIN_ART.idle)], scale: 1.3, y: 235 },
  skyRex: { style: "swoop", frames: [still(SKY_REX_ART.dash), still(SKY_REX_ART.idle, 3200)], scale: 1.3, y: 235 },
  goatKing: { style: "charge", frames: [still(KEEP_ART.goatKingCharge), still(KEEP_ART.goatKing, 2600)], scale: 1.1, y: 235 },
};

function bossRow(boss: BossId, i: number): CreditsEntry {
  const from: Side = i % 2 === 0 ? "left" : "right";
  const e = BOSS_ENTRANCES[boss];
  const enter = { style: e.style, from, atMs: boss === "goatKing" ? 1700 : 1000, ms: boss === "goatKing" ? 900 : 2200 };
  // Their art faces left: one coming from the left turns to face the middle.
  return { kind: "boss", boss, textX: from === "left" ? 760 : 520, actors: [{ x: from === "left" ? 330 : 950, y: e.y, scale: e.scale, flipX: from === "left", enter, acts: e.frames }] };
}

/** Run right across the screen, `delay` behind the leader. */
const runner = (frames: readonly string[], from: Side, delay: number, o: { y?: number; scale?: number; hop?: number; flipX?: boolean } = {}): CreditsActor => ({
  x: from === "left" ? VIEW_WIDTH + OFF : -OFF,
  y: o.y ?? 160,
  scale: o.scale ?? 1.2,
  flipX: o.flipX ?? from === "left",
  enter: { style: "walk", from, atMs: 1300 + delay, ms: 5200 },
  acts: [{ atMs: 0, frames, ms: 180 }],
  hop: o.hop ? { atMs: 0, untilMs: 1e9, height: o.hop, ms: 320 } : undefined,
});

const walkingHelper = [F.helperWalk1, F.helperWalk2] as const;
const liftingHelper = [F.helperLift1, F.helperLift2] as const;

/**
 * The credits, top to bottom: who made it, the girls who gave ideas and
 * tested, then the cast: the bosses (the Goat King only once Goat Keep is
 * found, so he isn't a spoiler), the minions and a parade of babies.
 */
export function creditsPlan(s: SaveData): CreditsEntry[] {
  const bosses: BossId[] = ["rex", "bananaSplit", "plantain", FINAL_BOSS];
  if (s.goatKeepFound) bosses.push("goatKing");
  return [
    { kind: "title", text: "Arni vs. Rex" },
    { kind: "gap", px: 40 },
    // The helper carries this one up on its hands.
    { kind: "heading", text: `Made by ${CREDITS_MADE_BY}`, actors: [{ x: VIEW_WIDTH / 2, y: 98, scale: HELPER_SCALE, enter: { style: "pop", from: "left", atMs: 0, ms: 1 }, acts: [loop(0, 260, ...liftingHelper)] }] },
    { kind: "gap", px: 60 },
    { kind: "heading", text: "Quality Assurance" },
    ...CREDITS_TESTERS.map((name): CreditsEntry => ({ kind: "star", text: name, actors: TESTER_SCENES[name] })),
    { kind: "gap", px: 60 },
    { kind: "painted", text: "Cast" },
    {
      kind: "star",
      text: "Arni and Rocco",
      actors: [
        { x: 300, y: 270, scale: 1.9, enter: { style: "stomp", from: "left", atMs: 900, ms: 1700 }, acts: [still("arni-idle")], hop: { atMs: 3000, untilMs: 1e9, height: 22, ms: 420 } },
        { x: 980, y: 270, scale: 0.8, flipX: true, enter: { style: "stomp", from: "right", atMs: 1200, ms: 1700 }, acts: [still(babyKey(GOLDEN_BABY.id))], hop: { atMs: 3200, untilMs: 1e9, height: 30, ms: 380 } },
      ],
    },
    { kind: "gap", px: 20 },
    ...bosses.map(bossRow),
    { kind: "gap", px: 40 },
    // The helper makes off with a crate, and the bananas want it back.
    {
      kind: "chase",
      actors: [
        runner(["crate"], "left", 0, { y: 124, scale: 0.9, hop: 5 }),
        runner(liftingHelper, "left", 0, { scale: HELPER_SCALE * 0.8, flipX: false }),
        ...["banana-bunchling", "banana-peelback", "banana-spotter", "banana-bruiser", "banana-mush"].map((key, i) => runner([key], "left", 900 + i * 420, { hop: 16 + (i % 2) * 10 })),
      ],
    },
    {
      kind: "chase",
      actors: [
        runner([SKY_MINION_ART.bananacopter, SKY_MINION_ART.bananacopterSpin], "right", 0, { y: 90 }),
        runner([PEAKS_ART.frostling], "right", 500, { hop: 20 }),
        runner([PEAKS_ART.snowpeel], "right", 1000, { hop: 12 }),
        runner([LAGOON_ART.peelShark, LAGOON_ART.peelSharkAlert], "right", 1600, { hop: 46 }),
        runner([PLANTAIN_ART.pirate, PLANTAIN_ART.pirateSlash], "right", 2200, { hop: 14 }),
        runner([SKY_MINION_ART.balloonBunch], "right", 2800, { y: 130 }),
        // And the helper, last, on its way to the next job.
        runner(walkingHelper, "right", 3600, { scale: HELPER_SCALE * 0.7 }),
      ],
    },
    { kind: "gap", px: 40 },
    { kind: "heading", text: "And all the babies!" },
    { kind: "parade" },
    { kind: "gap", px: 60 },
    { kind: "line", text: "Thank you for playing!" },
  ];
}

// ── The scroll ──────────────────────────────────────────────────────

export interface LaidEntry {
  entry: CreditsEntry;
  /** Top, from the top of the credits (px). */
  y: number;
  height: number;
}

/** Stack the entries top to bottom; `total` is the height of it all. */
export function layoutCredits(plan: readonly CreditsEntry[]): { entries: LaidEntry[]; total: number } {
  const entries: LaidEntry[] = [];
  let y = 0;
  for (const entry of plan) {
    const height = entry.kind === "gap" ? entry.px : entry.kind === "heading" && entry.actors ? LIFTED_HEIGHT : ENTRY_HEIGHT[entry.kind];
    entries.push({ entry, y, height });
    y += height;
  }
  return { entries, total: y };
}

/** Credits scroll speed (px per second). */
export const CREDITS_SPEED = 90;

/**
 * How far the credits have scrolled `tMs` after they start (px: they start
 * just below the screen and rise), and whether they are over: the last line
 * has left the top, and the finale can have the screen.
 */
export function creditsScroll(tMs: number, total: number): { offset: number; done: boolean } {
  const stop = VIEW_HEIGHT + total;
  const offset = Math.min(stop, (Math.max(0, tMs) * CREDITS_SPEED) / 1000);
  return { offset, done: offset >= stop };
}

/** How long a row (its top `y` px down the credits) has been on screen, `offset` px into the scroll (ms; negative: not yet). */
export function rowAgeMs(offset: number, y: number): number {
  return ((offset - y) * 1000) / CREDITS_SPEED;
}

// ── Painting a title ────────────────────────────────────────────────

const PAINT_FROM_MS = 2000;
const PAINT_MS = 2600;

/** How much of a painted title is painted, 0 to 1, `ageMs` into its row. */
export function paintedShare(ageMs: number): number {
  return Math.max(0, Math.min(1, (ageMs - PAINT_FROM_MS) / PAINT_MS));
}

// ── Where an actor is ───────────────────────────────────────────────

export interface ActorPose {
  visible: boolean;
  x: number;
  /** Down from the row's top (px). */
  y: number;
  /** Degrees. */
  angle: number;
  scale: number;
  frame: string;
  /** Swinging in: where its rope is tied, from the row's top. */
  rope: { x: number; y: number } | null;
}

/** The swing: how long the rope is, and how far back it starts (radians). */
const ROPE = 420;
const SWING_FROM = 1.25;

function frameAt(a: CreditsActor, ageMs: number): string {
  let act = a.acts[0];
  for (const x of a.acts) if (ageMs >= x.atMs) act = x;
  const n = Math.max(0, Math.floor((ageMs - act.atMs) / act.ms));
  return act.frames[n % act.frames.length];
}

/** Its path in, `p` 0 (off screen) to 1 (on its spot): the offset from that spot. */
function entrance(a: CreditsActor, p: number): { dx: number; dy: number; angle: number; scale: number; rope: boolean } {
  const { style, from } = a.enter;
  const sign = from === "left" ? -1 : 1;
  /** From its spot to just off its side of the screen. */
  const away = from === "left" ? -OFF - a.x : VIEW_WIDTH + OFF - a.x;
  const q = 1 - p;
  const none = { dx: 0, dy: 0, angle: 0, scale: 1, rope: false };
  switch (style) {
    case "walk":
      return { ...none, dx: away * q };
    case "stomp":
      // Four heavy hops.
      return { ...none, dx: away * q, dy: -Math.abs(Math.sin(p * Math.PI * 4)) * 34, angle: Math.sin(p * Math.PI * 4) * 5 };
    case "slide":
      // Skids in on ice, leaning back, and rocks upright.
      return { ...none, dx: away * q * q * q, angle: sign * 24 * q + Math.sin(p * Math.PI * 5) * 7 * q };
    case "swing": {
      // Down on a rope, back and forth, less each time.
      const t = sign * SWING_FROM * Math.cos(p * Math.PI * 2.5) * q;
      return { ...none, dx: Math.sin(t) * ROPE, dy: (Math.cos(t) - 1) * ROPE, angle: (-t * 180) / Math.PI / 2, rope: p < 1 };
    }
    case "swoop":
      // Out of the top corner in one long curve.
      return { ...none, dx: away * q * q, dy: -640 * q - Math.sin(p * Math.PI) * -90, angle: sign * -28 * q };
    case "charge": {
      // Head down, straight past his spot, then back onto it.
      const x = p < 0.7 ? 1 - p / 0.7 : -Math.sin(((p - 0.7) / 0.3) * Math.PI) * 0.12;
      return { ...none, dx: away * x };
    }
    case "rise":
      return { ...none, dy: 260 * q * q, scale: 1 };
    case "pop":
      return { ...none, scale: Math.max(0.01, p) };
  }
}

/** Where an actor is and what it's doing, `ageMs` into its row. */
export function actorPose(a: CreditsActor, ageMs: number): ActorPose {
  const p = Math.max(0, Math.min(1, (ageMs - a.enter.atMs) / a.enter.ms));
  const e = entrance(a, p);
  let x = a.x + e.dx;
  let y = a.y + e.dy;
  let visible = ageMs >= a.enter.atMs;
  if (a.hop && ageMs >= a.hop.atMs && ageMs < a.hop.untilMs) y -= Math.abs(Math.sin(((ageMs - a.hop.atMs) / a.hop.ms) * Math.PI)) * a.hop.height;
  if (a.exit && ageMs > a.exit.atMs) {
    const out = (ageMs - a.exit.atMs) / a.exit.ms;
    x += (a.exit.to === "left" ? -OFF - a.x : VIEW_WIDTH + OFF - a.x) * Math.min(1, out);
    if (out >= 1) visible = false;
  }
  return { visible, x, y, angle: e.angle, scale: (a.scale ?? 1) * e.scale, frame: frameAt(a, ageMs), rope: e.rope ? { x: a.x, y: a.y - ROPE } : null };
}

// ── The parade of babies ────────────────────────────────────────────

/** Fewest and most babies in the parade (old iPads: not too many sprites). */
const PARADE_MIN = 12;
const PARADE_MAX = 20;
/** Space between walkers (px) and how fast they walk (px per second). */
const PARADE_GAP = 140;
const PARADE_SPEED = 120;

/**
 * Who parades: Rocco in front, then the player's own babies, filled out from
 * the roster so the parade is always full, each once.
 */
export function paradeBabies(s: SaveData): string[] {
  const ids: string[] = [GOLDEN_BABY.id];
  const add = (id: string) => {
    if (ids.length < PARADE_MAX && ids.indexOf(id) < 0) ids.push(id);
  };
  for (const b of hatchedBabies(s)) add(b.id);
  for (const b of BABIES) if (ids.length < PARADE_MIN) add(b.id);
  return ids;
}

/** Walker `i` of `count`, `tMs` into the credits: left to right along the row, then round again. */
export function paradeX(i: number, tMs: number, count: number): number {
  const span = count * PARADE_GAP;
  const pos = (((tMs * PARADE_SPEED) / 1000 + i * PARADE_GAP) % span + span) % span;
  return pos - PARADE_GAP;
}
