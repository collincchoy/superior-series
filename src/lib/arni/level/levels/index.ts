/**
 * Worlds and levels, in play order. Difficulty also sets how tough Rex is
 * (bossConfig). World 1 (levels 1–5): the volcanic jungle. World 2 (6–10):
 * Rex's Banana Factory. A level's id ("w2-3") is what saves are keyed by, so
 * it must never change once shipped.
 */
import { LEVEL_01 } from "./level01.js";
import { LEVEL_02 } from "./level02.js";
import { LEVEL_03 } from "./level03.js";
import { LEVEL_04 } from "./level04.js";
import { LEVEL_05 } from "./level05.js";
import { LEVEL_06 } from "./level06.js";
import { LEVEL_07 } from "./level07.js";
import { LEVEL_08 } from "./level08.js";
import { LEVEL_09 } from "./level09.js";
import { LEVEL_10 } from "./level10.js";

export type { Theme } from "../../assets.js";
import type { Theme } from "../../assets.js";
import type { BossId } from "../../bossDef.js";
import type { ChaseDef } from "../../chase.js";

export interface WorldDef {
  id: number;
  name: string;
  theme: Theme;
}

export const WORLDS: readonly WorldDef[] = [
  { id: 1, name: "Volcanic Jungle", theme: "volcano" },
  { id: 2, name: "Banana Factory", theme: "factory" },
];

export interface LevelDef {
  /** Stable save key: "w<world>-<place in world>". */
  id: string;
  world: number;
  /** Play order across the whole game, 1-based (shown on the level map). */
  number: number;
  name: string;
  theme: Theme;
  /** How the level ends: a boss arena, or the goal nest (`N`). Must match the level text. */
  goal: "boss" | "nest";
  /** Who waits in the arena at the end (boss levels only). */
  boss?: BossId;
  /** The boss starts on a throne, guarded by the minions in the arena (Rex's Throne). */
  bossOnThrone: boolean;
  /** 1–10; scales the boss. */
  difficulty: number;
  /** A scrolling chase (Avalanche Pass, Sky's airship): see chase.ts. */
  chase?: ChaseDef;
  rows: readonly string[];
}

const def = (number: number, name: string, theme: Theme, rows: readonly string[]): LevelDef => ({
  id: `w${Math.ceil(number / 5)}-${((number - 1) % 5) + 1}`,
  world: Math.ceil(number / 5),
  number,
  name,
  theme,
  difficulty: number,
  rows,
  goal: "boss",
  boss: "rex",
  bossOnThrone: number === 10,
});

export const LEVELS: readonly LevelDef[] = [
  def(1, "Sunny Start", "volcano", LEVEL_01),
  def(2, "Branch Hop", "volcano", LEVEL_02),
  def(3, "Thorny Trail", "volcano", LEVEL_03),
  def(4, "Lava Lake", "volcano", LEVEL_04),
  def(5, "Volcano Peak", "volcano", LEVEL_05),
  def(6, "Factory Gates", "factory", LEVEL_06),
  def(7, "Crate Canyon", "factory", LEVEL_07),
  def(8, "Peel Plant", "factory", LEVEL_08),
  def(9, "Rotten Row", "factory", LEVEL_09),
  def(10, "Rex's Throne", "factory", LEVEL_10),
];

export const LEVEL_IDS: readonly string[] = LEVELS.map((l) => l.id);

export function levelById(id: string): LevelDef | undefined {
  for (const l of LEVELS) if (l.id === id) return l;
  return undefined;
}

/** The level after this one in play order, or null after the last. */
export function nextLevelId(id: string): string | null {
  const i = LEVEL_IDS.indexOf(id);
  return i >= 0 && i < LEVEL_IDS.length - 1 ? LEVEL_IDS[i + 1] : null;
}
