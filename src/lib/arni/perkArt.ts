/**
 * The buddy perks' icons (Arni 2 preview): one drawn 64×64 SVG per perk (and a heart for the buddies with none), for
 * the Buddy Book, the hatch card, the pause menu and Nana Tess's guide. Loaded
 * with the preview art (BootScene), never from the live manifest.
 */
export type PerkIconKey = "perk-magnet" | "perk-radar" | "perk-fluff" | "perk-tough" | "perk-catch" | "perk-sure-footed" | "perk-encore" | "perk-roar" | "perk-fun";

export interface PerkAsset {
  key: PerkIconKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

const KEYS: readonly PerkIconKey[] = ["perk-magnet", "perk-radar", "perk-fluff", "perk-tough", "perk-catch", "perk-sure-footed", "perk-encore", "perk-roar", "perk-fun"];

export function perkAssetList(): PerkAsset[] {
  return KEYS.map((key) => ({ key, file: `perks/${key.slice("perk-".length)}.svg`, width: 64, height: 64 }));
}
