import { describe, it, expect } from "vitest";
import { findArenas } from "../../lib/arni/arena.js";
import { FINALE_STAGES, arenaOfStage, stageProblems } from "../../lib/arni/bossStages.js";
import { VIEW_HEIGHT, TILE_SIZE as T } from "../../lib/arni/constants.js";
import { foeWeight } from "../../lib/arni/accolades.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { DENSITY_BANDS, levelBudgetProblems } from "../../lib/arni/level/budget.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";

const def = LEVELS.find((l) => l.id === "w5-5")!;
const level = parseLevel(def.rows);
const [arena] = findArenas(level);
const start = level.playerStart;

describe("Rex's Airship, stage 1: the rigging (w5-5)", () => {
  it("is staged: the rigging, which ends on reaching the deck, then the deck", () => {
    expect(def.stages).toBe(FINALE_STAGES);
    expect(def.stages![0].endsOnReach).toBe(true);
    expect(findArenas(level)).toHaveLength(2); // the deck's, and the roof's above it (D4d)
    expect(stageProblems(def.stages!, 2, [6, 9])).toEqual([]);
    // the rigging and the deck use the one arena (the rigging leads into it); the roof has its own
    expect(def.stages!.map((_, i) => arenaOfStage(def.stages!, i))).toEqual([0, 0, 1]);
  });

  it("starts at the bottom of a climb at least two screens tall, below the deck", () => {
    const climbTiles = start.ty - arena.floorTy;
    expect(climbTiles / (VIEW_HEIGHT / T)).toBeGreaterThanOrEqual(2);
    expect(level.height).toBeGreaterThan(climbTiles);
  });

  it("the climb has gusts of wind and a hazard to get past, and no floor from the start to the deck", () => {
    const winds = level.tiles.flat().filter((k) => k !== null && TILE_PROPS[k].wind !== null).length;
    expect(winds).toBeGreaterThanOrEqual(12);
    const hooks = level.tiles.flatMap((row, ty) => row.map((k, tx) => (k !== null && TILE_PROPS[k].hazard ? { tx, ty } : null))).filter((h) => h !== null);
    expect(hooks.length).toBeGreaterThanOrEqual(2);
    // every hazard is in the climb (left of the arena's gate, below the deck)
    for (const h of hooks) {
      expect(h!.tx).toBeLessThan(arena.gateTx);
      expect(h!.ty).toBeGreaterThan(arena.floorTy);
    }
    // nothing solid runs from the start island straight up to the deck: a column of ground under it would be a shortcut
    const x = start.tx + 8;
    for (let ty = arena.floorTy + 1; ty < start.ty; ty++) expect(level.tiles[ty][x], `col ${x} row ${ty}`).not.toBe("ground");
  });

  it("holds the World 5 floor over the run-up (the climb is over two screens, so minions are required, not waived)", () => {
    const screens = arena.gateTx / 20;
    expect(screens).toBeGreaterThanOrEqual(2);
    let runUp = 0;
    for (const s of level.spawns) if (isEnemyKind(s.kind) && s.tx < arena.gateTx) runUp += foeWeight(s.kind);
    expect(runUp).toBeGreaterThanOrEqual(Math.ceil(DENSITY_BANDS["5"][0] * screens));
    // and at most 8 inside the arena (none are placed there)
    expect(level.spawns.filter((s) => isEnemyKind(s.kind) && s.tx > arena.gateTx).length).toBeLessThanOrEqual(8);
  });

  it("meets the whole budget except the checkpoint spacing: the deck's is deliberately close above the mid-climb one", () => {
    expect(levelBudgetProblems(def, level).map((p) => p.code)).toEqual(["checkpoints"]);
    const cs = level.spawns.filter((s) => s.kind === "checkpoint");
    expect(cs).toHaveLength(2);
    // one checkpoint is inside the climb (below the deck), so a fall high up doesn't send him back to the start
    expect(cs.some((s) => s.ty > arena.floorTy + 2)).toBe(true);
  });

  it("the deck's checkpoint is where the climb comes up, before the deck's minions, so losing a fight there never means climbing again", () => {
    const deck = level.spawns.filter((s) => s.kind === "checkpoint" && s.ty === arena.floorTy);
    expect(deck).toHaveLength(1);
    const deckStart = level.tiles[arena.floorTy + 1].findIndex((k, tx) => tx > 2 && k === "ground");
    expect(deck[0].tx - deckStart).toBeLessThanOrEqual(3);
    for (const s of level.spawns) if (isEnemyKind(s.kind) && s.ty <= arena.floorTy) expect(s.tx, s.kind).toBeGreaterThan(deck[0].tx);
  });

  it("no run-up minion that walks can run off a yardarm into the pit: each stands on something, and only ledge-turning kinds are over a drop", () => {
    // Bunchlings (and kids, frostlings) are blind to ledges and wake at load: over a pit they are gone before Arni arrives.
    const LEDGE_BLIND = ["bunchling", "kid", "frostling"];
    const WALKERS = [...LEDGE_BLIND, "peelback", "bruiser", "spotter", "mush"];
    for (const sp of level.spawns) {
      if (!WALKERS.includes(sp.kind)) continue;
      const under = level.tiles[sp.ty + 1]?.[sp.tx];
      expect(under !== null && under !== undefined && TILE_PROPS[under].standable, `${sp.kind} at ${sp.tx},${sp.ty} stands on nothing`).toBe(true);
      expect(LEDGE_BLIND.includes(sp.kind), `${sp.kind} at ${sp.tx},${sp.ty} runs off ledges`).toBe(false);
    }
  });

  it("each Balloon Bunch in the climb hangs over a yardarm close below, so a freed Bunchling lands by Arni and not back at the bottom", () => {
    const bunches = level.spawns.filter((s) => s.kind === "balloonBunch" && s.ty > arena.floorTy);
    expect(bunches.map((s) => [s.tx, s.ty])).toEqual([[19, 34], [34, 41]]);
    for (const b of bunches) {
      const below = [1, 2].map((d) => level.tiles[b.ty + d][b.tx]);
      expect(below.some((k) => k !== null && TILE_PROPS[k].standable), `balloonBunch at ${b.tx},${b.ty}`).toBe(true);
    }
  });

  it("keeps its three eggs, all before the gate", () => {
    const eggs = level.spawns.filter((s) => s.kind === "egg");
    expect(eggs).toHaveLength(3);
    for (const e of eggs) expect(e.tx).toBeLessThan(arena.gateTx);
  });
});
