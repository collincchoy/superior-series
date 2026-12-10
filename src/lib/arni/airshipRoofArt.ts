/**
 * Scenery for the balloon roof (the finale's stage 3; preview only): the balloon's crown, the fabric
 * the fight is on, and the scraps that fly when it pops. Files live in public/arni/assets/skyrex-roof/.
 * Keys are all `skyrex-r-*`, so they never collide with the live manifest, the deck's art (airshipDeckArt.ts)
 * or Sky Rex's own (skyRexArt.ts). All scenery, no creatures: goat mode has nothing to turn into a goat here
 * (goatCoverage.ts lists the family as non-creature art). The clouds are the deck's.
 */
export const ROOF_ART = {
  /** 1280×420: the balloon's crown (a striped dome), its foot the bottom edge. */
  dome: "skyrex-r-dome",
  /** 64×64, tiles both ways: quilted balloon fabric with a stitched seam. */
  fabric: "skyrex-r-fabric",
  /** 96×64: a torn scrap of striped balloon. */
  scrap: "skyrex-r-scrap",
} as const;

export type RoofArtKey = (typeof ROOF_ART)[keyof typeof ROOF_ART];

export interface RoofAsset {
  key: RoofArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every roof texture with its file and size, ready for a loader. */
export function roofAssetList(): RoofAsset[] {
  const a = (key: RoofArtKey, width: number, height: number): RoofAsset => ({ key, file: `skyrex-roof/${key.slice("skyrex-r-".length)}.svg`, width, height });
  const A = ROOF_ART;
  return [a(A.dome, 1280, 420), a(A.fabric, 64, 64), a(A.scrap, 96, 64)];
}
