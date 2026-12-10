/**
 * Scenery for the airship deck (the finale's stage 2; preview only): hull planks, a rail, masts and
 * rigging, the balloon above, and the clouds that rush past. Files live in
 * public/arni/assets/skyrex-deck/. Keys are all `skyrex-d-*`, so they never collide with the live
 * manifest or Sky Rex's own art (skyRexArt.ts). All scenery, no creatures: goat mode has nothing
 * to turn into a goat here (goatCoverage.ts lists the family as non-creature art).
 */
export const DECK_ART = {
  /** 64×64, tiles sideways: wooden hull planking with nails. */
  hull: "skyrex-d-hull",
  /** 64×64, tiles sideways: a balustrade; its feet are the bottom edge (sits on the deck). */
  rail: "skyrex-d-rail",
  /** 96×512: a mast with a yardarm and ratlines; its foot is the bottom edge. */
  mast: "skyrex-d-mast",
  /** 384×320: stays running from a mast's head down to the deck on its right; flip it for the other side. */
  rigging: "skyrex-d-rigging",
  /** 640×560: the balloon's envelope, with the ropes of its basket at the bottom edge. */
  balloon: "skyrex-d-balloon",
  cloudA: "skyrex-d-cloud-a",
  cloudB: "skyrex-d-cloud-b",
} as const;

export type DeckArtKey = (typeof DECK_ART)[keyof typeof DECK_ART];

export interface DeckAsset {
  key: DeckArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every deck texture with its file and size, ready for a loader. */
export function deckAssetList(): DeckAsset[] {
  const a = (key: DeckArtKey, width: number, height: number): DeckAsset => ({ key, file: `skyrex-deck/${key.slice("skyrex-d-".length)}.svg`, width, height });
  const A = DECK_ART;
  return [a(A.hull, 64, 64), a(A.rail, 64, 64), a(A.mast, 96, 512), a(A.rigging, 384, 320), a(A.balloon, 640, 560), a(A.cloudA, 256, 96), a(A.cloudB, 192, 72)];
}
