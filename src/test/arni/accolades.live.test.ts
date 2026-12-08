/**
 * Preview off is unchanged (Milestone 5.5, PR 1: accolades). The live game
 * shares `trophies()`, the save store and the end screen's words with the
 * preview; these golden values were captured from the code before the
 * accolades landed, and must hold after.
 */
import { describe, it, expect } from "vitest";
import { COIN_TROPHY, trophies, victoryText } from "../../lib/arni/victory.js";
import { loadLevelMap, saveWin } from "../../lib/arni/saveStore.js";
import { SAVE_KEY, V1_SAVE_KEY } from "../../lib/arni/save.js";
import { startScreen } from "../../lib/arni/hub.js";
import { emptySave } from "../../lib/arni/save.js";

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

const score = (eggs: number, eggsTotal: number, coins: number) => {
  const eggsFound: boolean[] = [];
  for (let i = 0; i < eggsTotal; i++) eggsFound.push(i < eggs);
  return { coins, eggs, eggsTotal, eggsFound };
};

describe("preview off is unchanged (accolades)", () => {
  it("the live trophies (goal, eggs, coins) come out as before", () => {
    const pick = (t: ReturnType<typeof trophies>) => ({ goal: t.goal, eggs: t.eggs, coins: t.coins });
    expect(COIN_TROPHY).toBe(40);
    expect(pick(trophies(score(3, 3, 40), COIN_TROPHY, { total: 5, left: 2 }))).toEqual({ goal: true, eggs: true, coins: true });
    expect(pick(trophies(score(2, 3, 39), COIN_TROPHY, { total: 5, left: 0 }))).toEqual({ goal: true, eggs: false, coins: false });
    expect(pick(trophies(score(0, 0, 0), COIN_TROPHY, { total: 0, left: 0 }))).toEqual({ goal: true, eggs: false, coins: false });
  });

  it("a live win writes the same v1 save, byte for byte, and never the v2 key", () => {
    const store = new FakeStorage();
    const t = trophies(score(3, 3, 44), COIN_TROPHY, { total: 4, left: 1 });
    saveWin(store, false, 0, { eggsFound: [true, true, true], coins: 44, trophies: t });
    saveWin(store, false, 1, { eggsFound: [false, true, false], coins: 9, trophies: trophies(score(1, 3, 9), COIN_TROPHY, { total: 3, left: 0 }) });
    expect(store.getItem(V1_SAVE_KEY)).toBe(
      '{"version":1,"unlocked":3,"best":{"0":{"eggs":3,"coins":44,"trophies":{"rex":true,"eggs":true,"coins":true}},"1":{"eggs":1,"coins":9,"trophies":{"rex":true,"eggs":false,"coins":false}}}}',
    );
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });

  it("the live level map reads the same entries", () => {
    const store = new FakeStorage();
    saveWin(store, false, 0, { eggsFound: [true, true, true], coins: 44, trophies: trophies(score(3, 3, 44), COIN_TROPHY, { total: 4, left: 0 }) });
    const map = loadLevelMap(store, false);
    expect(map).toHaveLength(10);
    expect(map[0]).toEqual({ unlocked: true, trophies: { goal: true, eggs: true, coins: true, foes: false } });
    expect(map[1]).toEqual({ unlocked: true });
    expect(map[2]).toEqual({ unlocked: false });
  });

  it("the live end screen's words are the same", () => {
    expect(victoryText({ goal: "boss", finale: false })).toMatchObject({ title: "You beat Rex!", goalTrophy: "Beat Rex" });
    expect(victoryText({ goal: "nest", finale: false })).toMatchObject({ title: "Eggs home!", goalTrophy: "Reach the Gate" });
  });

  it("the live game always starts on the level map", () => {
    expect(startScreen({ ...emptySave("w1-1"), movedIn: true, introSeen: true }, false)).toBe("select");
  });
});
