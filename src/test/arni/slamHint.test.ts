import { describe, it, expect } from "vitest";
import { LEVELS, levelsInPlay } from "../../lib/arni/level/levels/index.js";
import { emptySave, loadSave, storeSave, type StorageLike } from "../../lib/arni/save.js";
import { firstSlamLevelId, markSlamHintSeen, slamHintText, slamMatters, slamHintDue } from "../../lib/arni/slamHint.js";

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

  it("belongs to the first level in the game where a slam matters, and no other", () => {
    const first = firstSlamLevelId(levelsInPlay(true));
    expect(first).toBeDefined();
    const save = emptySave("w1-1");
    expect(slamHintDue(save, first!, true)).toBe(true);
    for (const l of LEVELS) if (l.id !== first) expect(slamHintDue(save, l.id, true), l.id).toBe(false);
  });

  it("is shown once: marking it seen turns it off, and the preview being off never shows it", () => {
    const first = firstSlamLevelId(levelsInPlay(true))!;
    const seen = markSlamHintSeen(emptySave("w1-1"));
    expect(seen.slamHintSeen).toBe(true);
    expect(slamHintDue(seen, first, true)).toBe(false);
    expect(slamHintDue(emptySave("w1-1"), first, false)).toBe(false);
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
