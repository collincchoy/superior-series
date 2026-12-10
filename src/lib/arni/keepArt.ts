/**
 * Art for Goat Keep, the secret goat dungeon (preview only; not loaded by any
 * scene yet). Files live in public/arni/assets/keep/. Keys are all `keep-*` so
 * they never collide with the live ASSETS manifest (or the `goat-*` skins).
 */
export const KEEP_ART = {
  // Terrain (64×64 tiles). `brick` is a standalone block; the rest join like ground-*.
  brick: "keep-brick",
  brickTop: "keep-brick-top",
  brickTopLeft: "keep-brick-top-left",
  brickTopRight: "keep-brick-top-right",
  brickTopSolo: "keep-brick-top-solo",
  brickFill: "keep-brick-fill",
  // One-way wooden scaffold (joins like branch-*: top surface at y≈4)
  ledgeLeft: "keep-ledge-left",
  ledgeMid: "keep-ledge-mid",
  ledgeRight: "keep-ledge-right",
  ledgeSolo: "keep-ledge-solo",
  // The guard's main door (2×3 tiles, bottom edge on the floor)
  door: "keep-door",
  doorOpen: "keep-door-open",
  /** The dim passage behind the open door (drawn behind Arni; the open frame goes in front). */
  doorPassage: "keep-door-passage",
  // Decorations
  banner: "keep-banner",
  torch: "keep-torch",
  torch2: "keep-torch-2",
  // Goats (all face left, feet at the bottom edge like banana-*.svg)
  billyRam: "keep-billy-ram",
  billyRamPaw: "keep-billy-ram-paw",
  billyRamCharge: "keep-billy-ram-charge",
  billyRamStunned: "keep-billy-ram-stunned",
  screamer: "keep-screamer",
  screamerScream: "keep-screamer-scream",
  shockwave: "keep-shockwave",
  fainter: "keep-fainter",
  fainterStiff: "keep-fainter-stiff",
  kid: "keep-kid",
  kidHop: "keep-kid-hop",
  // Cutie, the big guard and the melt moment
  cutie: "keep-cutie",
  cutieWalk: "keep-cutie-walk",
  guard: "keep-guard",
  guardMelted: "keep-guard-melted",
  heart: "keep-heart",
  // Boss: the Goat King
  goatKing: "keep-goat-king",
  goatKingCharge: "keep-goat-king-charge",
  goatKingDizzy: "keep-goat-king-dizzy",
  goatKingSeated: "keep-goat-king-seated",
  goatThrone: "keep-goat-throne",
  // Hub statues and the shop hat
  goatStatue: "keep-goat-statue",
  goldenGoat: "keep-golden-goat",
  hatGoatHorns: "keep-hat-goat-horns",
  // Backdrop
  bgSky: "keep-bg-sky",
  bgWalls: "keep-bg-walls",
} as const;

export type KeepArtKey = (typeof KEEP_ART)[keyof typeof KEEP_ART];

export interface KeepAsset {
  key: KeepArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every Goat Keep texture with its file and size, ready for a loader. */
export function keepAssetList(): KeepAsset[] {
  const a = (key: KeepArtKey, width = 64, height = 64): KeepAsset => ({
    key,
    file: `keep/${key.slice("keep-".length)}.svg`,
    width,
    height,
  });
  const K = KEEP_ART;
  return [
    a(K.brick),
    a(K.brickTop),
    a(K.brickTopLeft),
    a(K.brickTopRight),
    a(K.brickTopSolo),
    a(K.brickFill),
    a(K.ledgeLeft),
    a(K.ledgeMid),
    a(K.ledgeRight),
    a(K.ledgeSolo),
    a(K.door, 128, 192),
    a(K.doorOpen, 128, 192),
    a(K.doorPassage, 128, 192),
    a(K.banner, 48, 112),
    a(K.torch, 32, 64),
    a(K.torch2, 32, 64),
    a(K.billyRam, 88, 72),
    a(K.billyRamPaw, 88, 72),
    a(K.billyRamCharge, 88, 72),
    a(K.billyRamStunned, 88, 72),
    a(K.screamer, 64, 72),
    a(K.screamerScream, 64, 72),
    a(K.shockwave, 96, 96),
    a(K.fainter, 96, 64),
    a(K.fainterStiff, 96, 64),
    a(K.kid, 40, 40),
    a(K.kidHop, 40, 40),
    a(K.cutie, 48, 48),
    a(K.cutieWalk, 48, 48),
    a(K.guard, 128, 160),
    a(K.guardMelted, 128, 160),
    a(K.heart, 24, 24),
    a(K.goatKing, 192, 192),
    a(K.goatKingCharge, 192, 192),
    a(K.goatKingDizzy, 192, 192),
    a(K.goatKingSeated, 192, 192),
    a(K.goatThrone, 240, 320),
    a(K.goatStatue, 128, 176),
    a(K.goldenGoat, 128, 176),
    a(K.hatGoatHorns, 64, 40),
    a(K.bgSky, 1280, 720),
    a(K.bgWalls, 1280, 420),
  ];
}
