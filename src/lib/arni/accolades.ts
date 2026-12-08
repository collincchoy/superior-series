/**
 * A level's 3 accolades (Arni 2, preview only; Milestone 5.5). Each one earned
 * is one hatchable egg:
 * - `goal`: finish the level its way (the exit gate, or beat the boss);
 * - `clutch`: find all 3 of its eggs in ONE run (the All Eggs trophy);
 * - `enemies`: beat every minion placed in its map in one run (All Baddies).
 * They're read from the level's best trophies, so the save stores nothing new.
 * Design: docs/arni-2-plan.md, "Earning an egg: 3 accolades per level".
 */
import { countsAsFoe, isEnemyKind } from "./combat.js";
import { splitOnDefeat, type MinionKind } from "./enemyAi.js";
import { eggsExpected, levelById, type LevelDef } from "./level/levels/index.js";
import { parseLevel, type Level } from "./level/parseLevel.js";
import type { FoeCount, Trophies } from "./victory.js";

export type Accolade = "goal" | "clutch" | "enemies";

/** In the order they're shown, hatched and converted. */
export const ACCOLADES: readonly Accolade[] = ["goal", "clutch", "enemies"];

/** An accolade egg's save key: "w1-2#goal". */
export function accoladeKey(levelId: string, accolade: Accolade): string {
  return `${levelId}#${accolade}`;
}

export function parseAccoladeKey(key: string): { levelId: string; accolade: Accolade } | null {
  const m = /^(.+)#(goal|clutch|enemies)$/.exec(key);
  return m ? { levelId: m[1], accolade: m[2] as Accolade } : null;
}

/** The accolades a level's trophies hold, in order. */
export function accoladesEarned(t: Trophies): Accolade[] {
  const out: Accolade[] = [];
  if (t.goal) out.push("goal");
  if (t.eggs) out.push("clutch");
  if (t.foes) out.push("enemies");
  return out;
}

/** Levels whose accolades are eggs: every level but a secret world's boss (the Goat King's throne). */
export function awardsEggs(levelId: string): boolean {
  const def = levelById(levelId);
  return !!def && eggsExpected(def) > 0;
}

/** How many foes one minion is: 0 if it doesn't count (fainting goats), a Mush 3 (it splits in two). */
export function foeWeight(kind: MinionKind): number {
  if (!countsAsFoe(kind)) return 0;
  let n = 1;
  for (const k of splitOnDefeat(kind)) n += foeWeight(k);
  return n;
}

/**
 * Beatable minions placed in a level's map, Mush splits included. Not boss
 * summons, respawns, icicles, fainting goats, Cutie or the goat guard.
 */
export function placedMinions(level: Level): number {
  let n = 0;
  for (const s of level.spawns) if (isEnemyKind(s.kind)) n += foeWeight(s.kind);
  return n;
}

/** On a boss level the boss counts as one more foe. */
export function withBoss(minions: FoeCount, boss: "none" | "standing" | "beaten"): FoeCount {
  if (boss === "none") return minions;
  return { total: minions.total + 1, left: minions.left + (boss === "standing" ? 1 : 0) };
}

const foesCache: Record<string, number> = {};

/** Everything to beat for a level's enemies accolade: its placed minions, plus its boss. */
export function levelFoes(def: LevelDef): number {
  if (foesCache[def.id] === undefined) foesCache[def.id] = placedMinions(parseLevel(def.rows)) + (def.goal === "boss" ? 1 : 0);
  return foesCache[def.id];
}
