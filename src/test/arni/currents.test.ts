import { describe, it, expect } from "vitest";
import { initialPlayer, stepPlayer, type PlayerEnv, type PlayerState } from "../../lib/arni/player.js";
import { emptyInput, type PlayerInput } from "../../lib/arni/input.js";
import { CURRENT, SWIM } from "../../lib/arni/tuning.js";
import { TILE_CHARS, TILE_KINDS, TILE_PROPS, SPAWN_CHARS, AMBER_CHARS } from "../../lib/arni/level/legend.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { currentAt, currentStreakCount, currentZones } from "../../lib/arni/currents.js";
import { windAt, windZones } from "../../lib/arni/wind.js";
import { reachableCells, jumpReach } from "../../lib/arni/level/reachability.js";
import { isSolidTile } from "../../lib/arni/level/collision.js";

const DT = 1000 / 60;
const input = (p: Partial<PlayerInput> = {}): PlayerInput => ({ ...emptyInput(), ...p });

/** Arni's body (px) with its middle in tile (tx, ty). */
const bodyIn = (tx: number, ty: number) => ({
  left: tx * TILE_SIZE + 16,
  right: tx * TILE_SIZE + 48,
  top: ty * TILE_SIZE + 4,
  bottom: ty * TILE_SIZE + 60,
});

describe("current tiles (legend)", () => {
  it("has four directions, each with its own unused letter", () => {
    expect(TILE_CHARS["}"]).toBe("currentRight");
    expect(TILE_CHARS["{"]).toBe("currentLeft");
    expect(TILE_CHARS["]"]).toBe("currentUp");
    expect(TILE_CHARS["["]).toBe("currentDown");
    const letters = Object.keys(TILE_CHARS);
    expect(new Set(letters).size).toBe(letters.length);
    for (const c of ["}", "{", "]", "["]) {
      expect(c in SPAWN_CHARS).toBe(false);
      expect(c in AMBER_CHARS).toBe(false);
    }
  });

  it("is open water, not a wall: not solid, not standable, no wind", () => {
    for (const k of ["currentRight", "currentLeft", "currentUp", "currentDown"] as const) {
      expect(TILE_KINDS).toContain(k);
      expect(TILE_PROPS[k]).toMatchObject({ solid: false, standable: false, hazard: false, wind: null });
    }
    expect(TILE_PROPS.currentRight.current).toBe("right");
    expect(TILE_PROPS.currentLeft.current).toBe("left");
    expect(TILE_PROPS.currentUp.current).toBe("up");
    expect(TILE_PROPS.currentDown.current).toBe("down");
  });

  it("no other tile carries a current, and wind tiles are untouched", () => {
    for (const k of TILE_KINDS) if (!k.startsWith("current")) expect(TILE_PROPS[k].current, k).toBeNull();
    expect(TILE_PROPS.windRight.wind).toBe("right");
    expect(TILE_PROPS.windUp.wind).toBe("up");
  });
});

describe("where a current pushes", () => {
  const level = parseLevel([
    "..........",
    ".}}{{]]...",
    ".}}{{]]...",
    "..[.....P.",
    "##########",
  ]);
  const SURFACE = 0; // the whole map is water

  it("pushes the way it flows where Arni's middle is, only underwater", () => {
    expect(currentAt(level, bodyIn(1, 1), SURFACE)).toEqual({ x: 1, y: 0 });
    expect(currentAt(level, bodyIn(3, 1), SURFACE)).toEqual({ x: -1, y: 0 });
    expect(currentAt(level, bodyIn(5, 2), SURFACE)).toEqual({ x: 0, y: -1 });
    expect(currentAt(level, bodyIn(2, 3), SURFACE)).toEqual({ x: 0, y: 1 });
    expect(currentAt(level, bodyIn(8, 1), SURFACE)).toBeNull();
    // The water line below him: dry air, no push.
    expect(currentAt(level, bodyIn(1, 1), 4 * TILE_SIZE)).toBeNull();
  });

  it("has no effect on wind: windAt and windZones ignore current tiles", () => {
    expect(windAt(level, bodyIn(1, 1))).toBeNull();
    expect(windZones(level)).toEqual([]);
  });

  it("groups touching same-way current cells into zones", () => {
    const zones = currentZones(level);
    expect(zones.map((z) => z.dir).sort()).toEqual(["down", "left", "right", "up"]);
    const right = zones.filter((z) => z.dir === "right")[0];
    expect(right).toMatchObject({ left: 1 * TILE_SIZE, right: 3 * TILE_SIZE, top: 1 * TILE_SIZE, bottom: 3 * TILE_SIZE });
  });

  it("streaks are few: at least 3, at most 8 a zone", () => {
    for (const z of currentZones(level)) {
      const n = currentStreakCount(z);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(8);
    }
    const big = { dir: "right" as const, left: 0, right: 40 * TILE_SIZE, top: 0, bottom: 10 * TILE_SIZE };
    expect(currentStreakCount(big)).toBe(8);
  });

  it("a current is open water: it can't hold a swimmer's weight and swimming reaches past it", () => {
    expect(isSolidTile(level, 1, 1)).toBe(false);
    const swim = parseLevel(["P.....", "......", "..}}..", "..}}.o", "######"]);
    const reach = jumpReach();
    // The far side of the current: the floor cell under the `o` (column 5).
    expect(reachableCells(swim, reach, new Set(), 1).has("5,3")).toBe(true);
  });
});

/** A swimmer in open water with a steady current: how the swim physics respond. */
function swim(opts: { fins: boolean; push?: { x: number; y: number }; press?: Partial<PlayerInput>; frames?: number; vx?: number }): PlayerState {
  let state = initialPlayer();
  let vx = opts.vx ?? 0;
  let vy = 0;
  for (let i = 0; i < (opts.frames ?? 120); i++) {
    const env: PlayerEnv = { grounded: false, canStand: true, vx, vy, water: { submerged: 1 }, canSwim: opts.fins, current: opts.push };
    const r = stepPlayer(state, input(opts.press), env, DT);
    state = r.state;
    vx = state.vx;
    vy = state.vy;
  }
  return state;
}

describe("swimming in a current", () => {
  const right = { x: 1, y: 0 };

  it("carries a swimmer who isn't paddling", () => {
    const s = swim({ fins: false, push: right });
    expect(s.vx).toBeCloseTo(CURRENT.push, 0);
  });

  it("the doggy-paddle can't swim upstream (it only barely holds its own)", () => {
    const s = swim({ fins: false, push: right, press: { left: true } });
    expect(Math.abs(s.vx)).toBeLessThan(SWIM.paddleSpeed / 4);
  });

  it("the doggy-paddle swims with the flow faster than still water", () => {
    const s = swim({ fins: false, push: right, press: { right: true } });
    expect(s.vx).toBeCloseTo(SWIM.paddleSpeed + CURRENT.push, 0);
  });

  it("fins swim against it, slower than in still water", () => {
    const still = swim({ fins: true, press: { left: true } });
    const against = swim({ fins: true, push: right, press: { left: true } });
    expect(against.vx).toBeLessThan(-SWIM.paddleSpeed);
    expect(against.vx).toBeGreaterThan(still.vx);
  });

  it("an updraft lifts a swimmer, a downdraft sinks him faster", () => {
    expect(swim({ fins: false, push: { x: 0, y: -1 } }).vy).toBeLessThan(0);
    expect(swim({ fins: false, push: { x: 0, y: 1 } }).vy).toBeGreaterThan(SWIM.sinkSpeed);
    expect(swim({ fins: true, push: { x: 0, y: -1 } }).vy).toBeCloseTo(-CURRENT.push, 0); // hovering: carried up
    expect(swim({ fins: true, push: { x: 0, y: 1 }, press: { up: true } }).vy).toBeCloseTo(-SWIM.finVertSpeed + CURRENT.push, 0);
  });

  it("every current is weaker than the fin swimmer and the stroke, so nothing can trap Arni", () => {
    expect(CURRENT.push).toBeLessThan(SWIM.finSpeed);
    expect(CURRENT.push).toBeLessThan(SWIM.finVertSpeed);
    expect(CURRENT.push).toBeLessThan(SWIM.strokeSpeed);
    // He can always stroke out of a downdraft.
    // Integrate his height over a few strokes: he rises (net upward), he doesn't merely sink slower.
    let state = initialPlayer();
    let vx = 0;
    let vy = 0;
    let dy = 0;
    for (let i = 0; i < 30; i++) {
      const env: PlayerEnv = { grounded: false, canStand: true, vx, vy, water: { submerged: 1 }, canSwim: false, current: { x: 0, y: 1 } };
      state = stepPlayer(state, input({ jump: true }), env, DT).state;
      vx = state.vx;
      vy = state.vy;
      dy += vy * DT;
    }
    expect(dy).toBeLessThan(0);
  });

  it("only acts underwater: with no water there's no push, even if a current is passed", () => {
    let state = initialPlayer();
    const r = stepPlayer(state, input(), { grounded: false, canStand: true, vx: 0, vy: 0, current: right }, DT);
    state = r.state;
    expect(state.vx).toBe(0);
  });
});

describe("flag off: no current exists without the preview's water", () => {
  it("dry stepPlayer is unchanged by the new env field", () => {
    const base: PlayerEnv = { grounded: true, canStand: true, vx: 0, vy: 0 };
    const a = stepPlayer(initialPlayer(), input({ right: true }), base, DT);
    const b = stepPlayer(initialPlayer(), input({ right: true }), { ...base, current: undefined }, DT);
    expect(b).toEqual(a);
  });
});
