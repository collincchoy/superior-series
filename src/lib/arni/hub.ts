/**
 * World Hub, the Arni 2 hub (preview only): when you can move in, which
 * screen the game starts on, which world doors are open. Everything here is
 * worked out from the v2 save; only the move itself is stored (`movedIn`).
 * See docs/arni-2-plan.md, "Structure: World Hub".
 */
import { ACCOLADES, awardsEggs } from "./accolades.js";
import { meetBrent } from "./brent.js";
import { finishConcert } from "./concert.js";
import { GOAT_KING_LEVEL } from "./goatRewards.js";
import { ENCORE_WORLD, KEEP_WORLD, LEVELS, WORLDS, isSecretWorld, nextLevelId, secretWorldFound, type WorldId } from "./level/levels/index.js";
import type { Level } from "./level/parseLevel.js";
import type { PlayerInput } from "./input.js";
import { setGoatMode, type SaveData } from "./save.js";
import { V1_LEVEL_IDS } from "./saveV1.js";
import { tourStep } from "./tour.js";

/** All 10 v1 levels (Worlds 1–2) beaten in this save. */
export function v1Beaten(s: SaveData): boolean {
  return V1_LEVEL_IDS.every((id) => !!s.levels[id]);
}

/** The level map shows "Move into the World Hub". */
export function canMoveIn(s: SaveData): boolean {
  return v1Beaten(s) && !s.movedIn;
}

/** Most eggs Arni brings when moving in: a goal and a clutch egg per v1 level. */
export const MOVE_IN_EGGS_MAX = 2 * V1_LEVEL_IDS.length;

/**
 * Move into the World Hub. Rex ran off with the clutch, but Arni's v1 progress
 * turns into accolade eggs (docs/arni-2-plan.md, "Moving in and v1
 * carry-over"): a goal egg for every beaten v1 level, plus a clutch egg where
 * All Eggs was won in one run, and enemies never (v1 didn't track it), so at
 * most MOVE_IN_EGGS_MAX. Eggs found, coins and the rest stay as they were.
 */
export function moveIn(s: SaveData): SaveData {
  const levels = { ...s.levels };
  let eggs = 0;
  for (const id of V1_LEVEL_IDS) {
    const rec = levels[id];
    if (!rec) continue;
    const goal = rec.trophies.goal && eggs < MOVE_IN_EGGS_MAX;
    if (goal) eggs++;
    const clutch = rec.trophies.eggs && eggs < MOVE_IN_EGGS_MAX;
    if (clutch) eggs++;
    // foes is always cleared, even if one was won in the preview before moving
    // in: the move-in story hands over goal and clutch eggs only, so a foes
    // trophy here would be an enemies egg the intro never counted.
    levels[id] = { ...rec, trophies: { ...rec.trophies, goal, eggs: clutch, foes: false } };
  }
  return { ...s, levels, movedIn: true };
}

export type StartScreen = "select" | "intro" | "hub";

/** Where the game opens. With the preview off it's always today's level map. */
export function startScreen(s: SaveData, preview: boolean): StartScreen {
  if (!preview || !s.movedIn) return "select";
  return s.introSeen ? "hub" : "intro";
}

// ── Dev shortcut ────────────────────────────────────────────────────

/**
 * Preview-only testing shortcuts: `?dev=beat10` marks the 10 v1 levels beaten
 * in the preview save; `?dev=goat` / `?dev=nogoat` switch goat mode on / off;
 * `?dev=keep` / `?dev=nokeep` find (or forget) Goat Keep; `?dev=brent` / `?dev=nobrent` meet (or lose) Brent; `?dev=goatking`
 * finds the Keep, beats the Goat King and unlocks goat mode (every reward).
 */
export type DevAction = "beat10" | "goat" | "nogoat" | "keep" | "nokeep" | "goatking" | "brent" | "nobrent" | "concert" | "noconcert";

const DEV_ACTIONS = "beat10|goat|nogoat|keep|nokeep|goatking|brent|nobrent|concert|noconcert";

export function devAction(search: string): DevAction | null {
  const m = new RegExp("[?&]dev=(" + DEV_ACTIONS + ")(?:&|$)").exec(search);
  return m ? (m[1] as DevAction) : null;
}

/** What a dev shortcut does to the preview save. */
export function applyDevAction(s: SaveData, action: DevAction): SaveData {
  if (action === "beat10") return markV1Beaten(s);
  if (action === "keep") return findGoatKeep(s);
  if (action === "nokeep") return { ...s, goatKeepFound: false };
  if (action === "brent") return meetBrent(s);
  if (action === "nobrent") return { ...s, brentFound: false };
  if (action === "concert") return finishConcert(s);
  if (action === "noconcert") return { ...s, concertDone: false };
  if (action === "goatking") {
    const found = findGoatKeep(s);
    // Beats the King (his level's record), unless a real one is there already.
    const levels = found.levels[GOAT_KING_LEVEL] ? found.levels : { ...found.levels, [GOAT_KING_LEVEL]: { eggs: [], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } } };
    return { ...found, levels, goatModeUnlocked: true };
  }
  return setGoatMode(s, action === "goat");
}

/** The query string without the `dev=` shortcut (it's applied once, then dropped from the URL). */
export function withoutDevAction(search: string): string {
  return search.replace(new RegExp("([?&])dev=(?:" + DEV_ACTIONS + ")(&|$)"), (_m, pre: string, post: string) => (post ? pre : "")).replace(/^\?$/, "");
}

/** Every v1 level beaten (no eggs, no coins) unless it already was; nothing else changes. */
export function markV1Beaten(s: SaveData): SaveData {
  const levels = { ...s.levels };
  const unlocked = s.unlocked.slice();
  const unlock = (id: string | null) => {
    if (id && unlocked.indexOf(id) < 0) unlocked.push(id);
  };
  for (const id of V1_LEVEL_IDS) {
    if (!levels[id]) levels[id] = { eggs: [false, false, false], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } };
    unlock(id);
    unlock(nextLevelId(id));
  }
  return { ...s, levels, unlocked };
}

// ── Doors ───────────────────────────────────────────────────────────

/**
 * `open`: walk in. `locked`: beat the world before first. `soon`: no levels yet.
 * `hidden`: a secret world not found yet (no door at all).
 */
export type DoorState = "open" | "locked" | "soon" | "hidden";

/** Indexes into LEVELS of one world's levels, in play order. */
export function levelListFor(world: WorldId): number[] {
  const out: number[] = [];
  LEVELS.forEach((l, i) => {
    if (l.world === world) out.push(i);
  });
  return out;
}

/** The world's last level (its boss), or null if the world has no levels. */
function bossLevelId(world: WorldId): string | null {
  const list = levelListFor(world);
  return list.length ? LEVELS[list[list.length - 1]].id : null;
}

/** The numbered world before this one (its boss unlocks this world's door), or null for the first. */
export function previousWorld(world: WorldId): WorldId | null {
  const numbered = WORLDS.filter((w) => !w.secret);
  const i = numbered.findIndex((w) => w.id === world);
  return i > 0 ? numbered[i - 1].id : null;
}

export function doorState(s: SaveData, world: WorldId): DoorState {
  if (!WORLDS.some((w) => w.id === world) || levelListFor(world).length === 0) return "soon";
  // A secret world's door appears, already open, once it's found (Goat Keep: its secret exit).
  // Starry Encore has no door at all: Brent, in the hub, is the way in.
  if (isSecretWorld(world)) return world === KEEP_WORLD && s.goatKeepFound ? "open" : "hidden";
  const previous = previousWorld(world);
  if (!previous) return "open";
  const before = bossLevelId(previous);
  return before && s.levels[before] ? "open" : "locked";
}

/** Found Goat Keep (Avalanche Pass's secret exit): its hub door appears and its first level opens. */
export function findGoatKeep(s: SaveData): SaveData {
  const first = LEVELS[levelListFor(KEEP_WORLD)[0]].id;
  if (s.goatKeepFound && s.unlocked.indexOf(first) >= 0) return s;
  return { ...s, goatKeepFound: true, unlocked: s.unlocked.indexOf(first) >= 0 ? s.unlocked : s.unlocked.concat([first]) };
}

/** Said yes to Brent in the hub: Starry Encore is found and its first level opens (no door appears). */
export function findEncore(s: SaveData): SaveData {
  const first = LEVELS[levelListFor(ENCORE_WORLD)[0]].id;
  if (s.encoreFound && s.unlocked.indexOf(first) >= 0) return s;
  return { ...s, encoreFound: true, unlocked: s.unlocked.indexOf(first) >= 0 ? s.unlocked : s.unlocked.concat([first]) };
}

/**
 * Using something in the hub (a door, the nest, the shop, the jukebox, the
 * goat statue): WHIP only. Not JUMP, and not ↑ either (↑ jumps too), so
 * hopping around near a door never walks Arni in by accident.
 */
export function hubInteract(input: PlayerInput): boolean {
  return input.attack;
}

export interface HubDoor {
  world: WorldId;
  tx: number;
  ty: number;
}

/** The world each of the hub's doors (`D`) leads to, left to right: Goat Keep's (world 3-B) is up on the branch beside World 3's. */
const HUB_DOOR_WORLDS: readonly WorldId[] = ["1", "2", "3", KEEP_WORLD, "4", "5"];

/** The hub's doors (`D`), left to right. */
export function hubDoors(level: Level): HubDoor[] {
  return level.spawns
    .filter((sp) => sp.kind === "door")
    .sort((a, b) => a.tx - b.tx)
    .flatMap((d, i) => (i < HUB_DOOR_WORLDS.length ? [{ world: HUB_DOOR_WORLDS[i], tx: d.tx, ty: d.ty }] : []));
}

const eggCounts: Record<string, number> = {};

/**
 * Accolade eggs in the whole game (3 per egg-awarding level), for the hub's
 * babies counter. A secret world's (Goat Keep's) count only once it's found:
 * no spoilers.
 */
export function totalEggs(keepFound: boolean, encoreFound = false): number {
  const k = `${keepFound}-${encoreFound}`;
  if (eggCounts[k] === undefined) {
    let n = 0;
    for (const l of LEVELS) if ((!isSecretWorld(l.world) || secretWorldFound(l.world, keepFound, encoreFound)) && awardsEggs(l.id)) n += ACCOLADES.length;
    eggCounts[k] = n;
  }
  return eggCounts[k];
}

/** Back to the hub from a world: in front of its door, or beside Brent for Starry Encore, which has none. */
export function hubReturn(world: WorldId | undefined): { door?: WorldId; atBrent?: boolean } {
  if (!world) return {};
  return world === ENCORE_WORLD ? { atBrent: true } : { door: world };
}

/** sessionStorage key: the last hub door Arni went through this visit. */
export const LAST_DOOR_KEY = "arni-last-door";

/**
 * Which door the hub starts in front of: the one asked for, else (Arni 2
 * preview) the last one used this visit. Not on the walkthrough's first visit,
 * nor right after the ending, nor when a spot (nest, shop, statue) was asked for.
 */
export function hubStartDoor(o: { hub: { door?: WorldId; atNest?: boolean; atShop?: boolean; atGoatStatue?: boolean; atBrent?: boolean; atBoard?: boolean; atTimes?: boolean; party?: boolean }; last: string | null; save: SaveData }): WorldId | undefined {
  const h = o.hub;
  if (h.door) return h.door;
  if (h.atNest || h.atShop || h.atGoatStatue || h.atBrent || h.atBoard || h.atTimes || h.party || tourStep(o.save)) return undefined;
  const known = WORLDS.filter((w) => w.id === o.last)[0];
  return known ? known.id : undefined;
}
