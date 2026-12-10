/**
 * What Barnaby says about each item in his shop (Arni 2 Milestone 7.6, preview
 * only): one line per item, shown when the card is picked. Every item needs
 * one (the test checks), and a line fits the shop's strip (80 characters).
 */
import type { ShopItem } from "./shop.js";

export const HELLO_LINE = "Welcome, welcome! I used to work for Rex. Now I sell hats!";

export const SOLD_LINES: readonly string[] = ["Splendid choice!", "Pleasure doing business!"];

export const SUITS_LINE = "Oh, that suits you!";

export const BROKE_LINE = "Collect a few more coins and come back!";

export const ITEM_LINES: Record<string, string> = {
  "hat-party": "Every day is a birthday in this one!",
  "hat-crown": "Fit for a king. Rex never earned his, you know.",
  "hat-viking": "Horns on top. Please don't charge at anything.",
  "hat-propeller": "Doesn't fly. I tried it off the stall. Twice.",
  "hat-shades": "So cool, the bananas will need sunglasses too.",
  "hat-goat-horns": "Golden curly horns, for the one who beat the Goat King!",
  "hat-leaf-crown": "A gift from the raptors. Every last one hatched!",
  "hat-earmuffs": "A gift from the woollies. Toasty ears, all set!",
  "hat-snorkel": "A gift from the plesiosaurs. Dive, dive, dive!",
  "color-blue": "Blue as the lagoon, only drier.",
  "color-purple": "Purple like a berry. Please don't eat him.",
  "color-pink": "Pink! Bubblegum pink! Very brave of you.",
  "color-orange": "Orange like a sunset over Volcano Peak.",
  "color-red": "Red as lava, but much less hot.",
  "trail-sparkles": "Sparkles! Shiny, shiny sparkles all behind you.",
  "trail-bubbles": "Pop, pop, pop! Bubbles wherever you run.",
  "trail-leaves": "A trail of leaves. Very tidy, very green.",
  "acc-bow": "A bow tie for your buddy. Very dapper indeed!",
  "acc-halo": "A halo! Your buddy has been very good. Mostly.",
  "acc-cape": "A hero cape, so your buddy can save the day.",
  "fur-lamp": "A banana lamp for the valley. It glows at night!",
  "fur-parasol": "A parasol with a table, for picnics in the valley.",
  "nest-golden": "A golden nest! Only the best for your babies.",
  "treat-feather": "A magic feather: it catches one fall. One level only!",
  "treat-heart": "A heart snack. Eat it at the start of the next level.",
  "up-heart": "A fourth heart, every level. Worth every coin.",
  "up-powers": "Sticky Powers: your power-up stays after a game over.",
  "up-lucky": "Lucky Amber! Sometimes it's a power-up inside.",
  "up-start-power": "Start every level with a power-up. Fancy!",
};

/** The line for an item (a generic one for an item nobody has written about yet). */
export function itemLine(item: ShopItem): string {
  return ITEM_LINES[item.id] ?? "A fine item, if I may say so.";
}

/** The day's special, announced. */
export function specialLine(item: ShopItem, price: number): string {
  return `Today's special: ${item.name} for just ${price} coins!`;
}
