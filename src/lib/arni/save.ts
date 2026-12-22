/**
 * The Arni 2 save (v2), used only while the preview flag is on.
 *
 * It keys everything by level id ("w1-3"), remembers *which* eggs were
 * rescued (each one is a baby dino), and keeps a coin wallet. It is entirely
 * separate from the live game's save (saveV1.ts) and never writes that key.
 * carryOver.ts reads it once, to start a v2 save from the player's v1 progress.
 *
 * Corrupt, missing or blocked storage always falls back to a fresh save rather
 * than breaking the game.
 */
import { ACCOLADES, accoladeKey, accoladesEarned, awardsEggs, parseAccoladeKey } from "./accolades.js";
import { GOLDEN_BABY, SPECIAL_BABIES, babyById, type SpecialBabyId } from "./babies.js";
import { beatenBosses } from "./bosses.js";
import type { IntroId } from "./hubIntros.js";
import { eggsExpected, levelById, nextLevelId, type WorldId } from "./level/levels/index.js";
import { areaOfLevel, earnedEggs } from "./nest.js";
import type { ClassicPower } from "./powerups.js";
import { cleanShop } from "./shop.js";
import type { Trophies } from "./victory.js";

export const SAVE_KEY = "arni-save-v2";
/** The live game's save key (saveV1.ts). v2 never writes it; tests check that. */
export const V1_SAVE_KEY = "arni-save";
/** Set by a reset: the Arni 1 progress must not be carried over again (carryOver.ts). */
export const RESET_KEY = "arni-save-v2-reset";
const VERSION = 2;
/** Every hub introduction (hubIntros.ts `INTRO_IDS`; listed here so loading a save needs none of the hub). */
const HUB_INTROS: readonly IntroId[] = ["shop", "wishBook", "trophies"];

/** One finished run of a level. */
export interface LevelResult {
  /** Which of the level's eggs were found this run (by egg index). */
  eggs: boolean[];
  coins: number;
  trophies: Trophies;
  /** How long this run took (ms). Kept only for a perfect run (levelTimes.ts `isPerfect`); callers leave it out otherwise. */
  timeMs?: number;
}

/** Best-ever record for a beaten level. */
export interface LevelRecord {
  /** Every egg ever rescued here (by egg index). */
  eggs: boolean[];
  /** Best coins in a single run. */
  coins: number;
  trophies: Trophies;
  /**
   * Fastest perfect run (ms): the goal with every egg and every baddie in that
   * one run (levelTimes.ts). Missing until there is one. (Times saved under
   * `bestMs`, from before only perfect runs counted, are dropped on load.)
   */
  perfectMs?: number;
}

export interface Equipped {
  hat: string | null;
  color: string | null;
  trail: string | null;
  /** The timed power-up to start levels with (the Power Pack upgrade). */
  power: ClassicPower | null;
  /** The buddy's accessory (shop id), if one is worn. */
  accessory: string | null;
}

/**
 * One-run treats Arni is holding (the shop's feather and heart snack): at most
 * one of each, spent on the next level entered (treats.ts).
 */
export interface Treats {
  feather: boolean;
  heart: boolean;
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
  /** One-run treats bought and not yet spent. */
  treats: Treats;
  /** The baby (id) following Arni as a buddy, if any. */
  buddy: string | null;
  goatKeepFound: boolean;
  /** Met Brent on Captain Plantain's ship (brent.ts): he waits in the World Hub from then on. */
  brentFound: boolean;
  /** Said yes to Brent in the hub: Starry Encore (world 4-B) is found and its first level open. */
  encoreFound: boolean;
  /** Played the concert (concert.ts): Brent's VIP backstage pass is on the Trophy Board. */
  concertDone: boolean;
  /** The best concert score so far, 0 with none kept yet. */
  concertBest: number;
  goatModeUnlocked: boolean;
  goatModeOn: boolean;
  /** Hard mode's best results, kept apart from the normal run. */
  hard: Record<string, LevelRecord>;
  introSeen: boolean;
  /** World Hub's first-visit tour is over (tour.ts). */
  tourDone: boolean;
  /** Arni has walked over to Nana Tess on the first visit, and she explained buddies (keeperWalk.ts). */
  keeperTalkSeen: boolean;
  /** The one-time base-slam hint has been shown (slamHint.ts). */
  slamHintSeen: boolean;
  /** The end card has explained the stopwatch challenge once (levelTimes.ts). */
  stopwatchIntroSeen: boolean;
  /** Moved into the World Hub: the hub is the start screen and the old level map is gone. */
  movedIn: boolean;
  /**
   * Which baby hatched from which accolade egg: "w1-2#goal" (level id #
   * accolade) → baby id. Earned eggs without an entry are still waiting in the
   * nest (nest.ts). Saves from before the accolades keyed hatches by egg index
   * ("w1-2#0"); loading re-keys those onto the level's earned accolades, and
   * any left over keep their old key (see rekeyOldHatches).
   */
  hatched: Record<string, string>;
  /**
   * The ending has been seen to the end (Milestone 7): the credits finished.
   * It puts the hard mode door in the hub and the ending song in the jukebox,
   * and means later viewings of the ending can be skipped. (Rocco is saved
   * earlier, at the hatch: `roccoHome`.)
   */
  hardUnlocked: boolean;
  /**
   * Rocco has hatched and is home: saved at the hatch's pop, so closing the app
   * mid-ending never loses him. The ending counts as seen (hardUnlocked) only
   * when the credits finish; until then it replays as a first viewing.
   */
  roccoHome: boolean;
  /** The family photo from the end of the credits (familyPhoto.ts): it stands in the World Hub. */
  familyPhoto: boolean;
  /** Worlds whose boss has had its trophy and next door shown off in the hub (hubIntros.ts). */
  revealed: WorldId[];
  /** Hub introductions made: the shop, the Wish Book, the trophy board (hubIntros.ts). */
  introsSeen: IntroId[];
  /** The special-edition buddies unlocked with a secret code (unlockCodes.ts), in the order the codes were typed. */
  gifts: SpecialBabyId[];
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
    equipped: { hat: null, color: null, trail: null, power: null, accessory: null },
    treats: { feather: false, heart: false },
    buddy: null,
    goatKeepFound: false,
    brentFound: false,
    encoreFound: false,
    concertDone: false,
    concertBest: 0,
    familyPhoto: false,
    gifts: [],
    goatModeUnlocked: false,
    goatModeOn: false,
    hard: {},
    introSeen: false,
    tourDone: false,
    keeperTalkSeen: false,
    slamHintSeen: false,
    stopwatchIntroSeen: false,
    movedIn: false,
    hatched: {},
    hardUnlocked: false,
    roccoHome: false,
    revealed: [],
    introsSeen: [],
  };
}

/**
 * Rocco, the Golden Egg's baby, is yours once he has hatched (`roccoHome`; an
 * older save with the finished ending has him too). He is not in any level's
 * egg, so `hatched` never holds him: this is his record.
 */
export function hasRocco(s: SaveData): boolean {
  return s.roccoHome || s.hardUnlocked;
}

/** Goat mode on or off (the hub's goat statue; `?dev=goat` for testing). Nothing else changes. */
export function setGoatMode(s: SaveData, on: boolean): SaveData {
  return { ...s, goatModeOn: on };
}

export function isUnlocked(s: SaveData, levelId: string): boolean {
  return s.unlocked.indexOf(levelId) >= 0;
}

/**
 * Babies rescued so far: every accolade egg earned, plus any hatch kept from
 * before the accolades that no earned accolade has taken over yet.
 */
export function eggsRescued(s: SaveData): number {
  const earned = earnedEggs(s);
  return earned.length + Object.keys(s.hatched).filter((k) => earned.indexOf(k) < 0).length;
}

function mergeEggs(a: readonly boolean[], b: readonly boolean[]): boolean[] {
  const out: boolean[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) out.push(!!a[i] || !!b[i]);
  return out;
}

/** The faster of two times, either of which may be missing. */
function fastest(a: number | undefined, b: number | undefined): number | undefined {
  if (a === undefined) return b;
  return b === undefined ? a : Math.min(a, b);
}

/** A record with its best time, only when it has one (old records stay byte for byte). */
function withBest(r: LevelRecord, perfectMs: number | undefined): LevelRecord {
  return perfectMs === undefined ? r : { ...r, perfectMs };
}

/** A run's time, when its trophies make it a perfect run (the goal, every egg, every baddie). */
function perfectTime(next: LevelResult): number | undefined {
  const t = next.trophies;
  return t.goal && t.eggs && t.foes ? validTime(next.timeMs) : undefined;
}

/** Combine a record with a run of the same level: every egg found, best coins, any trophy, the fastest perfect run. */
function mergeRecord(prev: LevelRecord | undefined, next: LevelResult): LevelRecord {
  if (!prev) return withBest({ eggs: next.eggs.slice(), coins: next.coins, trophies: { ...next.trophies } }, perfectTime(next));
  return withBest({
    eggs: mergeEggs(prev.eggs, next.eggs),
    coins: Math.max(prev.coins, next.coins),
    trophies: {
      goal: prev.trophies.goal || next.trophies.goal,
      eggs: prev.trophies.eggs || next.trophies.eggs,
      coins: prev.trophies.coins || next.trophies.coins,
      foes: prev.trophies.foes || next.trophies.foes,
    },
  }, fastest(prev.perfectMs, perfectTime(next)));
}

/**
 * A level was won: keep the best record, bank the coins, and unlock the
 * next level (null when there isn't one).
 *
 * Every win banks *all* its coins, replays included, on purpose: replaying
 * levels to save up for the shop is part of the loop (docs/arni-2-plan.md,
 * "Coins and the shop"). Shop prices are tuned with that in mind.
 */
export function recordWin(s: SaveData, levelId: string, result: LevelResult, nextLevelId: string | null): SaveData {
  const record = mergeRecord(s.levels[levelId], result);
  const unlocked = nextLevelId && !isUnlocked(s, nextLevelId) ? s.unlocked.concat([nextLevelId]) : s.unlocked;
  const levels = { ...s.levels, [levelId]: record };
  return {
    ...s,
    unlocked,
    wallet: s.wallet + Math.max(0, result.coins),
    levels,
    // A newly earned accolade takes over a hatch left from before the accolades, if any.
    hatched: rekeyOldHatches(s.hatched, levels),
  };
}

// ── Loading ─────────────────────────────────────────────────────────

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown): number => (typeof v === "number" && isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const bool = (v: unknown): boolean => v === true;
/** A usable time (ms): a positive finite number, else undefined. */
function validTime(v: unknown): number | undefined {
  return typeof v === "number" && isFinite(v) && v > 0 ? Math.round(v) : undefined;
}

function cleanTrophies(v: unknown): Trophies {
  const t = isObj(v) ? v : {};
  return { goal: bool(t.goal), eggs: bool(t.eggs), coins: bool(t.coins), foes: bool(t.foes) };
}

function cleanRecords(v: unknown, known: readonly string[]): Record<string, LevelRecord> {
  const out: Record<string, LevelRecord> = {};
  if (!isObj(v)) return out;
  for (const id of known) {
    const r = v[id];
    if (!isObj(r)) continue;
    out[id] = withBest(
      {
        eggs: Array.isArray(r.eggs) ? r.eggs.map(bool) : [],
        coins: num(r.coins),
        trophies: cleanTrophies(r.trophies),
      },
      validTime(r.perfectMs),
    );
  }
  return out;
}

/** An old egg-index key ("w1-2#1"), as saves from before the accolades wrote them, or null. */
function oldEggKey(key: string): { levelId: string; index: number } | null {
  const m = /^(.+)#(\d+)$/.exec(key);
  if (!m || key !== `${m[1]}#${Number(m[2])}`) return null;
  const def = levelById(m[1]);
  const index = Number(m[2]);
  return def && index < eggsExpected(def) ? { levelId: m[1], index } : null;
}

/**
 * Converts hatches from before the accolades (keyed by egg index, "w1-2#0")
 * so no baby is ever lost. Per level, in egg order, each old hatch takes over
 * the next earned accolade not hatched yet (goal → clutch → enemies) and is
 * re-keyed to it ("w1-2#goal"). Old hatches left over (more hatches than
 * accolades earned so far) keep their old key: they still count as hatched
 * babies (the Buddy Book, sets, decorations, eggsRescued), and each takes over
 * the next accolade earned in its level. A level has 3 eggs and 3 accolades,
 * so an area never ends up with more babies than eggs.
 */
export function rekeyOldHatches(hatched: Record<string, string>, levels: Record<string, LevelRecord>): Record<string, string> {
  const old: Record<string, { key: string; index: number }[]> = {};
  for (const key of Object.keys(hatched)) {
    const k = oldEggKey(key);
    if (k) (old[k.levelId] = old[k.levelId] || []).push({ key, index: k.index });
  }
  const rename: Record<string, string> = {};
  let any = false;
  for (const id of Object.keys(old)) {
    const rec = levels[id];
    if (!rec || !awardsEggs(id)) continue;
    const queue = old[id].sort((a, b) => a.index - b.index);
    const earned = accoladesEarned(rec.trophies);
    for (const a of ACCOLADES) {
      const key = accoladeKey(id, a);
      if (!queue.length || earned.indexOf(a) < 0 || hatched[key]) continue;
      rename[queue.shift()!.key] = key;
      any = true;
    }
  }
  if (!any) return hatched;
  const out: Record<string, string> = {};
  for (const key of Object.keys(hatched)) out[rename[key] || key] = hatched[key];
  return out;
}

/**
 * Only hatches of an egg-awarding level that was beaten, into a baby of that
 * level's area, each baby once. Keys are accolade keys ("w1-2#goal"), or old
 * egg-index keys ("w1-2#0"), which are then re-keyed (rekeyOldHatches).
 */
function cleanHatched(v: unknown, levels: Record<string, LevelRecord>): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isObj(v)) return out;
  const seen: string[] = [];
  for (const key of Object.keys(v)) {
    const id = v[key];
    const baby = typeof id === "string" ? babyById(id) : undefined;
    const acc = parseAccoladeKey(key);
    const levelId = acc ? acc.levelId : (oldEggKey(key) || { levelId: null }).levelId;
    if (!levelId || !awardsEggs(levelId) || !levels[levelId] || !baby || seen.indexOf(baby.id) >= 0 || baby.area !== areaOfLevel(levelId)) continue;
    out[key] = baby.id;
    seen.push(baby.id);
  }
  return rekeyOldHatches(out, levels);
}

/** Special-edition buddies that exist, each once. */
function cleanGifts(v: unknown): SpecialBabyId[] {
  const out: SpecialBabyId[] = [];
  if (!Array.isArray(v)) return out;
  for (const id of v as unknown[]) for (const b of SPECIAL_BABIES) if (b.id === id && out.indexOf(b.id) < 0) out.push(b.id);
  return out;
}

/** Fill in missing fields and drop anything that doesn't fit the current game. */
function normalize(raw: Record<string, unknown>, levelIds: readonly string[]): SaveData {
  const base = emptySave(levelIds[0]);
  const unlocked = Array.isArray(raw.unlocked) ? levelIds.filter((id) => (raw.unlocked as unknown[]).indexOf(id) >= 0) : [];
  if (unlocked.indexOf(levelIds[0]) < 0) unlocked.unshift(levelIds[0]);
  const levels = cleanRecords(raw.levels, levelIds);
  // The level after every beaten one is open (a save from before its level existed, like the Lagoon's boss before World 5, never unlocked it).
  for (const id of Object.keys(levels)) {
    const next = nextLevelId(id);
    if (next && levelIds.indexOf(next) >= 0 && unlocked.indexOf(next) < 0) unlocked.push(next);
  }
  unlocked.sort((a, b) => levelIds.indexOf(a) - levelIds.indexOf(b));
  const eq = isObj(raw.equipped) ? raw.equipped : {};
  const hatched = cleanHatched(raw.hatched, levels);
  const shop = cleanShop(
    Array.isArray(raw.purchases) ? raw.purchases.filter((p): p is string => typeof p === "string") : [],
    { hat: str(eq.hat), color: str(eq.color), trail: str(eq.trail), power: str(eq.power), accessory: str(eq.accessory) },
    hatched,
  );
  const treats = isObj(raw.treats) ? { feather: bool(raw.treats.feather), heart: bool(raw.treats.heart) } : base.treats;
  const hardUnlocked = bool(raw.hardUnlocked);
  const roccoHome = bool(raw.roccoHome) || hardUnlocked;
  const gifts = cleanGifts(raw.gifts);
  // The buddy must be a hatched baby, Rocco once he is home, or a special-edition one whose code was used (buddy.ts decides who may become one).
  const buddies = Object.keys(hatched).map((k) => hatched[k]).concat(roccoHome ? [GOLDEN_BABY.id] : [], gifts);
  return {
    ...base,
    unlocked,
    levels,
    wallet: num(raw.wallet),
    purchases: shop.purchases,
    equipped: shop.equipped,
    treats,
    goatKeepFound: bool(raw.goatKeepFound),
    brentFound: bool(raw.brentFound),
    encoreFound: bool(raw.encoreFound),
    concertDone: bool(raw.concertDone),
    concertBest: num(raw.concertBest),
    familyPhoto: bool(raw.familyPhoto),
    goatModeUnlocked: bool(raw.goatModeUnlocked),
    goatModeOn: bool(raw.goatModeOn),
    hard: cleanRecords(raw.hard, levelIds),
    introSeen: bool(raw.introSeen),
    tourDone: bool(raw.tourDone),
    keeperTalkSeen: bool(raw.keeperTalkSeen),
    slamHintSeen: bool(raw.slamHintSeen),
    stopwatchIntroSeen: bool(raw.stopwatchIntroSeen),
    movedIn: bool(raw.movedIn),
    hatched,
    hardUnlocked,
    roccoHome,
    // A save from before the reveals: its bosses are old news.
    revealed: Array.isArray(raw.revealed) ? beatenBosses(levels).filter((w) => (raw.revealed as unknown[]).indexOf(w) >= 0) : beatenBosses(levels),
    introsSeen: Array.isArray(raw.introsSeen) ? HUB_INTROS.filter((id) => (raw.introsSeen as unknown[]).indexOf(id) >= 0) : [],
    gifts,
    buddy: typeof raw.buddy === "string" && buddies.indexOf(raw.buddy) >= 0 ? raw.buddy : null,
  };
}

/** The stored save as parsed, or null if there's none to use: missing, corrupt, another version, or blocked storage. */
function readSave(storage: StorageLike) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    return isObj(data) && data.version === VERSION ? data : null;
  } catch {
    return null;
  }
}

/** Is there a save to continue (the start menu)? One that would load as a fresh game doesn't count. */
export function hasSave(storage: StorageLike): boolean {
  return readSave(storage) !== null;
}

/**
 * Continue rather than New Game? Not for a save that holds only a secret
 * code's gift: typed in before ever playing, the first game is still to start.
 */
export function canContinue(storage: StorageLike): boolean {
  const raw = readSave(storage);
  if (!raw) return false;
  const giftOnly = cleanGifts(raw.gifts).length > 0 && !bool(raw.movedIn) && !(isObj(raw.levels) && Object.keys(raw.levels).length > 0);
  return !giftOnly;
}

/** Load the save for a game whose levels are `levelIds`, in play order. */
export function loadSave(storage: StorageLike, levelIds: readonly string[]): SaveData {
  try {
    const data = readSave(storage);
    return data ? normalize(data, levelIds) : emptySave(levelIds[0]);
  } catch {
    return emptySave(levelIds[0]);
  }
}

/** Wipe the v2 (preview) save: the next load starts fresh, and v1 progress isn't carried over again. Never touches the live v1 save. */
export function resetSave(storage: { setItem(key: string, value: string): void; removeItem(key: string): void }): void {
  try {
    storage.setItem(RESET_KEY, "1");
  } catch {
    // Storage full or blocked: still try to wipe the save.
  }
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    // Blocked storage: nothing was saved anyway.
  }
}

export function storeSave(storage: StorageLike, s: SaveData): void {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked (e.g. private browsing): progress just won't persist.
  }
}
