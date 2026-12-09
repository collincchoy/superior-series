/**
 * Art for World 5's minions (Arni 2 preview only): the Bananacopter and the
 * Balloon Bunch. Files live in public/arni/assets/sky-minions/. Keys are all
 * `sky-*`, so they never collide with the live manifest. Feet at the bottom edge.
 */
export const SKY_MINION_ART = {
  /** A banana in a propeller cap, rotor up (80×72). */
  bananacopter: "sky-bananacopter",
  /** The same with the rotor blurred mid-spin: the two take turns. */
  bananacopterSpin: "sky-bananacopter-spin",
  /** A Bunchling hanging under two balloons (64×128). */
  balloonBunch: "sky-balloon-bunch",
  /** One balloon already popped (its scrap of string still hangs). */
  balloonBunchOne: "sky-balloon-bunch-one",
} as const;

export type SkyMinionArtKey = (typeof SKY_MINION_ART)[keyof typeof SKY_MINION_ART];

export interface SkyMinionAsset {
  key: SkyMinionArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every Sky minion texture with its file and size, ready for a loader. */
export function skyMinionAssetList(): SkyMinionAsset[] {
  const a = (key: SkyMinionArtKey, width: number, height: number): SkyMinionAsset => ({ key, file: `sky-minions/${key.slice("sky-".length)}.svg`, width, height });
  const A = SKY_MINION_ART;
  return [a(A.bananacopter, 80, 72), a(A.bananacopterSpin, 80, 72), a(A.balloonBunch, 64, 128), a(A.balloonBunchOne, 64, 128)];
}
