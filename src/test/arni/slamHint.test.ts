import { describe, it, expect } from "vitest";
import { LEVELS, levelRows } from "../../lib/arni/level/levels/index.js";
import { emptySave, loadSave, storeSave, type StorageLike } from "../../lib/arni/save.js";
import { markSlamHintSeen, slamHintText, slamMatters, slamHintDue } from "../../lib/arni/slamHint.js";

const ids = LEVELS.map((l) => l.id);
const memory = (): StorageLike & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => void (data[k] = v) };
};

describe("slamMatters", () => {
  it("is true for a map with a crate, boulder, thin ice or pound switch, false for a bare one", () => {
    expect(slamMatters(["P.N", "###"])).toBe(false);
    expect(slamMatters(["P.N", "#R#"])).toBe(true);
    expect(slamMatters(["P.N", "#X#"])).toBe(true);
    expect(slamMatters(["P.N", "#-#"])).toBe(true);
    expect(slamMatters(["P.N", "#_#"])).toBe(true);
  });
});

describe("the base-slam hint", () => {
  it("names the way down for keys and for touch", () => {
    expect(slamHintText(false)).toContain("↓");
    expect(slamHintText(true)).toContain("▼");
    expect(slamHintText(true)).not.toContain("↓");
  });

  it("is due in any level with something to slam, whichever it is, until it has been seen", () => {
    const save = emptySave("w1-1");
    const withSlam = LEVELS.filter((l) => slamMatters(levelRows(l, true)));
    expect(withSlam.length).toBeGreaterThan(1);
    for (const l of withSlam) expect(slamHintDue(save, levelRows(l, true), true), l.id).toBe(true);
    const bare = LEVELS.find((l) => !slamMatters(levelRows(l, true)));
    expect(slamHintDue(save, levelRows(bare!, true), true)).toBe(false);
  });

  it("is shown once: marking it seen turns it off, and the preview being off never shows it", () => {
    const rows = ["P.N", "#R#"];
    const seen = markSlamHintSeen(emptySave("w1-1"));
    expect(seen.slamHintSeen).toBe(true);
    expect(slamHintDue(seen, rows, true)).toBe(false);
    expect(slamHintDue(emptySave("w1-1"), rows, false)).toBe(false);
    expect(slamHintDue(emptySave("w1-1"), rows, true)).toBe(true);
  });

  it("is stored in the save, and an older save without it loads as not seen", () => {
    const st = memory();
    storeSave(st, markSlamHintSeen(emptySave("w1-1")));
    expect(loadSave(st, ids).slamHintSeen).toBe(true);
    const old = memory();
    storeSave(old, emptySave("w1-1"));
    const raw = JSON.parse(Object.values(old.data)[0]);
    delete raw.slamHintSeen;
    old.data[Object.keys(old.data)[0]] = JSON.stringify(raw);
    expect(loadSave(old, ids).slamHintSeen).toBe(false);
  });
});
