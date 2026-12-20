/**
 * Brent Smith, of Shinedown (the Encore bonus world, docs/arni-encore-spec.md):
 * lost on Captain Plantain's ship after rocking out too hard. Arni finds him
 * on a platform off the path in w4-5; after that he waits in the World Hub by
 * the World 4 door, and talking to him there starts the Encore world.
 *
 * His art is preview-only (World 4 is) and loads from this module's list,
 * never from the live ASSETS manifest.
 */
import type { DialogueScript } from "./dialogue.js";
import type { SaveData } from "./save.js";

/** His name, in one place. */
export const BRENT_NAME = "Brent Smith";

export const BRENT_ART = {
  idle: "rocker-idle",
  sing: "rocker-sing",
} as const;

export type BrentArtKey = (typeof BRENT_ART)[keyof typeof BRENT_ART];

export interface BrentAsset {
  key: BrentArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Both poses share one canvas (feet on the bottom edge, facing right). */
export const BRENT_SIZE = { width: 128, height: 160 } as const;

export function brentAssetList(): BrentAsset[] {
  const a = (key: BrentArtKey): BrentAsset => ({ key, file: `rocker/${key.slice("rocker-".length)}.svg`, ...BRENT_SIZE });
  return [a(BRENT_ART.idle), a(BRENT_ART.sing)];
}

/** Where he is: on the ship until Arni meets him, then in the World Hub for good. */
export function brentWhere(s: SaveData): "ship" | "hub" {
  return s.brentFound ? "hub" : "ship";
}

/** Arni met him on the ship (saved as soon as the talk opens). The same save back if he already had. */
export function meetBrent(s: SaveData): SaveData {
  return s.brentFound ? s : { ...s, brentFound: true };
}

/** What he asks when Arni talks to him in the hub. */
export const BRENT_HUB_PROMPT = "Okay, ready to rock?";

/** The meeting on the ship. Original lines: no song titles or lyrics. */
export const MEET_BRENT: DialogueScript = [
  { speaker: "brent", text: "Hey hey! What's up? It's me, Brent Smith, from Shinedown!" },
  { speaker: "stage", text: "(fans scream from somewhere far away)", sfx: "fan-scream" },
  { speaker: "brent", text: "I'm so glad you found me. I was playing a concert, then suddenly I blacked out. From rockin' out too hard, I'm sure." },
  { speaker: "brent", text: "When I woke up, I was on this banana boat! I've got a spare VIP backstage pass for you if you help me find my way back." },
  { speaker: "arni", picture: "way-home" },
  { speaker: "brent", text: "Alright, Shinedown Nation, come find me back at the World Hub!" },
];
