/**
 * How each rarity looks, in one place, so the Buddy Book, the hatch card and
 * Nana Tess's guide all agree. Common is plain (no highlight), rare is green
 * (no shine), super-rare is shiny gold, and legendary (Rocco only) is shiny
 * gold with a rainbow edge.
 */
import type { Rarity } from "./babies.js";

/** The rarities an egg can hatch, and Rocco's. */
export const RARITY_ORDER: readonly Rarity[] = ["common", "rare", "super", "legendary"];

export function rarityRank(r: Rarity): number {
  return RARITY_ORDER.indexOf(r);
}

export interface RarityStyle {
  label: string;
  /** The colour's name, for words: "green", "gold". */
  name: string;
  /** Slot frame colour and stroke width (game px). */
  frame: number;
  frameWidth: number;
  /** A coloured frame at all (common is plain). */
  highlight: boolean;
  /** Sparkles and a shimmer. */
  shiny: boolean;
  /** Legendary only: the frame cycles through the rainbow. */
  rainbow: boolean;
  /** The label pill on cards. */
  badgeBg: string;
  badgeText: string;
  /** The glow behind an egg that is about to hatch this rarity. */
  glow: number;
}

export const RARITY_STYLE: Record<Rarity, RarityStyle> = {
  common: { label: "Common", name: "plain", frame: 0xc9b48a, frameWidth: 3, highlight: false, shiny: false, rainbow: false, badgeBg: "#f3e9d2", badgeText: "#5c3a1a", glow: 0xfff6e0 },
  rare: { label: "Rare", name: "green", frame: 0x3fae4a, frameWidth: 6, highlight: true, shiny: false, rainbow: false, badgeBg: "#3fae4a", badgeText: "#ffffff", glow: 0x8be08f },
  super: { label: "Super-rare", name: "gold", frame: 0xf2b705, frameWidth: 7, highlight: true, shiny: true, rainbow: false, badgeBg: "#f2b705", badgeText: "#271f40", glow: 0xffd36a },
  // Not a rarity you can hatch: the buddies from a secret code.
  special: { label: "Special Edition", name: "pink", frame: 0xff6f91, frameWidth: 8, highlight: true, shiny: true, rainbow: true, badgeBg: "#ff6f91", badgeText: "#271f40", glow: 0xffc1d0 },
  legendary: { label: "Legendary", name: "gold", frame: 0xf2b705, frameWidth: 8, highlight: true, shiny: true, rainbow: true, badgeBg: "#f2b705", badgeText: "#271f40", glow: 0xffd36a },
};

/** "#3fae4a" for a frame colour, for text styles. */
export function hexColor(n: number): string {
  return `#${n.toString(16).padStart(6, "0")}`;
}
