/**
 * Art for the Encore bonus world's two Van Gogh levels (theme "gallery"; preview
 * only, not loaded by any scene yet). Files live in public/arni/assets/gallery/,
 * drawn by scripts/arni/build-gallery.ts. Keys are all `gallery-*`, so they never
 * collide with the live ASSETS manifest.
 *
 * Tiles come in two palettes: `sun` (Sunflowers, warm) and `night` (Starry Night).
 */
export type GalleryPalette = "sun" | "night";

/** The terrain pieces each palette has. Ground and branch tiles are 64x64; `platform` is 128x28. */
export type GalleryTile =
  | "ground-top"
  | "ground-top-left"
  | "ground-top-right"
  | "ground-top-solo"
  | "ground-fill"
  | "platform"
  | "branch-left"
  | "branch-mid"
  | "branch-right"
  | "branch-solo";

export const GALLERY_PALETTES: readonly GalleryPalette[] = ["sun", "night"];
export const GALLERY_TILES: readonly GalleryTile[] = [
  "ground-top",
  "ground-top-left",
  "ground-top-right",
  "ground-top-solo",
  "ground-fill",
  "platform",
  "branch-left",
  "branch-mid",
  "branch-right",
  "branch-solo",
];

export type GalleryTileKey = `gallery-${GalleryPalette}-${GalleryTile}`;

export const galleryTileKey = (palette: GalleryPalette, tile: GalleryTile): GalleryTileKey => `gallery-${palette}-${tile}`;

export const GALLERY_ART = {
  // Backdrops: a far layer (1280x720) and a near layer (1280x420, transparent, tiles sideways)
  bgSunSky: "gallery-bg-sun-sky",
  bgSunFlowers: "gallery-bg-sun-flowers",
  bgNightSky: "gallery-bg-night-sky",
  bgNightVillage: "gallery-bg-night-village",
  // Drooping sunflower platform (128x128, three frames)
  sunflowerUpright: "gallery-sunflower-upright",
  sunflowerShaking: "gallery-sunflower-shaking",
  sunflowerDrooped: "gallery-sunflower-drooped",
  // Swirl current marker (192x192, two frames; flip it for the other spin)
  swirl1: "gallery-swirl-1",
  swirl2: "gallery-swirl-2",
  // Goal: a gold painting frame with a little Starry Night in it (replaces the end nest in 4b-2)
  goalFrame: "gallery-goal-frame",
  // Painted minions (same canvas and feet as the originals)
  bananaBunchling: "gallery-banana-bunchling",
  bananaPeelback: "gallery-banana-peelback",
  bananaSpotter: "gallery-banana-spotter",
} as const;

export type GalleryArtKey = (typeof GALLERY_ART)[keyof typeof GALLERY_ART];

export interface GalleryAsset {
  key: GalleryTileKey | GalleryArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every gallery texture with its file and size, ready for a loader. */
export function galleryAssetList(): GalleryAsset[] {
  const list: GalleryAsset[] = [];
  for (const palette of GALLERY_PALETTES) {
    for (const tile of GALLERY_TILES) {
      list.push({ key: galleryTileKey(palette, tile), file: `gallery/${palette}-${tile}.svg`, width: tile === "platform" ? 128 : 64, height: tile === "platform" ? 28 : 64 });
    }
  }
  const a = (key: GalleryArtKey, width: number, height: number): GalleryAsset => ({ key, file: `gallery/${key.slice("gallery-".length)}.svg`, width, height });
  const G = GALLERY_ART;
  list.push(
    a(G.bgSunSky, 1280, 720),
    a(G.bgSunFlowers, 1280, 420),
    a(G.bgNightSky, 1280, 720),
    a(G.bgNightVillage, 1280, 420),
    a(G.sunflowerUpright, 128, 128),
    a(G.sunflowerShaking, 128, 128),
    a(G.sunflowerDrooped, 128, 128),
    a(G.swirl1, 192, 192),
    a(G.swirl2, 192, 192),
    a(G.goalFrame, 144, 120),
    a(G.bananaBunchling, 56, 72),
    a(G.bananaPeelback, 56, 72),
    a(G.bananaSpotter, 56, 72),
  );
  return list;
}
