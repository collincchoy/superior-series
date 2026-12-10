import { describe, expect, it } from "vitest";
import { BABIES } from "../../lib/arni/babies.js";
import { catchSpot, perksFor, startHealth, startPerks } from "../../lib/arni/buddy.js";
import { initialHealth } from "../../lib/arni/health.js";
import { emptySave, type SaveData } from "../../lib/arni/save.js";
import { buy, itemById, owns, NO_UPGRADES } from "../../lib/arni/shop.js";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { catchWithTreat, enterLevel, NO_RUN_TREATS, treatAssetList } from "../../lib/arni/treats.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

const rich = (): SaveData => ({ ...emptySave("w1-1"), wallet: 5000 });
const spot = { tx: 3, ty: 4 };

describe("buying a treat", () => {
  it("takes the coins and holds the treat, without touching the purchases", () => {
    const r = buy(rich(), "treat-feather");
    if (!r.ok) throw new Error("no buy");
    expect(r.save.treats).toEqual({ feather: true, heart: false });
    expect(r.save.wallet).toBe(5000 - (itemById("treat-feather")?.price ?? 0));
    expect(r.save.purchases).toEqual([]);
    expect(owns(r.save, "treat-feather")).toBe(true);
    expect(owns(r.save, "treat-heart")).toBe(false);
  });
  it("holds at most one of each: a second is refused and costs nothing", () => {
    const first = buy(rich(), "treat-heart");
    if (!first.ok) throw new Error("no buy");
    const again = buy(first.save, "treat-heart");
    expect(again.ok).toBe(false);
    expect(!again.ok && again.reason).toBe("owned");
    expect(again.save.wallet).toBe(first.save.wallet);
    const both = buy(first.save, "treat-feather");
    expect(both.ok && both.save.treats).toEqual({ feather: true, heart: true });
  });
  it("needs the coins", () => {
    const r = buy({ ...rich(), wallet: 1 }, "treat-feather");
    expect(!r.ok && r.reason).toBe("coins");
  });
});

describe("entering a level spends the treats, win or lose", () => {
  it("hands the held treats to the run and clears them from the save", () => {
    const s: SaveData = { ...rich(), treats: { feather: true, heart: true } };
    const e = enterLevel(s);
    expect(e.run).toEqual({ feather: true, snack: true });
    expect(e.save.treats).toEqual({ feather: false, heart: false });
    expect(e.save.wallet).toBe(s.wallet);
  });
  it("only spends what is held, and a second level starts with nothing", () => {
    const s: SaveData = { ...rich(), treats: { feather: true, heart: false } };
    const e = enterLevel(s);
    expect(e.run).toEqual({ feather: true, snack: false });
    expect(enterLevel(e.save).run).toEqual(NO_RUN_TREATS);
  });
  it("leaves the save alone when nothing is held", () => {
    const s = rich();
    expect(enterLevel(s).save).toBe(s);
  });
});

describe("the feather catches one fall", () => {
  const ctx = { chaseFront: null, closedGateRightX: null };
  it("puts Arni back on the last safe spot and is used up", () => {
    const st = startPerks(null);
    const r = catchWithTreat(st, true, catchSpot(spot, ctx));
    expect(r.spot).toEqual(spot);
    expect(r.feather).toBe(false);
    expect(r.by).toBe("feather");
    const second = catchWithTreat(r.state, r.feather, catchSpot(spot, ctx));
    expect(second.spot).toBeNull();
    expect(second.by).toBeNull();
  });
  it("is not spent when there is nowhere safe to put him back", () => {
    const r = catchWithTreat(startPerks(null), true, null);
    expect(r.spot).toBeNull();
    expect(r.feather).toBe(true);
    const behindChase = catchWithTreat(startPerks(null), true, catchSpot(spot, { chaseFront: 1000, closedGateRightX: null }));
    expect(behindChase.feather).toBe(true);
  });
  it("without a feather or a pterodactyl, nothing catches", () => {
    expect(catchWithTreat(startPerks(null), false, spot).spot).toBeNull();
  });
  it("a pterodactyl's catch goes first and the feather waits for the next fall", () => {
    const ptero = perksFor(BABIES.filter((b) => b.species === "ptero" && b.rarity === "common")[0]);
    expect(ptero.catchLeft).toBeGreaterThan(0);
    const r = catchWithTreat(ptero, true, spot);
    expect(r.by).toBe("buddy");
    expect(r.feather).toBe(true);
    expect(r.state.catchLeft).toBe(ptero.catchLeft - 1);
  });
});

describe("the heart snack", () => {
  it("adds a heart on top of the start, and stacks with the 4th heart", () => {
    const base = startHealth();
    expect(startHealth(NO_UPGRADES, true).hearts).toBe(base.hearts + 1);
    expect(startHealth(NO_UPGRADES, true).maxHearts).toBe(base.maxHearts);
    expect(startHealth({ ...NO_UPGRADES, extraHeart: true }, true).hearts).toBe(base.maxHearts + 2);
  });
  it("without the snack the start is exactly what it always was", () => {
    expect(startHealth()).toEqual(initialHealth());
    const four = initialHealth().maxHearts + 1;
    expect(startHealth({ ...NO_UPGRADES, extraHeart: true })).toEqual({ ...initialHealth(), hearts: four, maxHearts: four });
    expect(startHealth(NO_UPGRADES, false)).toEqual(initialHealth());
  });
});

describe("treat art", () => {
  it("each treat card has its own preview-only picture", () => {
    const keys = treatAssetList().map((a) => a.key);
    expect(keys).toHaveLength(2);
    for (const i of ["treat-feather", "treat-heart"]) expect(keys).toContain(itemById(i)?.art[0]);
    for (const a of treatAssetList()) {
      expect(ASSETS[a.key as keyof typeof ASSETS]).toBeUndefined();
      const file = join(__dirname, "../../../public/arni/assets", a.file);
      expect(existsSync(file), a.file).toBe(true);
      const src = readFileSync(file, "utf8");
      expect(xmlProblem(src), a.file).toBeNull();
      expect(safariProblems(src), a.file).toEqual([]);
    }
  });
});
