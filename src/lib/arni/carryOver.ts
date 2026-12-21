/**
 * Arni 1 progress into Arni 2 (docs/arni-2-plan.md, "Milestone 9 decisions").
 * Run at boot with Arni 2 on: a device with an Arni 1 save and no Arni 2 save
 * gets one made from it, so the start menu says Continue. The Arni 1 save is
 * only ever read.
 *
 * Beaten levels and unlocks are kept, with a goal egg per beaten level and an
 * All Eggs egg where all 3 were found in one run (at most 20). Never an
 * All Baddies egg: Arni 1 didn't count them. The coins aren't added up:
 * everyone gets the same welcome gift.
 */
import { beatenBosses } from "./bosses.js";
import { nextLevelId } from "./level/levels/index.js";
import { RESET_KEY, emptySave, hasSave, storeSave, type LevelRecord, type SaveData, type StorageLike } from "./save.js";
import * as v1 from "./saveV1.js";

/** Coins every Arni 1 player starts Arni 2 with. */
export const WELCOME_COINS = 100;

/** An Arni 2 save from an Arni 1 one, or null if no level was beaten. */
export function convertV1(old: v1.SaveData): SaveData | null {
  const ids = v1.V1_LEVEL_IDS;
  const levels: Record<string, LevelRecord> = {};
  const unlocked = ids.slice(0, old.unlocked);
  const unlock = (id: string | null) => {
    if (id && unlocked.indexOf(id) < 0) unlocked.push(id);
  };
  ids.forEach((id, i) => {
    // Straight from storage, so its shape isn't a given.
    const best: unknown = old.best[i];
    if (typeof best !== "object" || !best) return;
    const { coins, trophies } = best as Partial<v1.LevelBest>;
    const all = !!trophies && trophies.eggs === true;
    levels[id] = {
      // Arni 1 kept how many eggs, not which: only a full set says for sure.
      eggs: [all, all, all],
      coins: typeof coins === "number" && isFinite(coins) ? Math.max(0, coins) : 0,
      trophies: { goal: true, eggs: all, coins: !!trophies && trophies.coins === true, foes: false },
    };
    unlock(id);
    unlock(nextLevelId(id));
  });
  if (!Object.keys(levels).length) return null;
  return { ...emptySave(ids[0]), unlocked, levels, wallet: WELCOME_COINS, revealed: beatenBosses(levels) };
}

/** Make the Arni 2 save from the Arni 1 one, if there's none yet and the player hasn't reset. True if it did. */
export function carryOverV1(storage: StorageLike): boolean {
  try {
    if (hasSave(storage) || storage.getItem(RESET_KEY)) return false;
    const s = convertV1(v1.loadSave(storage, v1.V1_LEVEL_IDS.length));
    if (!s) return false;
    storeSave(storage, s);
    return hasSave(storage);
  } catch {
    return false; // Blocked storage.
  }
}

/** Testing (the dev panel): let the next boot carry the Arni 1 save over again after a reset. */
export function forgetReset(storage: { removeItem(key: string): void }): void {
  try {
    storage.removeItem(RESET_KEY);
  } catch {
    // Blocked storage: nothing was remembered.
  }
}
