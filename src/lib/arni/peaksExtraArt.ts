/**
 * Extra art for World 3, Frozen Peaks (Arni 2, preview only): the backdrops
 * for The Big Climb and Icicle Caverns, and Arni's ice-breath gear.
 * Loaded from peaksExtraAssetList, never the live manifest.
 *
 * - bgClimb: 1280×720, tiles both sideways and up/down (flat rock at every
 *   edge), for a tall level's far layer.
 * - bgCave: 1280×720 full-screen backdrop (in place of bg-sky, origin 0,0).
 * - bgCaveFar: 1280×420 far strip (in place of bg-jungle, origin 0,1), tiles sideways.
 * - icebreath: a frosty scarf at Arni's neck while he has the power (origin: the middle).
 * - icebreathPuff: the breath cloud at his mouth when he uses SPECIAL (origin: left middle).
 * - icebreathHud: the SPECIAL button / HUD badge icon, 48×48 like powerup-*.
 */
export const PEAKS_EXTRA_ART = {
  bgClimb: "peaks-x-bg-climb",
  bgCave: "peaks-x-bg-cave",
  bgCaveFar: "peaks-x-bg-cave-far",
  icebreath: "peaks-x-arni-icebreath",
  icebreathPuff: "peaks-x-icebreath-puff",
  icebreathHud: "peaks-x-hud-icebreath",
} as const;
export type PeaksExtraArtKey = (typeof PEAKS_EXTRA_ART)[keyof typeof PEAKS_EXTRA_ART];

export interface PeaksExtraAsset {
  key: PeaksExtraArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

export function peaksExtraAssetList(): PeaksExtraAsset[] {
  const a = (key: PeaksExtraArtKey, file: string, width: number, height: number): PeaksExtraAsset => ({
    key,
    file: `peaks-extra/${file}.svg`,
    width,
    height,
  });
  return [
    a(PEAKS_EXTRA_ART.bgClimb, "bg-climb", 1280, 720),
    a(PEAKS_EXTRA_ART.bgCave, "bg-cave", 1280, 720),
    a(PEAKS_EXTRA_ART.bgCaveFar, "bg-cave-far", 1280, 420),
    a(PEAKS_EXTRA_ART.icebreath, "arni-icebreath", 44, 36),
    a(PEAKS_EXTRA_ART.icebreathPuff, "icebreath-puff", 56, 36),
    a(PEAKS_EXTRA_ART.icebreathHud, "hud-icebreath", 48, 48),
  ];
}
