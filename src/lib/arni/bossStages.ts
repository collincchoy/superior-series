/**
 * Staged boss fights (Arni 2 preview only): one boss, one fight, several arenas.
 *
 * A fight is a list of stages. Each stage plays in an arena of its own (the level's `K` and `|`
 * pairs, left to right: `findArenas`) and ends when the boss has taken a share of its hits;
 * the last stage ends with the boss's defeat. Between stages the camera pans to the next
 * arena and the boss carries its health and phase over (`BossInstance.carry`). A game over
 * restarts the current stage with the boss's health back to where that stage began
 * (`BossInstance.restartStage`). A boss level without a stage list fights as it always did.
 *
 * Adding a stage is data (a `StageDef`, and the arena's `K` and `|` in the level rows) plus,
 * when the stage needs its own behaviour, a hook in scenes/systems/stageHooks.ts. This module is
 * pure: the arena runtime (scenes/systems/Boss.ts) drives it.
 */
import type { Arena } from "./arena.js";
import { TILE_SIZE, VIEW_HEIGHT, VIEW_WIDTH } from "./constants.js";

export interface StageDef {
  /** Unique within the fight. */
  id: string;
  /** Which arena of the level it plays in (`findArenas` order). Default: the stage's own place in the list. */
  arena?: number;
  /**
   * The stage ends when the boss has taken this share (0–1) of its total hits. Every stage but the
   * last has one; the last ends with the boss's defeat.
   */
  endsAt?: number;
  /** A line shown over the boss when the stage opens. */
  title?: string;
  /** A behaviour hook for this stage: a key of STAGE_HOOKS (scenes/systems/stageHooks.ts). */
  hook?: string;
}

/** Sky Rex today: one stage, ended only by his defeat. D4b–D4d grow this list into the rigging, deck and balloon roof. */
export const FINALE_STAGES: readonly StageDef[] = [{ id: "arena" }];

/** The camera move between two stages (ms). */
export const PAN_MS = 1400;

/** The hit count at which a stage ends, out of `maxHits` (never the first-free nor the last: one stage can't swallow the fight); null for the last stage. */
export function stageEndHits(stage: StageDef, maxHits: number): number | null {
  if (stage.endsAt === undefined) return null;
  return Math.max(1, Math.min(maxHits - 1, Math.round(stage.endsAt * maxHits)));
}

/** The stage in play after a hit left the boss with `hitsDone` of `maxHits` taken: the next one if this stage's end was reached (one step at a time), else the same. */
export function stageAfterHit(stages: readonly StageDef[], index: number, hitsDone: number, maxHits: number): number {
  const end = stageEndHits(stages[index], maxHits);
  if (end === null || hitsDone < end || hitsDone >= maxHits) return index;
  return Math.min(stages.length - 1, index + 1);
}

/**
 * The stage to begin now, or null. Worked out from the boss's hits every frame rather than from a
 * one-off event, so a stage-ending hit that lands while Arni is dying simply waits until he is back
 * (and a game over that puts the boss's hits back cancels it), and no change starts during a pan.
 */
export function stageToBegin(stages: readonly StageDef[], index: number, hitsDone: number, maxHits: number, now: { arniDown: boolean; panning: boolean }): number | null {
  if (now.arniDown || now.panning) return null;
  const next = stageAfterHit(stages, index, hitsDone, maxHits);
  return next === index ? null : next;
}

/** The arena of the level a stage plays in. */
export function arenaOfStage(stages: readonly StageDef[], index: number): number {
  return stages[index].arena ?? index;
}

/** What is wrong with a stage list (empty if nothing), for a level with `arenaCount` arenas and a boss that may have any of `maxHits` totals. */
export function stageProblems(stages: readonly StageDef[], arenaCount: number, maxHits: readonly number[]): string[] {
  if (stages.length === 0) return ["no stages"];
  const out: string[] = [];
  const ids = new Set<string>();
  let prev = 0;
  stages.forEach((s, i) => {
    const last = i === stages.length - 1;
    if (ids.has(s.id)) out.push(`duplicate stage id ${s.id}`);
    ids.add(s.id);
    const arena = arenaOfStage(stages, i);
    if (!Number.isInteger(arena) || arena < 0 || arena >= arenaCount) out.push(`stage ${s.id} has no arena ${arena} (the level has ${arenaCount})`);
    if (last) {
      if (s.endsAt !== undefined) out.push(`the last stage ${s.id} must not have an endsAt: it ends with the boss`);
      return;
    }
    if (s.endsAt === undefined) out.push(`stage ${s.id} needs an endsAt`);
    else {
      if (s.endsAt <= 0 || s.endsAt >= 1) out.push(`stage ${s.id}: endsAt must be between 0 and 1`);
      if (s.endsAt <= prev) out.push(`stage ${s.id} must end after the stage before it`);
      prev = s.endsAt;
    }
  });
  for (const m of maxHits) {
    const ends = stages.slice(0, -1).map((s) => stageEndHits(s, m));
    if (new Set(ends).size !== ends.length) out.push(`two stages end on the same hit with ${m} hits`);
  }
  return out;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** The camera's scroll `elapsedMs` into a pan from `from` to `to`: eased, and exactly `to` once PAN_MS is up. Fills `out` (pass one to allocate nothing). */
export function panAt(from: { x: number; y: number }, to: { x: number; y: number }, elapsedMs: number, out: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number } {
  const t = Math.max(0, Math.min(1, elapsedMs / PAN_MS));
  const e = t >= 1 ? 1 : smooth(t);
  out.x = t >= 1 ? to.x : from.x + (to.x - from.x) * e;
  out.y = t >= 1 ? to.y : from.y + (to.y - from.y) * e;
  return out;
}

/**
 * Where the camera's top left sits when an arena opens (the scroll the arena's own follow camera
 * would settle on): the gate's edge (a narrow arena sits centred), the floor near the bottom of the view.
 */
export function stageCameraTarget(a: Arena, levelRows: number): { x: number; y: number } {
  const width = (a.rightTx - a.gateTx + 1) * TILE_SIZE;
  const x = a.gateTx * TILE_SIZE + Math.min(0, (width - VIEW_WIDTH) / 2);
  const worldH = levelRows * TILE_SIZE;
  if (worldH <= VIEW_HEIGHT) return { x, y: (worldH - VIEW_HEIGHT) / 2 };
  const y = Math.max(0, Math.min(worldH - VIEW_HEIGHT, (a.floorTy + 2) * TILE_SIZE - VIEW_HEIGHT));
  return { x, y };
}

/** Where Arni is set down when the stage opens: just inside the gate, on the floor (centre x, feet y). */
export function stageEntry(a: Arena): { x: number; bottom: number } {
  return { x: (a.leftTx + 2.5) * TILE_SIZE, bottom: (a.floorTy + 1) * TILE_SIZE };
}
