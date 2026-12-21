/**
 * Art for Captain Plantain and his ship (World 4's boss; preview only). Files
 * live in public/arni/assets/plantain/ (sprites, cannonball, backdrop) and
 * public/arni/assets/plantain-terrain/ (64×64 ship tiles, the same size and
 * anchor as the volcano originals they replace in a `ship` level, via themed()).
 * Keys are all `plantain-*`, so they never collide with the live manifest.
 */
export const PLANTAIN_TERRAIN = {
  deckTop: "plantain-t-deck-top",
  deckTopLeft: "plantain-t-deck-top-left",
  deckTopRight: "plantain-t-deck-top-right",
  deckTopSolo: "plantain-t-deck-top-solo",
  deckFill: "plantain-t-deck-fill",
  plankMid: "plantain-t-plank-mid",
  plankLeft: "plantain-t-plank-left",
  plankRight: "plantain-t-plank-right",
  plankSolo: "plantain-t-plank-solo",
} as const;

export const PLANTAIN_ART = {
  // The Captain (128×160, faces left, feet at the bottom edge).
  idle: "plantain-idle",
  fire: "plantain-fire",
  stunned: "plantain-stunned",
  hurt: "plantain-hurt",
  /** In his crow's nest (phase 3). */
  nest: "plantain-nest",
  defeated: "plantain-defeated",
  cannonball: "plantain-cannonball",
  /** A missed ball lying on the deck: cracked and smoking, no lit fuse. */
  dud: "plantain-dud",
  /** His roller: spiked, so it reads as one to jump, not to whip (44×44). */
  spiked: "plantain-spiked",
  /** Phase 3's slow, sinking banana. */
  depthBanana: "plantain-depth-banana",
  /** A banana pirate of his crew (64×80, faces left, feet at the bottom edge): walking, slashing, and hanging from a rope. */
  pirate: "plantain-pirate",
  pirateSlash: "plantain-pirate-slash",
  pirateSwing: "plantain-pirate-swing",
  /** A rope for the crew to swing in on (12×64: hangs from its top end, stretched to the rope's length). */
  rope: "plantain-rope",
  bgSky: "plantain-bg-sky",
  bgShips: "plantain-bg-ships",
} as const;

export type PlantainArtKey = (typeof PLANTAIN_ART)[keyof typeof PLANTAIN_ART] | (typeof PLANTAIN_TERRAIN)[keyof typeof PLANTAIN_TERRAIN];

export interface PlantainAsset {
  key: PlantainArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every Plantain texture with its file and size, ready for a loader. */
export function plantainAssetList(): PlantainAsset[] {
  const t = (key: PlantainArtKey): PlantainAsset => ({ key, file: `plantain-terrain/${key.slice("plantain-t-".length)}.svg`, width: 64, height: 64 });
  const a = (key: PlantainArtKey, width: number, height: number): PlantainAsset => ({ key, file: `plantain/${key.slice("plantain-".length)}.svg`, width, height });
  const T = PLANTAIN_TERRAIN;
  const A = PLANTAIN_ART;
  return [
    t(T.deckTop), t(T.deckTopLeft), t(T.deckTopRight), t(T.deckTopSolo), t(T.deckFill),
    t(T.plankMid), t(T.plankLeft), t(T.plankRight), t(T.plankSolo),
    a(A.idle, 128, 160), a(A.fire, 128, 160), a(A.stunned, 128, 160), a(A.hurt, 128, 160), a(A.nest, 128, 160), a(A.defeated, 128, 160),
    a(A.cannonball, 32, 32), a(A.dud, 32, 32), a(A.spiked, 44, 44),
    a(A.depthBanana, 32, 32),
    a(A.pirate, 64, 80), a(A.pirateSlash, 64, 80), a(A.pirateSwing, 64, 80), a(A.rope, 12, 64),
    a(A.bgSky, 1280, 720),
    a(A.bgShips, 1280, 420),
  ];
}
