import { describe, expect, it } from "vitest";
import { PERK_TABLE, freezeMs, perkAbility, perkDescription, powerDuration, toughAtCheckpoint, toughHits } from "../../lib/arni/buddy.js";
import { babiesIn } from "../../lib/arni/babies.js";
import { FREEZE } from "../../lib/arni/iceBreath.js";
import {
  POWER,
  grantPower,
  hasPower,
  holdsUntilHit,
  initialPowers,
  loseHitPowers,
  loseTimedPowers,
  refillTough,
  takeHit,
  type Powers,
} from "../../lib/arni/powerups.js";
import { MINION_DROP_CHANCE, NO_UPGRADES, buy, grantPackPower, itemById, minionDrop, upgradesOf } from "../../lib/arni/shop.js";
import { emptySave, type SaveData } from "../../lib/arni/save.js";

/** A small seeded random (mulberry32), so the drop tests are repeatable. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const held = (kind: "fire" | "pound" | "sword" = "fire", hits = 0): Powers => refillTough(grantPower(initialPowers(), kind, POWER.durationMs, true), hits);
const rich = (): SaveData => ({ ...emptySave("w1-1"), wallet: 9999 });

describe("tough powers: how many hits by rarity", () => {
  it("1 / 2 / 1 for the plesiosaur, nothing for other perks or no buddy", () => {
    expect(toughHits("tough", "common")).toBe(1);
    expect(toughHits("tough", "rare")).toBe(2);
    expect(toughHits("tough", "super")).toBe(1);
    expect(toughHits("magnet", "super")).toBe(0);
    expect(toughHits(null, "common")).toBe(0);
  });

  it("only the super-rare comes back at a checkpoint", () => {
    expect(PERK_TABLE.common.toughRegrows).toBe(false);
    expect(PERK_TABLE.rare.toughRegrows).toBe(false);
    expect(PERK_TABLE.super.toughRegrows).toBe(true);
  });

  it("keeps today's 25 / 40 / 60% for Mega Arni and freezes", () => {
    expect(powerDuration("tough", "common")).toBeCloseTo(POWER.durationMs * 1.25);
    expect(powerDuration("tough", "rare")).toBeCloseTo(POWER.durationMs * 1.4);
    expect(powerDuration("tough", "super")).toBeCloseTo(POWER.durationMs * 1.6);
    expect(freezeMs("tough", "common")).toBeCloseTo(FREEZE.ms * 1.25);
    expect(freezeMs("tough", "rare")).toBeCloseTo(FREEZE.ms * 1.4);
    expect(freezeMs("tough", "super")).toBeCloseTo(FREEZE.ms * 1.6);
  });

  it("golden: no tough perk, no stretch (the live freeze and timers)", () => {
    expect(freezeMs(null, "common")).toBe(FREEZE.ms);
    expect(freezeMs("magnet", "super")).toBe(FREEZE.ms);
    expect(FREEZE.ms).toBe(6000);
    expect(powerDuration(null)).toBe(20000);
    expect(powerDuration("magnet", "super")).toBe(20000);
  });

  it("the text names the new job", () => {
    const plesio = babiesIn("lagoon").filter((b) => b.species === "plesio");
    const b = plesio[0];
    expect(perkDescription(b)).toMatch(/^Tough powers:/);
    expect(perkAbility(b)).toMatch(/survive/);
    expect(perkAbility(b)).toMatch(/25%|40%|60%/);
  });
});

describe("a hit on a held classic power", () => {
  it("no tough charge: the power goes (same as before)", () => {
    const p = held("fire", 0);
    expect(hasPower(takeHit(p, { sticky: false, fatal: false }), "fire")).toBe(false);
    expect(takeHit(p, { sticky: false, fatal: false })).toEqual(loseHitPowers(p));
  });

  it("common: one hit is survived, the next takes the power", () => {
    let p = held("pound", 1);
    p = takeHit(p, { sticky: false, fatal: false });
    expect(hasPower(p, "pound")).toBe(true);
    expect(p.toughLeft).toBe(0);
    p = takeHit(p, { sticky: false, fatal: false });
    expect(hasPower(p, "pound")).toBe(false);
  });

  it("rare: two hits are survived", () => {
    let p = held("sword", 2);
    p = takeHit(p, { sticky: false, fatal: false });
    p = takeHit(p, { sticky: false, fatal: false });
    expect(hasPower(p, "sword")).toBe(true);
    p = takeHit(p, { sticky: false, fatal: false });
    expect(hasPower(p, "sword")).toBe(false);
  });

  it("one charge protects every classic power held, and they go together", () => {
    let p = refillTough(grantPower(grantPower(initialPowers(), "fire", POWER.durationMs, true), "sword", POWER.durationMs, true), 1);
    p = takeHit(p, { sticky: false, fatal: false });
    expect(hasPower(p, "fire") && hasPower(p, "sword")).toBe(true);
    p = takeHit(p, { sticky: false, fatal: false });
    expect(hasPower(p, "fire") || hasPower(p, "sword")).toBe(false);
  });

  it("returns the same object when no classic power is held", () => {
    const none = initialPowers();
    expect(takeHit(none, { sticky: true, fatal: false })).toBe(none);
    const jet = grantPower(initialPowers(), "jetpack");
    expect(takeHit(jet, { sticky: false, fatal: false })).toBe(jet);
  });

  it("level-long powers and Mega are untouched by hits", () => {
    const p = refillTough(grantPower(held("fire", 0), "wings"), 0);
    expect(hasPower(takeHit(p, { sticky: false, fatal: false }), "wings")).toBe(true);
  });

  it("charges only mean something with a power: picking one up refills them, none held leaves them be", () => {
    expect(refillTough(initialPowers(), 2).toughLeft).toBe(0);
    expect(held("fire", 2).toughLeft).toBe(2);
    expect(initialPowers().toughLeft).toBe(0);
  });

  it("a fatal hit with Sticky Powers keeps the power and the charge; without Sticky it goes", () => {
    const p = held("fire", 1);
    const sticky = takeHit(p, { sticky: true, fatal: true });
    expect(sticky).toBe(p);
    expect(hasPower(takeHit(held("fire", 0), { sticky: false, fatal: true }), "fire")).toBe(false);
  });

  it("Sticky alone does not make a non-fatal hit free", () => {
    expect(hasPower(takeHit(held("fire", 0), { sticky: true, fatal: false }), "fire")).toBe(false);
  });
});

describe("the super-rare charge comes back at a checkpoint", () => {
  it("refills only for the super tier, only while a classic power is held", () => {
    const spent = takeHit(held("fire", 1), { sticky: false, fatal: false });
    expect(spent.toughLeft).toBe(0);
    expect(toughAtCheckpoint(spent, "tough", "super").toughLeft).toBe(1);
    expect(toughAtCheckpoint(spent, "tough", "rare")).toBe(spent);
    expect(toughAtCheckpoint(spent, "tough", "common")).toBe(spent);
    expect(toughAtCheckpoint(spent, "magnet", "super")).toBe(spent);
    const none = initialPowers();
    expect(toughAtCheckpoint(none, "tough", "super")).toBe(none);
    const full = held("fire", 1);
    expect(toughAtCheckpoint(full, "tough", "super")).toBe(full);
  });
});

describe("Sticky Powers and game over", () => {
  it("keeps an until-hit classic power through losing the last heart, with its charges", () => {
    const p = grantPower(held("pound", 2), "jetpack");
    const lost = loseTimedPowers(p, true);
    expect(hasPower(lost, "pound")).toBe(true);
    expect(lost.toughLeft).toBe(2);
    expect(hasPower(lost, "jetpack")).toBe(true);
  });

  it("does not keep Mega or a timed (not until-hit) classic power", () => {
    const timed = grantPower(grantPower(initialPowers(), "fire"), "mega");
    const lost = loseTimedPowers(timed, true);
    expect(hasPower(lost, "fire")).toBe(false);
    expect(hasPower(lost, "mega")).toBe(false);
  });

  it("golden: without Sticky a game over clears the classic power and the charges", () => {
    const lost = loseTimedPowers(held("fire", 2));
    expect(hasPower(lost, "fire")).toBe(false);
    expect(lost.toughLeft).toBe(0);
    expect(loseTimedPowers(held("fire", 2), false)).toEqual(lost);
  });

  it("the Power Pack gives its power only when no classic power is held", () => {
    const up = { ...NO_UPGRADES, startPower: "sword" as const };
    const keeps = grantPackPower(held("pound", 1), up, POWER.durationMs, true);
    expect(hasPower(keeps, "pound")).toBe(true);
    expect(hasPower(keeps, "sword")).toBe(false);
    const empty = grantPackPower(initialPowers(), up, POWER.durationMs, true);
    expect(hasPower(empty, "sword")).toBe(true);
    expect(holdsUntilHit(empty)).toBe(true);
  });

  it("golden: preview off, the Pack grants after a game over as before (timed powers are all gone then)", () => {
    const up = { ...NO_UPGRADES, startPower: "fire" as const };
    const after = grantPackPower(loseTimedPowers(grantPower(initialPowers(), "pound")), up, POWER.durationMs);
    expect(after.timers.fire).toBe(POWER.durationMs);
    expect(hasPower(after, "pound")).toBe(false);
  });
});

describe("the shop: Longer Powers became Sticky Powers", () => {
  it("same purchase id, new name and blurb", () => {
    const item = itemById("up-powers");
    expect(item?.name).toBe("Sticky Powers");
    expect(item?.blurb).toMatch(/game over/i);
    expect(item?.price).toBe(120);
  });

  it("a save that already bought it keeps it, and it now means sticky", () => {
    const before: SaveData = { ...emptySave("w1-1"), purchases: ["up-powers"] };
    expect(upgradesOf(before).sticky).toBe(true);
    expect(upgradesOf(emptySave("w1-1")).sticky).toBe(false);
    const s = buy(rich(), "up-powers").save;
    expect(upgradesOf(s).sticky).toBe(true);
  });

  it("no longer stretches timers", () => {
    expect(powerDuration(null)).toBe(POWER.durationMs);
  });
});

describe("Lucky Amber: minions drop power bubbles", () => {
  it("starts at 10%", () => {
    expect(MINION_DROP_CHANCE).toBe(0.1);
  });

  it("never without Lucky Amber", () => {
    const rand = seeded(1);
    for (let i = 0; i < 500; i++) expect(minionDrop(false, rand(), false)).toBeNull();
    expect(minionDrop(false, 0, false)).toBeNull();
  });

  it("with Lucky Amber, drops on rolls under the chance and only classic powers", () => {
    expect(minionDrop(true, MINION_DROP_CHANCE, false)).toBeNull();
    expect(minionDrop(true, 0.99, false)).toBeNull();
    expect(minionDrop(true, 0, false)).not.toBeNull();
    const rand = seeded(42);
    let drops = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) {
      const d = minionDrop(true, rand(), false);
      if (d) {
        drops++;
        seen.add(d);
        expect(["fire", "pound", "sword"]).toContain(d);
      }
    }
    expect(drops / 5000).toBeGreaterThan(0.08);
    expect(drops / 5000).toBeLessThan(0.12);
    expect(seen.size).toBe(3);
  });

  it("while a level-long SPECIAL is held it never drops fire (the B3 rule)", () => {
    const rand = seeded(7);
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) {
      const d = minionDrop(true, rand(), true);
      if (d) seen.add(d);
    }
    expect(Array.from(seen).sort()).toEqual(["pound", "sword"]);
  });
});

describe("a fatal hit without Sticky Powers spends no Tough charge", () => {
  it("clears the power at once instead of using a charge that the game over would waste", async () => {
    const { grantPower, initialPowers, takeHit, refillTough, hasPower } = await import("../../lib/arni/powerups.js");
    const held = refillTough(grantPower(initialPowers(), "sword", 20000, true), 1);
    const got = takeHit(held, { sticky: false, fatal: true });
    expect(hasPower(got, "sword")).toBe(false);
    expect(got.toughLeft).toBe(1);
  });
});
