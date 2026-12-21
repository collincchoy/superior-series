/**
 * Art for the concert (preview only). Files live in
 * public/arni/assets/concert/ and rocker/, drawn by scripts/arni/build-gallery.ts.
 * No logos, flags, band names or text in any of it.
 */
export const CONCERT_ART = {
  stage: "concert-stage", // 1280x720 backdrop
  crowd1: "concert-crowd-1", // 1280x200 silhouettes along the bottom, bob frame 1
  crowd2: "concert-crowd-2", // bob frame 2
  guitar: "concert-guitar", // 124x60, Arni's: body on the left, neck to the right
  arm: "concert-arm", // 36x34, his strumming arm, white to be tinted
  pick: "concert-pick", // 64x64, a note: a glowing guitar pick
  pickBig: "concert-pick-big", // 64x64, the big chords' red one
  // Brent performing: 128x160, feet at the bottom edge
  brentPerform1: "rocker-perform-1", // bob with the mic at his mouth
  brentPerform2: "rocker-perform-2", // mic held high
  brentPerform3: "rocker-perform-3", // rock-out knee slide
  brentPortrait: "rocker-portrait", // 128x128 head and shoulders, for a dialogue box
} as const;

export type ConcertArtKey = (typeof CONCERT_ART)[keyof typeof CONCERT_ART];

export interface ConcertAsset {
  key: ConcertArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every concert texture with its file and size, ready for a loader. */
export function concertAssetList(): ConcertAsset[] {
  const C = CONCERT_ART;
  const a = (key: ConcertArtKey, file: string, width: number, height: number): ConcertAsset => ({ key, file, width, height });
  return [
    a(C.stage, "concert/stage.svg", 1280, 720),
    a(C.crowd1, "concert/crowd-1.svg", 1280, 200),
    a(C.crowd2, "concert/crowd-2.svg", 1280, 200),
    a(C.guitar, "concert/guitar.svg", 124, 60),
    a(C.arm, "concert/arm.svg", 36, 34),
    a(C.pick, "concert/pick.svg", 64, 64),
    a(C.pickBig, "concert/pick-big.svg", 64, 64),
    a(C.brentPerform1, "rocker/perform-1.svg", 128, 160),
    a(C.brentPerform2, "rocker/perform-2.svg", 128, 160),
    a(C.brentPerform3, "rocker/perform-3.svg", 128, 160),
    a(C.brentPortrait, "rocker/portrait.svg", 128, 128),
  ];
}
