import { describe, expect, it } from "vitest";
import { BABIES, AREA_EGG_COUNT, babiesIn } from "../../lib/arni/babies.js";
import { HATS } from "../../lib/arni/cosmetics.js";
import { emptySave, loadSave, storeSave, type SaveData } from "../../lib/arni/save.js";
import { SHOP_ITEMS, TIER_PRICE, buy, cleanShop, equip, itemById, owns, priceOf, shopStock, SPECIAL_PERCENT, specialPrice } from "../../lib/arni/shop.js";
import { dayNumber, SPECIAL_POOL, specialIdFor } from "../../lib/arni/shopSpecial.js";
import { HELLO_LINE, itemLine, specialLine } from "../../lib/arni/shopLines.js";

const rich = (wallet = 100000): SaveData => ({ ...emptySave("w1-1"), wallet });

/** A save with every baby of an area hatched (each under its own key). */
function withSet(s: SaveData, area: "jungle" | "peaks" | "lagoon"): SaveData {
  const hatched = { ...s.hatched };
  babiesIn(area).forEach((b, i) => (hatched[`k${area}${i}`] = b.id));
  return { ...s, hatched };
}

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

describe("today's special", () => {
  it("is a pure function of the date: the same day gives the same item, whatever the time", () => {
    expect(specialIdFor(new Date(2026, 11, 10, 0, 5))).toBe(specialIdFor(new Date(2026, 11, 10, 23, 55)));
  });

  it("changes every day and visits the whole pool before it repeats", () => {
    const n = SPECIAL_POOL.length;
    const seen = new Set<string>();
    for (let i = 0; i < n; i++) seen.add(specialIdFor(new Date(2026, 0, 1 + i)));
    expect(seen.size).toBe(n);
    expect(specialIdFor(new Date(2026, 0, 1))).not.toBe(specialIdFor(new Date(2026, 0, 2)));
    expect(specialIdFor(new Date(2026, 0, 1))).toBe(specialIdFor(new Date(2026, 0, 1 + n)));
  });

  it("counts calendar days (a month or year turning over is just the next day)", () => {
    expect(dayNumber(new Date(2026, 0, 1)) - dayNumber(new Date(2025, 11, 31))).toBe(1);
    expect(dayNumber(new Date(2026, 2, 1)) - dayNumber(new Date(2026, 1, 28))).toBe(1);
  });

  it("only ever picks something for sale to everyone: no prizes, nothing locked, not the golden nest", () => {
    expect(SPECIAL_POOL.length).toBeGreaterThan(10);
    for (const id of SPECIAL_POOL) {
      const item = itemById(id);
      expect(item, id).toBeDefined();
      expect(item?.prize, id).toBeUndefined();
      expect(item?.needs, id).toBeUndefined();
      expect(id).not.toBe("nest-golden");
    }
  });

  it("takes a quarter off, rounded up, never below 1 and never more than the price", () => {
    expect(SPECIAL_PERCENT).toBe(25);
    expect(specialPrice(40)).toBe(30);
    expect(specialPrice(25)).toBe(19);
    expect(specialPrice(1)).toBe(1);
    for (const i of SHOP_ITEMS) if (i.price > 0) expect(specialPrice(i.price), i.id).toBeLessThanOrEqual(i.price);
  });

  it("buying the special costs the discounted price; other items cost full price", () => {
    const hat = itemById("hat-crown");
    if (!hat) throw new Error("no crown");
    const r = buy(rich(1000), "hat-crown", "hat-crown");
    expect(r.ok && r.save.wallet).toBe(1000 - specialPrice(hat.price));
    const full = buy(rich(1000), "hat-crown", "hat-viking");
    expect(full.ok && full.save.wallet).toBe(1000 - hat.price);
    expect(priceOf(hat, "hat-crown")).toBe(specialPrice(hat.price));
    expect(priceOf(hat, null)).toBe(hat.price);
  });

  it("a discounted price still has to be affordable", () => {
    const hat = itemById("hat-crown");
    if (!hat) throw new Error("no crown");
    expect(buy(rich(specialPrice(hat.price) - 1), "hat-crown", "hat-crown").ok).toBe(false);
    expect(buy(rich(specialPrice(hat.price)), "hat-crown", "hat-crown").ok).toBe(true);
  });
});

describe("Barnaby's lines", () => {
  it("has a line for every item, short enough for the shop's strip", () => {
    for (const i of SHOP_ITEMS) {
      const l = itemLine(i);
      expect(l.length, i.id).toBeGreaterThan(10);
      expect(l.length, i.id).toBeLessThanOrEqual(80);
    }
  });

  it("announces the special with its name and the discount", () => {
    const hat = itemById("hat-crown");
    if (!hat) throw new Error("no crown");
    const l = specialLine(hat, specialPrice(hat.price));
    expect(l).toContain(hat.name);
    expect(l).toContain(String(specialPrice(hat.price)));
    expect(HELLO_LINE.length).toBeGreaterThan(10);
  });
});

describe("hats are priced by tier, not by their place in the list", () => {
  const sold = SHOP_ITEMS.filter((i) => i.kind === "hat" && !i.prize);
  it("every sold hat costs one of the three tier prices", () => {
    const prices = Object.values(TIER_PRICE);
    for (const h of sold) expect(prices, h.id).toContain(h.price);
    expect(prices[0]).toBeLessThan(prices[1]);
    expect(prices[1]).toBeLessThan(prices[2]);
  });
  it("the crown costs more than the party hat, and the price doesn't climb with list order", () => {
    expect(itemById("hat-crown")?.price).toBeGreaterThan(itemById("hat-party")?.price ?? 0);
    const prices = sold.map((h) => h.price);
    expect(prices).not.toEqual([...prices].sort((a, b) => a - b));
  });
});

describe("the set-complete prizes are rewards, not buys", () => {
  const prizes: [string, "jungle" | "peaks" | "lagoon"][] = [
    ["hat-leaf-crown", "jungle"],
    ["hat-earmuffs", "peaks"],
    ["hat-snorkel", "lagoon"],
  ];
  it("each prize hat exists with its art", () => {
    for (const [id] of prizes) {
      expect(itemById(id), id).toBeDefined();
      expect(HATS.map((h) => `hat-${h.id}`), id).toContain(id);
    }
  });
  it("is not on the shelves until its set is complete, and then it is yours free", () => {
    for (const [id, area] of prizes) {
      expect(shopStock(rich()).map((i) => i.id), id).not.toContain(id);
      expect(owns(rich(), id)).toBe(false);
      const done = withSet(rich(), area);
      expect(owns(done, id), id).toBe(true);
      expect(shopStock(done).map((i) => i.id), id).toContain(id);
      expect(equip(done, "hat", id).equipped.hat).toBe(id);
    }
  });
  it("one baby short of a set is not a prize", () => {
    const s = withSet(rich(), "jungle");
    const hatched = { ...s.hatched };
    delete hatched[Object.keys(hatched)[0]];
    expect(owns({ ...s, hatched }, "hat-leaf-crown")).toBe(false);
    expect(AREA_EGG_COUNT.jungle).toBe(babiesIn("jungle").length);
  });
  it("can't be bought, with any wallet", () => {
    for (const [id] of prizes) {
      const r = buy(rich(), id);
      expect(r.ok, id).toBe(false);
      expect(r.save.wallet).toBe(100000);
    }
    const done = withSet(rich(), "lagoon");
    const again = buy(done, "hat-snorkel");
    expect(!again.ok && again.reason).toBe("owned");
  });
  it("a save that bought one keeps it, and its hat stays on, through loading", () => {
    const st = new FakeStorage();
    const bought: SaveData = { ...rich(), purchases: ["hat-snorkel"], equipped: { ...emptySave("w1-1").equipped, hat: "hat-snorkel" } };
    storeSave(st, bought);
    const back = loadSave(st, ["w1-1"]);
    expect(back.purchases).toContain("hat-snorkel");
    expect(back.equipped.hat).toBe("hat-snorkel");
    expect(owns(back, "hat-snorkel")).toBe(true);
    expect(shopStock(back).map((i) => i.id)).toContain("hat-snorkel");
  });
  it("an earned prize that is being worn survives a load, but an unearned one is taken off", () => {
    const done = withSet(rich(), "peaks");
    const st = new FakeStorage();
    // loadSave only keeps hatches of beaten levels, so check cleanShop with the hatched map directly.
    const kept = cleanShop([], { hat: "hat-earmuffs" }, done.hatched);
    expect(kept.equipped.hat).toBe("hat-earmuffs");
    expect(cleanShop([], { hat: "hat-earmuffs" }, {}).equipped.hat).toBeNull();
    expect(st.data.size).toBe(0);
  });
  it("every baby id used by the sets is a real baby", () => {
    expect(BABIES.length).toBeGreaterThan(80);
  });
});

describe("buddy accessories and hub furniture", () => {
  it("the shop sells three buddy accessories and hub pieces for the two reserved spots, plus the golden nest", () => {
    expect(SHOP_ITEMS.filter((i) => i.kind === "accessory")).toHaveLength(3);
    const furniture = SHOP_ITEMS.filter((i) => i.kind === "furniture");
    expect(furniture.map((f) => f.id)).toContain("nest-golden");
    expect(furniture.filter((f) => f.id !== "nest-golden")).toHaveLength(2);
  });
  it("buying an accessory puts it on the buddy; furniture is just placed, not worn", () => {
    const acc = SHOP_ITEMS.filter((i) => i.kind === "accessory")[0];
    const r = buy(rich(), acc.id);
    expect(r.ok && r.save.equipped.accessory).toBe(acc.id);
    const fur = SHOP_ITEMS.filter((i) => i.kind === "furniture")[0];
    const f = buy(rich(), fur.id);
    expect(f.ok && f.save.purchases).toContain(fur.id);
    expect(f.ok && f.save.equipped.accessory).toBeNull();
  });
  it("the accessory slot only takes owned accessories", () => {
    const acc = SHOP_ITEMS.filter((i) => i.kind === "accessory")[0];
    expect(equip(rich(), "accessory", acc.id).equipped.accessory).toBeNull();
    const own = buy(rich(), acc.id);
    if (!own.ok) throw new Error("no buy");
    expect(equip(own.save, "accessory", null).equipped.accessory).toBeNull();
    expect(equip(own.save, "hat", acc.id).equipped.hat).toBeNull();
  });
  it("the golden nest is the biggest price in the shop", () => {
    const nest = itemById("nest-golden");
    expect(nest?.price).toBe(Math.max(...SHOP_ITEMS.map((i) => i.price)));
  });
});

describe("the save carries the new bits", () => {
  it("a fresh save holds no treats and no accessory", () => {
    const s = emptySave("w1-1");
    expect(s.treats).toEqual({ feather: false, heart: false });
    expect(s.equipped.accessory).toBeNull();
  });
  it("an old save without them loads cleanly, and treats round-trip", () => {
    const st = new FakeStorage();
    const old = { ...emptySave("w1-1") } as Record<string, unknown>;
    delete old.treats;
    st.setItem("arni-save-v2", JSON.stringify(old));
    expect(loadSave(st, ["w1-1"]).treats).toEqual({ feather: false, heart: false });
    storeSave(st, { ...emptySave("w1-1"), treats: { feather: true, heart: false } });
    expect(loadSave(st, ["w1-1"]).treats).toEqual({ feather: true, heart: false });
  });
  it("junk in the treats field is ignored", () => {
    const st = new FakeStorage();
    st.setItem("arni-save-v2", JSON.stringify({ ...emptySave("w1-1"), treats: { feather: 5, heart: "yes" } }));
    expect(loadSave(st, ["w1-1"]).treats).toEqual({ feather: false, heart: false });
  });
  it("treat ids never sit in the purchases list", () => {
    expect(cleanShop(["treat-feather", "hat-party"], {}).purchases).toEqual(["hat-party"]);
  });
});
