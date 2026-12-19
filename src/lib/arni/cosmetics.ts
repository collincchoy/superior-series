/**
 * Arni's cosmetics from the shop (Arni 2, preview only): colours, hats and
 * trails. Colours are generated SVG variants of Arni's two pose sprites
 * (scripts/arni/build-arni-colors.ts); a hat is one sprite (two for the ones
 * that go over the eyes or ears), drawn as a layer at an anchor measured off
 * each head and pose. All of it loads only with the preview on (cosmeticAssetList).
 */
import { BABY } from "./tuning.js";

export interface ArniColor {
  id: string;
  name: string;
  /** Replace Arni's green body gradient (light → dark), outline and spikes. */
  light: string;
  dark: string;
  outline: string;
  spikes: string;
}

export const ARNI_COLORS: readonly ArniColor[] = [
  { id: "blue", name: "Sky Blue", light: "#7fd0ff", dark: "#2f86d6", outline: "#164a7a", spikes: "#ffd34a" },
  { id: "purple", name: "Berry Purple", light: "#c99bff", dark: "#7d4fd6", outline: "#3e2478", spikes: "#7df9ff" },
  { id: "pink", name: "Bubblegum Pink", light: "#ffa8d6", dark: "#e0558f", outline: "#7a2148", spikes: "#ffe066" },
  { id: "orange", name: "Sunset Orange", light: "#ffbf6b", dark: "#e8742a", outline: "#7a3510", spikes: "#6fd0ff" },
  { id: "red", name: "Lava Red", light: "#ff8a7a", dark: "#d6402f", outline: "#6b1a12", spikes: "#ffd34a" },
];

/** Arni's own colours in the base sprites. */
const GREEN = { light: "#7ee04a", dark: "#3fae2a", outline: "#1f5c14", spikes: "#ff8a3d" };

function swap(svg: string, from: string, to: string): string {
  // split/join rather than replaceAll (Safari 12); colours appear in either case.
  return svg.split(from).join(to).split(from.toUpperCase()).join(to);
}

/** Arni's sprite in another colour: body, outline and spikes change; belly, eyes and cheeks stay. */
export function recolorArni(svg: string, c: ArniColor): string {
  let out = svg;
  out = swap(out, GREEN.light, c.light);
  out = swap(out, GREEN.dark, c.dark);
  out = swap(out, GREEN.outline, c.outline);
  out = swap(out, GREEN.spikes, c.spikes);
  return out;
}

export type ArniPoseArt = "idle" | "crouch";

/** Path (under the asset dir) of a colour variant. */
export function colorFile(colorId: string, pose: ArniPoseArt): string {
  return `cosmetics/arni-${colorId}-${pose}.svg`;
}

/** The texture for Arni's pose ("stand" or anything lower) in this colour. */
export function arniTexture(colorId: string | null, pose: "stand" | "crouch"): string {
  const art: ArniPoseArt = pose === "stand" ? "idle" : "crouch";
  return colorId ? `arni-${colorId}-${art}` : `arni-${art}`;
}

// ── Hats ────────────────────────────────────────────────────────────

/**
 * Where a hat sits: on top of the head, over the eyes (shades, snorkel), or on
 * the near ear (earmuffs).
 */
export type HatAnchor = "head" | "face" | "ear";

/**
 * The heads a hat has to fit. Arni is drawn in profile, with one eye; the goat
 * and the two babies face us, with two.
 */
export type HeadKind = "arni" | "goat" | "baby" | "goatBaby";

export function headKind(goat: boolean, baby: boolean): HeadKind {
  return goat ? (baby ? "goatBaby" : "goat") : baby ? "baby" : "arni";
}

export interface HatArt {
  anchor: HatAnchor;
  /** Sprite size (px) and the point that sits on the anchor (0..1). */
  width: number;
  height: number;
  originX: number;
  originY: number;
}

export interface Hat extends HatArt {
  id: string;
  name: string;
  /** Its own drawing for the two-eyed heads, for things that go over the eyes or ears (file hat-<id>-front.svg). */
  front?: HatArt;
}

/**
 * Head hats have an arched brim that follows the curve of the head; their
 * origin is the top of that arch (the middle of the brow).
 */
export const HATS: readonly Hat[] = [
  { id: "party", name: "Party Hat", anchor: "head", width: 40, height: 48, originX: 0.5, originY: 41 / 48 },
  { id: "crown", name: "Crown", anchor: "head", width: 48, height: 36, originX: 0.5, originY: 27 / 36 },
  { id: "viking", name: "Viking Helmet", anchor: "head", width: 64, height: 40, originX: 0.5, originY: 30 / 40 },
  { id: "propeller", name: "Propeller Cap", anchor: "head", width: 52, height: 40, originX: 24 / 52, originY: 30 / 40 },
  {
    id: "shades",
    name: "Cool Shades",
    anchor: "face",
    width: 36,
    height: 22,
    originX: 22 / 36,
    originY: 0.5,
    front: { anchor: "face", width: 44, height: 22, originX: 0.5, originY: 0.5 },
  },
  // Unlocked by the Goat King (shop.ts needs): big golden curly horns on a headband.
  { id: "goat-horns", name: "Goat Horns", anchor: "head", width: 64, height: 44, originX: 0.5, originY: 34 / 44 },
  // Set-complete prizes (shop.ts `prize`): given when every baby of a species has hatched, never sold.
  { id: "leaf-crown", name: "Leaf Crown", anchor: "head", width: 56, height: 36, originX: 0.5, originY: 27 / 36 },
  {
    id: "earmuffs",
    name: "Fluffy Earmuffs",
    anchor: "ear",
    width: 40,
    height: 38,
    originX: 12 / 40,
    originY: 24 / 38,
    front: { anchor: "head", width: 70, height: 40, originX: 0.5, originY: 9 / 40 },
  },
  {
    id: "snorkel",
    name: "Snorkel Mask",
    anchor: "face",
    width: 44,
    height: 50,
    originX: 28 / 44,
    originY: 32 / 50,
    front: { anchor: "face", width: 56, height: 50, originX: 31 / 56, originY: 32 / 50 },
  },
];

interface Fit {
  /** The anchor in the 96×96 sprite, relative to the feet (its origin: bottom centre), facing right, upright. */
  x: number;
  y: number;
  /** Hat size on this head, and how far it tips (degrees, clockwise when he faces right). */
  scale: number;
  tilt: number;
}

type PoseFits = Record<"stand" | "crouch", Fit>;
const fit = (x: number, y: number, scale = 1, tilt = 0): Fit => ({ x, y, scale, tilt });

/** Measured off each head's art: the top of the skull, the eye (or the middle of both), and the near ear. */
const FITS: Record<HeadKind, Record<HatAnchor, PoseFits>> = {
  arni: {
    head: { stand: fit(24, -79, 1, -5), crouch: fit(27, -37, 0.9, -3) },
    face: { stand: fit(28, -69), crouch: fit(32, -30, 0.86) },
    ear: { stand: fit(11, -65), crouch: fit(16, -23, 0.9) },
  },
  goat: {
    head: { stand: fit(24, -79, 0.92), crouch: fit(29, -36, 0.76) },
    face: { stand: fit(24.5, -67.5, 0.88), crouch: fit(30, -27.5, 0.72) },
    ear: { stand: fit(2, -63), crouch: fit(13, -24, 0.8) },
  },
  baby: {
    head: { stand: fit(8, -49, BABY.hatScale), crouch: fit(16, -36, BABY.hatScale) },
    face: { stand: fit(12, -31, 0.97), crouch: fit(17, -20, 1) },
    ear: { stand: fit(-12, -31, BABY.hatScale), crouch: fit(-5, -19, BABY.hatScale) },
  },
  goatBaby: {
    head: { stand: fit(8, -49, BABY.hatScale), crouch: fit(16, -36, BABY.hatScale) },
    face: { stand: fit(10.5, -32.5, 0.97), crouch: fit(16, -21, 1) },
    ear: { stand: fit(-12, -31, BABY.hatScale), crouch: fit(-5, -19, BABY.hatScale) },
  },
};

/** The drawing of a hat for this head: its front view on a two-eyed head, if it has one. */
export function hatArt(hat: Hat, head: HeadKind): HatArt & { key: string } {
  const front = head === "arni" ? undefined : hat.front;
  return { ...(front ?? hat), key: front ? hatFrontKey(hat.id) : hatKey(hat.id) };
}

/**
 * Where to draw a hat relative to Arni's feet, given his pose, facing and the
 * sprite's angle (degrees, as Phaser's `angle`: clockwise, y down), and how big.
 */
export function hatAnchor(kind: HatAnchor, pose: "stand" | "crouch", facing: 1 | -1, angleDeg: number, head: HeadKind = "arni"): { x: number; y: number; flip: boolean; angle: number; scale: number } {
  const p = FITS[head][kind][pose];
  const at = turned(p.x * facing, p.y, facing, angleDeg);
  return { ...at, angle: at.angle + p.tilt * facing, scale: p.scale };
}

/**
 * Middle of the ice-breath scarf (peaks-extra/arni-icebreath.svg) round Arni's
 * neck, relative to his feet, facing right, upright: where his head meets his
 * body in each pose's art.
 */
const NECK_ANCHORS: Record<"stand" | "crouch", { x: number; y: number }> = {
  stand: { x: 4, y: -48 },
  crouch: { x: 8, y: -21 },
};

/** Baby Arni's neck: under his big head, near his feet. */
const BABY_NECK_ANCHORS: Record<"stand" | "crouch", { x: number; y: number }> = {
  stand: { x: -2, y: -18 },
  crouch: { x: 0, y: -14 },
};

/** Where to draw the scarf relative to Arni's feet; turns with the sprite like {@link hatAnchor}. `localY`: extra drop before turning (the scarf's flap). */
export function neckAnchor(pose: "stand" | "crouch", facing: 1 | -1, angleDeg: number, baby = false, localY = 0): { x: number; y: number; flip: boolean; angle: number } {
  const p = (baby ? BABY_NECK_ANCHORS : NECK_ANCHORS)[pose];
  return turned(p.x * facing, p.y + localY, facing, angleDeg);
}

/** A point on Arni's sprite (feet origin) after the sprite turns by `angleDeg`. */
function turned(x: number, y: number, facing: 1 | -1, angleDeg: number): { x: number; y: number; flip: boolean; angle: number } {
  const r = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return { x: x * cos - y * sin, y: x * sin + y * cos, flip: facing < 0, angle: angleDeg };
}

// ── Trails ──────────────────────────────────────────────────────────

/** Just past the tip of Arni's tail, relative to his feet, facing right (the sprites' tail tips: idle (-44, -52), crouch (-46, -20)). */
const TRAIL_ANCHORS: Record<"stand" | "crouch", { x: number; y: number }> = {
  stand: { x: -52, y: -48 },
  crouch: { x: -54, y: -18 },
};

/** Baby Arni's tail tip is nearer his body. */
const BABY_TRAIL_ANCHORS: Record<"stand" | "crouch", { x: number; y: number }> = {
  stand: { x: -40, y: -24 },
  crouch: { x: -42, y: -13 },
};

/** Where the trail streams from: behind the tail tip, so the tail doesn't hide it. */
export function trailAnchor(pose: "stand" | "crouch", facing: 1 | -1, baby = false): { x: number; y: number } {
  const p = (baby ? BABY_TRAIL_ANCHORS : TRAIL_ANCHORS)[pose];
  return { x: p.x * facing, y: p.y };
}

/** The trail's pieces stay in the world where Arni dropped them, so it's as long as he ran in this time. */
export const TRAIL_FX = { lifespanMs: 1000 } as const;

export interface Trail {
  id: string;
  name: string;
  /** Particle texture and tints. */
  tints: readonly number[];
}

export const TRAILS: readonly Trail[] = [
  { id: "sparkles", name: "Sparkles", tints: [0xfff59d, 0xffd36a, 0xffffff] },
  { id: "bubbles", name: "Bubbles", tints: [0xbfefff, 0x7ad0ff, 0xffffff] },
  { id: "leaves", name: "Leaves", tints: [0x6fbf4a, 0x9be36a, 0x3fae2a] },
];

export const hatKey = (id: string): string => `hat-${id}`;
export const hatFrontKey = (id: string): string => `${hatKey(id)}-front`;
export const trailKey = (id: string): string => `trail-${id}`;

export interface CosmeticAsset {
  key: string;
  file: string;
  width: number;
  height: number;
}

/** Everything the shop's cosmetics need (preview only). */
export function cosmeticAssetList(): CosmeticAsset[] {
  const out: CosmeticAsset[] = [];
  for (const c of ARNI_COLORS) {
    for (const pose of ["idle", "crouch"] as const) out.push({ key: `arni-${c.id}-${pose}`, file: colorFile(c.id, pose), width: 96, height: 96 });
  }
  for (const h of HATS) {
    out.push({ key: hatKey(h.id), file: `cosmetics/${hatKey(h.id)}.svg`, width: h.width, height: h.height });
    if (h.front) out.push({ key: hatFrontKey(h.id), file: `cosmetics/${hatFrontKey(h.id)}.svg`, width: h.front.width, height: h.front.height });
  }
  for (const t of TRAILS) out.push({ key: trailKey(t.id), file: `cosmetics/trail-${t.id}.svg`, width: 20, height: 20 });
  return out;
}
