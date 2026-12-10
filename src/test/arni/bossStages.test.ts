import { describe, it, expect } from "vitest";
import { arenaCameraBounds, findArena, findArenas } from "../../lib/arni/arena.js";
import { BOSSES } from "../../lib/arni/bossDef.js";
import {
  DECK_ONLY_STAGES,
  FINALE_STAGES,
  PAN_MS,
  arenaOfStage,
  panAt,
  stageAfterHit,
  stageToBegin,
  stageCameraTarget,
  stageEndHits,
  stageEntry,
  stageProblems,
  type StageDef,
} from "../../lib/arni/bossStages.js";
import { TILE_SIZE as T, VIEW_HEIGHT, VIEW_WIDTH } from "../../lib/arni/constants.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { STAGES_TEST_LEVEL, STAGES_TEST_STAGES } from "../../lib/arni/level/levels/stagesTestLevel.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { SKYREX_TEST_LEVEL } from "../../lib/arni/level/levels/skyRexTestLevel.js";
import { DEV_SANDBOXES, PREVIEW_SANDBOXES } from "../../lib/arni/devTools.js";
import { STAGE_HOOKS } from "../../lib/arni/scenes/systems/stageHooks.js";
import type { BossSense } from "../../lib/arni/bossDef.js";

const TWO: readonly StageDef[] = [{ id: "a", endsAt: 1 / 3 }, { id: "b", endsAt: 2 / 3 }, { id: "c" }];

describe("findArenas", () => {
  it("is empty without a boss, and findArena stays the first arena", () => {
    expect(findArenas(parseLevel(["P...", "####"]))).toEqual([]);
    const level = parseLevel(["..........#", "..........#", "P..|....K.#", "###########"]);
    expect(findArenas(level)).toEqual([findArena(level)]);
  });

  it("pairs each boss spot with the nearest gate to its left on its row, left to right", () => {
    const level = parseLevel(["..........#.........#", "..........#.........#", "P..|....K.#|......K.#", "#####################"]);
    const as = findArenas(level);
    expect(as.map((a) => [a.gateTx, a.leftTx, a.rightTx, a.floorTy])).toEqual([
      [3, 4, 9, 2],
      [11, 12, 19, 2],
    ]);
    expect(as[1].rex).toEqual({ tx: 18, ty: 2 });
  });

  it("orders arenas on different rows by gate column, then top to bottom", () => {
    const level = parseLevel(["......|...K.#.", "..............", "P.....|...K.#.", "##############"]);
    expect(findArenas(level).map((a) => a.floorTy)).toEqual([0, 2]);
  });

  it("needs a gate for every boss spot, and no gate shared", () => {
    expect(() => findArenas(parseLevel(["P...K.#", "#######"]))).toThrow(/gate/i);
    expect(() => findArenas(parseLevel(["P..|...K...K.#", "##############"]))).toThrow(/gate/i);
  });
});

describe("the camera frame of an arena", () => {
  it("matches the lock the boss fight has always used", () => {
    const a = findArena(parseLevel(SKYREX_TEST_LEVEL))!;
    const b = arenaCameraBounds(a, 14);
    expect(b).toEqual({ x: a.gateTx * T, y: 0, width: (a.rightTx - a.gateTx + 1) * T, height: 14 * T });
  });
});

describe("stage ends", () => {
  it("is a share of the boss's total hits, never the first-free nor the last", () => {
    expect(stageEndHits({ id: "a", endsAt: 1 / 3 }, 9)).toBe(3);
    expect(stageEndHits({ id: "a", endsAt: 2 / 3 }, 9)).toBe(6);
    expect(stageEndHits({ id: "a", endsAt: 1 / 3 }, 6)).toBe(2);
    expect(stageEndHits({ id: "a", endsAt: 0.01 }, 6)).toBe(1);
    expect(stageEndHits({ id: "a", endsAt: 0.99 }, 6)).toBe(5);
  });

  it("the last stage has no end: only the boss's defeat finishes it", () => {
    expect(stageEndHits({ id: "z" }, 9)).toBeNull();
  });

  it("a stage is over once the hits done reach its end, and the boss is still standing", () => {
    expect(stageAfterHit(TWO, 0, 2, 9)).toBe(0);
    expect(stageAfterHit(TWO, 0, 3, 9)).toBe(1);
    expect(stageAfterHit(TWO, 1, 5, 9)).toBe(1);
    expect(stageAfterHit(TWO, 1, 6, 9)).toBe(2);
    expect(stageAfterHit(TWO, 2, 8, 9)).toBe(2);
    // the last stage never advances, and the defeat is not a stage change
    expect(stageAfterHit(TWO, 2, 9, 9)).toBe(2);
  });

  it("a hit that clears two stages at once (a tiny boss) moves one stage at a time", () => {
    expect(stageAfterHit([{ id: "a", endsAt: 0.5 }, { id: "b", endsAt: 0.5 }, { id: "c" }], 0, 3, 6)).toBe(1);
  });
});

describe("when a stage change may begin", () => {
  // TWO: stage a ends at 1/3 of 9 = 3 hits, b at 6.
  it("begins once the stage's end is reached and Arni is up and no pan is on", () => {
    expect(stageToBegin(TWO, 0, 3, 9, { arniDown: false, panning: false })).toBe(1);
    expect(stageToBegin(TWO, 0, 2, 9, { arniDown: false, panning: false })).toBeNull();
  });

  it("a stage-ending hit that lands while Arni is dying waits until he is back", () => {
    expect(stageToBegin(TWO, 0, 3, 9, { arniDown: true, panning: false })).toBeNull();
    // ...and is still due afterwards (the hits stand through a lost heart)
    expect(stageToBegin(TWO, 0, 3, 9, { arniDown: false, panning: false })).toBe(1);
  });

  it("a game over while it waits undoes the hit: the stage never changes", () => {
    // restartStage put the boss's hits back to the stage's start (2 of 9 here)
    expect(stageToBegin(TWO, 0, 2, 9, { arniDown: false, panning: false })).toBeNull();
  });

  it("never begins during a pan, nor on the defeat", () => {
    expect(stageToBegin(TWO, 0, 3, 9, { arniDown: false, panning: true })).toBeNull();
    expect(stageToBegin(TWO, 2, 9, 9, { arniDown: false, panning: false })).toBeNull();
  });
});

describe("stage data", () => {
  it("each stage uses an arena of the level (by default its own index)", () => {
    expect(arenaOfStage(TWO, 2)).toBe(2);
    expect(arenaOfStage([{ id: "a", arena: 1 }, { id: "b", arena: 0 }], 0)).toBe(1);
  });

  it("accepts a good list and names what is wrong with a bad one", () => {
    expect(stageProblems(TWO, 3, [6, 9])).toEqual([]);
    expect(stageProblems([], 1, [9])).toEqual(["no stages"]);
    expect(stageProblems([{ id: "a" }, { id: "b" }], 2, [9]).join(" ")).toMatch(/needs an endsAt/);
    expect(stageProblems([{ id: "a", endsAt: 0.5 }], 1, [9]).join(" ")).toMatch(/last stage .* endsAt/);
    expect(stageProblems([{ id: "a", endsAt: 0.6 }, { id: "b", endsAt: 0.4 }, { id: "c" }], 3, [9]).join(" ")).toMatch(/after/);
    expect(stageProblems([{ id: "a", endsAt: 0.5 }, { id: "a" }], 2, [9]).join(" ")).toMatch(/duplicate/);
    expect(stageProblems([{ id: "a", endsAt: 0.5 }, { id: "b" }], 1, [9]).join(" ")).toMatch(/arena/);
    // two stages that would end on the same hit leave no room to play one of them
    expect(stageProblems([{ id: "a", endsAt: 0.4 }, { id: "b", endsAt: 0.45 }, { id: "c" }], 3, [3]).join(" ")).toMatch(/same hit/);
  });

  it("every stage hook a stage names is registered", () => {
    const all: StageDef[] = [...FINALE_STAGES, ...DECK_ONLY_STAGES, ...STAGES_TEST_STAGES, ...LEVELS.flatMap((l) => l.stages ?? [])];
    for (const s of all) if (s.hook !== undefined) expect(Object.keys(STAGE_HOOKS), s.id).toContain(s.hook);
  });
});

describe("the camera move between stages", () => {
  it("starts at the old view, ends exactly at the new one, and never overshoots", () => {
    const from = { x: 100, y: 0 };
    const to = { x: 2100, y: -300 };
    expect(panAt(from, to, 0)).toEqual(from);
    expect(panAt(from, to, PAN_MS)).toEqual(to);
    expect(panAt(from, to, PAN_MS * 5)).toEqual(to);
    // a caller can hand in an object to fill, so the camera tween allocates nothing
    const out = { x: -1, y: -1 };
    expect(panAt(from, to, PAN_MS / 2, out)).toBe(out);
    expect(out.x).toBeCloseTo(1100);
    let prev = 100;
    for (let ms = 0; ms <= PAN_MS; ms += 50) {
      const p = panAt(from, to, ms);
      expect(p.x).toBeGreaterThanOrEqual(prev);
      expect(p.x).toBeLessThanOrEqual(2100);
      prev = p.x;
    }
    // eased: the first tenth of the time covers far less than a tenth of the way
    expect(panAt(from, to, PAN_MS / 10).x - 100).toBeLessThan(200);
  });

  it("frames an arena's left edge when it is wider than the view, or centres a narrow one", () => {
    const level = parseLevel(STAGES_TEST_LEVEL);
    const [a] = findArenas(level);
    const t = stageCameraTarget(a, level.height);
    expect(t.x).toBe(a.gateTx * T + Math.min(0, ((a.rightTx - a.gateTx + 1) * T - VIEW_WIDTH) / 2));
    // a narrow arena (10 tiles = 640 px) sits in the middle of the view
    const narrow = { gateTx: 10, leftTx: 11, rightTx: 19, floorTy: 11, rex: { tx: 19, ty: 11 } };
    expect(stageCameraTarget(narrow, 14).x).toBe(10 * T + (10 * T - VIEW_WIDTH) / 2);
  });

  it("keeps the floor in view in a tall level and stays inside the level", () => {
    const arena = { gateTx: 5, leftTx: 6, rightTx: 40, floorTy: 30, rex: { tx: 38, ty: 30 } };
    const t = stageCameraTarget(arena, 40);
    expect(t.y).toBeGreaterThanOrEqual(0);
    expect(t.y + VIEW_HEIGHT).toBeLessThanOrEqual(40 * T);
    expect(t.y + VIEW_HEIGHT).toBeGreaterThan((arena.floorTy + 1) * T);
  });

  it("sets Arni down just inside the arena's gate, on its floor", () => {
    const a = { gateTx: 38, leftTx: 39, rightTx: 62, floorTy: 11, rex: { tx: 62, ty: 11 } };
    const e = stageEntry(a);
    expect(e.x).toBeGreaterThan(a.leftTx * T);
    expect(e.x).toBeLessThan((a.leftTx + 4) * T);
    expect(e.bottom).toBe((a.floorTy + 1) * T);
  });
});

const sense = (o: Partial<BossSense> = {}): BossSense => ({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true, ...o });

/** Sky Rex (difficulty 8: 3 hits a phase, 9 in all), out of his intro. */
function skyRex() {
  const b = BOSSES.skyRex({ difficulty: 8, hard: false }, {});
  for (let ms = 0; ms < 3000 && b.mode() === "intro"; ms += 16) b.step(sense(), 16);
  return b;
}
/** One landed hit: a whipped-back ball stuns him, then a stomp. */
function land(b: ReturnType<typeof skyRex>): string {
  // let him recover from the last hit first (a hit hops him back, and he can't be stunned meanwhile)
  for (let ms = 0; ms < 3000 && (b.mode() === "hurt" || b.mode() === "intro"); ms += 16) b.step(sense(), 16);
  b.hit("reflect");
  return b.hit("stomp");
}

describe("a boss carried over between stages and restarted", () => {
  it("restarts a first stage as a fresh fight: all its health back, a new intro", () => {
    const b = skyRex();
    expect(b.maxHits()).toBe(9);
    land(b);
    land(b);
    expect(b.hitsLeft()).toBe(7);
    b.restartStage();
    expect(b.hitsLeft()).toBe(9);
    expect(b.mode()).toBe("intro");
  });

  it("carries health and phase over, and a restart goes back to where the stage began", () => {
    const b = skyRex();
    for (let i = 0; i < 3; i++) land(b);
    expect(b.hitsLeft()).toBe(6);
    b.carry();
    // the stage's last hit opened phase 2, so the new stage opens in that hit's hurt hop (his shout is still to come), never dizzy
    expect(b.mode()).toBe("hurt");
    expect(b.vulnerable()).toBe(false);
    expect(b.hitsLeft()).toBe(6);
    land(b);
    land(b);
    expect(b.hitsLeft()).toBe(4);
    b.restartStage();
    expect(b.hitsLeft()).toBe(6);
    expect(b.mode()).toBe("hurt");
    expect(b.vulnerable()).toBe(false);
    // and it is still the same fight: three more hits take the second stage, then the last three win
    for (let i = 0; i < 5; i++) expect(land(b)).toBe("hit");
    expect(b.hitsLeft()).toBe(1);
    expect(land(b)).toBe("defeated");
  });

  it("a second restart goes back to the same place, not to wherever the first left off", () => {
    const b = skyRex();
    for (let i = 0; i < 3; i++) land(b);
    b.carry();
    land(b);
    b.restartStage();
    land(b);
    land(b);
    b.restartStage();
    expect(b.hitsLeft()).toBe(6);
  });

  it("a boss that never defined a carry keeps its state across stages", () => {
    const b = BOSSES.rex({ difficulty: 3, hard: false }, {});
    b.carry();
    expect(b.mode()).toBe("intro");
  });
});

describe("Sky Rex on the framework", () => {
  it("is one stage that ends only with his defeat (the deck fight, as the sandbox plays it)", () => {
    expect(DECK_ONLY_STAGES).toHaveLength(1);
    expect(DECK_ONLY_STAGES[0].endsAt).toBeUndefined();
    expect(stageProblems(DECK_ONLY_STAGES, 1, [6, 9])).toEqual([]);
  });

  it("is what Rex's Airship (w5-5) and the Sky Rex sandbox use; other levels have no stages", () => {
    const w55 = LEVELS.find((l) => l.id === "w5-5")!;
    expect(w55.boss).toBe("skyRex");
    expect(w55.stages).toBe(FINALE_STAGES);
    expect(LEVELS.filter((l) => l.id !== "w5-5" && l.stages !== undefined)).toEqual([]);
  });

  it("the rows of Rex's Airship have two arenas (the deck, and the balloon roof above it since D4d), in that order", () => {
    const w55 = LEVELS.find((l) => l.id === "w5-5")!;
    const arenas = findArenas(parseLevel(w55.rows));
    expect(arenas).toHaveLength(2);
    expect(arenas[1].floorTy).toBeLessThan(arenas[0].floorTy);
  });
});

describe("the two-stage sandbox (?level=stages)", () => {
  const level = parseLevel(STAGES_TEST_LEVEL);
  const arenas = findArenas(level);

  it("is a preview-only sandbox route", () => {
    expect(DEV_SANDBOXES).toContain("stages");
    expect(PREVIEW_SANDBOXES).toContain("stages");
  });

  it("has an arena for each stage, side by side, each with a closed-in right wall and a solid floor", () => {
    expect(arenas).toHaveLength(STAGES_TEST_STAGES.length);
    expect(arenas[1].gateTx).toBeGreaterThan(arenas[0].rightTx);
    expect(stageProblems(STAGES_TEST_STAGES, arenas.length, [6, 9])).toEqual([]);
    for (const a of arenas) expect(a.rightTx - a.leftTx).toBeGreaterThanOrEqual(18);
  });
});

// ── Stage 1 of the finale: a stage that ends on reaching the next arena, not on hits ──

/** The finale's shape: a climb (ends when Arni reaches the deck), the deck (ends on hits), then a last stage. */
const RIGGED: readonly StageDef[] = [{ id: "rigging", endsOnReach: true }, { id: "deck", endsAt: 2 / 3 }, { id: "roof" }];
const NOW = { arniDown: false, panning: false, reached: false };

describe("a stage that ends on reaching the next arena", () => {
  it("has no hit count to end on", () => {
    expect(stageEndHits(RIGGED[0], 9)).toBeNull();
    // hits can never end it, however many land
    expect(stageAfterHit(RIGGED, 0, 8, 9)).toBe(0);
  });

  it("ends when Arni reaches the deck, and only then", () => {
    expect(stageToBegin(RIGGED, 0, 0, 9, NOW)).toBeNull();
    expect(stageToBegin(RIGGED, 0, 0, 9, { ...NOW, reached: true })).toBe(1);
  });

  it("waits while Arni is dying or a pan is on, like any other stage change", () => {
    expect(stageToBegin(RIGGED, 0, 0, 9, { arniDown: true, panning: false, reached: true })).toBeNull();
    expect(stageToBegin(RIGGED, 0, 0, 9, { arniDown: false, panning: true, reached: true })).toBeNull();
  });

  it("'reached' means nothing to a stage that ends on hits", () => {
    expect(stageToBegin(RIGGED, 1, 2, 9, { ...NOW, reached: true })).toBeNull();
    expect(stageToBegin(RIGGED, 1, 6, 9, { ...NOW, reached: true })).toBe(2);
  });

  it("shares its arena with the stage it leads into, and numbers the rest after it", () => {
    expect(RIGGED.map((_, i) => arenaOfStage(RIGGED, i))).toEqual([0, 0, 1]);
    expect(arenaOfStage([{ id: "x", endsOnReach: true }, { id: "y", arena: 3 }], 0)).toBe(3);
  });

  it("is a valid list: one end rule per stage, a reach stage leads into the same arena without a pan", () => {
    expect(stageProblems(RIGGED, 2, [6, 9])).toEqual([]);
    expect(stageProblems([{ id: "a", endsOnReach: true }, { id: "b" }], 1, [6])).toEqual([]);
    expect(stageProblems([{ id: "a", endsOnReach: true, endsAt: 0.5 }, { id: "b" }], 1, [6]).join(" ")).toMatch(/both/);
    expect(stageProblems([{ id: "a" }, { id: "b" }], 1, [6]).join(" ")).toMatch(/needs an endsAt/);
    expect(stageProblems([{ id: "a", endsOnReach: true }], 1, [6]).join(" ")).toMatch(/last stage/);
    expect(stageProblems([{ id: "a", endsOnReach: true, arena: 0 }, { id: "b", arena: 1 }], 2, [6]).join(" ")).toMatch(/same arena/);
    // a reach stage's hit-ended neighbours still keep their order and room
    expect(stageProblems([{ id: "a", endsOnReach: true }, { id: "b", endsAt: 0.6 }, { id: "c", endsAt: 0.4 }, { id: "d" }], 3, [9]).join(" ")).toMatch(/after/);
  });
});

describe("hits that land while a stage change waits never skip a stage", () => {
  /** Play a fight's stage changes the way Boss.checkStageChange does, one frame at a time. */
  function begins(stages: readonly StageDef[], maxHits: number, script: { hits: number; arniDown: boolean; panning?: boolean; reached?: boolean }[]): number[] {
    let index = 0;
    const out: number[] = [];
    for (const f of script) {
      const next = stageToBegin(stages, index, f.hits, maxHits, { arniDown: f.arniDown, panning: f.panning ?? false, reached: f.reached ?? false });
      if (next !== null) {
        out.push(next);
        index = next;
      }
    }
    return out;
  }
  const FOUR: readonly StageDef[] = [{ id: "a", endsAt: 0.25 }, { id: "b", endsAt: 0.5 }, { id: "c", endsAt: 0.75 }, { id: "d" }];

  it("hits that pass a later stage's end while Arni is dying still begin each stage in order", () => {
    // 8 hits in all: a ends at 2, b at 4, c at 6. Three more hits land during one death.
    const script = [
      { hits: 1, arniDown: false },
      { hits: 2, arniDown: true },
      { hits: 4, arniDown: true },
      { hits: 6, arniDown: true },
      { hits: 7, arniDown: true },
      { hits: 7, arniDown: false },
      { hits: 7, arniDown: false },
      { hits: 7, arniDown: false },
    ];
    expect(begins(FOUR, 8, script)).toEqual([1, 2, 3]);
  });

  it("hits that land during a pan are held back too: the next stage is the very next one", () => {
    const script = [
      { hits: 2, arniDown: false },
      { hits: 4, arniDown: false, panning: true },
      { hits: 6, arniDown: false, panning: true },
      { hits: 6, arniDown: false },
      { hits: 6, arniDown: false },
      { hits: 6, arniDown: false },
    ];
    expect(begins(FOUR, 8, script)).toEqual([1, 2, 3]);
  });

  it("works through a climb stage in front, whatever the hits say", () => {
    const script = [
      { hits: 0, arniDown: false },
      { hits: 0, arniDown: false, reached: true },
      { hits: 6, arniDown: true },
      { hits: 6, arniDown: false },
      { hits: 6, arniDown: false },
    ];
    expect(begins(RIGGED, 9, script)).toEqual([1, 2]);
  });

  it("a stage that just began never hands over in the same call (one begin per call)", () => {
    expect(stageToBegin(FOUR, 0, 7, 8, { arniDown: false, panning: false })).toBe(1);
    expect(stageToBegin(FOUR, 1, 7, 8, { arniDown: false, panning: false })).toBe(2);
    expect(stageToBegin(FOUR, 2, 7, 8, { arniDown: false, panning: false })).toBe(3);
  });
});

describe("the finale's stages", () => {
  it("are the rigging (ends on reaching the deck), the deck (ends at two thirds of his hits, where phase 3 opens), then the roof (ends only with Rex)", () => {
    expect(FINALE_STAGES.map((s) => s.id)).toEqual(["rigging", "deck", "roof"]);
    expect(FINALE_STAGES[0].endsOnReach).toBe(true);
    expect(FINALE_STAGES[0].endsAt).toBeUndefined();
    expect(FINALE_STAGES[1].endsAt).toBe(2 / 3);
    expect(FINALE_STAGES[2].endsAt).toBeUndefined();
    expect(stageProblems(FINALE_STAGES, 2, [6, 9])).toEqual([]);
  });

  it("the Sky Rex sandbox stays a deck fight alone", () => {
    expect(DECK_ONLY_STAGES.map((s) => s.id)).toEqual(["arena"]);
    expect(stageProblems(DECK_ONLY_STAGES, 1, [6, 9])).toEqual([]);
  });

  it("with only hit-ended stages every answer is what it was before the reach rule", () => {
    // golden values from the framework as merged in D4a (preview off never runs any of this)
    const list: readonly StageDef[] = [{ id: "a", endsAt: 0.5 }, { id: "b" }];
    for (const reached of [false, true]) {
      expect(stageToBegin(list, 0, 2, 6, { arniDown: false, panning: false, reached })).toBeNull();
      expect(stageToBegin(list, 0, 3, 6, { arniDown: false, panning: false, reached })).toBe(1);
      expect(stageToBegin(list, 1, 5, 6, { arniDown: false, panning: false, reached })).toBeNull();
    }
    expect(stageToBegin(list, 0, 3, 6, { arniDown: false, panning: false })).toBe(1);
  });
});
