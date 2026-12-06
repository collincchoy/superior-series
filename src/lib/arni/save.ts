/**
 * Saved progress (in the browser's localStorage).
 *
 * v2 keys everything by level id ("w1-3"), remembers *which* eggs were rescued
 * (each one is a baby dino), and keeps a coin wallet. It lives under its own
 * key: a v1 save is read once and migrated, but never overwritten, so an old
 * cached copy of the game can't clobber v2 progress.
 *
 * Corrupt, missing or blocked storage always falls back to a fresh save rather
 * than breaking the game.
 */
import type { Trophies } from "./victory.js";
import { V1_LEVEL_IDS } from "./saveV1.js";

export const SAVE_KEY = "arni-save-v2";
export const V1_SAVE_KEY = "arni-save";
const VERSION = 2;
/** Every v1 level hides exactly 3 eggs (checked by the level tests). */
const V1_EGGS_PER_LEVEL = 3;

/** One finished run of a level. */
export interface LevelResult {
  /** Which of the level's eggs were found this run (by egg index). */
  eggs: boolean[];
  coins: number;
  trophies: Trophies;
}

/** Best-ever record for a beaten level. */
export interface LevelRecord {
  /** Every egg ever rescued here (by egg index). */
  eggs: boolean[];
  /** Best coins in a single run. */
  coins: number;
  trophies: Trophies;
}

export interface Equipped {
  hat: string | null;
  color: string | null;
  trail: string | null;
}

export interface SaveData {
  version: number;
  /** Level ids that can be played. */
  unlocked: string[];
  /** Beaten levels' best results. */
  levels: Record<string, LevelRecord>;
  /** Coins banked from every win, to spend in the shop. */
  wallet: number;
  /** Shop item ids bought. */
  purchases: string[];
  equipped: Equipped;
  /** Buddy species following Arni, if any. */
  buddy: string | null;
  goatKeepFound: boolean;
  goatModeUnlocked: boolean;
  goatModeOn: boolean;
  /** Hard mode's best results, kept apart from the normal run. */
  hard: Record<string, LevelRecord>;
  introSeen: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function emptySave(firstLevelId: string): SaveData {
  return {
    version: VERSION,
    unlocked: [firstLevelId],
    levels: {},
    wallet: 0,
    purchases: [],
    equipped: { hat: null, color: null, trail: null },
    buddy: null,
    goatKeepFound: false,
    goatModeUnlocked: false,
    goatModeOn: false,
    hard: {},
    introSeen: false,
  };
}

export function isUnlocked(s: SaveData, levelId: string): boolean {
  return s.unlocked.indexOf(levelId) >= 0;
}

/** Babies rescued so far: every egg ever found, in every level. */
export function eggsRescued(s: SaveData): number {
  let n = 0;
  for (const id of Object.keys(s.levels)) n += s.levels[id].eggs.filter(Boolean).length;
  return n;
}

function mergeEggs(a: readonly boolean[], b: readonly boolean[]): boolean[] {
  const out: boolean[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) out.push(!!a[i] || !!b[i]);
  return out;
}

/**
 * A level was won: keep the best record, bank the coins, and unlock the
 * next level (null when there isn't one).
 *
 * Every win banks *all* its coins, replays included, on purpose: replaying
 * levels to save up for the shop is part of the loop (docs/arni-2-plan.md,
 * "Coins and the shop"). Shop prices are tuned with that in mind.
 */
function mergeRecord(prev: LevelRecord | undefined, next: LevelRecord): LevelRecord {
  if (!prev) return { eggs: next.eggs.slice(), coins: next.coins, trophies: { ...next.trophies } };
  return {
    eggs: mergeEggs(prev.eggs, next.eggs),
    coins: Math.max(prev.coins, next.coins),
    trophies: {
      goal: prev.trophies.goal || next.trophies.goal,
      eggs: prev.trophies.eggs || next.trophies.eggs,
      coins: prev.trophies.coins || next.trophies.coins,
    },
  };
}

export function recordWin(s: SaveData, levelId: string, result: LevelResult, nextLevelId: string | null): SaveData {
  const record = mergeRecord(s.levels[levelId], result);
  const unlocked = nextLevelId && !isUnlocked(s, nextLevelId) ? s.unlocked.concat([nextLevelId]) : s.unlocked;
  return {
    ...s,
    unlocked,
    wallet: s.wallet + Math.max(0, result.coins),
    levels: { ...s.levels, [levelId]: record },
  };
}

// ── Loading ─────────────────────────────────────────────────────────

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown): number => (typeof v === "number" && isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const bool = (v: unknown): boolean => v === true;

function cleanTrophies(v: unknown): Trophies {
  const t = isObj(v) ? v : {};
  // `rex` was this trophy's name before it meant "beat the boss or reached the nest".
  return { goal: bool(t.goal) || bool(t.rex), eggs: bool(t.eggs), coins: bool(t.coins) };
}

function cleanRecords(v: unknown, known: readonly string[]): Record<string, LevelRecord> {
  const out: Record<string, LevelRecord> = {};
  if (!isObj(v)) return out;
  for (const id of known) {
    const r = v[id];
    if (!isObj(r)) continue;
    out[id] = {
      eggs: Array.isArray(r.eggs) ? r.eggs.map(bool) : [],
      coins: num(r.coins),
      trophies: cleanTrophies(r.trophies),
    };
  }
  return out;
}

/** Fill in missing fields and drop anything that doesn't fit the current game. */
function normalize(raw: Record<string, unknown>, levelIds: readonly string[]): SaveData {
  const base = emptySave(levelIds[0]);
  const unlocked = Array.isArray(raw.unlocked) ? levelIds.filter((id) => (raw.unlocked as unknown[]).indexOf(id) >= 0) : [];
  if (unlocked.indexOf(levelIds[0]) < 0) unlocked.unshift(levelIds[0]);
  const eq = isObj(raw.equipped) ? raw.equipped : {};
  return {
    ...base,
    unlocked,
    levels: cleanRecords(raw.levels, levelIds),
    wallet: num(raw.wallet),
    purchases: Array.isArray(raw.purchases) ? raw.purchases.filter((p): p is string => typeof p === "string") : [],
    equipped: { hat: str(eq.hat), color: str(eq.color), trail: str(eq.trail) },
    buddy: str(raw.buddy),
    goatKeepFound: bool(raw.goatKeepFound),
    goatModeUnlocked: bool(raw.goatModeUnlocked),
    goatModeOn: bool(raw.goatModeOn),
    hard: cleanRecords(raw.hard, levelIds),
    introSeen: bool(raw.introSeen),
  };
}

/**
 * Convert a v1 save (levels by index, egg *counts*) to v2. Egg counts become
 * the first N eggs rescued, and the wallet starts with every best coin score.
 * v1 indexes map through the frozen V1_LEVEL_IDS, so adding or reordering
 * levels later can't shift anyone's progress; ids not in `levelIds` are dropped.
 */
export function migrateV1(raw: unknown, levelIds: readonly string[]): SaveData {
  const s = emptySave(levelIds[0]);
  if (!isObj(raw) || raw.version !== 1 || typeof raw.unlocked !== "number" || !isObj(raw.best)) return s;
  const known = (id: string) => levelIds.indexOf(id) >= 0;
  const unlockedCount = Math.max(1, Math.min(V1_LEVEL_IDS.length, Math.floor(raw.unlocked)));
  const unlocked = V1_LEVEL_IDS.slice(0, unlockedCount).filter(known);
  s.unlocked = levelIds.filter((id) => unlocked.indexOf(id) >= 0 || id === levelIds[0]);
  for (let i = 0; i < V1_LEVEL_IDS.length; i++) {
    const b = raw.best[i];
    const id = V1_LEVEL_IDS[i];
    if (!isObj(b) || !known(id)) continue;
    const found = Math.min(V1_EGGS_PER_LEVEL, num(b.eggs));
    const eggs: boolean[] = [];
    for (let e = 0; e < V1_EGGS_PER_LEVEL; e++) eggs.push(e < found);
    const coins = num(b.coins);
    s.levels[id] = { eggs, coins, trophies: cleanTrophies(b.trophies) };
    s.wallet += coins;
  }
  return s;
}

/**
 * v1 only knows *how many* eggs were found in a level, not which. Raise v2's
 * count to v1's, marking the lowest unfound eggs, and never above it: the
 * result never claims more eggs than one of the two saves has proof of.
 */
function catchUpEggs(v2Eggs: readonly boolean[], v1Count: number): boolean[] {
  const eggs = v2Eggs.slice();
  while (eggs.length < V1_EGGS_PER_LEVEL) eggs.push(false);
  let missing = v1Count - eggs.filter(Boolean).length;
  for (let i = 0; i < eggs.length && missing > 0; i++) {
    if (!eggs[i]) {
      eggs[i] = true;
      missing--;
    }
  }
  return eggs;
}

/**
 * Fold v1 progress into a v2 save: unlocks, rescued eggs, best coins and
 * trophies only ever grow. The wallet is left alone (it was seeded once by
 * migrateV1, and v1 keeps no coin totals), so coins never double-count.
 */
function catchUpWithV1(s: SaveData, fromV1: SaveData, levelIds: readonly string[]): SaveData {
  const unlocked = levelIds.filter((id) => isUnlocked(s, id) || isUnlocked(fromV1, id));
  const levels: Record<string, LevelRecord> = { ...s.levels };
  for (const id of Object.keys(fromV1.levels)) {
    const old = fromV1.levels[id];
    const merged = mergeRecord(levels[id], { ...old, eggs: [] });
    levels[id] = { ...merged, eggs: catchUpEggs(levels[id] ? levels[id].eggs : [], old.eggs.filter(Boolean).length) };
  }
  return { ...s, unlocked, levels };
}

function readV1(storage: StorageLike, levelIds: readonly string[]): SaveData | null {
  try {
    const old = storage.getItem(V1_SAVE_KEY);
    return old ? migrateV1(JSON.parse(old), levelIds) : null;
  } catch {
    return null;
  }
}

/**
 * Load the save for a game whose levels are `levelIds`, in play order.
 * The live game (preview off) keeps writing the v1 save, so v1 progress is
 * folded in on every load: v2 is never behind what the kids have played.
 */
export function loadSave(storage: StorageLike, levelIds: readonly string[]): SaveData {
  const fromV1 = readV1(storage, levelIds);
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (raw) {
      const data: unknown = JSON.parse(raw);
      if (isObj(data) && typeof data.version === "number" && data.version > VERSION) {
        // Saved by a newer game (e.g. this is an old cached copy): keep it safe
        // before this version's first save writes over the key.
        const backup = `${SAVE_KEY}-backup-v${data.version}`;
        if (storage.getItem(backup) === null) storage.setItem(backup, raw);
      }
      if (!isObj(data) || data.version !== VERSION) return fromV1 ?? emptySave(levelIds[0]);
      const s = normalize(data, levelIds);
      return fromV1 ? catchUpWithV1(s, fromV1, levelIds) : s;
    }
  } catch {
    // Corrupt JSON or blocked storage: fall through.
  }
  return fromV1 ?? emptySave(levelIds[0]);
}

export function storeSave(storage: StorageLike, s: SaveData): void {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked (e.g. private browsing): progress just won't persist.
  }
}
