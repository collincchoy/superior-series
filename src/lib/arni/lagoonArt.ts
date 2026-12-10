/**
 * Art for World 4, the Lagoon (preview only). Files live in
 * public/arni/assets/lagoon-terrain/ (tiles; same size and anchor as the
 * volcano originals they replace in a `lagoon` level, via themed()) and
 * public/arni/assets/lagoon/ (decoration, streaks, bubbles, backdrop).
 * Keys are all `lagoon-*`, so they never collide with the live manifest.
 */
export const LAGOON_TERRAIN = {
  groundTop: "lagoon-t-ground-top",
  groundTopLeft: "lagoon-t-ground-top-left",
  groundTopRight: "lagoon-t-ground-top-right",
  groundTopSolo: "lagoon-t-ground-top-solo",
  groundFill: "lagoon-t-ground-fill",
  ledgeMid: "lagoon-t-ledge-mid",
  ledgeLeft: "lagoon-t-ledge-left",
  ledgeRight: "lagoon-t-ledge-right",
  ledgeSolo: "lagoon-t-ledge-solo",
  rock: "lagoon-t-rock",
  spikes: "lagoon-t-spikes",
  sand: "lagoon-t-sand",
  jelly: "lagoon-t-jelly",
  /** The Baby Arni doorway, carved in sand. */
  mouseHole: "lagoon-t-mousehole",
} as const;

export const LAGOON_ART = {
  seaweed: "lagoon-seaweed",
  coral: "lagoon-coral",
  /** Flows right; the Currents system flips and turns it. */
  currentStreak: "lagoon-current-streak",
  bubble: "lagoon-bubble",
  bgSky: "lagoon-bg-sky",
  bgReef: "lagoon-bg-reef",
  // Minions (feet at the bottom edge). The shark is 96×56, the Puffnana 64×72; the shark's alert
  // frame is the telegraph and lunge, its flop frame is stranded or worn out; the Puffnana's
  // puffed frame has its spikes out.
  peelShark: "lagoon-peel-shark",
  peelSharkAlert: "lagoon-peel-shark-alert",
  peelSharkFlop: "lagoon-peel-shark-flop",
  puffnana: "lagoon-puffnana",
  puffnanaPuffed: "lagoon-puffnana-puffed",
} as const;

export type LagoonArtKey = (typeof LAGOON_ART)[keyof typeof LAGOON_ART] | (typeof LAGOON_TERRAIN)[keyof typeof LAGOON_TERRAIN];

export interface LagoonAsset {
  key: LagoonArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every Lagoon texture with its file and size, ready for a loader. */
export function lagoonAssetList(): LagoonAsset[] {
  const t = (key: LagoonArtKey): LagoonAsset => ({ key, file: `lagoon-terrain/${key.slice("lagoon-t-".length)}.svg`, width: 64, height: 64 });
  const a = (key: LagoonArtKey, width: number, height: number): LagoonAsset => ({ key, file: `lagoon/${key.slice("lagoon-".length)}.svg`, width, height });
  const T = LAGOON_TERRAIN;
  const A = LAGOON_ART;
  return [
    t(T.groundTop), t(T.groundTopLeft), t(T.groundTopRight), t(T.groundTopSolo), t(T.groundFill),
    t(T.ledgeMid), t(T.ledgeLeft), t(T.ledgeRight), t(T.ledgeSolo),
    t(T.rock), t(T.spikes), t(T.sand), t(T.jelly), t(T.mouseHole),
    a(A.seaweed, 64, 96),
    a(A.coral, 64, 64),
    a(A.currentStreak, 160, 32),
    a(A.bubble, 16, 16),
    a(A.bgSky, 1280, 720),
    a(A.bgReef, 1280, 420),
    a(A.peelShark, 96, 56),
    a(A.peelSharkAlert, 96, 56),
    a(A.peelSharkFlop, 96, 56),
    a(A.puffnana, 64, 72),
    a(A.puffnanaPuffed, 64, 72),
  ];
}
