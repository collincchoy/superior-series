import { describe, it, expect } from "vitest";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { eggIds, previewEggMismatch } from "../../lib/arni/level/eggGuard.js";

const flat = (eggs: number): string[] => ["P" + "E".repeat(eggs) + "N", "#".repeat(eggs + 2)];

describe("previewRows keep the live map's eggs", () => {
  it("every level with previewRows has the same egg count and ids as its rows", () => {
    for (const d of LEVELS) expect(previewEggMismatch(d), d.id).toBeNull();
  });

  it("a level without previewRows has nothing to compare", () => {
    expect(previewEggMismatch({ rows: flat(3) })).toBeNull();
  });

  it("ids are the eggs' order in the map", () => {
    expect(eggIds(flat(3))).toEqual(["0", "1", "2"]);
  });

  it("(fixture) matching previewRows pass, even when laid out differently", () => {
    expect(previewEggMismatch({ rows: flat(3), previewRows: ["P.E.E.E.N", "#########"] })).toBeNull();
  });

  it("(fixture) a preview map with a missing or extra egg is flagged", () => {
    expect(previewEggMismatch({ rows: flat(3), previewRows: flat(2) })).toMatch(/2 eggs, rows has 3/);
    expect(previewEggMismatch({ rows: flat(3), previewRows: flat(4) })).toMatch(/4 eggs, rows has 3/);
  });
});
