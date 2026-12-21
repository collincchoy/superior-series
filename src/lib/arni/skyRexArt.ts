/**
 * Art for Sky Rex and his airship deck (World 5's boss; preview only). Files
 * live in public/arni/assets/skyrex/ (sprites and backdrop) and
 * public/arni/assets/skyrex-terrain/ (64×64 deck tiles, the same size and
 * anchor as the volcano originals they replace in an `airship` level, via
 * themed()). Keys are all `skyrex-*`, so they never collide with the live
 * manifest or the general `sky` theme's art. His goat-mode twins are in goatArt.ts.
 */
export const SKY_REX_TERRAIN = {
  deckTop: "skyrex-t-deck-top",
  deckTopLeft: "skyrex-t-deck-top-left",
  deckTopRight: "skyrex-t-deck-top-right",
  deckTopSolo: "skyrex-t-deck-top-solo",
  deckFill: "skyrex-t-deck-fill",
  plankMid: "skyrex-t-plank-mid",
  plankLeft: "skyrex-t-plank-left",
  plankRight: "skyrex-t-plank-right",
  plankSolo: "skyrex-t-plank-solo",
} as const;

export const SKY_REX_ART = {
  // Sky Rex (128×160, faces left, feet at the bottom edge).
  idle: "skyrex-idle",
  /** Winding up and dashing or charging: leaning in, scarf streaming. */
  dash: "skyrex-dash",
  /** The cannon raised. */
  fire: "skyrex-fire",
  /** Seeing stars: open to a hit. */
  dizzy: "skyrex-dizzy",
  hurt: "skyrex-hurt",
  defeated: "skyrex-defeated",
  /** His sky pod over the rigging (rigging.ts REX_POD: 168×104, faces left) and its propeller (120×24). */
  pod: "skyrex-pod",
  podProp: "skyrex-pod-prop",
  /** His cannonballs (32×32), his bomb and its blink (44×44), a burst bomb's shard (16×16), cannon smoke (40×40). */
  ball: "skyrex-ball",
  /** What can't be whipped back: his rollers, and his shots at the climb (44×44). */
  spiked: "skyrex-spiked",
  bomb: "skyrex-bomb",
  bombLit: "skyrex-bomb-lit",
  shard: "skyrex-shard",
  puff: "skyrex-puff",
  bgSky: "skyrex-bg-sky",
  bgClouds: "skyrex-bg-clouds",
} as const;

export type SkyRexArtKey = (typeof SKY_REX_ART)[keyof typeof SKY_REX_ART] | (typeof SKY_REX_TERRAIN)[keyof typeof SKY_REX_TERRAIN];

export interface SkyRexAsset {
  key: SkyRexArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every Sky Rex texture with its file and size, ready for a loader. */
export function skyRexAssetList(): SkyRexAsset[] {
  const t = (key: SkyRexArtKey): SkyRexAsset => ({ key, file: `skyrex-terrain/${key.slice("skyrex-t-".length)}.svg`, width: 64, height: 64 });
  const a = (key: SkyRexArtKey, width: number, height: number): SkyRexAsset => ({ key, file: `skyrex/${key.slice("skyrex-".length)}.svg`, width, height });
  const T = SKY_REX_TERRAIN;
  const A = SKY_REX_ART;
  return [
    t(T.deckTop), t(T.deckTopLeft), t(T.deckTopRight), t(T.deckTopSolo), t(T.deckFill),
    t(T.plankMid), t(T.plankLeft), t(T.plankRight), t(T.plankSolo),
    a(A.idle, 128, 160), a(A.dash, 128, 160), a(A.fire, 128, 160), a(A.dizzy, 128, 160), a(A.hurt, 128, 160), a(A.defeated, 128, 160),
    a(A.pod, 168, 104), a(A.podProp, 120, 24),
    a(A.ball, 32, 32), a(A.spiked, 44, 44), a(A.bomb, 44, 44), a(A.bombLit, 44, 44), a(A.shard, 16, 16), a(A.puff, 40, 40),
    a(A.bgSky, 1280, 720),
    a(A.bgClouds, 1280, 420),
  ];
}
