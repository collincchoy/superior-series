/**
 * Arni's cosmetics from the shop (Arni 2, preview only): colours, hats and
 * trails. Colours are generated SVG variants of Arni's two pose sprites
 * (scripts/arni/build-arni-colors.ts); hats are one sprite each, drawn as a
 * layer at a fixed anchor on Arni's head (or face), so one hat works in every
 * pose. All of it loads only with the preview on (cosmeticAssetList).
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

/** Where a hat sits: on top of the head, or over the eyes (sunglasses). */
export type HatAnchor = "head" | "face";

export interface Hat {
  id: string;
  name: string;
  anchor: HatAnchor;
  /** Sprite size (px) and the point that sits on the anchor (0..1). */
  width: number;
  height: number;
  originX: number;
  originY: number;
}

export const HATS: readonly Hat[] = [
  { id: "party", name: "Party Hat", anchor: "head", width: 40, height: 48, originX: 0.5, originY: 0.92 },
  { id: "crown", name: "Crown", anchor: "head", width: 48, height: 36, originX: 0.5, originY: 0.9 },
  { id: "viking", name: "Viking Helmet", anchor: "head", width: 64, height: 40, originX: 0.5, originY: 0.78 },
  { id: "propeller", name: "Propeller Cap", anchor: "head", width: 48, height: 40, originX: 0.5, originY: 0.88 },
  { id: "shades", name: "Cool Shades", anchor: "face", width: 40, height: 20, originX: 0.65, originY: 0.5 },
  // Unlocked by the Goat King (shop.ts needs): big golden curly horns on a headband.
  { id: "goat-horns", name: "Goat Horns", anchor: "head", width: 64, height: 44, originX: 0.5, originY: 0.82 },
  // Set-complete prizes (shop.ts `prize`): given when every baby of a species has hatched, never sold.
  { id: "leaf-crown", name: "Leaf Crown", anchor: "head", width: 52, height: 32, originX: 0.5, originY: 0.85 },
  { id: "earmuffs", name: "Fluffy Earmuffs", anchor: "head", width: 48, height: 40, originX: 0.5, originY: 0.1 },
  { id: "snorkel", name: "Snorkel Mask", anchor: "face", width: 44, height: 36, originX: 0.66, originY: 0.64 },
];

/**
 * Anchor points in Arni's 96×96 sprites, relative to his feet (the sprite's
 * origin: bottom centre), facing right, upright.
 */
const ANCHORS: Record<HatAnchor, Record<"stand" | "crouch", { x: number; y: number }>> = {
  head: { stand: { x: 26, y: -79 }, crouch: { x: 30, y: -37 } },
  face: { stand: { x: 28, y: -69 }, crouch: { x: 32, y: -30 } },
};

/**
 * The same anchors on Baby Arni (and the baby goat kid, drawn on the same
 * head spots): his head top and eyes in baby-arni/idle.svg and crouch.svg.
 */
const BABY_ANCHORS: Record<HatAnchor, Record<"stand" | "crouch", { x: number; y: number }>> = {
  head: { stand: { x: 8, y: -49 }, crouch: { x: 16, y: -36 } },
  face: { stand: { x: 12, y: -31 }, crouch: { x: 17, y: -20 } },
};

/** Hats are drawn smaller on Baby Arni (he has a smaller head). */
export function hatScale(baby: boolean): number {
  return baby ? BABY.hatScale : 1;
}

/**
 * Where to draw a hat relative to Arni's feet, given his pose, facing and the
 * sprite's angle (degrees, as Phaser's `angle`: clockwise, y down). `baby`: on Baby Arni.
 */
export function hatAnchor(kind: HatAnchor, pose: "stand" | "crouch", facing: 1 | -1, angleDeg: number, baby = false): { x: number; y: number; flip: boolean; angle: number } {
  const p = (baby ? BABY_ANCHORS : ANCHORS)[kind][pose];
  return turned(p.x * facing, p.y, facing, angleDeg);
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

/** How the trail moves: it lingers and drifts back from Arni (px/s²), streaming out behind him. */
export const TRAIL_FX = { lifespanMs: 1000, driftBack: 140 } as const;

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
  for (const h of HATS) out.push({ key: hatKey(h.id), file: `cosmetics/hat-${h.id}.svg`, width: h.width, height: h.height });
  for (const t of TRAILS) out.push({ key: trailKey(t.id), file: `cosmetics/trail-${t.id}.svg`, width: 20, height: 20 });
  return out;
}
