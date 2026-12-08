/**
 * Preview off is unchanged (Milestone 5.5, PR 6: level list slots and start
 * banner). The live level map reads `loadLevelMap(…, false)` and the old
 * trophy badges; the level start uses `eggsExpected`. Golden values captured
 * before the change; the new levelSlots module is only used with the preview on.
 */
import { describe, it, expect } from "vitest";
import { levelBadges } from "../../lib/arni/levelMap.js";
import { loadLevelMap } from "../../lib/arni/saveStore.js";
import { V1_SAVE_KEY } from "../../lib/arni/save.js";
import { eggsExpected, levelById, levelsInPlay } from "../../lib/arni/level/levels/index.js";

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

describe("preview off is unchanged (level list)", () => {
  it("the live level map: unlocked stops and v1 trophies", () => {
    const store = new FakeStorage();
    store.setItem(V1_SAVE_KEY, '{"version":1,"unlocked":3,"best":{"0":{"eggs":3,"coins":50,"trophies":{"rex":true,"eggs":true,"coins":true}},"1":{"eggs":1,"coins":2,"trophies":{"rex":true,"eggs":false,"coins":false}}}}');
    const map = loadLevelMap(store, false);
    expect(map.length).toBe(10);
    expect(map.slice(0, 4)).toEqual([
      { unlocked: true, trophies: { goal: true, eggs: true, coins: true, foes: false } },
      { unlocked: true, trophies: { goal: true, eggs: false, coins: false, foes: false } },
      { unlocked: true },
      { unlocked: false },
    ]);
  });

  it("the live levels in play and their egg counts", () => {
    expect(levelsInPlay(false).map((l) => l.id)).toEqual(["w1-1", "w1-2", "w1-3", "w1-4", "w1-5", "w2-1", "w2-2", "w2-3", "w2-4", "w2-5"]);
    expect(levelsInPlay(false).map((l) => eggsExpected(l))).toEqual([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]);
  });

  it("the trophy badges the preview map used before keep their words", () => {
    const b = levelBadges(levelById("w1-1")!, { unlocked: true, trophies: { goal: true, eggs: false, coins: false, foes: false }, eggs: [true, false, false] });
    expect(b?.summary).toBe("Eggs 1/3 · Beat Rex ✓ · All Baddies ✗");
  });
});
