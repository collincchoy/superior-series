/** Coins and hidden dino eggs. */
import type { Level } from "./level/parseLevel.js";

export interface Score {
  coins: number;
  eggs: number;
  eggsTotal: number;
  /**
   * Which eggs were found, by egg index: eggs are numbered in the order they
   * appear in the level's spawns (row by row), so each one is a specific baby.
   */
  eggsFound: boolean[];
}

export function initialScore(level: Level): Score {
  const eggsTotal = level.spawns.filter((s) => s.kind === "egg").length;
  const eggsFound: boolean[] = [];
  for (let i = 0; i < eggsTotal; i++) eggsFound.push(false);
  return { coins: 0, eggs: 0, eggsTotal, eggsFound };
}

export function addCoins(s: Score, n: number): Score {
  return { ...s, coins: s.coins + n };
}

export function collectEgg(s: Score, index: number): Score {
  if (index < 0 || index >= s.eggsTotal || s.eggsFound[index]) return s;
  const eggsFound = s.eggsFound.slice();
  eggsFound[index] = true;
  return { ...s, eggs: s.eggs + 1, eggsFound };
}
