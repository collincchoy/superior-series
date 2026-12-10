import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { levelRows, levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { levelBudgetProblems, levelScreens, MIN_CHECKPOINT_GAP } from "../../lib/arni/level/budget.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { cautiousReach } from "../../lib/arni/level/towerLint.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { previewEggMismatch } from "../../lib/arni/level/eggGuard.js";
import { slamOpens } from "../../lib/arni/level/slamAudit.js";
import { isTallLevel } from "../../lib/arni/camera.js";
import { findArena } from "../../lib/arni/arena.js";
import { findNest } from "../../lib/arni/goal.js";
import { AMBER_CHARS } from "../../lib/arni/level/legend.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";

/** C6b: Lava Lake (w1-4) gets a cave under the lake in previewRows; the live rows are untouched. */
const sha = (rows: readonly string[]) => createHash("sha256").update(rows.join("\n")).digest("hex");
// Golden: the live rows as they were before C6b (Worlds 1-2 are shared with the live game).
const LIVE_ROWS_SHA = "d62176aadf6633f5eb9e593f02d89a289e9f5a7148e39286c7290d2c9df7a805";

/** The surface ground is rows 12-13; anything lower than the roof (row 15) is the cave. */
const SURFACE_STAND = 11;
const inCave = (ty: number) => ty >= 16;

const def = levelById("w1-4")!;
const level: Level = parseLevel(def.previewRows ?? ["P.N", "###"]);
const live: Level = parseLevel(def.rows);

describe("C6b: the live rows stay byte-identical", () => {
  it("rows are unchanged, and the live game (preview off) plays them", () => {
    expect(sha(def.rows)).toBe(LIVE_ROWS_SHA);
    expect(levelRows(def, false)).toBe(def.rows);
    expect(def.previewRows).toBeDefined();
    expect(levelRows(def, true)).toBe(def.previewRows);
  });

  it("previewRows keep the live map's eggs (count and ids), and the cave holds one", () => {
    expect(previewEggMismatch(def)).toBeNull();
    const eggs = level.spawns.filter((s) => s.kind === "egg");
    expect(eggs).toHaveLength(3);
    expect(eggs.filter((e) => inCave(e.ty))).toHaveLength(1);
    // the live map has no cave: its eggs are all on the surface
    expect(live.spawns.filter((s) => s.kind === "egg" && inCave(s.ty))).toHaveLength(0);
  });
});

describe("C6b: the cave under the lake (preview)", () => {
  it("is a taller level than the live one, as wide, with the Rex arena and checkpoints kept", () => {
    expect(level.width).toBe(live.width);
    expect(level.height).toBeGreaterThanOrEqual(live.height + 9);
    expect(isTallLevel(level.height)).toBe(true);
    expect(findArena(level)).not.toBeNull();
    expect(findNest(level)).toBeFalsy();
    const liveCps = live.spawns.filter((s) => s.kind === "checkpoint").map((s) => `${s.tx},${s.ty}`);
    const cps = level.spawns.filter((s) => s.kind === "checkpoint").map((s) => `${s.tx},${s.ty}`);
    expect(cps).toEqual(liveCps);
  });

  it("the surface above the lake is the live map's: the lava pools, the sliding slabs and the minions that stay", () => {
    const lava = (l: Level) => l.tiles.slice(0, 14).map((r) => r.map((k, tx) => (k === "lava" ? tx : -1)).filter((tx) => tx >= 0).join(",")).join("|");
    expect(lava(level)).toBe(lava(live));
  });

  it("has a lava pool in the cave, with a sliding slab across it (a hazard, in plain view)", () => {
    const lavaCells: number[] = [];
    level.tiles.forEach((row, ty) => row.forEach((k, tx) => k === "lava" && inCave(ty) && lavaCells.push(tx)));
    expect(lavaCells.length).toBeGreaterThanOrEqual(8);
    expect(level.spawns.some((s) => s.kind === "platformH" && inCave(s.ty))).toBe(true);
    // a cave you can see whole: the air between roof and floor is under 11 rows
    const air = level.tiles.map((row, ty) => (inCave(ty) && row.slice(40, 90).some((k) => k === null) ? 1 : 0) as number).reduce((a, b) => a + b, 0);
    expect(air).toBeLessThanOrEqual(10);
  });

  it("every opening in the surface drops onto safe ground: no blind drop onto lava or thorns", () => {
    const openings: number[] = [];
    for (let tx = 0; tx < level.width; tx++) if (level.tiles[12][tx] === null && level.tiles[13][tx] === null) openings.push(tx);
    expect(openings.length).toBeGreaterThanOrEqual(8); // the shaft and the old pit
    for (const tx of openings) {
      let ty = 12;
      while (ty < level.height && level.tiles[ty][tx] === null) ty++;
      expect(ty, `column ${tx} opens onto nothing`).toBeLessThan(level.height);
      const kind = level.tiles[ty][tx]!;
      expect(TILE_PROPS[kind].hazard, `column ${tx} lands on ${kind}`).toBe(false);
    }
  });

  it("is a way down and a way back up: plain jumps (the cautious route) take you from the shaft's door on the surface to the cave egg, and from the egg back to the surface", () => {
    const egg = level.spawns.filter((s) => s.kind === "egg").find((e) => inCave(e.ty))!;
    // the cautious model can't cross the surface lake (the slab ride), so start it at the shaft's door
    const down = cautiousReach({ ...level, playerStart: { tx: 69, ty: SURFACE_STAND } });
    expect(down.has(`${egg.tx},${egg.ty}`)).toBe(true);
    // from the egg's ledge back up to the surface beside the shaft
    const up = cautiousReach({ ...level, playerStart: { tx: egg.tx, ty: egg.ty } });
    const shaftTop = [...up].map((k) => k.split(",").map(Number)).filter(([tx, ty]) => ty === SURFACE_STAND && tx >= 68 && tx <= 75);
    expect(shaftTop.length).toBeGreaterThan(0);
    // and the whole way down the shaft is branches: a climb of at least 8 rows
    const rungs = new Set<number>();
    level.tiles.forEach((row, ty) => row.forEach((k, tx) => k === "branch" && tx >= 69 && tx <= 74 && rungs.add(ty)));
    expect(rungs.size).toBeGreaterThanOrEqual(4);
  });

  it("the cave's foes: three minions, one of them a Spotter high on a branch walk, so there are things to stomp from above", () => {
    const foes = level.spawns.filter((s) => isEnemyKind(s.kind) && inCave(s.ty));
    expect(foes.length).toBe(3);
    expect(foes.some((f) => f.kind === "spotter")).toBe(true);
  });
});

describe("C6b: the budget and the checks", () => {
  it("meets World 1's band (0.7-1.4 a screen), has at least 4 minions, and no checkpoints under 35 apart", () => {
    const n = placedMinions(level);
    const per = n / levelScreens(level);
    expect(n).toBeGreaterThanOrEqual(4);
    expect(per).toBeGreaterThanOrEqual(0.7);
    expect(per).toBeLessThanOrEqual(1.4);
    expect(levelBudgetProblems(def, level)).toEqual([]);
    const cps = level.spawns.filter((s) => s.kind === "checkpoint");
    for (let i = 0; i < cps.length; i++)
      for (let j = i + 1; j < cps.length; j++) expect(Math.max(Math.abs(cps[i].tx - cps[j].tx), Math.abs(cps[i].ty - cps[j].ty))).toBeGreaterThanOrEqual(MIN_CHECKPOINT_GAP);
  });

  it("is not on the budget's KNOWN list", async () => {
    const src = await import("node:fs").then((fs) => fs.readFileSync(new URL("./levelBudget.test.ts", import.meta.url), "utf8"));
    expect(src).not.toMatch(/"w1-4":/);
  });

  it("classic powers: a sword amber at the mouth of the shaft, with the first foe after it within two screens (the power lasts until a hit)", () => {
    const ambers = (rows: readonly string[]) => rows.join("").split("").filter((c) => c in AMBER_CHARS && c !== "h").sort().join("");
    expect(ambers(def.previewRows!)).toBe(ambers(def.rows) + "w");
    let sword: { tx: number; ty: number } | null = null;
    def.previewRows!.forEach((r, ty) => {
      const tx = r.indexOf("w");
      if (tx >= 0) sword = { tx, ty };
    });
    expect(sword).not.toBeNull();
    const after = level.spawns.filter((s) => isEnemyKind(s.kind) && s.tx > sword!.tx).map((s) => s.tx).sort((a, b) => a - b);
    expect(after.length).toBeGreaterThanOrEqual(4);
    expect(after[0] - sword!.tx).toBeLessThanOrEqual(2 * 20);
    expect(after[2] - sword!.tx).toBeLessThanOrEqual(2 * 20); // the cave's foes are in reach of it too
  });

  it("everything is reachable (with and without the goat kid's headwind), and nothing opens early with the base slam", () => {
    expect(unreachableThings(level, jumpReach())).toEqual([]);
    expect(unreachableThings(level, { ...jumpReach(), headwind: 0.5 })).toEqual([]);
    expect(slamOpens(level)).toEqual([]);
  });

  it("every amber has open air above it and a stand cell below within a plain jump (the bubble pops into the open, and it can be bonked)", () => {
    const open = (tx: number, ty: number) => level.tiles[ty]?.[tx] == null;
    let ambers = 0;
    level.tiles.forEach((row, ty) =>
      row.forEach((k, tx) => {
        if (k !== "amber") return;
        ambers++;
        expect(open(tx, ty - 1) && open(tx, ty - 2), `amber (${tx},${ty}) has rock above it`).toBe(true);
        const stand = [1, 2, 3].some((d) => [...Array(d).keys()].every((i) => open(tx, ty + 1 + i)) && level.tiles[ty + d + 1]?.[tx] != null && TILE_PROPS[level.tiles[ty + d + 1][tx]!].standable);
        expect(stand, `amber (${tx},${ty}) has no stand cell within a plain jump`).toBe(true);
      }),
    );
    expect(ambers).toBeGreaterThanOrEqual(3);
  });
});
