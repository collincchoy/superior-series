import { createHash } from "node:crypto";
import { describe, it, expect } from "vitest";
import { ESCAPE_MARGIN_PX, caughtByChase, chaseProblems, chaseUpdraftProblems, restartChase, startChase } from "../../lib/arni/chase.js";
import { CLIMB, climbLead, climbProblems } from "../../lib/arni/chaseClimb.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { VIEW_HEIGHT, TILE_SIZE as T } from "../../lib/arni/constants.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { previewEggMismatch } from "../../lib/arni/level/eggGuard.js";
import { DENSITY_BANDS, MIN_CHECKPOINT_GAP, levelBudgetProblems, levelScreens } from "../../lib/arni/level/budget.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { LEVELS, levelRows } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { copterClearance, walkersNearStart, withoutBreakables, hasMegaAmber } from "../../lib/arni/level/skyLint.js";
import { slamOpens } from "../../lib/arni/level/slamAudit.js";
import { chimneyExitMs, updraftProblems, worstChimneyMs } from "../../lib/arni/level/updraftLint.js";
import { islandClearance } from "../../lib/arni/sky.js";
import { windZones } from "../../lib/arni/wind.js";

const def = LEVELS.find((l) => l.id === "w5-4")!;
const level = parseLevel(levelRows(def, true));
const chase = def.chase!;
const nest = level.spawns.filter((s) => s.kind === "nest")[0];
const checkpoints = level.spawns.filter((s) => s.kind === "checkpoint");
const zones = windZones(level).filter((z) => z.dir === "up");
const at = (tx: number, ty: number) => level.tiles[ty]?.[tx] ?? null;

describe("The Airship Chase, rigging climb (w5-4, preview rows)", () => {
  it("the live rows are untouched (pinned by hash); the new map is previewRows with the same eggs", () => {
    const hash = createHash("sha256").update(def.rows.join("\n")).digest("hex");
    expect(hash).toBe("a6c78169634d0336c45a06a5a43ff5f77e8c9ead2de525293ea80fd2e47e4c64");
    expect(def.previewRows).toBeDefined();
    expect(levelRows(def, false)).toBe(def.rows);
    expect(previewEggMismatch(def)).toBeNull();
    expect(level.spawns.filter((s) => s.kind === "egg")).toHaveLength(3);
  });

  it("meets the whole budget with no known exceptions: 20-33 minions at 2.0-3.5 a screen, a hazard, checkpoints 35 apart", () => {
    expect(levelBudgetProblems(def, level)).toEqual([]);
    const n = placedMinions(level);
    expect(n).toBeGreaterThanOrEqual(20);
    expect(n).toBeLessThanOrEqual(33);
    const per = n / levelScreens(level);
    expect(per).toBeGreaterThanOrEqual(DENSITY_BANDS["5"][0]);
    expect(per).toBeLessThanOrEqual(DENSITY_BANDS["5"][1]);
    for (let i = 0; i < checkpoints.length; i++)
      for (let j = i + 1; j < checkpoints.length; j++) {
        const dx = Math.abs(checkpoints[i].tx - checkpoints[j].tx);
        const dy = Math.abs(checkpoints[i].ty - checkpoints[j].ty);
        expect(Math.max(dx, dy)).toBeGreaterThanOrEqual(MIN_CHECKPOINT_GAP);
      }
  });

  it("is a tall climb: the rigging rises at least 14 rows from the dock to the deck, with a checkpoint partway up, gusts and an updraft", () => {
    expect(level.height * T).toBeGreaterThan(2 * VIEW_HEIGHT);
    const dockCp = checkpoints.filter((c) => c.ty >= 25 && c.tx > 100)[0];
    expect(dockCp.ty - nest.ty).toBeGreaterThanOrEqual(14);
    expect(checkpoints.some((c) => c.tx > dockCp.tx && c.ty < dockCp.ty - 6 && c.ty > nest.ty + 2)).toBe(true);
    const winds = level.tiles.flat().filter((k) => k !== null && TILE_PROPS[k].wind === "right").length;
    expect(winds).toBeGreaterThanOrEqual(12);
    expect(zones.length).toBeGreaterThanOrEqual(1);
  });

  it("the climb needs its updraft: without it the nest is out of reach", () => {
    const noLift = { ...level, tiles: level.tiles.map((r) => r.map((k) => (k !== null && TILE_PROPS[k].wind === "up" ? null : k))) };
    expect(unreachableThings(noLift, jumpReach()).some((u) => u.what === "nest")).toBe(true);
  });

  it("everything is reachable (also with Mega's breakables gone) and the sky lints pass", () => {
    expect(unreachableThings(level, jumpReach())).toEqual([]);
    if (hasMegaAmber(level)) expect(unreachableThings(withoutBreakables(level), jumpReach())).toEqual([]);
    expect(copterClearance(level)).toEqual([]);
    expect(islandClearance(level)).toEqual([]);
    expect(updraftProblems(level)).toEqual([]);
    expect(walkersNearStart(level)).toEqual([]);
    expect(slamOpens(level)).toEqual([]);
    for (const c of checkpoints) {
      const under = at(c.tx, c.ty + 1);
      expect(under !== null && TILE_PROPS[under].standable, `checkpoint ${c.tx},${c.ty}`).toBe(true);
    }
  });

  it("every hurting tile has solid ground under it (no jump reaches its underside) and none is at the bottom of a blind drop", () => {
    let hazards = 0;
    level.tiles.forEach((row, ty) =>
      row.forEach((k, tx) => {
        if (k === null || !TILE_PROPS[k].hazard) return;
        hazards++;
        const under = at(tx, ty + 1);
        expect(under !== null && TILE_PROPS[under].solid && !TILE_PROPS[under].oneWay && !TILE_PROPS[under].hazard, `hazard ${tx},${ty}`).toBe(true);
        expect(ty).toBeLessThan(level.height - 3);
      }),
    );
    expect(hazards).toBeGreaterThanOrEqual(1);
  });

  it("every walker stands on something and none is ledge-blind; no minion waits within 6 columns behind a checkpoint or by the chimney", () => {
    const LEDGE_BLIND = ["bunchling", "kid", "frostling"];
    const WALKERS = [...LEDGE_BLIND, "peelback", "bruiser", "spotter", "mush"];
    for (const sp of level.spawns) {
      if (!WALKERS.includes(sp.kind)) continue;
      const under = at(sp.tx, sp.ty + 1);
      expect(under !== null && TILE_PROPS[under].standable, `${sp.kind} at ${sp.tx},${sp.ty} stands on nothing`).toBe(true);
      expect(LEDGE_BLIND.includes(sp.kind), `${sp.kind} at ${sp.tx},${sp.ty} runs off ledges`).toBe(false);
    }
    for (const c of checkpoints)
      for (const sp of level.spawns) if (isEnemyKind(sp.kind)) expect(sp.tx >= c.tx - 6 && sp.tx < c.tx, `${sp.kind} at ${sp.tx} just behind the checkpoint at ${c.tx}`).toBe(false);
    for (const z of zones)
      for (const sp of level.spawns) if (isEnemyKind(sp.kind)) expect(sp.tx >= z.left / T - 8 && sp.tx < z.right / T + 6, `${sp.kind} at ${sp.tx} by the chimney`).toBe(false);
  });

  it("every amber has air above it and a stand cell within a plain jump below", () => {
    const reach = jumpReach();
    const ambers: string[] = [];
    level.tiles.forEach((r, ty) => r.forEach((k, tx) => k === "amber" && ambers.push(`${tx},${ty}`)));
    expect(ambers.length).toBeGreaterThan(0);
    for (const key of ambers) {
      const [tx, ty] = key.split(",").map(Number);
      expect(at(tx, ty - 1) === null && at(tx, ty - 2) === null, `amber ${key} has no air above`).toBe(true);
      let ok = false;
      for (let s = ty + 1; s <= ty + 1 + reach.bonkRise && !ok; s++) {
        const here = at(tx, s);
        if (here !== null && TILE_PROPS[here].solid) break;
        const under = at(tx, s + 1);
        if (under !== null && TILE_PROPS[under].standable) ok = true;
      }
      expect(ok, `amber ${key} has nowhere to stand below`).toBe(true);
    }
  });
});

describe("the storm chase through the climb", () => {
  const deckCol = chase.stopCol;
  const footCol = zones[0].left / T;
  const dockCol = checkpoints.filter((c) => c.ty >= 25 && c.tx > 100)[0].tx;

  it("keeps the chase: a fair front that stops where the deck begins, before the nest, with steady updrafts", () => {
    expect(chaseProblems(level, chase)).toEqual([]);
    expect(chase.steadyUpdrafts).toBe(true);
    expect(def.deckFromCol).toBe(chase.stopCol);
    expect(chase.stopCol).toBeLessThan(nest.tx - 20);
    expect(at(deckCol, nest.ty + 1)).toBe("ground");
    expect(footCol).toBeLessThan(deckCol);
    expect(chase.speed).toBe(190);
    expect(chase.maxGapPx).toBe(760);
  });

  it("a kid who lost 1.5 s on the way to the chimney still gets up it ahead of the storm (real updraft simulation)", () => {
    expect(chaseUpdraftProblems(level, chase)).toEqual([]);
    // in gusts the lull would make it unfair: that is why the climb's updrafts are steady
    expect(chaseUpdraftProblems(level, { ...chase, steadyUpdrafts: false }).length).toBeGreaterThan(0);
  });

  it("the lead holds over the whole climb, from the dock to the deck, above the escape margin", () => {
    const r = climbLead(level, chase, dockCol, deckCol);
    expect(r.minLeadPx).toBeGreaterThanOrEqual(ESCAPE_MARGIN_PX);
    // the chimney really costs lead
    expect(r.minLeadPx).toBeLessThan(chase.maxGapPx - 1);
    expect(climbProblems(level, chase, dockCol, deckCol)).toEqual([]);
    expect(CLIMB.pace).toBeLessThan(1);
  });

  it("the lead model flags an unfair climb (a faster storm)", () => {
    expect(climbProblems(level, { ...chase, speed: 260 }, dockCol, deckCol).length).toBeGreaterThan(0);
  });
});

describe("getting out of the chimney (real player, wind and tile code)", () => {
  const z = zones[0];
  const avalanche = LEVELS.find((l) => l.id === "w3-4")!;
  const avLevel = parseLevel(levelRows(avalanche, true));
  const avZone = windZones(avLevel).filter((w) => w.dir === "up")[0];

  it("the chimney has a wall on its right, so pushing right can't carry a kid out over the pit", () => {
    const wallCol = z.right / T;
    for (let ty = z.top / T + 1; ty < z.bottom / T; ty++) expect(at(wallCol, ty), `row ${ty}`).toBe("ground");
  });

  it("from the foot, holding right (with or without a jump, at every gust phase) lands him on the ledge on the first rise", () => {
    const exit = chimneyExitMs(level, z, true, 1);
    expect(exit).toBeLessThan(1600);
    // one rise is all it takes: he is out well before the lift would bring him back to the foot (a bob is about 2.2 s)
    expect(exit).toBeLessThan(2200);
    // without the wall he drifts out into the pit and never lands on the ledge
    const noWall = { ...level, tiles: level.tiles.map((r, ty) => r.map((k, tx) => (tx === z.right / T && ty > z.top / T && ty < z.bottom / T ? null : k))) };
    expect(chimneyExitMs(noWall, z, true, 1)).toBe(Infinity);
  });

  it("the chase charges the way out, not just the lift, and the lead still holds", () => {
    expect(worstChimneyMs(level, z, true)).toBeGreaterThanOrEqual(chimneyExitMs(level, z, true, 1));
  });

  it("Avalanche Pass's chimney gets a kid out the same way (checked, not changed)", () => {
    expect(chimneyExitMs(avLevel, avZone, true, 1)).toBeLessThan(1600);
    expect(chaseUpdraftProblems(avLevel, avalanche.chase!)).toEqual([]);
  });
});

describe("a respawn past the stop column", () => {
  it("restarts the storm no further than its stop column, so the safe deck is safe", () => {
    const deckCp = checkpoints.filter((c) => c.tx >= chase.stopCol)[0];
    const cx = (deckCp.tx + 0.5) * T;
    const again = restartChase(chase, cx, (deckCp.ty + 1) * T);
    expect(again.front).toBe(chase.stopCol * T);
    expect(caughtByChase(again, { left: cx - 22, right: cx + 22, top: deckCp.ty * T, bottom: (deckCp.ty + 1) * T })).toBe(false);
    expect(startChase(chase, cx).front).toBe(chase.stopCol * T);
  });

  it("before the stop column it is unchanged: a gap behind Arni (Avalanche Pass pinned too)", () => {
    expect(restartChase(chase, 100 * T).front).toBe(100 * T - chase.startGapPx);
    const av = LEVELS.find((l) => l.id === "w3-4")!.chase!;
    expect(restartChase(av, 90 * T).front).toBe(90 * T - av.startGapPx);
    expect(restartChase(av, 40 * T).front).toBe(40 * T - av.startGapPx);
    // its checkpoints are all left of its stop column, so nothing there is clamped
    const avCps = parseLevel(levelRows(LEVELS.find((l) => l.id === "w3-4")!, true)).spawns.filter((s) => s.kind === "checkpoint");
    for (const c of avCps) {
      expect(c.tx).toBeLessThan(av.stopCol);
      expect(restartChase(av, (c.tx + 0.5) * T).front).toBe((c.tx + 0.5) * T - av.startGapPx);
    }
  });
});
