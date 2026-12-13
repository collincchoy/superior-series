/**
 * Where the scenes read and write progress. With the preview flag off (the
 * live game) it's the frozen v1 save, byte for byte as before, so players'
 * saves don't change until Arni 2 ships. With it on, it's the separate v2
 * save, which never reads or writes the v1 key.
 */
import { LEVEL_IDS, LEVELS, LIVE_LEVEL_COUNT, levelsInPlay, nextLevelId } from "./level/levels/index.js";
import * as v2 from "./save.js";
import * as v1 from "./saveV1.js";
import type { Trophies } from "./victory.js";

export interface WinResult {
  /** Which of the level's eggs were found this run. */
  eggsFound: boolean[];
  coins: number;
  trophies: Trophies;
  /** How long the run took (ms). Arni 2 preview only: it becomes the level's best time when faster. */
  timeMs?: number;
}

export interface MapEntry {
  unlocked: boolean;
  /** Best trophies ever earned, once the level has been beaten. */
  trophies?: Trophies;
  /** Arni 2 preview only: which eggs were ever found here, and the best coins in a run. */
  eggs?: boolean[];
  coins?: number;
}

/** Record a won level (by index into LEVELS). */
export function saveWin(storage: v2.StorageLike, preview: boolean, levelIndex: number, result: WinResult): void {
  if (!preview) {
    const s = v1.recordWin(v1.loadSave(storage, LIVE_LEVEL_COUNT), levelIndex, {
      eggs: result.eggsFound.filter(Boolean).length,
      coins: result.coins,
      trophies: { rex: result.trophies.goal, eggs: result.trophies.eggs, coins: result.trophies.coins },
    });
    v1.storeSave(storage, s);
    return;
  }
  const id = LEVELS[levelIndex].id;
  const s = v2.recordWin(v2.loadSave(storage, LEVEL_IDS), id, { eggs: result.eggsFound.slice(), coins: result.coins, trophies: result.trophies, timeMs: result.timeMs }, nextLevelId(id));
  v2.storeSave(storage, s);
}

/** Per level (same order as LEVELS): open or locked, and trophies so far. */
export function loadLevelMap(storage: v2.StorageLike, preview: boolean): MapEntry[] {
  if (!preview) {
    const s = v1.loadSave(storage, LIVE_LEVEL_COUNT);
    return levelsInPlay(false).map((_, i) => {
      const best = s.best[i];
      if (!best) return { unlocked: v1.isUnlocked(s, i) };
      const t = best.trophies;
      return { unlocked: v1.isUnlocked(s, i), trophies: { goal: t.rex, eggs: t.eggs, coins: t.coins, foes: false } };
    });
  }
  const s = v2.loadSave(storage, LEVEL_IDS);
  return LEVELS.map((l) => {
    const rec = s.levels[l.id];
    return rec
      ? { unlocked: v2.isUnlocked(s, l.id), trophies: rec.trophies, eggs: rec.eggs.slice(), coins: rec.coins }
      : { unlocked: v2.isUnlocked(s, l.id) };
  });
}

/** The preview (v2) save. Only for Arni 2 features, which run with the flag on. */
export function loadPreviewSave(storage: v2.StorageLike): v2.SaveData {
  return v2.loadSave(storage, LEVEL_IDS);
}

/** Change the preview (v2) save and store it. Never touches the live v1 save. */
export function updatePreviewSave(storage: v2.StorageLike, change: (s: v2.SaveData) => v2.SaveData): v2.SaveData {
  const s = change(loadPreviewSave(storage));
  v2.storeSave(storage, s);
  return s;
}
