import { describe, it, expect } from "vitest";
import { arenaGuards, bossHeldInArena, findArena, keepInArena } from "../../lib/arni/arena.js";
import { LEVELS as ALL_LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";

/** v1's ten levels (Arni 2's worlds come after them). */
const LEVELS = ALL_LEVELS.slice(0, LIVE_LEVEL_COUNT);
import { bossConfig, bossHit, initialBoss, stepBoss } from "../../lib/arni/boss.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { trophies } from "../../lib/arni/victory.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { TEST_LEVEL } from "../../lib/arni/level/levels/testLevel.js";

describe("findArena", () => {
  it("is null for a level without Rex", () => {
    expect(findArena(parseLevel(["P...", "####"]))).toBeNull();
  });

  it("spans from the gate to the right wall, with Rex's spawn", () => {
    const level = parseLevel([
      "..........#",
      "..........#",
      "P..|....K.#",
      "###########",
    ]);
    expect(findArena(level)).toEqual({
      gateTx: 3,
      leftTx: 4,
      rightTx: 9,
      floorTy: 2,
      rex: { tx: 8, ty: 2 },
    });
  });

  it("requires a gate", () => {
    expect(() => findArena(parseLevel(["P...K.#", "#######"]))).toThrow(/gate/i);
  });

  it("the test level has an arena", () => {
    const a = findArena(parseLevel(TEST_LEVEL));
    expect(a).not.toBeNull();
    expect(a!.rightTx - a!.leftTx).toBeGreaterThanOrEqual(14);
  });
});

describe("arenaGuards", () => {
  it("are the minions placed inside the arena (between the gate and the wall)", () => {
    const level = parseLevel([
      "..........#",
      "..........#",
      "Pg.|.y.b.K#",
      "###########",
    ]);
    expect(arenaGuards(level, findArena(level)!).map((s) => s.kind)).toEqual(["peelback", "bruiser"]);
  });

  it("only the final level seats Rex on the throne, with guards to fight through", () => {
    LEVELS.forEach((def, i) => {
      const level = parseLevel(def.rows);
      const guards = arenaGuards(level, findArena(level)!);
      if (i === LEVELS.length - 1) {
        expect(def.bossOnThrone).toBe(true);
        expect(guards.length).toBeGreaterThanOrEqual(4);
      } else {
        expect(def.bossOnThrone).toBe(false);
        expect(guards).toEqual([]);
      }
    });
  });
});

describe("trophies", () => {
  const none = { total: 0, left: 0 };
  it("awards Beat Rex always, plus All Eggs and Coin Collector when earned", () => {
    expect(trophies({ coins: 10, eggs: 1, eggsTotal: 3, eggsFound: [true, false, false] }, 40, none)).toMatchObject({ goal: true, eggs: false, coins: false });
    expect(trophies({ coins: 40, eggs: 3, eggsTotal: 3, eggsFound: [true, true, true] }, 40, none)).toMatchObject({ goal: true, eggs: true, coins: true });
  });

  it("awards the foes trophy only when every minion is beaten", () => {
    const score = { coins: 0, eggs: 0, eggsTotal: 3, eggsFound: [false, false, false] };
    expect(trophies(score, 40, { total: 6, left: 0 }).foes).toBe(true);
    expect(trophies(score, 40, { total: 6, left: 1 }).foes).toBe(false);
  });

  it("gives no foes trophy in a level without minions", () => {
    expect(trophies({ coins: 0, eggs: 0, eggsTotal: 0, eggsFound: [] }, 40, none).foes).toBe(false);
  });
});

describe("Rex's hop back after a hit against the gate", () => {
  const edgeLeft = 10 * T;
  const edgeRight = 40 * T;
  const dt = 16;

  /** Rex dizzy at the left edge, Arni to his right hits him; run the hop and return his lowest left edge. */
  function lowestLeft(clamp: boolean): number {
    let s = bossHit({ ...initialBoss(bossConfig(6)), mode: "dizzy", timerMs: 3000, phase: 1, hitsLeft: 3 }).state;
    expect(s.mode).toBe("hurt");
    let left = edgeLeft;
    let min = left;
    const width = bossConfig(6).width;
    for (let i = 0; i < 100; i++) {
      const out = stepBoss(s, { arniDx: 80, arniDy: 0, wallAhead: false, grounded: true }, dt);
      s = out.state;
      if (clamp) {
        const kept = keepInArena(left, width, out.vx, dt, edgeLeft, edgeRight);
        left = kept.left + kept.vx * (dt / 1000);
      } else left += out.vx * (dt / 1000);
      min = Math.min(min, left);
    }
    return min;
  }

  it("carries an unheld Rex out through the gate (what the live game does)", () => {
    expect(lowestLeft(false)).toBeLessThan(edgeLeft - 100);
  });

  it("keeps a held Rex at or inside the arena's left bound", () => {
    expect(lowestLeft(true)).toBeGreaterThanOrEqual(edgeLeft);
  });
});

describe("which bosses are held in the arena", () => {
  it("preview off: exactly the bosses that always were (golden); preview on: Rex too", () => {
    expect(bossHeldInArena(false, false)).toBe(false);
    expect(bossHeldInArena(true, false)).toBe(true);
    expect(bossHeldInArena(false, true)).toBe(true);
    expect(bossHeldInArena(true, true)).toBe(true);
  });
});
