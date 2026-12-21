/**
 * The Buddy Book's layout maths and words (pure, so it's tested): tabs that
 * always fit the panel, short tab labels, and which baby is picked first on a
 * page.
 */
import type { BabyHome } from "./babies.js";
import type { BookSlot } from "./buddy.js";

export const BOOK_TITLE = "Buddy Book";

/** A tab narrower than this shows only its icon and count. */
export const TAB_MIN_LABEL_W = 150;
/** Tabs never get wider than this, even with only one or two pages. */
const TAB_MAX_W = 240;

/** `n` tabs side by side between `left` and `right` (centres and widths), centred when they don't fill it. */
export function tabLayout(n: number, left: number, right: number, gap: number): { x: number; w: number }[] {
  if (n <= 0) return [];
  const w = Math.floor(Math.min(TAB_MAX_W, (right - left - gap * (n - 1)) / n));
  const total = n * w + gap * (n - 1);
  const start = left + (right - left - total) / 2;
  return Array.from({ length: n }, (_, i) => ({ x: start + i * (w + gap) + w / 2, w }));
}

const TAB_LABEL: Record<BabyHome, string> = {
  jungle: "Jungle",
  factory: "Factory",
  peaks: "Peaks",
  lagoon: "Lagoon",
  sky: "Sky",
  goat: "Goat Keep",
  gallery: "Encore",
  finale: "Rocco",
  special: "Special",
};

export function bookTabLabel(area: BabyHome): string {
  return TAB_LABEL[area];
}

/** Where the selection starts on a page: your buddy, else the first hatched baby, else the first slot. */
export function firstSelection(slots: readonly BookSlot[], buddyId: string | null): number {
  const mine = buddyId ? slots.findIndex((s) => s.baby.id === buddyId) : -1;
  if (mine >= 0) return mine;
  const hatched = slots.findIndex((s) => s.hatched);
  return hatched >= 0 ? hatched : 0;
}
