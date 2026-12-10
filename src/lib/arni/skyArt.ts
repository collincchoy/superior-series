/**
 * Art for World 5, Sky (preview only). Files live in
 * public/arni/assets/sky-terrain/ (64×64 tiles; same size and anchor as the
 * volcano originals they replace in a `sky` level, via themed(), plus the
 * clouds and balloon platforms) and public/arni/assets/sky/ (the bobbing
 * island and the backdrops). Keys are all `sky-*`, so they never collide with
 * the live manifest.
 */
export const SKY_TERRAIN = {
  groundTop: "sky-t-ground-top",
  groundTopLeft: "sky-t-ground-top-left",
  groundTopRight: "sky-t-ground-top-right",
  groundTopSolo: "sky-t-ground-top-solo",
  groundFill: "sky-t-ground-fill",
  /** One-way clouds (`+`): the top is at y~4, like a branch. */
  cloudMid: "sky-t-cloud-mid",
  cloudLeft: "sky-t-cloud-left",
  cloudRight: "sky-t-cloud-right",
  cloudSolo: "sky-t-cloud-solo",
  /** A balloon platform (`0`). */
  balloon: "sky-t-balloon",
  /** Storm spikes: the Sky's hazard, drawn for `^` (thorns) in a sky level. */
  spikes: "sky-t-spikes",
} as const;

export const SKY_ART = {
  /** The bobbing island (`Q`): 3 tiles wide, its top is its collision top. */
  island: "sky-island",
  /** A sky gradient; fixed behind everything. */
  bgSky: "sky-bg-sky",
  /** Distant clouds along a cloud bank; the far strip that scrolls slowly, tiling sideways. */
  bgClouds: "sky-bg-clouds",
  /** The same idea for tall levels: a screenful of scattered clouds that tiles up and down too, so it never runs out however tall the level. */
  bgCloudsTall: "sky-bg-clouds-tall",
} as const;

export type SkyArtKey = (typeof SKY_ART)[keyof typeof SKY_ART] | (typeof SKY_TERRAIN)[keyof typeof SKY_TERRAIN];

export interface SkyAsset {
  key: SkyArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every Sky texture with its file and size, ready for a loader. */
export function skyAssetList(): SkyAsset[] {
  const t = (key: SkyArtKey): SkyAsset => ({ key, file: `sky-terrain/${key.slice("sky-t-".length)}.svg`, width: 64, height: 64 });
  const a = (key: SkyArtKey, width: number, height: number): SkyAsset => ({ key, file: `sky/${key.slice("sky-".length)}.svg`, width, height });
  const T = SKY_TERRAIN;
  const A = SKY_ART;
  return [
    t(T.groundTop), t(T.groundTopLeft), t(T.groundTopRight), t(T.groundTopSolo), t(T.groundFill),
    t(T.cloudMid), t(T.cloudLeft), t(T.cloudRight), t(T.cloudSolo),
    t(T.balloon), t(T.spikes),
    a(A.island, 192, 40),
    a(A.bgSky, 1280, 720),
    a(A.bgClouds, 1280, 420),
    a(A.bgCloudsTall, 1280, 720),
  ];
}
