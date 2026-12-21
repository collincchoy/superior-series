import { describe, it, expect } from "vitest";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import {
  abilitiesInReach,
  jumpReach,
  reachableCells,
  unreachableThings,
  type JumpReach,
} from "../../lib/arni/level/reachability.js";
import { TEST_LEVEL } from "../../lib/arni/level/levels/testLevel.js";
import { POWERS_TEST_LEVEL } from "../../lib/arni/level/levels/powersTestLevel.js";
import { TALL_TEST_LEVEL } from "../../lib/arni/level/levels/tallTestLevel.js";
import { SPECIAL_TEST_LEVEL } from "../../lib/arni/level/levels/specialTestLevel.js";
import { KEYS_TEST_LEVEL } from "../../lib/arni/level/levels/keysTestLevel.js";

const REACH: JumpReach = { rise: 2, chargedRise: 4, across: 4, grabRise: 3, bonkRise: 4, springRise: 6 };
const key = (tx: number, ty: number) => `${tx},${ty}`;

describe("jumpReach (derived from tuning)", () => {
  it("normal jump climbs 2 tiles, charged jump 4, and crosses a 3-tile gap", () => {
    const r = jumpReach();
    expect(r.rise).toBe(2);
    expect(r.chargedRise).toBe(4);
    expect(r.across).toBeGreaterThanOrEqual(4);
  });

  it("a bounce mushroom launches higher than a charged jump", () => {
    expect(jumpReach().springRise).toBeGreaterThan(jumpReach().chargedRise);
  });
});

describe("level gadgets", () => {
  it("bounce mushrooms reach ledges too high to jump", () => {
    const rows = ["....", "..##", "..##", "..##", "..##", "..##", "PU##", "####"];
    expect(reachableCells(parseLevel(rows), REACH).has(key(2, 0))).toBe(true);
    const noMushroom = rows.map((r) => r.replace("U", "#"));
    noMushroom[6] = "P.##";
    expect(reachableCells(parseLevel(noMushroom), REACH).has(key(2, 0))).toBe(false);
  });

  it("a moving platform carries Arni across a wide lava pool", () => {
    const rows = [
      "............",
      "P.H.......E.",
      "##~~~~~~~~##",
    ];
    expect(unreachableThings(parseLevel(rows), REACH)).toEqual([]);
    const without = rows.map((r) => r.replace("H", "."));
    expect(unreachableThings(parseLevel(without), REACH)).toEqual([{ what: "egg", tx: 10, ty: 1 }]);
  });

  it("a rising platform lifts Arni to a high ledge", () => {
    const rows = [
      "...E",
      "...#",
      "...#",
      "...#",
      "...#",
      "...#",
      "P.V#",
      "####",
    ];
    expect(unreachableThings(parseLevel(rows), REACH)).toEqual([]);
  });
});

describe("reachableCells", () => {
  it("includes the start and flat ground", () => {
    const level = parseLevel(["P....", "#####"]);
    const cells = reachableCells(level, REACH);
    expect(cells.has(key(0, 0))).toBe(true);
    expect(cells.has(key(4, 0))).toBe(true);
  });

  /** A wall of `height` tiles at col 2; returns whether its top is reachable. */
  const canClimb = (height: number) => {
    const rows = [".".repeat(3)];
    for (let i = 0; i < height; i++) rows.push(i === height - 1 ? "P.#" : "..#");
    rows.push("###");
    return reachableCells(parseLevel(rows), REACH).has(key(2, 0));
  };

  it("climbs a 2-tile ledge with a normal jump", () => {
    expect(canClimb(2)).toBe(true);
  });

  it("climbs a 4-tile ledge only thanks to the charged jump", () => {
    expect(canClimb(4)).toBe(true);
    expect(reachableCells(parseLevel(["...", "..#", "..#", "..#", "P.#", "###"]), { ...REACH, chargedRise: 2 }).has(key(2, 0))).toBe(false);
  });

  it("cannot climb a 5-tile ledge", () => {
    expect(canClimb(5)).toBe(false);
  });

  it("stands on one-way branches", () => {
    const level = parseLevel([".....", "..===", ".....", "P....", "#####"]);
    expect(reachableCells(level, REACH).has(key(3, 0))).toBe(true);
  });

  it("does not stand on thorns", () => {
    const level = parseLevel(["P.....", "##^^##"]);
    const cells = reachableCells(level, REACH);
    expect(cells.has(key(2, 0))).toBe(false);
    expect(cells.has(key(4, 0))).toBe(true); // jumped over
  });

  it("can't cross a gap wider than its reach", () => {
    const level = parseLevel(["P.........", "##.......#"]);
    expect(reachableCells(level, REACH).has(key(9, 0))).toBe(false);
  });
});

describe("unreachableThings", () => {
  it("flags a coin too high to grab", () => {
    const level = parseLevel(["..o.", "....", "....", "....", "....", "P...", "####"]);
    expect(unreachableThings(level, REACH)).toEqual([
      { what: "coin", tx: 2, ty: 0 },
    ]);
  });

  it("accepts a coin within jump height", () => {
    const level = parseLevel(["..o.", "....", "P...", "####"]);
    expect(unreachableThings(level, REACH)).toEqual([]);
  });

  it("flags an amber block too high to bonk from below", () => {
    const level = parseLevel(["..A.", "....", "....", "....", "....", "P...", "####"]);
    expect(unreachableThings(level, REACH)).toEqual([
      { what: "amber", tx: 2, ty: 0 },
    ]);
  });

  it("flags an enemy standing on an unreachable ledge", () => {
    const level = parseLevel([
      "....g.",
      "...###",
      "......",
      "......",
      "......",
      "......",
      "P.....",
      "######",
    ]);
    expect(unreachableThings(level, REACH)).toEqual([
      { what: "bunchling", tx: 4, ty: 0 },
    ]);
  });
});

describe("TEST_LEVEL", () => {
  it("every coin, egg, enemy, checkpoint and amber block can be reached", () => {
    const level = parseLevel(TEST_LEVEL);
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });
});

describe("reachability with powers (Arni 2)", () => {
  // A 9-tall wall at columns 4–5 with an egg on top.
  const wall = ["....E.", "....##", "....##", "....##", "....##", "....##", "....##", "....##", "....##", "P...##", "######"];
  // A ledge high on the left, a wide lava pit, and a landing on the right.
  const pit = [
    "P.................",
    "##................",
    "##................",
    "##................",
    "##................",
    "##................",
    "##................",
    "##..............#.",
    "##~~~~~~~~~~~~~~##",
  ];
  const top = key(4, 0);

  it("powers no amber gives aren't used", () => {
    expect(abilitiesInReach(parseLevel(wall), REACH).size).toBe(0);
  });

  it("claws: the cells beside a climbable wall become places to be, so walls can be scaled", () => {
    const level = parseLevel(wall);
    expect(reachableCells(level, REACH).has(top)).toBe(false);
    expect(reachableCells(level, REACH, new Set(["claws"])).has(top)).toBe(true);
  });

  it("claws don't climb hazards", () => {
    const thorns = parseLevel(["....E.", "....#^", "....^^", "....^^", "....^^", "....^^", "....^^", "....^^", "P...^^", "######"]);
    expect(reachableCells(thorns, REACH, new Set(["claws"])).has(top)).toBe(false);
  });

  it("wings: a glide carries Arni much further on the way down", () => {
    const level = parseLevel(pit);
    expect(reachableCells(level, REACH).has(key(16, 6))).toBe(false);
    expect(reachableCells(level, REACH, new Set(["wings"])).has(key(16, 6))).toBe(true);
  });

  it("jet pack: rises far higher than any jump", () => {
    const level = parseLevel(wall);
    expect(reachableCells(level, REACH, new Set(["jetpack"])).has(top)).toBe(true);
  });

  it("dig claws don't change the (wall-blind) model", () => {
    const level = parseLevel(wall);
    expect(reachableCells(level, REACH, new Set(["dig"]))).toEqual(reachableCells(level, REACH));
  });

  // A block hanging in mid-air (thorns on top, so it's no place to stand),
  // and a ledge up and to the right of it.
  const hangThenLedge = (rows: number, blockRow: number, ledgeRow: number) => {
    const grid = Array.from({ length: rows }, () => "............".split(""));
    grid[blockRow - 1][5] = "^";
    grid[blockRow][5] = "#";
    grid[ledgeRow][9] = "#";
    grid[rows - 2][1] = "P";
    grid[rows - 1] = "############".split("");
    return parseLevel(grid.map((r) => r.join("")));
  };

  it("claws: hanging on a wall, Arni can only kick off it, not do a full charged jump", () => {
    // Hang beside the block 2 rows above the floor; the ledge's wall is 3 rows higher still.
    const level = hangThenLedge(11, 7, 4);
    expect(reachableCells(level, REACH, new Set(["claws"])).has(key(6, 7))).toBe(true);
    expect(reachableCells(level, REACH, new Set(["claws"])).has(key(9, 3))).toBe(false);
  });

  it("jet pack: the tank only refills on the ground, so a wall isn't a fresh launch pad", () => {
    // A tank reaches the block (8 rows up); a second tank from there would reach the ledge.
    const level = hangThenLedge(27, 17, 9);
    const both = new Set(["claws", "jetpack"]);
    expect(reachableCells(level, REACH, both).has(key(6, 17))).toBe(true);
    expect(reachableCells(level, REACH, both).has(key(9, 8))).toBe(false);
  });

  it("an amber's power counts once Arni can reach that amber, and opens up more", () => {
    // Claws amber (k) right above the start; the egg is on top of the wall.
    const level = parseLevel(["....E.", "....##", "....##", "....##", "....##", "....##", ".k..##", "....##", "....##", "P...##", "######"]);
    expect([...abilitiesInReach(level, REACH)]).toEqual(["claws"]);
    expect(unreachableThings(level, REACH)).toEqual([]);
  });

  it("an amber Arni can't reach gives nothing", () => {
    const level = parseLevel(["....E.", "....##", "....##", "....##", "....##", "....##", "....##", "....##", "....##", "P...##", "######", "k....."]);
    expect(abilitiesInReach(level, REACH).size).toBe(0);
    expect(unreachableThings(level, REACH).map((u) => u.what)).toContain("egg");
  });

  it("v1's three powers don't change where Arni can go", () => {
    const level = parseLevel(["....E.", "....##", "....##", "....##", "....##", "....##", ".f..##", "....##", "....##", "P...##", "######"]);
    expect(abilitiesInReach(level, REACH).size).toBe(0);
  });

  it("the Arni 2 sandboxes are fully reachable with their own powers, and not without", () => {
    for (const rows of [POWERS_TEST_LEVEL, TALL_TEST_LEVEL, SPECIAL_TEST_LEVEL]) {
      const level = parseLevel(rows);
      const nest = level.spawns.filter((s) => s.kind === "nest")[0];
      expect(unreachableThings(level, jumpReach())).toEqual([]);
      expect(reachableCells(level, jumpReach()).has(key(nest.tx, nest.ty))).toBe(false);
    }
  });

  it("the keys sandbox is fully reachable (the model ignores walls, so doors and gates don't count)", () => {
    expect(unreachableThings(parseLevel(KEYS_TEST_LEVEL), jumpReach())).toEqual([]);
  });
});

describe("swirl currents", () => {
  // A clockwise swirl (radius 5) beside a ledge far too high to jump to. Its lift column is 3 tiles left of its centre.
  const level = (swirl: string, at = 10) =>
    parseLevel([
      "...........................",
      "...........................",
      "...........................",
      "...........................",
      "...........E...............",
      "...........####............",
      "...........................",
      "...........................",
      "...........................",
      `${".".repeat(at)}${swirl}${".".repeat(26 - at)}`,
      "...........................",
      "...........................",
      "P.........................o",
      "###########################",
    ]);

  it("a swirl lifts Arni to a ledge he could never jump to", () => {
    expect(unreachableThings(level("."), jumpReach()).map((u) => u.what)).toEqual(["egg"]);
    const withSwirl = level("/");
    expect(withSwirl.swirls).toHaveLength(1);
    expect(unreachableThings(withSwirl, jumpReach())).toEqual([]);
  });

  it("only from its rising side: at the far left, an anticlockwise swirl lifts beside the ledge's side, a clockwise one does not", () => {
    expect(unreachableThings(level("\\", 4), jumpReach())).toEqual([]);
    expect(unreachableThings(level("/", 4), jumpReach()).map((u) => u.what)).toEqual(["egg"]);
  });
});
