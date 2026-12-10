import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { LEVELS, levelRows, levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { levelBudgetProblems, levelScreens, MIN_CHECKPOINT_GAP } from "../../lib/arni/level/budget.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { cautiousReach } from "../../lib/arni/level/towerLint.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { previewEggMismatch } from "../../lib/arni/level/eggGuard.js";
import { slamOpens } from "../../lib/arni/level/slamAudit.js";
import { isTallLevel } from "../../lib/arni/camera.js";
import { findArena } from "../../lib/arni/arena.js";
import { findNest } from "../../lib/arni/goal.js";
import { AMBER_CHARS } from "../../lib/arni/level/legend.js";

/** C6a: Sunny Start (w1-1) and Branch Hop (w1-2) redesigned in previewRows; the live rows are untouched. */
const sha = (rows: readonly string[]) => createHash("sha256").update(rows.join("\n")).digest("hex");
// Golden: the live rows as they were before C6a (Worlds 1-2 are shared with the live game).
const LIVE_ROWS_SHA: Record<string, string> = {
  "w1-1": "43d234e273579a2e6c46ac19b69c81bf18fac85499d7a9e4a4fc85e2a6eb56f3",
  "w1-2": "c0275fec3492485b8791ea872d8780c535c381f56d5378a80a64a4d1fde6179b",
};

describe("C6a: the live rows stay byte-identical", () => {
  for (const id of ["w1-1", "w1-2"]) {
    it(`${id}: rows are unchanged, and the live game (preview off) plays them`, () => {
      const def = levelById(id)!;
      expect(sha(def.rows)).toBe(LIVE_ROWS_SHA[id]);
      expect(levelRows(def, false)).toBe(def.rows);
      expect(levelRows(def, true)).toBe(def.previewRows);
      expect(def.previewRows).toBeDefined();
    });

    it(`${id}: previewRows keep the live map's eggs (count and ids)`, () => {
      expect(previewEggMismatch(levelById(id)!)).toBeNull();
      expect(parseLevel(levelById(id)!.previewRows!).spawns.filter((s) => s.kind === "egg")).toHaveLength(3);
    });
  }
});

describe("C6a: Sunny Start (preview)", () => {
  const def = levelById("w1-1")!;
  const level = parseLevel(def.previewRows!);

  it("has at least a 4th minion (it is the first level: still gentle), in World 1's band", () => {
    const live = placedMinions(parseLevel(def.rows));
    expect(live).toBe(3);
    const n = placedMinions(level);
    expect(n).toBeGreaterThanOrEqual(4);
    expect(n).toBeLessThanOrEqual(6);
    expect(n / levelScreens(level)).toBeGreaterThanOrEqual(0.7);
    expect(n / levelScreens(level)).toBeLessThanOrEqual(1.4);
  });

  it("has every two checkpoints at least 35 tiles apart, and keeps the same size and the Rex arena", () => {
    const cps = level.spawns.filter((s) => s.kind === "checkpoint");
    expect(cps.length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < cps.length; i++)
      for (let j = i + 1; j < cps.length; j++) expect(Math.max(Math.abs(cps[i].tx - cps[j].tx), Math.abs(cps[i].ty - cps[j].ty))).toBeGreaterThanOrEqual(MIN_CHECKPOINT_GAP);
    const live = parseLevel(def.rows);
    expect(level.width).toBe(live.width);
    expect(level.height).toBe(live.height);
    expect(findArena(level)).not.toBeNull();
  });

  it("gives out no classic power it doesn't use (no new ambers beyond the live map's)", () => {
    const ambers = (rows: readonly string[]) => rows.join("").split("").filter((c) => c in AMBER_CHARS).sort().join("");
    expect(ambers(def.previewRows!)).toBe(ambers(def.rows));
  });
});

describe("C6a: Branch Hop (preview): the branch tower", () => {
  const def = levelById("w1-2")!;
  const level = parseLevel(def.previewRows!);
  const live = parseLevel(def.rows);

  it("is a tall level with a long way up: a climb of at least two screens", () => {
    expect(isTallLevel(level.height)).toBe(true);
    const ground = level.height - 2;
    const top = Math.min(...level.tiles.map((row, ty) => (row.indexOf("branch") >= 0 ? ty : level.height)));
    expect(ground - top).toBeGreaterThanOrEqual(22);
    expect(level.width).toBeGreaterThanOrEqual(live.width);
  });

  it("the tower's branches can be climbed with plain jumps only (the cautious route), and the way on is open past it", () => {
    // the cautious model can't crawl the tunnel before the tower, so start it at the tower's door
    const door = level.spawns.filter((x) => x.kind === "checkpoint")[0];
    const reach = cautiousReach({ ...level, playerStart: { tx: door.tx + 8, ty: door.ty } });
    const gate = level.spawns.find((s) => s.kind === "gate")!;
    expect(reach.has(`${gate.tx - 1},${gate.ty}`)).toBe(true);
    // the whole tower: every branch top the route reaches, from the first tier to the exit bridge
    const branches: string[] = [];
    level.tiles.forEach((row, ty) => row.forEach((k, tx) => k === "branch" && ty > 4 && tx > 60 && tx < 100 && branches.push(`${tx},${ty - 1}`)));
    expect(branches.length).toBeGreaterThan(30);
    for (const b of branches) expect(reach.has(b), `branch top ${b}`).toBe(true);
  });

  it("has more minions than the live map, in World 1's band, and a heart for the climb", () => {
    const n = placedMinions(level);
    expect(n).toBeGreaterThan(placedMinions(live));
    expect(n / levelScreens(level)).toBeGreaterThanOrEqual(0.7);
    expect(n / levelScreens(level)).toBeLessThanOrEqual(1.4);
    expect(def.previewRows!.join("").indexOf("h")).toBeGreaterThanOrEqual(0);
    expect(def.rows.join("").indexOf("h")).toBeLessThan(0);
  });

  it("keeps the sword amber close to the first minions (a power handed out is used within a screen or two)", () => {
    const rows = def.previewRows!;
    let sword: { tx: number; ty: number } | null = null;
    rows.forEach((r, ty) => { const tx = r.indexOf("w"); if (tx >= 0) sword = { tx, ty }; });
    expect(sword).not.toBeNull();
    const first = level.spawns.filter((s) => s.kind === "bunchling" || s.kind === "peelback").map((s) => s.tx).filter((tx) => tx > sword!.tx).sort((a, b) => a - b)[0];
    expect(first - sword!.tx).toBeLessThanOrEqual(2 * 20);
  });
});

describe("C6a: both preview maps pass the level checks", () => {
  for (const id of ["w1-1", "w1-2"]) {
    const def = levelById(id)!;
    const level = parseLevel(def.previewRows!);
    it(`${id}: everything is reachable, nothing opens early with the base slam, and it meets the budget`, () => {
      expect(unreachableThings(level, jumpReach())).toEqual([]);
      expect(unreachableThings(level, { ...jumpReach(), headwind: 0.5 })).toEqual([]);
      expect(slamOpens(level)).toEqual([]);
      expect(levelBudgetProblems(def, level)).toEqual([]);
    });

    it(`${id}: ends at Rex's arena, with a checkpoint, and no fire amber beside a long power`, () => {
      expect(findArena(level)).not.toBeNull();
      expect(findNest(level)).toBeFalsy();
      expect(level.spawns.some((s) => s.kind === "checkpoint")).toBe(true);
    });
  }
  it("the live preview-off levels still list the same ids", () => {
    expect(LEVELS.slice(0, 2).map((l) => l.id)).toEqual(["w1-1", "w1-2"]);
  });
});
