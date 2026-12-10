/**
 * The living hub's talk (Arni 2 preview, Milestone 7.6): what Nana Tess and
 * Barnaby point the player at, and what the missing-trophies board lists. All
 * of it is worked out from the save, so nothing extra is stored.
 * Design: docs/arni-2-plan.md, "Structure: World Hub".
 */
import type { Accolade } from "./accolades.js";
import { doorState } from "./hub.js";
import { LEVELS, WORLDS, isSecretWorld, levelsInPlay, type LevelDef, type WorldId } from "./level/levels/index.js";
import { keeperGreeting } from "./nestKeeper.js";
import { isUnlocked, type SaveData } from "./save.js";
import { levelTrophies } from "./trophyRow.js";

/** One level on the missing-trophies board. */
export interface BoardEntry {
  levelId: string;
  name: string;
  world: WorldId;
  /** The trophies not earned yet, in the usual order (Clear, 3/3 eggs, All baddies). */
  missing: Accolade[];
}

/** A level the player can walk into: unlocked (or beaten) and in a world whose door is open. */
function playable(s: SaveData, l: LevelDef): boolean {
  return (isUnlocked(s, l.id) || !!s.levels[l.id]) && doorState(s, l.world) === "open";
}

/**
 * Levels with a missing trophy that the player can start, in play order (the
 * missing-trophies board). A secret world's levels show only once it's found;
 * levels that award no trophies (the Goat King's throne) never show.
 */
export function boardEntries(s: SaveData): BoardEntry[] {
  const out: BoardEntry[] = [];
  for (const l of levelsInPlay(true, s.goatKeepFound)) {
    if (!playable(s, l)) continue;
    const row = levelTrophies(s, l.id);
    if (!row) continue;
    const missing = row.filter((t) => !t.earned).map((t) => t.accolade);
    if (missing.length) out.push({ levelId: l.id, name: l.name, world: l.world, missing });
  }
  return out;
}

/** What the hub's talkers point at next: a world that just opened, a missing trophy, or nothing. */
export type HubNudge = { kind: "world"; world: WorldId } | { kind: "trophy"; levelId: string; accolade: Accolade } | { kind: "none" };

/** An open numbered world (after World 1) none of whose levels has been beaten: new to the player. */
function newWorld(s: SaveData): WorldId | null {
  for (const w of WORLDS) {
    if (isSecretWorld(w.id) || w.id === "1") continue;
    if (doorState(s, w.id) !== "open") continue;
    if (!LEVELS.some((l) => l.world === w.id && !!s.levels[l.id])) return w.id;
  }
  return null;
}

/** A newly opened world comes first, then the first missing trophy in play order. */
export function hubNudge(s: SaveData): HubNudge {
  const world = newWorld(s);
  if (world) return { kind: "world", world };
  const first = boardEntries(s)[0];
  if (first) return { kind: "trophy", levelId: first.levelId, accolade: first.missing[0] };
  return { kind: "none" };
}

const worldName = (w: WorldId): string => WORLDS.filter((x) => x.id === w)[0]?.name ?? "a new world";
const levelName = (id: string): string => LEVELS.filter((l) => l.id === id)[0]?.name ?? "a level";

/**
 * Nana Tess's hello. Eggs to hatch and her old greeting for babies stay
 * first; once the nest is quiet she points at the next thing to do.
 */
export function keeperLine(s: SaveData, waiting: number, hasBabies: boolean): string {
  if (waiting > 0) return keeperGreeting(waiting, hasBabies);
  const n = hubNudge(s);
  if (n.kind === "world") return `${worldName(n.world)} is open! Go and see what's there.`;
  if (n.kind === "trophy") {
    const name = levelName(n.levelId);
    if (n.accolade === "goal") return `${name} is waiting for you. Give it a go!`;
    if (n.accolade === "clutch") return `There are eggs still hiding in ${name}. Find all 3 in one run!`;
    return `Can you beat every baddie in ${name}? Eggs are waiting for you there.`;
  }
  return keeperGreeting(0, hasBabies);
}

/** Barnaby's patter at his stall: the same pointers, said as a trader would. */
export function shopkeeperLine(s: SaveData): string {
  const n = hubNudge(s);
  if (n.kind === "world") return `Psst! ${worldName(n.world)} just opened. Folks say there are coins lying around out there!`;
  if (n.kind === "trophy") {
    const name = levelName(n.levelId);
    if (n.accolade === "goal") return `Fancy some coins? ${name} has plenty. Just reach the end!`;
    if (n.accolade === "clutch") return `I hear ${name} hides 3 eggs. Bring them all home in one go!`;
    return `Clear out every baddie in ${name} and I bet you'll find coins!`;
  }
  return "Take a look at my wares. A little something for everyone!";
}

/** The first row of a long list to show, keeping `selected` on screen (`rows` rows fit). */
export function boardWindow(selected: number, count: number, rows: number): number {
  const last = Math.max(0, count - rows);
  return Math.min(last, Math.max(0, selected - rows + 1));
}
