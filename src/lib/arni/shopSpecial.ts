/**
 * Barnaby's "today's special" (Arni 2 Milestone 7.6, preview only): one item a
 * day is a quarter off. A pure function of the date: it walks round the pool
 * one item per calendar day, so every item gets its turn and everyone sees the
 * same special on the same day.
 */
import { SHOP_ITEMS } from "./shop.js";

/** Items that can be the special: sold to everyone, never a prize, never locked, never the golden nest (the big sink). */
export const SPECIAL_POOL: readonly string[] = SHOP_ITEMS.filter((i) => !i.prize && !i.needs && i.id !== "nest-golden").map((i) => i.id);

const DAY_MS = 86400000;

/** The calendar day (local time) as a whole number: the time of day doesn't matter. */
export function dayNumber(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}

/** The special's item id on this day. */
export function specialIdFor(d: Date): string {
  const n = SPECIAL_POOL.length;
  return SPECIAL_POOL[((dayNumber(d) % n) + n) % n];
}
