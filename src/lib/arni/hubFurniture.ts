/**
 * Hub furniture from Barnaby's shop (Arni 2 Milestone 7.6, preview only): a
 * piece for each of the two spots E2 reserved in the hub (hubLayout.ts
 * FURNITURE_SPOTS), and the golden nest, which replaces the nest's art. What
 * stands in the hub is worked out from the save's purchases, so nothing extra
 * is stored. Data only (the shop imports it); the scene system Furniture.ts
 * draws it. Preview-only art, never in the live ASSETS manifest.
 */
import type { SaveData } from "./save.js";

export interface HubFurniture {
  /** The shop item's id. */
  id: string;
  name: string;
  /** The hubLayout.ts FURNITURE_SPOTS id it stands on. */
  spot: "furniture1" | "furniture2";
  asset: string;
  width: number;
  height: number;
  price: number;
  file: string;
}

export const FURNITURE: readonly HubFurniture[] = [
  { id: "fur-lamp", name: "Banana Lamp", spot: "furniture1", asset: "decor-lamp", width: 64, height: 128, price: 110, file: "furniture/lamp.svg" },
  { id: "fur-parasol", name: "Picnic Parasol", spot: "furniture2", asset: "decor-parasol", width: 96, height: 96, price: 130, file: "furniture/parasol.svg" },
];

/** The big late coin sink: the nest, in gold. Same size as hub-nest (256×96), so it drops straight in. */
export const GOLDEN_NEST = { id: "nest-golden", name: "Golden Nest", asset: "decor-golden-nest", width: 256, height: 96, price: 600, file: "furniture/golden-nest.svg" } as const;

/** The furniture this save has bought (it stands in the hub). */
export function ownedFurniture(s: SaveData): HubFurniture[] {
  return FURNITURE.filter((f) => s.purchases.indexOf(f.id) >= 0);
}

export function hasGoldenNest(s: SaveData): boolean {
  return s.purchases.indexOf(GOLDEN_NEST.id) >= 0;
}

export interface FurnitureAsset {
  key: string;
  file: string;
  width: number;
  height: number;
}

/** Everything the furniture and the golden nest need (preview only). */
export function furnitureAssetList(): FurnitureAsset[] {
  return [...FURNITURE, GOLDEN_NEST].map((f) => ({ key: f.asset, file: f.file, width: f.width, height: f.height }));
}
