/**
 * More Goat Keep art (preview only; not loaded by any scene yet). Files live
 * in public/arni/assets/keep/ next to KEEP_ART's. Keys are all `keep-*`.
 *
 * - bramble: the Keep's `^` hazard, a 64×64 tile drawn like `thorns` (one
 *   tile, no joining variants; the stems meet both side edges at the same
 *   heights, so a row reads as one hedge). Base strip at y 58–64.
 * - caveMouth: Avalanche Pass's secret exit, 2×2 tiles (128×128), a dark
 *   opening in a snowy rock face. Bottom edge on the floor (origin 0.5, 1).
 * - hubDoor: Goat Keep's world door in the World Hub, the same size and anchor
 *   as `hub-door` (112×160, origin 0.5, 1). Its sign plate sits where
 *   hub-door's does (centre x 56, y 65), so Doors can write the world number
 *   on it. Like hub-door it has no open frame: the scene tints locked doors.
 */
export const KEEP_EXTRA_ART = {
  bramble: "keep-bramble",
  caveMouth: "keep-cave-mouth",
  hubDoor: "keep-hub-door",
} as const;

export type KeepExtraArtKey = (typeof KEEP_EXTRA_ART)[keyof typeof KEEP_EXTRA_ART];

export interface KeepExtraAsset {
  key: KeepExtraArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every extra Goat Keep texture with its file and size, ready for a loader. */
export function keepExtraAssetList(): KeepExtraAsset[] {
  const a = (key: KeepExtraArtKey, width: number, height: number): KeepExtraAsset => ({
    key,
    file: `keep/${key.slice("keep-".length)}.svg`,
    width,
    height,
  });
  return [
    a(KEEP_EXTRA_ART.bramble, 64, 64),
    a(KEEP_EXTRA_ART.caveMouth, 128, 128),
    a(KEEP_EXTRA_ART.hubDoor, 112, 160),
  ];
}
