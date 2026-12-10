import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { arenaCameraBounds, findArena, findArenas } from "../../lib/arni/arena.js";
import { FINALE_STAGES, PAN_MS, arenaOfStage, panAt, stageAfterHit, stageCameraTarget, stageEndHits, stageCameraBounds, stageEntry, stageProblems, stageToBegin, strayedFromStage } from "../../lib/arni/bossStages.js";
import { VIEW_HEIGHT, VIEW_WIDTH, TILE_SIZE as T } from "../../lib/arni/constants.js";
import { BOSSES, type BossInstance } from "../../lib/arni/bossDef.js";
import { SKY_REX_SCHEDULE, moveAt, skyRexPhase } from "../../lib/arni/skyRex.js";
import { ROOF_ART, roofAssetList } from "../../lib/arni/airshipRoofArt.js";
import { POP_MS, ROOF_HOOK, ROOF_SLAB_ROWS, SCRAP_COUNT, roofDressing, scrapPlan } from "../../lib/arni/airshipRoof.js";
import { STAGE_HOOKS } from "../../lib/arni/scenes/systems/stageHooks.js";
import { LEVELS, levelRows, levelsInPlay } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { levelBudgetProblems } from "../../lib/arni/level/budget.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { activateCheckpoint, initialProgress, respawnTile } from "../../lib/arni/progress.js";
import { resolvePreview } from "../../lib/arni/preview.js";
import { GOAT_SKINS } from "../../lib/arni/goatArt.js";
import { isNonCreature } from "../../lib/arni/goatCoverage.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const def = LEVELS.find((l) => l.id === "w5-5")!;
const level = parseLevel(def.rows);
const [deck, roof] = findArenas(level);

/** Past his intro, then one whipped-back ball (he is dizzy) and a whip: one hit taken. */
function takeHit(rex: BossInstance): void {
  for (let i = 0; i < 400; i++) rex.step({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true }, 16);
  rex.hit("reflect");
  expect(rex.hit("whip")).toBe("hit");
}

/** Pins phase 3 as it plays from the deck's hand-over (after `carry()`, which opens in the phase-opening hit's hurt hop): a fixed clock, a whip at each dizzy spell on every third move, modes, actions and events. Recorded in this PR; the moves are those of skyRex.ts, untouched. */
const GOLDEN_PHASE3: string[] = ["hurt", "!hop", "pause", "!phase3", "aim", "!aim", "windup", "cannon", "cannon", "!fire", "!dashWindup", "dash", "!dash", "dizzy", "!crash", "!dizzy", "pause", "!recover", "jump", "!jump", "pause", "!land", "aim", "!aim"];

function phase3Moves(difficulty: number): { moves: string[]; max: number } {
  const rex = BOSSES.skyRex({ difficulty, hard: false }, {});
  const per = rex.maxHits() / 3;
  // the hit that opens phase 3 (4 of 6) is the last; carry comes right after it, as in the game
  for (let hits = 0; hits < 2 * per; hits++) takeHit(rex);
  rex.carry();
  const moves: string[] = [];
  let last = "";
  for (let t = 0; t < 120_000 && moves.length < 24; t += 16) {
    const arniDx = -200 - (((t / 1000) | 0) % 5) * 20;
    const out = rex.step({ arniDx, arniDy: 0, wallAhead: t % 3000 > 2500, grounded: true }, 16);
    const m = rex.mode();
    if (m !== last) {
      moves.push(m);
      last = m;
    }
    for (const a of out.actions) moves.push(a.kind);
    for (const e of out.events) moves.push(`!${e}`);
    if (m === "dizzy" && moves.length % 3 === 0) rex.hit("whip");
  }
  return { moves, max: rex.maxHits() };
}

describe("the finale's stages (D4d)", () => {
  it("are the rigging, the deck and the roof, in that order, and the roof hook exists", () => {
    expect(FINALE_STAGES.map((s) => s.id)).toEqual(["rigging", "deck", "roof"]);
    expect(FINALE_STAGES[2].hook).toBe(ROOF_HOOK);
    expect(STAGE_HOOKS[ROOF_HOOK]).toBeDefined();
    expect(def.stages).toBe(FINALE_STAGES);
    expect(stageProblems(FINALE_STAGES, 2, [6, 9])).toEqual([]);
    expect(findArenas(level)).toHaveLength(2);
    expect(FINALE_STAGES.map((_, i) => arenaOfStage(FINALE_STAGES, i))).toEqual([0, 0, 1]);
  });

  it("the deck ends on the hit that opens phase 3 (2/3 of his health), at either difficulty's hit count", () => {
    for (const [max, per] of [[6, 2], [9, 3]] as const) {
      const end = stageEndHits(FINALE_STAGES[1], max)!;
      expect(end).toBe(2 * per);
      expect(skyRexPhase(end - 1, per)).toBe(2);
      expect(skyRexPhase(end, per)).toBe(3);
      expect(stageAfterHit(FINALE_STAGES, 1, end - 1, max)).toBe(1);
      expect(stageAfterHit(FINALE_STAGES, 1, end, max)).toBe(2);
      // the roof is the last stage: only his defeat ends it
      expect(stageEndHits(FINALE_STAGES[2], max)).toBeNull();
      expect(stageAfterHit(FINALE_STAGES, 2, max - 1, max)).toBe(2);
    }
  });

  it("the hand-over waits for Arni to be up, and never while the camera is already moving", () => {
    expect(stageToBegin(FINALE_STAGES, 1, 4, 6, { arniDown: true, panning: false })).toBeNull();
    expect(stageToBegin(FINALE_STAGES, 1, 4, 6, { arniDown: false, panning: true })).toBeNull();
    expect(stageToBegin(FINALE_STAGES, 1, 4, 6, { arniDown: false, panning: false })).toBe(2);
    expect(stageToBegin(FINALE_STAGES, 1, 3, 6, { arniDown: false, panning: false })).toBeNull();
  });
});

describe("phase 3 plays as it always has (golden), only on the roof", () => {
  it("the schedule and phase thresholds are pinned", () => {
    expect(SKY_REX_SCHEDULE[3]).toEqual(["fireDash", "jump", "cannon", "charge", "fireDash", "dash"]);
    expect([0, 1, 2, 3, 4, 5, 6].map((s) => moveAt(3, s))).toEqual(["fireDash", "jump", "cannon", "charge", "fireDash", "dash", "fireDash"]);
    expect([3, 4, 5, 6, 8].map((h) => skyRexPhase(h, 3))).toEqual([2, 2, 2, 3, 3]);
  });

  it("a fixed-clock run from the hand-over to the roof is pinned, at both hit counts", () => {
    expect(phase3Moves(3)).toEqual({ moves: GOLDEN_PHASE3, max: 6 });
    expect(phase3Moves(8)).toEqual({ moves: GOLDEN_PHASE3, max: 9 });
  });

  it("opens with his phase-3 shout (and its hurt hop) on the roof, not lost in the hand-over", () => {
    const rex = BOSSES.skyRex({ difficulty: 3, hard: false }, {});
    for (let i = 0; i < 4; i++) takeHit(rex);
    // the 4th hit just landed: its shout is still pending
    rex.carry();
    expect(rex.mode()).toBe("hurt");
    expect(rex.hitsLeft()).toBe(2);
    const events: string[] = [];
    for (let i = 0; i < 100; i++) events.push(...rex.step({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true }, 16).events);
    expect(events).toContain("hop");
    expect(events.filter((e) => e === "phase3")).toHaveLength(1);
    expect(rex.mode()).toBe("pause");
    // a stage that ended without opening a phase opens ready and waiting
    const calm = BOSSES.skyRex({ difficulty: 3, hard: false }, {});
    takeHit(calm);
    calm.carry();
    expect(calm.mode()).toBe("pause");
  });
});

describe("a game over on the roof", () => {
  it("restarts the roof with Rex at the roof's starting health (the carried hits), not the deck's or the fight's", () => {
    const rex = BOSSES.skyRex({ difficulty: 3, hard: false }, {});
    const full = rex.maxHits();
    for (let i = 0; i < 4; i++) takeHit(rex);
    rex.carry();
    expect(rex.hitsLeft()).toBe(full - 4);
    takeHit(rex);
    expect(rex.hitsLeft()).toBe(full - 5);
    rex.restartStage();
    expect(rex.hitsLeft()).toBe(full - 4);
    // and again: a second game over goes back to the same place
    takeHit(rex);
    rex.restartStage();
    expect(rex.hitsLeft()).toBe(full - 4);
    expect(rex.defeated()).toBe(false);
  });

  it("brings Arni back on the roof: the roof's entry is the respawn spot once the stage opens, and it is above the deck", () => {
    let p = activateCheckpoint(initialProgress(), { tx: deck.leftTx, ty: deck.floorTy }).progress;
    p = activateCheckpoint(p, { tx: roof.leftTx, ty: roof.floorTy }).progress; // Boss.onStart(roof arena)
    expect(respawnTile(level, p)).toEqual({ tx: roof.leftTx, ty: roof.floorTy });
    expect(roof.floorTy).toBeLessThan(deck.floorTy - 12);
  });

  it("falling out of the roof stage (below its floor) counts as a fall; standing on it or the deck stage's own floor does not", () => {
    expect(strayedFromStage(roof, (roof.floorTy + 1) * T - 100)).toBe(false);
    expect(strayedFromStage(roof, (roof.floorTy + 1) * T + 10)).toBe(false);
    expect(strayedFromStage(roof, (roof.floorTy + 1 + ROOF_SLAB_ROWS) * T + 1)).toBe(true);
    expect(strayedFromStage(deck, (deck.floorTy + 1) * T)).toBe(false);
  });
});

describe("the roof arena (w5-5)", () => {
  const entry = stageEntry(roof);
  const gateRow = level.tiles[roof.floorTy];

  it("sits high above the deck, one screen wide, to the right of the deck's gate (so it sorts second)", () => {
    expect(roof.gateTx).toBeGreaterThan(deck.gateTx);
    expect(roof.rightTx - roof.gateTx + 1).toBe(VIEW_WIDTH / T);
    expect(roof.rightTx).toBe(deck.rightTx);
    expect(findArena(level)).toEqual(deck); // "the" arena of a two-arena level is the first
  });

  it("has a solid floor wall to wall at least three tiles thick, so nobody can fall off it onto the deck", () => {
    for (let tx = roof.gateTx; tx <= roof.rightTx; tx++) {
      for (let r = 1; r <= ROOF_SLAB_ROWS; r++) {
        const k = level.tiles[roof.floorTy + r][tx];
        expect(k !== null && TILE_PROPS[k].solid && TILE_PROPS[k].standable && !TILE_PROPS[k].breakable, `slab ${tx},${roof.floorTy + r}`).toBe(true);
      }
    }
    // the right wall is solid up the whole height; the left is the gate, which rises the full height
    for (let ty = 0; ty <= roof.floorTy; ty++) {
      const k = level.tiles[ty][roof.rightTx + 1];
      expect(k !== null && TILE_PROPS[k].solid, `wall row ${ty}`).toBe(true);
    }
  });

  it("the slab's underside is out of sight from the deck, with room for the camera to rise on the gantry ledges", () => {
    const deckView = stageCameraTarget(deck, level.height);
    const slabBottom = (roof.floorTy + 1 + ROOF_SLAB_ROWS) * T;
    expect(slabBottom).toBeLessThanOrEqual(deckView.y - 3 * T);
  });

  it("is open air with nothing that hurts, no wind, no minions, and no other floor tile than cloud ledges", () => {
    for (let ty = 0; ty <= roof.floorTy; ty++) {
      for (let tx = roof.leftTx; tx <= roof.rightTx; tx++) {
        const k = level.tiles[ty][tx];
        if (k === null) continue;
        expect(TILE_PROPS[k].hazard, `hazard at ${tx},${ty}`).toBe(false);
        expect(TILE_PROPS[k].wind, `wind at ${tx},${ty}`).toBeNull();
        if (ty === 0) continue; // the ceiling
        expect(["cloud", "amber"], `${k} at ${tx},${ty}`).toContain(k);
      }
    }
    const inRoof = level.spawns.filter((s) => s.ty <= roof.floorTy && s.tx >= roof.gateTx && s.tx <= roof.rightTx);
    expect(inRoof.map((s) => s.kind).sort()).toEqual(["gate", "rex"]);
  });

  it("has a ceiling at the level's top over the whole arena (gate column included), so the jet pack cannot carry him off the screen", () => {
    for (let tx = roof.gateTx; tx <= roof.rightTx + 1; tx++) {
      const k = level.tiles[0][tx];
      expect(k !== null && TILE_PROPS[k].solid && !TILE_PROPS[k].breakable, `ceiling at ${tx}`).toBe(true);
    }
    // nothing is above the ceiling to stand on (it is the top row), and the camera's lock reaches it
    expect(stageCameraBounds(roof, level.height, FINALE_STAGES[2]).y).toBe(0);
  });

  it("every cell Arni can stand in on the roof stage is inside the locked camera's box (none off-screen, none out of Rex's reach)", () => {
    const b = stageCameraBounds(roof, level.height, FINALE_STAGES[2]);
    const open = (tx: number, ty: number) => {
      const k = level.tiles[ty]?.[tx];
      return k === undefined ? false : k === null || !TILE_PROPS[k].solid;
    };
    // the open space of the roof with its gate raised (a wall the full height of its column)
    const closed = new Set<string>();
    const st = [{ tx: Math.floor(stageEntry(roof).x / T), ty: roof.floorTy }];
    while (st.length) {
      const c = st.pop()!;
      const key = `${c.tx},${c.ty}`;
      if (closed.has(key) || !open(c.tx, c.ty) || c.tx < roof.leftTx) continue;
      closed.add(key);
      st.push({ tx: c.tx + 1, ty: c.ty }, { tx: c.tx - 1, ty: c.ty }, { tx: c.tx, ty: c.ty + 1 }, { tx: c.tx, ty: c.ty - 1 });
    }
    expect(closed.size).toBeGreaterThan(100);
    for (const key of closed) {
      const [tx, ty] = key.split(",").map(Number);
      expect(tx * T, key).toBeGreaterThanOrEqual(b.x);
      expect((tx + 1) * T, key).toBeLessThanOrEqual(b.x + b.width);
      expect(ty * T, key).toBeGreaterThanOrEqual(b.y);
      expect((ty + 1) * T, key).toBeLessThanOrEqual(b.y + b.height);
    }
  });

  it("sets Arni down on the floor, with air above him and room to stand", () => {
    const tx = Math.floor(entry.x / T);
    expect(level.tiles[roof.floorTy + 1][tx]).toBe("ground");
    for (let r = 0; r < 3; r++) expect(level.tiles[roof.floorTy - r][tx]).toBeNull();
    expect(gateRow[roof.gateTx]).toBeNull(); // the gate is a spawn; its tile appears when it rises
  });

  it("has a low step and a high cloud ledge on each side to dodge a dash from, like the deck's gantry", () => {
    const clouds = level.tiles.map((row, ty) => row.map((k, tx) => (k === "cloud" ? { tx, ty } : null)).filter((c) => c !== null)).flat();
    const lows = clouds.filter((c) => c!.ty === roof.floorTy - 1);
    const highs = clouds.filter((c) => c!.ty === roof.floorTy - 3);
    expect(lows.length).toBeGreaterThanOrEqual(4);
    expect(highs.length).toBeGreaterThanOrEqual(8);
    const mid = (roof.gateTx + roof.rightTx) / 2;
    for (const set of [lows, highs]) {
      expect(set.some((c) => c!.tx < mid)).toBe(true);
      expect(set.some((c) => c!.tx > mid)).toBe(true);
    }
  });
});

describe("the jet pack amber", () => {
  const ambers = Object.keys(level.amberContents).map((k) => ({ tx: Number(k.split(",")[0]), ty: Number(k.split(",")[1]), power: level.amberContents[k] }));

  it("is the roof's only amber, and the only one in the level", () => {
    expect(ambers).toHaveLength(1);
    expect(ambers[0].power).toBe("jetpack");
    expect(ambers[0].ty).toBeLessThan(roof.floorTy);
    expect(ambers[0].tx).toBeGreaterThan(roof.gateTx);
    expect(ambers[0].tx).toBeLessThanOrEqual(roof.rightTx);
  });

  it("has free air above for its bubble, and a stand cell 2-3 rows below with open air between", () => {
    const { tx, ty } = ambers[0];
    expect(level.tiles[ty - 1][tx]).toBeNull();
    expect(level.tiles[ty - 2][tx]).toBeNull();
    const stands = [2, 3].filter((d) => {
      const s = ty + d;
      const below = level.tiles[s + 1]?.[tx];
      return level.tiles[ty + 1][tx] === null && level.tiles[s][tx] === null && below != null && TILE_PROPS[below].standable;
    });
    expect(stands.length).toBeGreaterThan(0);
  });

  it("is out of Rex's way: his tallest jump never reaches its underside", () => {
    const { ty } = ambers[0];
    const above = (roof.floorTy + 1 - (ty + 1)) * T; // underside height over the floor
    const REX_JUMP = (700 * 700) / (2 * 1800); // hopVelocity over gravity (boss.ts, Boss.ts)
    expect(above).toBeGreaterThan(148 + REX_JUMP);
  });

  it("no fire amber anywhere in the level (the B3 lint, a jet pack is level-long)", () => {
    expect(levelRows(def, true).join("")).not.toMatch(/f/);
    expect(Object.values(level.amberContents)).not.toContain("fire");
  });

  it("every placed thing in the level, the roof's amber and Rex's spot included, can be reached (the roof from its entry)", () => {
    expect(unreachableThings(level, jumpReach())).toEqual([]);
    expect(unreachableThings(level, jumpReach(), undefined, { slam: true })).toEqual([]);
  });
});

describe("the reachability lint with a second arena", () => {
  it("checks the roof from its entry: a jet pack amber put too high above the ledge is still flagged, and a thing in the roof can't be reached from the deck by walking", () => {
    const rows = def.rows.slice();
    const ambers = Object.keys(level.amberContents)[0].split(",").map(Number);
    const [tx, ty] = ambers;
    const put = (y: number, ch: string) => (rows[y] = rows[y].slice(0, tx) + ch + rows[y].slice(tx + 1));
    put(ty, ".");
    put(1, "t");
    const high = parseLevel(rows);
    expect(unreachableThings(high, jumpReach()).map((u) => `${u.what} ${u.tx},${u.ty}`)).toEqual([`amber ${tx},1`]);
  });

  it("treats the roof as closed on the left, like the raised gate: powers found down in the level are not credited up there", () => {
    // a thing high on the far side of the gate column, only reachable by walking out of the open gate gap and round
    const rows = def.rows.slice();
    const y = roof.floorTy - 8; // above the roof's ledges, outside the arena, left of the gate
    rows[y] = rows[y].slice(0, roof.gateTx - 3) + "o" + rows[y].slice(roof.gateTx - 2);
    expect(unreachableThings(parseLevel(rows), jumpReach()).map((u) => u.what)).toContain("coin");
  });

  it("the rest of the level is still walked from the start: a coin left in the middle of the rigging gap is flagged", () => {
    const rows = def.rows.slice();
    const y = deck.floorTy - 5; // high above the deck, no ledge near
    rows[y] = rows[y].slice(0, 30) + "o" + rows[y].slice(31);
    const odd = parseLevel(rows);
    expect(unreachableThings(odd, jumpReach()).map((u) => u.what)).toContain("coin");
  });
});

describe("the whole level against the budget, with no exceptions", () => {
  it("passes", () => {
    expect(levelBudgetProblems(def, level)).toEqual([]);
  });
  it("the roof adds no minion, and the run-up before the deck is what it was", () => {
    expect(level.spawns.filter((s) => s.kind !== "rex" && s.ty <= roof.floorTy && s.tx >= roof.gateTx).map((s) => s.kind)).toEqual(["gate"]);
  });
});

describe("the camera move up to the roof", () => {
  const roofView = stageCameraTarget(roof, level.height);
  const deckView = stageCameraTarget(deck, level.height);
  const d = roofDressing(roof);

  it("goes up (and across to the roof's column), and arrives exactly", () => {
    expect(roofView.y).toBeLessThan(deckView.y - 10 * T);
    const mid = panAt(deckView, roofView, PAN_MS / 2);
    expect(mid.y).toBeLessThan(deckView.y);
    expect(mid.y).toBeGreaterThan(roofView.y);
    expect(panAt(deckView, roofView, PAN_MS)).toEqual(roofView);
  });

  it("then holds there: the roof's camera never scrolls below its floor, so the follow camera can't drift down off the dome", () => {
    const b = stageCameraBounds(roof, level.height, FINALE_STAGES[2]);
    expect(b.y + b.height - VIEW_HEIGHT).toBe(roofView.y); // the lowest scroll it allows is exactly where the move ends
    expect(b.x).toBe(roofView.x);
    expect(b.width).toBe(VIEW_WIDTH);
    // the deck (and a live arena) keep the camera's full height, as before
    expect(stageCameraBounds(deck, level.height, FINALE_STAGES[1])).toEqual({ x: deck.gateTx * T, y: 0, width: (deck.rightTx - deck.gateTx + 1) * T, height: level.height * T });
    expect(stageCameraBounds(deck, level.height, { id: "x" })).toEqual(arenaCameraBounds(deck, level.height));
  });

  it("shows the whole balloon: the dome's every edge is inside the screen the move ends on", () => {
    expect(d.dome.x).toBeGreaterThanOrEqual(roofView.x);
    expect(d.dome.x + d.dome.width).toBeLessThanOrEqual(roofView.x + VIEW_WIDTH);
    expect(d.dome.bottom - d.dome.height).toBeGreaterThanOrEqual(roofView.y);
    expect(d.dome.bottom).toBeLessThanOrEqual(roofView.y + VIEW_HEIGHT);
  });

  it("puts Arni (the entry) and the jet pack amber on screen too", () => {
    const e = stageEntry(roof);
    expect(e.x).toBeGreaterThan(roofView.x);
    expect(e.bottom).toBeLessThan(roofView.y + VIEW_HEIGHT);
    const amber = Object.keys(level.amberContents)[0].split(",").map(Number);
    expect(amber[1] * T).toBeGreaterThanOrEqual(roofView.y);
  });
});

describe("roof dressing layout", () => {
  const d = roofDressing(roof);
  const floorTop = (roof.floorTy + 1) * T;

  it("has the dome standing on the floor across the whole arena, and fabric over the slab", () => {
    expect(d.dome.bottom).toBe(floorTop);
    expect(d.dome.x).toBe(roof.gateTx * T);
    expect(d.dome.width).toBe((roof.rightTx + 1 - roof.gateTx) * T);
    expect(d.fabric).toEqual({ x: roof.gateTx * T, y: floorTop, width: d.dome.width, height: ROOF_SLAB_ROWS * T });
  });

  it("is the same every time", () => {
    expect(roofDressing(roof)).toEqual(d);
  });

  it("the balloon's pop is a fixed set of scraps flying out both ways, each outward and none repeated", () => {
    const plan = scrapPlan();
    expect(plan).toHaveLength(SCRAP_COUNT);
    expect(scrapPlan()).toBe(plan);
    expect(plan.some((s) => s.dx < 0)).toBe(true);
    expect(plan.some((s) => s.dx > 0)).toBe(true);
    expect(new Set(plan.map((s) => `${s.dx},${s.dy}`)).size).toBe(SCRAP_COUNT);
    for (const s of plan) {
      expect(s.delay).toBeGreaterThanOrEqual(0);
      expect(s.delay).toBeLessThan(POP_MS);
    }
  });
});

describe("with the preview off nothing is touched", () => {
  it("the roof hook makes no object, and the deck hook still doesn't either", () => {
    resolvePreview("?preview=off", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
    const touched: string[] = [];
    const host = new Proxy({}, { get: (_t, p) => { touched.push(String(p)); throw new Error("scene touched"); } });
    const ctx = { host } as never;
    const api = { ctx, stage: FINALE_STAGES[2], index: 2, arena: roof };
    STAGE_HOOKS[ROOF_HOOK].approach?.(api);
    STAGE_HOOKS[ROOF_HOOK].enter?.(api);
    STAGE_HOOKS[ROOF_HOOK].update?.(api, 16);
    STAGE_HOOKS[ROOF_HOOK].restart?.(api);
    STAGE_HOOKS[ROOF_HOOK].defeat?.(api);
    expect(touched).toEqual([]);
  });

  it("the finale is not in the live level list, and no live level has stages or a roof", () => {
    expect(levelsInPlay(false, true).some((l) => l.id === "w5-5")).toBe(false);
    expect(LEVELS.filter((l) => l.id !== "w5-5" && l.stages !== undefined)).toEqual([]);
    for (const l of levelsInPlay(false, true)) expect(findArenas(parseLevel(l.rows)).length, l.id).toBeLessThanOrEqual(1);
  });

  it("a live level with one boss spot gets the same arena from findArena and findArenas as before", () => {
    for (const l of levelsInPlay(false, true).filter((x) => x.boss !== undefined)) {
      const lv = parseLevel(l.rows);
      expect(findArenas(lv), l.id).toEqual([findArena(lv)]);
    }
  });
});

describe("roof art", () => {
  const list = roofAssetList();
  it("lists every texture once, prefixed, outside the live manifest", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(Object.values(ROOF_ART).sort());
    for (const k of keys) {
      expect(k.startsWith("skyrex-r-"), k).toBe(true);
      expect(k in ASSETS, k).toBe(false);
    }
  });
  it("has a Safari-safe basic-shape SVG of the listed size on disk for each", () => {
    for (const a of list) {
      const path = join(assetDir, a.file);
      expect(existsSync(path), a.file).toBe(true);
      const src = readFileSync(path, "utf8");
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      expect(root, a.file).toContain(`width="${a.width}"`);
      expect(root, a.file).toContain(`height="${a.height}"`);
      expect(root, a.file).toContain(`viewBox="0 0 ${a.width} ${a.height}"`);
      expect(src, a.file).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<fe[A-Z]|<filter|<mask|<clipPath|clip-path|filter=|mask=|paint-order|vector-effect|<use[^>]*\shref=|<image|<text/);
    }
  });
  it("the dome is as wide as the arena it is shown in", () => {
    const dome = list.find((a) => a.key === ROOF_ART.dome)!;
    expect(dome.width).toBe(roofDressing(roof).dome.width);
  });
  it("is scenery, not creatures: no goat look is needed (and none exists)", () => {
    for (const a of list) {
      expect(isNonCreature(a.key), a.key).toBe(true);
      expect(GOAT_SKINS[a.key], a.key).toBeUndefined();
    }
  });
});
