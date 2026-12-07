/**
 * Frozen Peaks replacements for the volcano terrain (preview only; not in ASSETS).
 * Files live in public/arni/assets/peaks-terrain/. Each one has the same size
 * and anchor as the volcano original, so a `peaks` theme can swap it in the
 * way FACTORY does in assets.ts without changing physics.
 */
import type { AssetKey } from "./assets.js";

export const PEAKS_TERRAIN = {
  "ground-top": "peaks-t-ground-top",
  "ground-top-left": "peaks-t-ground-top-left",
  "ground-top-right": "peaks-t-ground-top-right",
  "ground-top-solo": "peaks-t-ground-top-solo",
  "ground-fill": "peaks-t-ground-fill",
  "ground-crystal": "peaks-t-ground-crystal",
  "ground-crack": "peaks-t-ground-crack",
  "branch-mid": "peaks-t-ledge-mid",
  "branch-left": "peaks-t-ledge-left",
  "branch-right": "peaks-t-ledge-right",
  "branch-solo": "peaks-t-ledge-solo",
  boulder: "peaks-t-boulder",
  thorns: "peaks-t-spikes",
  lava: "peaks-t-slush",
  bounce: "peaks-t-bounce",
  crumble: "peaks-t-crumble",
  platform: "peaks-t-platform",
} as const satisfies Partial<Record<AssetKey, `peaks-t-${string}`>>;

export type PeaksTerrainKey = (typeof PEAKS_TERRAIN)[keyof typeof PEAKS_TERRAIN];

export interface PeaksTerrainAsset {
  key: PeaksTerrainKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every Frozen Peaks terrain texture with its file and size, ready for a loader. */
export function peaksTerrainAssetList(): PeaksTerrainAsset[] {
  const a = (key: PeaksTerrainKey, width = 64, height = 64): PeaksTerrainAsset => ({
    key,
    file: `peaks-terrain/${key.slice("peaks-t-".length)}.svg`,
    width,
    height,
  });
  const T = PEAKS_TERRAIN;
  return [
    a(T["ground-top"]),
    a(T["ground-top-left"]),
    a(T["ground-top-right"]),
    a(T["ground-top-solo"]),
    a(T["ground-fill"]),
    a(T["ground-crystal"]),
    a(T["ground-crack"]),
    a(T["branch-mid"]),
    a(T["branch-left"]),
    a(T["branch-right"]),
    a(T["branch-solo"]),
    a(T.boulder),
    a(T.thorns),
    a(T.lava),
    a(T.bounce),
    a(T.crumble),
    a(T.platform, 128, 28),
  ];
}
