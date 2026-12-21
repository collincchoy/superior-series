/**
 * Art for the credits (credits.ts) and the family photo (familyPhoto.ts):
 * the family and Brent as pixel people, the little helper at the sides, and
 * the smooth portrait with its gold frame. Preview only (the ending is), so it
 * loads from this list, never the live ASSETS manifest. Drawn by
 * scripts/arni/family-draw.ts (run: node scripts/arni/build-family.ts).
 */
export const FAMILY_ART = {
  madiStand: "family-madi-stand",
  madiWalk1: "family-madi-walk-1",
  madiWalk2: "family-madi-walk-2",
  madiHug: "family-madi-hug",
  /** In her goat-head hat: walking, then cheering. */
  madiGoatWalk1: "family-madi-goat-walk-1",
  madiGoatWalk2: "family-madi-goat-walk-2",
  madiGoat1: "family-madi-goat-1",
  madiGoat2: "family-madi-goat-2",
  makaylaStand: "family-makayla-stand",
  makaylaWalk1: "family-makayla-walk-1",
  makaylaWalk2: "family-makayla-walk-2",
  makaylaHug: "family-makayla-hug",
  /** The climbing claws: out, then a swipe. */
  makaylaClaws1: "family-makayla-claws-1",
  makaylaClaws2: "family-makayla-claws-2",
  ellaStand: "family-ella-stand",
  ellaWalk1: "family-ella-walk-1",
  ellaWalk2: "family-ella-walk-2",
  ellaHug: "family-ella-hug",
  /** Meeting Brent: too shy to look, then starry-eyed. */
  ellaShy: "family-ella-shy",
  ellaStar: "family-ella-star",
  momStand: "family-mom-stand",
  momWalk1: "family-mom-walk-1",
  momWalk2: "family-mom-walk-2",
  momHug: "family-mom-hug",
  dadStand: "family-dad-stand",
  dadWalk1: "family-dad-walk-1",
  dadWalk2: "family-dad-walk-2",
  dadHug: "family-dad-hug",
  brentIdle: "family-brent-idle",
  brentSing: "family-brent-sing",
  helperWalk1: "family-helper-walk-1",
  helperWalk2: "family-helper-walk-2",
  helperLift1: "family-helper-lift-1",
  helperLift2: "family-helper-lift-2",
  helperPaint1: "family-helper-paint-1",
  helperPaint2: "family-helper-paint-2",
  star: "family-star",
  note: "family-note",
  rug: "family-rug",
  portrait: "family-portrait",
  frame: "family-frame",
} as const;

export type FamilyArtKey = (typeof FAMILY_ART)[keyof typeof FAMILY_ART];

/** One art pixel is this many screen pixels. */
export const FAMILY_PIXEL = 5;
/** A pixel person's canvas (feet at the bottom edge, standing in the middle). */
export const PERSON_SIZE = { width: 50 * FAMILY_PIXEL, height: 73 * FAMILY_PIXEL } as const;
export const HELPER_SIZE = { width: 160, height: 150 } as const;
/** The photo, and the frame around it (its opening is exactly the photo's size). */
export const PHOTO_SIZE = { width: 640, height: 480 } as const;
export const FRAME_SIZE = { width: 800, height: 640 } as const;

export interface FamilyAsset {
  key: FamilyArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

export function familyAssetList(): FamilyAsset[] {
  const size = (key: FamilyArtKey): { width: number; height: number } => {
    if (key.indexOf("family-helper-") === 0) return HELPER_SIZE;
    if (key === FAMILY_ART.star || key === FAMILY_ART.note) return { width: 45, height: 45 };
    if (key === FAMILY_ART.rug) return { width: 700, height: 180 };
    if (key === FAMILY_ART.portrait) return PHOTO_SIZE;
    if (key === FAMILY_ART.frame) return FRAME_SIZE;
    return PERSON_SIZE;
  };
  return (Object.keys(FAMILY_ART) as (keyof typeof FAMILY_ART)[]).map((k) => {
    const key = FAMILY_ART[k];
    return { key, file: `family/${key.slice("family-".length)}.svg`, ...size(key) };
  });
}
