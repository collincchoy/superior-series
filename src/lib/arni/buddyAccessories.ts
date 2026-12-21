/**
 * Buddy accessories from Barnaby's shop (Arni 2 Milestone 7.6, preview only):
 * a bow tie, a halo and a hero cape. Each is one small sprite drawn as a layer
 * on the buddy at a fixed spot, like Arni's hats (cosmetics.ts), so one sprite
 * fits every baby of a kind. The spots are in the baby sprites' own 64×64
 * art (scripts/arni/baby-art.ts: each species' neck, "above" and back points).
 * In goat mode every buddy is drawn as a goat kid, so every accessory uses the
 * goat's spots. Preview-only art, never in the live ASSETS manifest.
 */
import type { BabySpecies } from "./babies.js";

/** Where on the buddy it sits: at the neck, floating above the head, or on the back. */
export type AccessoryAnchor = "neck" | "above" | "back";

export interface BuddyAccessory {
  /** The shop item's id. */
  id: string;
  name: string;
  anchor: AccessoryAnchor;
  /** Sprite size in the baby art's pixels, and the point of it that sits on the anchor (0..1). */
  width: number;
  height: number;
  originX: number;
  originY: number;
  /** Behind the buddy (the cape) or in front. */
  behind: boolean;
  price: number;
  file: string;
}

export const ACCESSORIES: readonly BuddyAccessory[] = [
  { id: "acc-bow", name: "Bow Tie", anchor: "neck", width: 20, height: 14, originX: 0.5, originY: 0.5, behind: false, price: 40, file: "buddy-acc/bow.svg" },
  { id: "acc-halo", name: "Golden Halo", anchor: "above", width: 28, height: 12, originX: 0.5, originY: 0.5, behind: false, price: 60, file: "buddy-acc/halo.svg" },
  { id: "acc-cape", name: "Hero Cape", anchor: "back", width: 26, height: 28, originX: 0.92, originY: 0.1, behind: true, price: 80, file: "buddy-acc/cape.svg" },
];

export const accessoryKey = (id: string): string => `buddyacc-${id.slice("acc-".length)}`;

export function accessoryById(id: string | null): BuddyAccessory | null {
  return ACCESSORIES.filter((a) => a.id === id)[0] ?? null;
}

type Pt = { x: number; y: number };

/** Each species' points in its 64×64 baby art (the generator's neck, above and back points, at their default head height). */
const SPOTS: Record<BabySpecies, Record<AccessoryAnchor, Pt>> = {
  raptor: { neck: { x: 38, y: 40 }, above: { x: 44, y: 4 }, back: { x: 24, y: 40 } },
  bolt: { neck: { x: 41, y: 39 }, above: { x: 42, y: 2 }, back: { x: 24, y: 36 } },
  woolly: { neck: { x: 45, y: 46.5 }, above: { x: 42, y: 8 }, back: { x: 22, y: 31 } },
  plesio: { neck: { x: 41, y: 37 }, above: { x: 50, y: 2 }, back: { x: 24, y: 42 } },
  ptero: { neck: { x: 33, y: 37.5 }, above: { x: 34, y: 5 }, back: { x: 24, y: 38 } },
  goat: { neck: { x: 41, y: 45 }, above: { x: 43, y: 5 }, back: { x: 28, y: 39 } },
  parasaur: { neck: { x: 37, y: 40 }, above: { x: 44, y: 5 }, back: { x: 23, y: 41 } },
  // The pixel people at buddy size (unlike the babies, they face the front).
  friend: { neck: { x: 32, y: 34 }, above: { x: 32, y: -3 }, back: { x: 29, y: 36 } },
  golden: { neck: { x: 40, y: 37 }, above: { x: 44, y: 1 }, back: { x: 24, y: 36 } },
};

/** The baby sprites are 64×64 art shown at 64 px. */
const ART = 64;

/** A long-necked plesiosaur's head is 7 px higher than the usual (the art's `long` option). */
const LONG_NECK_LIFT = 7;

/**
 * The art kind a buddy is drawn as: its own species, or in goat mode (every
 * baby is drawn as a goat kid; the special-edition people stay people) a goat. `goatSkin` is the skin the scene has loaded.
 */
export function accessorySpecies(species: BabySpecies, goatSkin: boolean): BabySpecies {
  return goatSkin && species !== "friend" ? "goat" : species;
}

/**
 * Where an accessory's anchor point is in this species' 64×64 art. `feature`: the baby's art feature words;
 * `size`: the art's own size (a small baby is drawn smaller from its feet up, so its spots move in with it).
 */
export function accessoryAnchor(species: BabySpecies, anchor: AccessoryAnchor, feature?: string, size = 1): Pt {
  const p = SPOTS[species][anchor];
  const long = species === "plesio" && !!feature && feature.split(" ").indexOf("long") >= 0;
  const y = long && anchor !== "back" ? p.y - LONG_NECK_LIFT : p.y;
  return { x: ART / 2 + (p.x - ART / 2) * size, y: ART + (y - ART) * size };
}

export interface BuddyView {
  /** Feet position (the sprite's bottom centre). */
  x: number;
  y: number;
  flip: boolean;
  /** Degrees, as Phaser's `angle`. */
  angle: number;
  /** The buddy's scale relative to its usual size (a quirk squashes it). */
  sx: number;
  sy: number;
}

/** Where to draw an accessory so it rides on the buddy: moves, mirrors, squashes and tilts with it. */
export function accessoryPlacement(a: Pt, v: BuddyView): { x: number; y: number; flip: boolean; angle: number; sx: number; sy: number } {
  const lx = (a.x - ART / 2) * (v.flip ? -1 : 1) * v.sx;
  const ly = (a.y - ART) * v.sy;
  const r = (v.angle * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return { x: v.x + lx * cos - ly * sin, y: v.y + lx * sin + ly * cos, flip: v.flip, angle: v.angle, sx: v.sx, sy: v.sy };
}

/** The sprites are loaded at twice their art size, for a crisp edge. */
export const ACCESSORY_LOAD_SCALE = 2;

export interface AccessoryAsset {
  key: string;
  file: string;
  width: number;
  height: number;
}

/** Everything the accessories need (preview only). */
export function accessoryAssetList(): AccessoryAsset[] {
  return ACCESSORIES.map((a) => ({ key: accessoryKey(a.id), file: a.file, width: a.width * ACCESSORY_LOAD_SCALE, height: a.height * ACCESSORY_LOAD_SCALE }));
}
