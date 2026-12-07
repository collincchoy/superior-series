/**
 * Art for World 3, Frozen Peaks (preview only; not loaded by any scene yet).
 * Files live in public/arni/assets/peaks/. Keys are all `peaks-*` so they
 * never collide with the live ASSETS manifest.
 */
export const PEAKS_ART = {
  // Terrain (64×64 tiles). `ice` is a standalone block; the rest join like ground-*.
  ice: "peaks-ice",
  iceTop: "peaks-ice-top",
  iceTopLeft: "peaks-ice-top-left",
  iceTopRight: "peaks-ice-top-right",
  iceTopSolo: "peaks-ice-top-solo",
  iceFill: "peaks-ice-fill",
  thinIce: "peaks-thin-ice",
  thinIceCracked: "peaks-thin-ice-cracked",
  thinIceBreaking: "peaks-thin-ice-breaking",
  frozenBlock: "peaks-frozen-block",
  // Hazards and effects
  icicle: "peaks-icicle",
  icicleShard: "peaks-icicle-shard",
  windGust: "peaks-wind-gust",
  snowball: "peaks-snowball",
  // Avalanche wall (chases rightward). `avalancheFront` tiles in y; its left
  // columns are flat AVALANCHE_BODY_COLOUR, so `avalancheBody` (tiles both ways)
  // or a plain rect in that colour can fill everything behind it.
  avalancheFront: "peaks-avalanche-front",
  avalancheBody: "peaks-avalanche-body",
  avalancheChunk1: "peaks-avalanche-chunk-1",
  avalancheChunk2: "peaks-avalanche-chunk-2",
  avalancheChunk3: "peaks-avalanche-chunk-3",
  avalanchePuff: "peaks-avalanche-puff",
  // Bolder wind: a gust streak, a flurry particle, and a warning arrow (points right).
  windStreak: "peaks-wind-streak",
  windFlurry: "peaks-wind-flurry",
  windArrow: "peaks-wind-arrow",
  // Minions (feet at the bottom edge, like banana-*.svg)
  frostling: "peaks-frostling",
  snowpeel: "peaks-snowpeel",
  // Boss: Banana Split (whole, then two halves)
  bananaSplit: "peaks-banana-split",
  bananaSplitLeft: "peaks-banana-split-left",
  bananaSplitRight: "peaks-banana-split-right",
  // Pickup icon
  powerupIceBreath: "peaks-powerup-ice-breath",
  // Backdrop
  bgSky: "peaks-bg-sky",
  bgMountains: "peaks-bg-mountains",
} as const;

/** Flat fill of the avalanche body: the front's left edge and the body tile's base. */
export const AVALANCHE_BODY_COLOUR = "#dbe8f5";

/** The front's first this-many columns are exactly AVALANCHE_BODY_COLOUR. */
export const AVALANCHE_FRONT_BLEND_WIDTH = 40;

export type PeaksArtKey = (typeof PEAKS_ART)[keyof typeof PEAKS_ART];

export interface PeaksAsset {
  key: PeaksArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every Frozen Peaks texture with its file and size, ready for a loader. */
export function peaksAssetList(): PeaksAsset[] {
  const a = (key: PeaksArtKey, width = 64, height = 64): PeaksAsset => ({
    key,
    file: `peaks/${key.slice("peaks-".length)}.svg`,
    width,
    height,
  });
  const P = PEAKS_ART;
  return [
    a(P.ice),
    a(P.iceTop),
    a(P.iceTopLeft),
    a(P.iceTopRight),
    a(P.iceTopSolo),
    a(P.iceFill),
    a(P.thinIce),
    a(P.thinIceCracked),
    a(P.thinIceBreaking),
    a(P.frozenBlock),
    a(P.icicle, 64, 64),
    a(P.icicleShard, 24, 24),
    a(P.windGust, 128, 64),
    a(P.snowball, 32, 32),
    a(P.avalancheFront, 192, 256),
    a(P.avalancheBody, 128, 128),
    a(P.avalancheChunk1, 40, 40),
    a(P.avalancheChunk2, 36, 36),
    a(P.avalancheChunk3, 32, 32),
    a(P.avalanchePuff, 64, 64),
    a(P.windStreak, 160, 48),
    a(P.windFlurry, 24, 24),
    a(P.windArrow, 48, 48),
    a(P.frostling, 56, 72),
    a(P.snowpeel, 56, 72),
    a(P.bananaSplit, 176, 192),
    a(P.bananaSplitLeft, 104, 168),
    a(P.bananaSplitRight, 104, 168),
    a(P.powerupIceBreath, 48, 48),
    a(P.bgSky, 1280, 720),
    a(P.bgMountains, 1280, 420),
  ];
}
