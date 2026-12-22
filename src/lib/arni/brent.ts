/**
 * Brent Smith, of Shinedown (the Encore bonus world, docs/arni-encore-spec.md):
 * lost on Captain Plantain's ship after rocking out too hard. Arni finds him
 * on a platform off the path in w4-5; after that he waits in the World Hub by
 * the World 4 door, and talking to him there opens the Encore world's level map.
 *
 * His art is preview-only (World 4 is) and loads from this module's list,
 * never from the live ASSETS manifest.
 */
import { TILE_SIZE } from "./constants.js";
import type { DialogueScript } from "./dialogue.js";
import { UPPER_TY } from "./hubFloors.js";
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

/** The hub talk the first time: it leads straight to Starry Encore's level map. */
export const BRENT_HUB_FIRST: DialogueScript = [
  { speaker: "brent", text: "Hey, it's you! Thanks for rescuing me!" },
  { speaker: "brent", text: "I found a way back to my concert, but I'm going to need your help. Ready to rock? Let's go!" },
];

/** Every visit after that: one quick line, then the map. */
export const BRENT_HUB_AGAIN: DialogueScript = [{ speaker: "brent", text: "Back for an encore? Let's rock!" }];

/** What he says in the hub (once Starry Encore is found, the short one). */
export function brentHubScript(s: SaveData): DialogueScript {
  return s.encoreFound ? BRENT_HUB_AGAIN : BRENT_HUB_FIRST;
}

/** The meeting on the ship. Original lines: no song titles or lyrics. */
export const MEET_BRENT: DialogueScript = [
  { speaker: "brent", text: "Hey hey! What's up? It's me, Brent Smith, from Shinedown!" },
  { speaker: "stage", text: "(fans scream from somewhere far away)", sfx: "fan-scream" },
  { speaker: "brent", text: "I'm so glad you found me. I was playing a concert, then suddenly I blacked out. From rockin' out too hard, I'm sure." },
  { speaker: "brent", text: "When I woke up, I was on this banana boat! I've got a spare VIP backstage pass for you if you help me find my way back." },
  { speaker: "arni", picture: "way-home" },
  { speaker: "brent", text: "Alright, Shinedown Nation, come find me back at the World Hub!" },
];

/** On the ship he's there only until Arni meets him (and only in the preview, which World 4 already needs). */
export function brentShowsOnShip(s: SaveData, preview: boolean): boolean {
  return preview && brentWhere(s) === "ship";
}

// ── Near him: the "!" and the WHIP prompt ───────────────────────────

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Arni this close to him (px across) gets the "!". */
export const BRENT_NOTICE_PX = 5 * TILE_SIZE;

/** Where WHIP talks to him: a box around his feet, a bit wider than his art (Arni's hitbox is narrower than his sprite). */
export function brentReach(foot: { x: number; y: number }): Box {
  const half = BRENT_SIZE.width / 2 + 40;
  return { left: foot.x - half, right: foot.x + half, top: foot.y - BRENT_SIZE.height, bottom: foot.y };
}

/** Far away; close enough for his "!"; or in reach (WHIP talks). */
export type BrentCue = "far" | "notice" | "talk";

export function brentCue(arni: Box, foot: { x: number; y: number }): BrentCue {
  const r = brentReach(foot);
  if (arni.left < r.right && arni.right > r.left && arni.top < r.bottom && arni.bottom > r.top) return "talk";
  const dx = Math.abs((arni.left + arni.right) / 2 - foot.x);
  const dy = Math.abs(arni.bottom - foot.y);
  return dx <= BRENT_NOTICE_PX && dy <= 6 * TILE_SIZE ? "notice" : "far";
}

// ── In the hub ──────────────────────────────────────────────────────

/** Where he waits in the hub: between the World 4 and World 5 doors (tile; feet on the row's bottom edge). */
export function brentHubSpot(): { tx: number; ty: number } {
  return { tx: 36, ty: UPPER_TY };
}
