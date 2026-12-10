/**
 * World Hub doors in their world's look (Arni 2 preview, Milestone 7.6): a
 * lava-rock arch for World 1, a riveted steel one for the factory, an icy one
 * for the Peaks, a coral one for the Lagoon and a cloud one for the Sky. Each is
 * drawn on the plain door's 112×160 canvas with its sign plate in the same
 * place, so Doors writes the world number on it just the same. Goat Keep's
 * door has its own art (keepExtraArt.ts). Preview-only, never in the live
 * ASSETS manifest. Goat mode leaves doors as they are.
 */
import type { WorldId } from "./level/levels/index.js";

/** The worlds with their own door, and the texture key of each. */
export const HUB_DOOR_ART: Partial<Record<WorldId, string>> = {
  "1": "hubdoor-1",
  "2": "hubdoor-2",
  "3": "hubdoor-3",
  "4": "hubdoor-4",
  "5": "hubdoor-5",
};

export const HUB_DOOR_SIZE = { width: 112, height: 160 } as const;

export interface HubDoorAsset {
  key: string;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

export function hubDoorAssetList(): HubDoorAsset[] {
  return (Object.keys(HUB_DOOR_ART) as WorldId[]).map((w) => {
    const key = HUB_DOOR_ART[w] as string;
    return { key, file: `hubdoor/${key.slice("hubdoor-".length)}.svg`, ...HUB_DOOR_SIZE };
  });
}

/** The door texture for a world: its own look in the preview, else the plain stone door. */
export function hubDoorKey(world: WorldId, exists: (key: string) => boolean): string {
  const own = HUB_DOOR_ART[world];
  return own && exists(own) ? own : "hub-door";
}
