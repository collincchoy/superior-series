import { describe, it, expect } from "vitest";
import {
  SHOP_ITEMS,
  buy,
  canAfford,
  equip,
  equippedItem,
  itemById,
  luckyReward,
  grantStartPower,
  LUCKY_CHANCE,
  owns,
  upgradesOf,
  type ShopItem,
} from "../../lib/arni/shop.js";
import { emptySave, loadSave, storeSave, type SaveData } from "../../lib/arni/save.js";
import { powerDuration, startHealth } from "../../lib/arni/buddy.js";
import { POWER, grantPower, hasPower, initialPowers } from "../../lib/arni/powerups.js";
import { ASSETS } from "../../lib/arni/assets.js";
import { cosmeticAssetList } from "../../lib/arni/cosmetics.js";
import { accessoryAssetList } from "../../lib/arni/buddyAccessories.js";
import { furnitureAssetList } from "../../lib/arni/hubFurniture.js";
import { treatAssetList } from "../../lib/arni/treats.js";
import { existsSync } from "node:fs";
import { join } from "node:path";

const rich = (wallet = 10000): SaveData => ({ ...emptySave("w1-1"), wallet });
const first = (kind: ShopItem["kind"]) => SHOP_ITEMS.filter((i) => i.kind === kind)[0];

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

describe("the shop's stock", () => {
  it("sells hats, colours, trails and upgrades, each with a unique id and a price (prizes are free: they're never sold)", () => {
    for (const kind of ["hat", "color", "trail", "upgrade"] as const) expect(SHOP_ITEMS.filter((i) => i.kind === kind).length, kind).toBeGreaterThan(0);
    const ids = SHOP_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of SHOP_ITEMS) expect(i.price, i.id).toBeGreaterThanOrEqual(i.prize ? 0 : 1);
    for (const i of SHOP_ITEMS.filter((it) => it.prize)) expect(i.price, i.id).toBe(0);
  });

  it("upgrades cost more than cosmetics", () => {
    const cosmetic = Math.max(...SHOP_ITEMS.filter((i) => i.kind === "hat" || i.kind === "color" || i.kind === "trail").map((i) => i.price));
    const upgrade = Math.min(...SHOP_ITEMS.filter((i) => i.kind === "upgrade").map((i) => i.price));
    expect(upgrade).toBeGreaterThan(cosmetic);
  });

  it("every hat, colour and trail has its art (loaded in preview only, never in the live manifest)", () => {
    const keys = [...cosmeticAssetList(), ...accessoryAssetList(), ...furnitureAssetList(), ...treatAssetList()].map((a) => a.key);
    for (const i of SHOP_ITEMS) {
      if (i.kind === "upgrade") continue;
      expect(i.art.length, i.id).toBeGreaterThan(0);
      for (const key of i.art) {
        expect(keys, `${i.id}: ${key}`).toContain(key);
        expect(ASSETS[key as keyof typeof ASSETS], key).toBeUndefined();
      }
    }
    for (const a of cosmeticAssetList()) expect(existsSync(join(__dirname, "../../../public/arni/assets", a.file)), a.file).toBe(true);
  });
});

describe("buying", () => {
  it("takes the price from the wallet and keeps the item", () => {
    const hat = first("hat");
    const r = buy(rich(100), hat.id);
    expect(r.ok).toBe(true);
    expect(r.save.wallet).toBe(100 - hat.price);
    expect(owns(r.save, hat.id)).toBe(true);
  });

  it("refuses when you can't afford it, or already own it", () => {
    const hat = first("hat");
    expect(canAfford(rich(hat.price - 1), hat.id)).toBe(false);
    expect(buy(rich(hat.price - 1), hat.id)).toMatchObject({ ok: false, reason: "coins" });
    const once = buy(rich(), hat.id).save;
    expect(buy(once, hat.id)).toMatchObject({ ok: false, reason: "owned" });
    expect(buy(rich(), "no-such-item")).toMatchObject({ ok: false, reason: "unknown" });
  });

  it("a bought cosmetic is put on straight away", () => {
    const color = first("color");
    const s = buy(rich(), color.id).save;
    expect(equippedItem(s, "color")?.id).toBe(color.id);
  });
});

describe("wearing", () => {
  it("only wears what you own, one per slot, and can take it off", () => {
    const [a, b] = SHOP_ITEMS.filter((i) => i.kind === "hat");
    let s = rich();
    expect(equip(s, "hat", a.id).equipped.hat).toBeNull();
    s = buy(buy(s, a.id).save, b.id).save;
    expect(equip(s, "hat", a.id).equipped.hat).toBe(a.id);
    expect(equip(s, "hat", null).equipped.hat).toBeNull();
    // a colour can't go in the hat slot
    expect(equip(buy(s, first("color").id).save, "hat", first("color").id).equipped.hat).toBe(b.id);
  });

  it("buying the Power Pack starts levels with a power-up straight away", () => {
    const s = buy(rich(), "up-start-power").save;
    expect(s.equipped.power).toBe("fire");
    expect(upgradesOf(s).startPower).toBe("fire");
  });

  it("the start-with power-up is chosen once the upgrade is owned", () => {
    let s = rich();
    expect(equip(s, "power", "fire").equipped.power).toBeNull();
    s = buy(s, "up-start-power").save;
    expect(equip(s, "power", "fire").equipped.power).toBe("fire");
    expect(equip(s, "power", "heart").equipped.power).toBe(s.equipped.power); // not a timed power
    expect(upgradesOf(equip(s, "power", "sword")).startPower).toBe("sword");
    // the new movement powers belong to their levels, not the Power Pack
    expect(equip(s, "power", "wings").equipped.power).toBe(s.equipped.power);
  });

  it("round-trips through the save, dropping what isn't owned", () => {
    const store = new FakeStorage();
    let s = buy(rich(), first("hat").id).save;
    s = { ...s, equipped: { ...s.equipped, color: first("color").id } }; // not bought
    storeSave(store, s);
    const back = loadSave(store, ["w1-1"]);
    expect(back.equipped.hat).toBe(first("hat").id);
    expect(back.equipped.color).toBeNull();
    expect(back.purchases).toEqual([first("hat").id]);
  });
});

describe("upgrades", () => {
  it("a 4th heart", () => {
    const s = buy(rich(), "up-heart").save;
    expect(upgradesOf(rich()).extraHeart).toBe(false);
    expect(upgradesOf(s).extraHeart).toBe(true);
    expect(startHealth(upgradesOf(s)).maxHearts).toBe(4);
    expect(startHealth(upgradesOf(s)).hearts).toBe(4);
  });

  it("Sticky Powers (the old Longer Powers purchase) no longer stretches timers", () => {
    const up = upgradesOf(buy(rich(), "up-powers").save);
    expect(up.sticky).toBe(true);
    expect(powerDuration(null)).toBe(POWER.durationMs);
  });

  it("lucky amber sometimes turns coins into a power-up", () => {
    const coins = { coins: 3 };
    expect(luckyReward(coins, false, 0)).toEqual(coins);
    expect(luckyReward(coins, true, LUCKY_CHANCE + 0.01)).toEqual(coins);
    const lucky = luckyReward(coins, true, 0);
    expect("powerUp" in lucky).toBe(true);
    // only the classic powers: never a movement power a level wasn't built for
    for (let r = 0; r < LUCKY_CHANCE; r += LUCKY_CHANCE / 50) {
      const got = luckyReward(coins, true, r);
      expect(["fire", "pound", "sword"]).toContain("powerUp" in got ? got.powerUp : "");
    }
    // a power-up amber stays as it is
    expect(luckyReward({ powerUp: "fire" }, true, 0)).toEqual({ powerUp: "fire" });
  });

  it("lucky amber never rolls fire while a level-long SPECIAL is held", () => {
    const coins = { coins: 3 };
    for (let r = 0; r < LUCKY_CHANCE; r += LUCKY_CHANCE / 60) {
      const got = luckyReward(coins, true, r, true);
      expect(["pound", "sword"]).toContain("powerUp" in got ? got.powerUp : "");
    }
    const seen = new Set<string>();
    for (let r = 0; r < LUCKY_CHANCE; r += LUCKY_CHANCE / 60) {
      const got = luckyReward(coins, true, r, true);
      if ("powerUp" in got) seen.add(got.powerUp);
    }
    expect(seen.size).toBe(2);
    // not held: still rolls fire; coins and chance unchanged
    expect(luckyReward(coins, true, 0, false)).toEqual({ powerUp: "fire" });
    expect(luckyReward(coins, true, LUCKY_CHANCE + 0.01, true)).toEqual(coins);
  });

  it("the Power Pack's fire is skipped while a level-long SPECIAL is held", () => {
    const jet = grantPower(initialPowers(), "jetpack");
    const got = grantStartPower(jet, "fire", POWER.durationMs);
    expect(got).toBe(jet);
    expect(hasPower(got, "fire")).toBe(false);
    // pound and sword still go on; fire goes on when nothing is held
    expect(hasPower(grantStartPower(jet, "pound", POWER.durationMs), "pound")).toBe(true);
    expect(hasPower(grantStartPower(jet, "sword", POWER.durationMs), "sword")).toBe(true);
    expect(hasPower(grantStartPower(initialPowers(), "fire", POWER.durationMs), "fire")).toBe(true);
  });

  it("the shop knows every item by id", () => {
    for (const i of SHOP_ITEMS) expect(itemById(i.id)).toBe(i);
  });
});

describe("the Power Pack after a game over", () => {
  it("gives the starting power again, and does nothing without one", async () => {
    const { grantPackPower, NO_UPGRADES } = await import("../../lib/arni/shop.js");
    const { initialPowers, hasPower } = await import("../../lib/arni/powerups.js");
    const none = initialPowers();
    expect(grantPackPower(none, NO_UPGRADES, 20000)).toBe(none);
    const up = { ...NO_UPGRADES, startPower: "fire" as const };
    const got = grantPackPower(none, up, 20000);
    expect(hasPower(got, "fire")).toBe(true);
    expect(got.timers.fire).toBe(20000);
  });

  it("with until-hit on (preview) the pack power is held until a hit, also after a game over", async () => {
    const { grantPackPower, NO_UPGRADES } = await import("../../lib/arni/shop.js");
    const { initialPowers } = await import("../../lib/arni/powerups.js");
    const up = { ...NO_UPGRADES, startPower: "sword" as const };
    expect(grantPackPower(initialPowers(), up, 24000, true).timers.sword).toBe(Number.POSITIVE_INFINITY);
    expect(grantPackPower(initialPowers(), up, 24000).timers.sword).toBe(24000);
  });
});
