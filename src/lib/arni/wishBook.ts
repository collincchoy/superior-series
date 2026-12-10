/**
 * Barnaby's Wish Book (Arni 2 preview): every hub decoration on one page per
 * kind, so players can see what's left to unlock and how. Got ones show in
 * colour, wishes as a silhouette with what unlocks them (and a counter for
 * the baby milestones), and secrets not found yet as a "???" card that gives
 * nothing away. Worked out from the save, like the decorations themselves.
 * The hub only shows a faint outline where each wish will stand; the book
 * (opened from Barnaby's shop) is where they're explained.
 */
import { DECORATIONS, decorAsset, type DecorId, type WishGroup } from "./decorations.js";
import type { SaveData } from "./save.js";

export type WishState = "got" | "wish" | "secret";

export interface WishEntry {
  id: DecorId;
  state: WishState;
  /** "???" for a secret not found yet. */
  name: string;
  /** What unlocks it (a secret's nudge while hidden). */
  hint: string;
  /** The texture to draw ("" for a secret: the card shows a "?"). */
  asset: string;
  /** Baby counters, capped at the goal; null for boss trophies and secrets. */
  progress: { have: number; need: number } | null;
}

export interface WishSection {
  id: WishGroup;
  title: string;
  entries: WishEntry[];
}

export const WISH_SECTIONS: readonly { id: WishGroup; title: string }[] = [
  { id: "trophies", title: "Boss trophies" },
  { id: "babies", title: "Baby rewards" },
  { id: "secrets", title: "Secrets" },
];

/** The book's pages, in WISH_SECTIONS order (entries in DECORATIONS order). `showAll`: the dev switch. */
export function wishBook(s: SaveData, showAll: boolean): WishSection[] {
  return WISH_SECTIONS.map((sec) => ({
    ...sec,
    entries: DECORATIONS.filter((d) => d.group === sec.id).map((d): WishEntry => {
      const got = showAll || d.unlocked(s);
      if (!got && d.secret) return { id: d.id, state: "secret", name: "???", hint: d.secretHint ?? "A secret!", asset: "", progress: null };
      const p = d.progress ? d.progress(s) : null;
      return { id: d.id, state: got ? "got" : "wish", name: d.name, hint: d.hint, asset: decorAsset(d, s), progress: p ? { have: Math.min(p.have, p.need), need: p.need } : null };
    }),
  }));
}

/** How many decorations you've got, out of all of them (secrets included). */
export function wishCount(s: SaveData, showAll: boolean): { got: number; total: number } {
  return { got: showAll ? DECORATIONS.length : DECORATIONS.filter((d) => d.unlocked(s)).length, total: DECORATIONS.length };
}
