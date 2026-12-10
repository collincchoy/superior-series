import { describe, it, expect } from "vitest";
import { LEVELS, levelRows, type LevelDef } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";

const base = LEVELS[2]; // a level with no previewRows (Thorny Trail)
const withPreview: LevelDef = { ...base, previewRows: ["P.N", "###"] };

describe("levelRows (LevelDef.previewRows)", () => {
  it("the preview uses previewRows when a level has them", () => {
    expect(levelRows(withPreview, true)).toEqual(["P.N", "###"]);
  });

  it("the live game keeps rows, even when previewRows are set", () => {
    expect(levelRows(withPreview, false)).toBe(withPreview.rows);
  });

  it("a level without previewRows gives rows either way", () => {
    expect(levelRows(base, true)).toBe(base.rows);
    expect(levelRows(base, false)).toBe(base.rows);
  });

  it("preview off sees exactly rows for every level, and every level's rows still parse", () => {
    for (const d of LEVELS) {
      expect(levelRows(d, false), d.id).toBe(d.rows);
      expect(() => parseLevel(levelRows(d, true)), d.id).not.toThrow();
    }
  });
});
