import { describe, expect, it } from "vitest";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, reachableCells, unreachableThings } from "../../lib/arni/level/reachability.js";
import { SPAWN_CHARS } from "../../lib/arni/level/legend.js";

describe("drooping sunflowers (legend and reachability)", () => {
  it("the legend char parses to a sunflower spawn", () => {
    expect(SPAWN_CHARS["8"]).toBe("sunflower");
    const l = parseLevel(["....", "P8.N", "####"]);
    expect(l.spawns.filter((s) => s.kind === "sunflower")).toEqual([{ kind: "sunflower", tx: 1, ty: 1 }]);
    expect(l.tiles[1][1]).toBeNull();
  });

  // A pit too wide for one jump. Flower heads sit at the top of their spawn cell, so Arni stands in the row above.
  it("a pit too wide to jump is unreachable without flowers", () => {
    const l = parseLevel(["P..........N", "............", "............", "###......###"]);
    expect(unreachableThings(l, jumpReach()).length).toBeGreaterThan(0);
  });

  it("a chain of flowers across the pit makes it reachable (a one-way ledge Arni can stand on)", () => {
    const l = parseLevel(["............", "............", "P..........N", "###.8...8###"]);
    expect(l.spawns.filter((s) => s.kind === "sunflower")).toHaveLength(2);
    const cells = reachableCells(l, jumpReach());
    // Standing cells above each head (head surface = top of the spawn cell, so Arni is in the row above)
    expect(cells.has("4,2")).toBe(true);
    expect(cells.has("8,2")).toBe(true);
  });
});
