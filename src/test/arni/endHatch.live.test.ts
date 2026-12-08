/**
 * Preview off is unchanged (Milestone 5.5, PR 5: end-screen hatching). The
 * live victory screen reads `trophies()`, `victoryText()`, `saveWin` and the
 * nest's `hatchNext`. Golden values captured before the change; the end screen
 * only touches the new endHatch module when the preview is on.
 */
import { describe, it, expect } from "vitest";
import { COIN_TROPHY, trophies, victoryText } from "../../lib/arni/victory.js";
import { saveWin } from "../../lib/arni/saveStore.js";
import { SAVE_KEY, V1_SAVE_KEY, emptySave, recordWin } from "../../lib/arni/save.js";
import { hatchNext } from "../../lib/arni/nest.js";

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

describe("preview off is unchanged (end screen)", () => {
  it("the live trophies and words", () => {
    const sc = { coins: 41, eggs: 3, eggsTotal: 3, eggsFound: [true, true, true] };
    const t = trophies(sc, COIN_TROPHY, { total: 3, left: 1 });
    expect({ goal: t.goal, eggs: t.eggs, coins: t.coins }).toEqual({ goal: true, eggs: true, coins: true });
    const v = victoryText({ goal: "nest", finale: false });
    expect(v.title).toBe("Eggs home!");
    expect(v.goalTrophy).toBe("Reach the Gate");
    expect(victoryText({ goal: "boss", finale: false, boss: "rex" }).goalTrophy).toBe("Beat Rex");
  });

  it("a live win writes only the v1 save", () => {
    const store = new FakeStorage();
    saveWin(store, false, 0, { eggsFound: [true, false, true], coins: 5, trophies: { goal: true, eggs: false, coins: false, foes: false } });
    expect(store.getItem(V1_SAVE_KEY)).toBe('{"version":1,"unlocked":2,"best":{"0":{"eggs":2,"coins":5,"trophies":{"rex":true,"eggs":false,"coins":false}}}}');
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });

  it("hatchNext draws the same baby from the same save", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", { eggs: [true, true, true], coins: 0, trophies: { goal: true, eggs: true, coins: false, foes: true } }, null);
    const out = hatchNext(s, 0.42);
    expect(out?.eggKey).toBe("w1-1#goal");
    expect(out?.baby.id).toBe(hatchNext(s, 0.42)?.baby.id);
    expect(out?.baby.rarity).toBe("common");
  });
});
