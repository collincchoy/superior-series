import { describe, it, expect } from "vitest";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, reachableCells, unreachableThings, holeRoomCells } from "../../lib/arni/level/reachability.js";
import { levelBudgetProblems, levelScreens } from "../../lib/arni/level/budget.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { hazardsInHoleRooms } from "../../lib/arni/babyArni.js";
import { waterSurfaceRows } from "../../lib/arni/water.js";
import { findNest } from "../../lib/arni/goal.js";

const def = levelById("w4-4")!;
const level = parseLevel(def.rows);
const rows = waterSurfaceRows(def.water!);
/** Every tide height the soft-lock check holds the water at, high to low (every 2 rows, plus both ends). */
const w0 = def.water as Extract<typeof def.water, { kind: "tide" }>;
const heights: number[] = [];
for (let r = w0.high; r <= w0.low; r += 2) heights.push(r);
if (heights[heights.length - 1] !== w0.low) heights.push(w0.low);
const kindsAt = (k: string) => level.spawns.filter((s) => s.kind === k);

describe("Tide Pools (w4-4): the redesign", () => {
  it("keeps its id, name, 3 eggs and a tide", () => {
    expect(def.name).toBe("Tide Pools");
    expect(kindsAt("egg")).toHaveLength(3);
    expect(def.water!.kind).toBe("tide");
  });

  it("meets the World 4 budget (band, 4+ minions, a hazard, checkpoints apart)", () => {
    expect(levelBudgetProblems(def, level)).toEqual([]);
    const n = placedMinions(level);
    expect(n).toBeGreaterThanOrEqual(Math.ceil(1.5 * levelScreens(level)));
    expect(n).toBeLessThanOrEqual(Math.floor(2.5 * levelScreens(level)));
  });

  it("has a cliff the tide can lift you up: the top is several tiles above the beach, and high tide reaches it", () => {
    const w = def.water as Extract<typeof def.water, { kind: "tide" }>;
    expect(w.low - w.high).toBeGreaterThanOrEqual(6);
    const nest = findNest(level)!;
    expect(nest.ty).toBeLessThanOrEqual(w.high);
    expect(level.playerStart.ty).toBeGreaterThanOrEqual(w.low - 2);
  });

  it("has a cave mouth at the cliff foot, an up-current elevator, and a mouse-hole egg room with Baby Arni to open it", () => {
    const tiles = new Set<string>();
    level.tiles.forEach((r) => r.forEach((k) => k && tiles.add(k)));
    expect(tiles.has("currentUp")).toBe(true);
    expect(tiles.has("mouseHole")).toBe(true);
    expect(Object.values(level.amberContents)).toContain("baby");
    const room = holeRoomCells(level);
    expect(room.size).toBeGreaterThan(0);
    expect(kindsAt("egg").some((e) => room.has(`${e.tx},${e.ty}`))).toBe(true);
    expect(hazardsInHoleRooms(level)).toEqual([]);
  });

  it("Peel Sharks strand at low tide (some are placed above the low line) and others always swim", () => {
    const w = def.water as Extract<typeof def.water, { kind: "tide" }>;
    const sharks = kindsAt("peelShark");
    expect(sharks.length).toBeGreaterThanOrEqual(4);
    expect(sharks.some((s) => s.ty < w.low)).toBe(true);
    expect(sharks.some((s) => s.ty >= w.low)).toBe(true);
    // each one is in water at high tide, so none stays stranded for good
    for (const s of sharks) expect(s.ty, `${s.tx},${s.ty}`).toBeGreaterThanOrEqual(w.high);
  });

  it("hides one swim fins amber off the main path: in a nook down a beach pit, underwater at every tide", () => {
    const w = def.water as Extract<typeof def.water, { kind: "tide" }>;
    const fins = Object.keys(level.amberContents).filter((k) => level.amberContents[k] === "fins").map((k) => k.split(",").map(Number));
    expect(fins).toHaveLength(1);
    const [tx, ty] = fins[0];
    // below the beach and under the low-tide line, so it's a dive, never on the walk along the top
    expect(ty).toBeGreaterThan(level.playerStart.ty + 1);
    expect(ty).toBeGreaterThanOrEqual(w.low);
    // tucked into the pit's wall: ground above it, open water under it to bonk from
    expect(level.tiles[ty - 1][tx]).toBe("ground");
    expect(level.tiles[ty + 1][tx]).toBeNull();
  });

  it("everything is reachable at low and at high tide", () => {
    for (const r of rows) expect(unreachableThings(level, jumpReach(), r), `row ${r}`).toEqual([]);
  });
});

/**
 * Soft-lock check: freeze the tide at each state. Every spot Arni can get to
 * (with the powers in the level) must still lead on to the goal nest, so no tide
 * state can leave him stuck in a pocket. Hole-room cells are skipped (Baby
 * Arni walks back out through the hole; the room holds nothing that can hit him).
 */
function withStart(l: Level, tx: number, ty: number): Level {
  return { ...l, playerStart: { tx, ty } };
}

describe("Tide Pools: no tide state can trap Arni", () => {
  const nest = findNest(level)!;
  for (const r of heights) {
    it(`at surface row ${r}, every reachable spot still reaches the nest`, () => {
      const room = holeRoomCells(level);
      const from = [...reachableCells(level, jumpReach(), new Set(["baby"]), r)].map((k) => k.split(",").map(Number));
      const trapped: string[] = [];
      const good = new Set<string>();
      for (const [tx, ty] of from) {
        const k = `${tx},${ty}`;
        if (room.has(k) || level.tiles[ty][tx] === "mouseHole") continue;
        const reach = reachableCells(withStart(level, tx, ty), jumpReach(), new Set(), r);
        let ok = reach.has(`${nest.tx},${nest.ty}`);
        if (!ok) for (const g of good) if (reach.has(g)) { ok = true; break; }
        if (ok) good.add(k);
        else trapped.push(k);
      }
      expect(trapped).toEqual([]);
    });
  }
});
