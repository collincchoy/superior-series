/**
 * Cutie the guide (Arni 2 preview, The Ram Halls w3b-2): the same Cutie as
 * Avalanche Pass's scout (cutieScout.ts), sitting in the corner of a dead end.
 * If Arni hangs around there long enough to look stuck, she bleats "this
 * way!", leaves her corner and hops off ahead of him, stop by stop, waiting
 * at each until he catches up. On the last ledge she stops, shouts
 * "COWABUNGAAAH!" and dives down the hole he needs (K2's chute), all the way
 * to the floor at its bottom. If he leaves the dead end before then, her
 * clock starts over: he wasn't stuck. If the dead end has a key, her clock
 * waits until he has it: she's there to guide, not to hurry him off. Walking
 * right up to her wakes her at once, key or no key: he's asking. If he
 * runs on ahead and drops down the hole before her, she slips away too.
 *
 * A level has her through `LevelDef.cutieGuide` (not a `u`, which means a
 * follower and needs a main door M).
 *
 * Pure: the scene system (CutieScout, which draws the guide too) draws her and plays the sounds.
 * Design: docs/arni-keep-levels.md K2 step 7.
 */
import { TILE_SIZE as T } from "./constants.js";
import type { Level, TilePos } from "./level/parseLevel.js";
import { TILE_PROPS } from "./level/legend.js";
import type { ScoutEvent } from "./cutieScout.js";

/**
 * The scout's events, plus shout (on the last ledge: "COWABUNGAAAH!") and leave (Arni went on
 * without her, so she slips away where she is).
 */
export type GuideEvent = ScoutEvent | "shout" | "leave";

/** A rectangle of tiles, inclusive. */
export interface TileZone {
  tx0: number;
  ty0: number;
  tx1: number;
  ty1: number;
}

export interface GuideDef {
  /** The tile she sits in at the start (feet on the floor below): the dead end's corner. */
  at: TilePos;
  /** "Here": while Arni's feet are in these tiles, her clock runs. */
  zone: TileZone;
  /** The tiles she hops to, in order (feet on the floor below). The last is the bottom of the hole: she dives there and is gone. */
  stops: readonly TilePos[];
  /** A key in the dead end (its tile): her clock doesn't run until Arni has it. */
  waitForKey?: TilePos;
}

export const GUIDE = {
  /** Arni has to be here this long before she decides he's stuck (ms). */
  lingerMs: 6000,
  /** …or he walks right up to her (px between his feet and hers, on her floor): she wakes at once, key or no key. */
  touchPx: 1.5 * T,
  /** She calls at least this long at each stop before hopping on, so the bubble reads (ms). */
  minCallMs: 1200,
  /** She hops on once Arni is this close (px, horizontally) to where she's standing. */
  closePx: 4 * T,
  /** A hop from one stop to the next. */
  hopMs: 650,
  /** On the last ledge: "COWABUNGAAAH!", growing and wiggling, before the dive. */
  shoutMs: 1400,
  /** The dive: a leap over the hole, then the fall all the way down. */
  diveMs: 1300,
  /** While calling she bleats every so often. */
  callEveryMs: 2200,
} as const;

/** Where she stands (feet): her corner, then each stop. */
export function guidePath(def: GuideDef): { x: number; y: number }[] {
  return [def.at, ...def.stops].map((p) => ({ x: p.tx * T + T / 2, y: (p.ty + 1) * T }));
}

/** Arni's feet (px) are in the zone. Feet sit on the top of the floor tile, so they count in the tile above (as LevelScene's debugState counts them). */
export function inGuideZone(z: TileZone, x: number, feetY: number): boolean {
  const tx = Math.floor(x / T);
  const ty = Math.floor((feetY - 1) / T);
  return tx >= z.tx0 && tx <= z.tx1 && ty >= z.ty0 && ty <= z.ty1;
}

export type GuidePhase = "sitting" | "calling" | "shouting" | "hopping" | "gone";

export interface GuideState {
  phase: GuidePhase;
  /** Which stop of the path she's at (or leaving, while hopping). Only ever goes up. */
  at: number;
  /** How long Arni has been here (while sitting). */
  lingerMs: number;
  /** Since her last bleat. */
  callMs: number;
  /** Since she started calling at this stop. */
  stopMs: number;
  hopMs: number;
}

export function startGuide(): GuideState {
  return { phase: "sitting", at: 0, lingerMs: 0, callMs: 0, stopMs: 0, hopMs: 0 };
}

export interface GuideInput {
  /** Arni's feet (px). */
  arniX: number;
  arniY: number;
  /** Nothing left for him to get here: the dead end's key is taken (or it has none). */
  ready: boolean;
  dtMs: number;
}

/**
 * One step; at most one event (call: bleat and bubble; hop: leaves for the next stop; land: at a stop;
 * enter: into the hole, gone; leave: Arni dropped below the hole ahead of her, so she's gone too).
 */
export function stepGuide(s: GuideState, def: GuideDef, path: readonly { x: number; y: number }[], input: GuideInput): { state: GuideState; event?: GuideEvent } {
  if (s.phase === "gone") return { state: s };
  if (s.phase === "sitting") {
    const home = path[0];
    if (Math.abs(input.arniX - home.x) <= GUIDE.touchPx && Math.abs(input.arniY - home.y) < T / 2) {
      return { state: { ...s, phase: "calling", callMs: 0, stopMs: 0 }, event: "call" };
    }
    if (!input.ready || !inGuideZone(def.zone, input.arniX, input.arniY)) return { state: s.lingerMs ? { ...s, lingerMs: 0 } : s };
    const lingerMs = s.lingerMs + input.dtMs;
    if (lingerMs < GUIDE.lingerMs) return { state: { ...s, lingerMs } };
    return { state: { ...s, phase: "calling", lingerMs, callMs: 0, stopMs: 0 }, event: "call" };
  }
  if (s.phase === "shouting") {
    const stopMs = s.stopMs + input.dtMs;
    if (stopMs < GUIDE.shoutMs) return { state: { ...s, stopMs } };
    return { state: { ...s, phase: "hopping", stopMs, hopMs: 0 }, event: "hop" };
  }
  if (s.phase === "hopping") {
    const hopMs = s.hopMs + input.dtMs;
    if (hopMs < (s.at === path.length - 2 ? GUIDE.diveMs : GUIDE.hopMs)) return { state: { ...s, hopMs } };
    const at = s.at + 1;
    if (at >= path.length - 1) return { state: { ...s, phase: "gone", at, hopMs: 0 }, event: "enter" };
    return { state: { ...s, phase: "calling", at, callMs: 0, stopMs: 0, hopMs: 0 }, event: "land" };
  }
  // calling. Arni is already below the hole (he ran on ahead and dropped): stop calling, or her bleats
  // (heard everywhere) would go on for the rest of the level from somewhere he can't see her.
  if (input.arniY > path[path.length - 2].y + T) return { state: { ...s, phase: "gone" }, event: "leave" };
  const stopMs = s.stopMs + input.dtMs;
  // From her corner she sets off by herself (the way on is away from it); after that she waits for Arni at each stop.
  const near = s.at === 0 || Math.abs(input.arniX - path[s.at].x) <= GUIDE.closePx;
  if (stopMs >= GUIDE.minCallMs && near) {
    // The last ledge: she shouts first (the shout's clock starts now), then dives.
    if (s.at === path.length - 2) return { state: { ...s, phase: "shouting", stopMs: 0 }, event: "shout" };
    return { state: { ...s, phase: "hopping", stopMs, hopMs: 0 }, event: "hop" };
  }
  const callMs = s.callMs + input.dtMs;
  if (callMs >= GUIDE.callEveryMs) return { state: { ...s, stopMs, callMs: 0 }, event: "call" };
  return { state: { ...s, stopMs, callMs } };
}

/** What's wrong with a level's guide (empty = fine). */
export function guideProblems(level: Level, def: GuideDef): string[] {
  const out: string[] = [];
  const standable = (tx: number, ty: number) => {
    const k = level.tiles[ty]?.[tx];
    return !!k && TILE_PROPS[k].standable;
  };
  const empty = (tx: number, ty: number) => ty >= 0 && ty < level.height && tx >= 0 && tx < level.width && level.tiles[ty][tx] === null;
  const { zone: z, at } = def;
  if (at.tx < z.tx0 || at.tx > z.tx1 || at.ty < z.ty0 || at.ty > z.ty1) out.push("the guide's corner isn't in her zone");
  if (!def.stops.length) return [...out, "the guide needs somewhere to lead"];
  for (const p of [at, ...def.stops.slice(0, -1)]) {
    if (!empty(p.tx, p.ty)) out.push(`the guide's stop at ${p.tx},${p.ty} isn't clear`);
    if (!standable(p.tx, p.ty + 1)) out.push(`the guide's stop at ${p.tx},${p.ty} has no floor under it`);
  }
  // The dive: straight down the hole's column from the last ledge's row to a floor.
  const ledge = [at, ...def.stops][def.stops.length - 1];
  const bottom = def.stops[def.stops.length - 1];
  for (let ty = ledge.ty; ty <= bottom.ty; ty++) {
    if (!empty(bottom.tx, ty)) {
      out.push("the guide's dive isn't a clear drop");
      break;
    }
  }
  if (!standable(bottom.tx, bottom.ty + 1)) out.push("the guide's dive doesn't land on a floor");
  const k = def.waitForKey;
  if (k && !level.spawns.some((sp) => sp.kind === "key" && sp.tx === k.tx && sp.ty === k.ty)) out.push(`the guide waits for a key that isn't at ${k.tx},${k.ty}`);
  return out;
}
