import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { levelRows, levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { levelBudgetProblems, levelScreens, MAX_ARENA_MINIONS, MIN_CHECKPOINT_GAP, DENSITY_BANDS } from "../../lib/arni/level/budget.js";
import { placedMinions, foeWeight } from "../../lib/arni/accolades.js";
import { cautiousReach } from "../../lib/arni/level/towerLint.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { previewEggMismatch } from "../../lib/arni/level/eggGuard.js";
import { slamOpens } from "../../lib/arni/level/slamAudit.js";
import { isTallLevel } from "../../lib/arni/camera.js";
import { findArena } from "../../lib/arni/arena.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { AI } from "../../lib/arni/enemyAi.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { AMBER_CHARS, TILE_PROPS } from "../../lib/arni/level/legend.js";

/** C6d: Rotten Row (w2-4) gets a sewer and Rex's Throne (w2-5) its checkpoint spacing, in previewRows only. */
const sha = (rows: readonly string[]) => createHash("sha256").update(rows.join("\n")).digest("hex");
// Golden: the live rows as they were before C6d (Worlds 1-2 are shared with the live game).
const LIVE_ROWS_SHA: Record<string, string> = {
  "w2-4": "1a8b03ea78a140e5e32ea1b5312deae43c1774b69340463f5739483fd73c9fac",
  "w2-5": "91c4828786ec7b89b98655b7bd14ac2b4d6c8cbb3a08fb244f946adfacd429db",
};

const BUNCHLING_TO_BRUISER: Record<string, number> = { "w2-4": 3, "w2-5": 2 };

describe("C6d: the live rows stay byte-identical", () => {
  for (const id of ["w2-4", "w2-5"]) {
    it(`${id}: rows are unchanged, the live game plays them, previewRows keep the eggs`, () => {
      const def = levelById(id)!;
      expect(sha(def.rows)).toBe(LIVE_ROWS_SHA[id]);
      expect(levelRows(def, false)).toBe(def.rows);
      expect(def.previewRows).toBeDefined();
      expect(levelRows(def, true)).toBe(def.previewRows);
      expect(previewEggMismatch(def)).toBeNull();
      expect(parseLevel(def.previewRows!).spawns.filter((s) => s.kind === "egg")).toHaveLength(3);
    });

    it(`${id}: no trimming (the same minions, the same ambers)`, () => {
      const def = levelById(id)!;
      const kinds = (rows: readonly string[]) => parseLevel(rows).spawns.filter((s) => isEnemyKind(s.kind)).map((s) => s.kind).sort();
      // the intended swaps (walkerLint.ts): a ledge-blind bunchling over a drop became a Bruiser (a ledge-turner that doesn't charge)
      const live = kinds(def.rows);
      for (let n = 0; n < (BUNCHLING_TO_BRUISER[id] ?? 0); n++) live[live.indexOf("bunchling")] = "bruiser";
      live.sort();
      const prev = kinds(def.previewRows!);
      // every live minion is still there; the preview may add to them
      const left = prev.slice();
      for (const k of live) {
        const i = left.indexOf(k);
        expect(i, `${id} lost a ${k}`).toBeGreaterThanOrEqual(0);
        left.splice(i, 1);
      }
      const ambers = (rows: readonly string[]) => rows.join("").split("").filter((c) => c in AMBER_CHARS).sort().join("");
      expect(ambers(def.previewRows!)).toBe(ambers(def.rows));
    });
  }
});

describe("C6d: Rotten Row (preview): the sewer", () => {
  const def = levelById("w2-4")!;
  const live = parseLevel(def.rows);
  const level = parseLevel(def.previewRows!);

  it("is a tall level, as wide as the street, with a sewer of its own below it", () => {
    expect(isTallLevel(live.height)).toBe(false);
    expect(isTallLevel(level.height)).toBe(true);
    expect(level.width).toBe(live.width);
    // the street's top rows are the live map's rows exactly, apart from the egg that moved down
    expect(level.height).toBeGreaterThanOrEqual(live.height + 6);
  });

  it("has a way down: a gap in the street whose drop lands on plain floor, no hazard under it", () => {
    // the gap at columns 72-78 (rows 12-13 open)
    for (let tx = 72; tx <= 78; tx++) {
      let ty = 12;
      while (ty < level.height && level.tiles[ty][tx] === null) ty++;
      expect(ty, `column ${tx} has a floor`).toBeLessThan(level.height);
      const k = level.tiles[ty][tx]!;
      expect(TILE_PROPS[k].hazard, `column ${tx} lands on ${k}`).toBe(false);
      expect(ty - 12, `column ${tx}: the drop is short`).toBeLessThanOrEqual(7);
    }
  });

  it("holds an egg down there, and the three eggs are still in the game", () => {
    const eggs = level.spawns.filter((s) => s.kind === "egg");
    expect(eggs).toHaveLength(3);
    expect(eggs.filter((e) => e.ty >= 14)).toHaveLength(1);
  });

  it("has a way back up that plain jumps can climb (the cautious route from the sewer floor reaches the street)", () => {
    const egg = level.spawns.find((s) => s.kind === "egg" && s.ty >= 14)!;
    const reach = cautiousReach({ ...level, playerStart: { tx: 75, ty: 17 } });
    expect(reach.has(`${egg.tx},${egg.ty}`)).toBe(true);
    // the street, east of the sewer's up-shaft
    expect(reach.has("115,11")).toBe(true);
    // and the way up leaves the street behind the shaft, not the start
    expect(reach.has("20,11")).toBe(false);
  });

  it("the way back up ends in a one-way hatch flush with the street, so the last step is a plain jump up through it", () => {
    for (let tx = 107; tx <= 110; tx++) {
      expect(level.tiles[12][tx], `hatch ${tx}`).toBe("branch");
      expect(level.tiles[13][tx]).toBeNull();
      expect(level.tiles[11][tx]).toBeNull();
    }
    // ground on both sides of the hatch, at the street's own height
    expect(level.tiles[12][106]).toBe("ground");
    expect(level.tiles[12][111]).toBe("ground");
  });

  it("no walker patrols over the up-hatch (a curb stops them) and none stands within 6 columns of it", () => {
    const walkers = level.spawns.filter((s) => s.ty === 11 && ["bunchling", "peelback", "bruiser", "mush"].indexOf(s.kind) >= 0);
    expect(walkers.length).toBeGreaterThan(0);
    const floorAt = (tx: number, ty: number) => { const k = level.tiles[ty][tx]; return k !== null && TILE_PROPS[k].standable; };
    const wallAt = (tx: number) => { const k = level.tiles[11][tx]; return k !== null && TILE_PROPS[k].solid; };
    for (const w of walkers) {
      let lo = w.tx, hi = w.tx;
      while (lo > 0 && !wallAt(lo - 1) && floorAt(lo - 1, 12)) lo--;
      while (hi < level.width - 1 && !wallAt(hi + 1) && floorAt(hi + 1, 12)) hi++;
      expect(hi < 107 || lo > 110, `${w.kind} at ${w.tx} patrols ${lo}-${hi}`).toBe(true);
    }
    expect(walkers.filter((w) => w.tx >= 101 && w.tx <= 116)).toEqual([]);
  });

  it("the way down is the crumbly bridge over the old pit: stand on it and it drops you into the sewer instead of the end of the world", () => {
    for (let tx = 72; tx <= 78; tx++) {
      expect(live.tiles[11][tx], `live ${tx}`).toBe("crumble");
      expect(live.tiles[live.height - 1][tx], `live pit ${tx}`).toBeNull();
      expect(level.tiles[11][tx], `bridge ${tx}`).toBe("crumble");
      expect(level.tiles[12][tx]).toBeNull();
      expect(level.tiles[13][tx]).toBeNull();
    }
  });

  it("adds at most two minions to the street's 34 (no trimming), and stays in World 2's band", () => {
    const n = placedMinions(level);
    expect(placedMinions(live)).toBe(34);
    expect(n).toBeGreaterThan(34);
    expect(n).toBeLessThanOrEqual(36);
    const band = DENSITY_BANDS["2"];
    expect(n / levelScreens(level)).toBeGreaterThanOrEqual(band[0]);
    expect(n / levelScreens(level)).toBeLessThanOrEqual(band[1]);
    // the sewer's own minions are plain ones (weight 1 each)
    const down = level.spawns.filter((s) => isEnemyKind(s.kind) && s.ty >= 14);
    expect(down.length).toBeGreaterThanOrEqual(2);
    expect(placedMinions({ ...level, spawns: down })).toBe(down.length);
  });

  it("keeps the street's checkpoints, with every two at least 35 tiles apart", () => {
    const cps = level.spawns.filter((s) => s.kind === "checkpoint").map((s) => `${s.tx},${s.ty}`);
    expect(cps).toEqual(live.spawns.filter((s) => s.kind === "checkpoint").map((s) => `${s.tx},${s.ty}`));
  });

  it("ends at Rex's arena", () => {
    expect(findArena(level)).not.toBeNull();
  });
});

describe("C6d: Rex's Throne (preview): checkpoint spacing", () => {
  const def = levelById("w2-5")!;
  const live = parseLevel(def.rows);
  const level = parseLevel(def.previewRows!);

  it("has every two checkpoints at least 35 tiles apart on an axis, and the same number as the live map", () => {
    const cps = level.spawns.filter((s) => s.kind === "checkpoint");
    expect(cps.length).toBe(live.spawns.filter((s) => s.kind === "checkpoint").length);
    for (let i = 0; i < cps.length; i++)
      for (let j = i + 1; j < cps.length; j++) expect(Math.max(Math.abs(cps[i].tx - cps[j].tx), Math.abs(cps[i].ty - cps[j].ty))).toBeGreaterThanOrEqual(MIN_CHECKPOINT_GAP);
  });

  it("is otherwise the live map: same size, same minions (no trimming), arena of at most 8 placed", () => {
    expect(level.width).toBe(live.width);
    expect(level.height).toBe(live.height);
    expect(placedMinions(level)).toBe(placedMinions(live));
    const arena = findArena(level)!;
    expect(arena).not.toBeNull();
    let inside = 0;
    for (const s of level.spawns) if (isEnemyKind(s.kind) && s.tx >= arena.leftTx && s.tx <= arena.rightTx) inside += foeWeight(s.kind);
    expect(inside).toBeLessThanOrEqual(MAX_ARENA_MINIONS);
    // every checkpoint stands on solid ground, with open air above it
    for (const c of level.spawns.filter((s) => s.kind === "checkpoint")) {
      const under = level.tiles[c.ty + 1][c.tx];
      expect(under !== null && TILE_PROPS[under].standable, `checkpoint ${c.tx},${c.ty}`).toBe(true);
    }
    // the only differences from the live rows: the checkpoint, and the mush and the spotter (with its ledge) moved to keep the respawn calm
    const diff: string[] = [];
    def.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== def.previewRows![y][x]) diff.push(`${x},${y}:${ch}>${def.previewRows![y][x]}`); }));
    expect(diff.sort()).toEqual(["108,8:.>c", "115,11:y>.", "115,8:c>.", "126,11:.>y", "13,11:.>b", "158,11:.>C", "159,11:m>.", "165,11:.>m", "165,7:s>.", "168,8:.>=", "169,7:.>s", "169,8:.>=", "185,11:.>y", "187,11:y>.", "191,11:C>g", "196,11:g>.", "210,11:y>.", "219,11:.>y", "49,8:.>c", "51,8:c>.", "53,11:.>m", "55,11:m>.", "87,7:g>b", "9,11:g>."].sort()); // the checkpoint, the mush and the spotter (with its ledge) moved to keep the respawn calm, the walker swaps (walkerLint.ts), a peelback moved out of its checkpoint's sight (skyLint.ts), and the crownies, peelbacks, mushes and bunchlings moved off the checkpoints (calmLint.ts)
  });

  it("the moved checkpoint respawns Arni calmly: no foe within 6 columns of it, and nothing that wakes in the 1.2 s of invulnerability", () => {
    const cp = level.spawns.filter((s) => s.kind === "checkpoint").find((s) => !live.spawns.some((l) => l.kind === "checkpoint" && l.tx === s.tx && l.ty === s.ty))!;
    expect(cp.tx).toBe(158);
    for (const s of level.spawns) {
      if (!isEnemyKind(s.kind)) continue;
      expect(Math.abs(s.tx - cp.tx), `${s.kind} at ${s.tx},${s.ty}`).toBeGreaterThanOrEqual(6);
      // a Spotter wakes within wakeTiles and throws after firstThrowMs, before invulnerability ends
      if (s.kind === "spotter") expect(Math.abs(s.tx - cp.tx) > AI.spotter.wakeTiles || Math.abs(s.ty - cp.ty) > AI.spotter.wakeDyTiles, "spotter wakes").toBe(true);
    }
    expect(AI.spotter.firstThrowMs).toBeLessThan(TUNING.invulnMs);
  });
});

describe("C6d: both preview maps pass the level checks", () => {
  for (const id of ["w2-4", "w2-5"]) {
    const def = levelById(id)!;
    const level = parseLevel(def.previewRows!);
    it(`${id}: everything is reachable (also into a headwind), nothing opens early with the base slam, and it meets the budget`, () => {
      expect(unreachableThings(level, jumpReach())).toEqual([]);
      expect(unreachableThings(level, { ...jumpReach(), headwind: 0.5 })).toEqual([]);
      expect(slamOpens(level)).toEqual([]);
      expect(levelBudgetProblems(def, level)).toEqual([]);
    });
    it(`${id}: has checkpoints and an arena gate`, () => {
      expect(level.spawns.some((s) => s.kind === "checkpoint")).toBe(true);
      expect(findArena(level)).not.toBeNull();
    });
  }
});
