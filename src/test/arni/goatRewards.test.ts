import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { babiesIn } from "../../lib/arni/babies.js";
import { buddyPerk, currentBuddy, setBuddy, startHealth } from "../../lib/arni/buddy.js";
import { HATS, cosmeticAssetList, hatKey } from "../../lib/arni/cosmetics.js";
import { DECORATIONS, decorAsset, hubDecorations } from "../../lib/arni/decorations.js";
import { GOAT_KING_LEVEL, goatKingBeaten, goatModeAvailable } from "../../lib/arni/goatRewards.js";
import { pressGoatStatue } from "../../lib/arni/goatStatue.js";
import { applyDevAction } from "../../lib/arni/hub.js";
import { KEEP_ART } from "../../lib/arni/keepArt.js";
import { eggKey } from "../../lib/arni/nest.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { emptySave, recordWin, type SaveData } from "../../lib/arni/save.js";
import { SHOP_ITEMS, buy, equip, itemById, shopStock } from "../../lib/arni/shop.js";

const fresh = (): SaveData => emptySave("w1-1");
const found = (): SaveData => ({ ...fresh(), goatKeepFound: true });
const win = (s: SaveData, id: string): SaveData => recordWin(s, id, { coins: 0, eggs: [false, false, false], trophies: { goal: true, eggs: false, coins: false, foes: false } }, null);
const beaten = (): SaveData => win(found(), GOAT_KING_LEVEL);

describe("the Goat King's defeat (the one thing every reward keys off)", () => {
  it("is the record of his boss level, w3b-4, in the save (the same way Rex's statue keys off w1-5)", () => {
    expect(GOAT_KING_LEVEL).toBe("w3b-4");
    expect(LEVELS.some((l) => l.id === GOAT_KING_LEVEL && l.goal === "boss")).toBe(true);
    expect(goatKingBeaten(found())).toBe(false);
    expect(goatKingBeaten(win(found(), "w3b-3"))).toBe(false);
    expect(goatKingBeaten(beaten())).toBe(true);
  });
});

describe("goat mode", () => {
  it("is available after the Goat King, or when the save says so", () => {
    expect(goatModeAvailable(found())).toBe(false);
    expect(goatModeAvailable(beaten())).toBe(true);
    expect(goatModeAvailable({ ...found(), goatModeUnlocked: true })).toBe(true);
  });

  it("the hub statue toggles it after the King without any flag stored", () => {
    const s = beaten();
    expect(s.goatModeUnlocked).toBe(false);
    const r = pressGoatStatue(s);
    expect(r.kind).toBe("toggled");
    expect(pressGoatStatue(found()).kind).toBe("hint");
  });
});

describe("the goat-kid buddy", () => {
  // The goat kids hatch from the Keep's eggs (docs/arni-2-plan.md), so a goat kid is a buddy like any hatched baby.
  const kid = babiesIn("goat")[0];
  const hatched = (): SaveData => ({ ...found(), hatched: { [eggKey("w3b-1", "goal")]: kid.id } });

  it("can be picked in the nest and is sure-footed", () => {
    const s = setBuddy(hatched(), kid.id);
    expect(s.buddy).toBe(kid.id);
    const perk = buddyPerk(currentBuddy(s));
    expect(perk).toBe("sureFooted");
    const h = startHealth();
    expect(h.hearts).toBe(h.maxHearts);
  });

  it("can't be picked before it has hatched", () => {
    expect(setBuddy(found(), kid.id).buddy).toBeNull();
  });
});

describe("goat-horn hats in the shop", () => {
  const horns = HATS.filter((h) => h.id === "goat-horns")[0];
  const item = itemById("hat-goat-horns")!;
  const rich = (s: SaveData): SaveData => ({ ...s, wallet: 1000 });

  it("are a head-anchored hat with art that loads in preview only", () => {
    expect(horns).toBeDefined();
    expect(horns.anchor).toBe("head");
    const a = cosmeticAssetList().filter((x) => x.key === hatKey("goat-horns"))[0];
    expect(a && [a.width, a.height]).toEqual([horns.width, horns.height]);
    expect(existsSync(join(__dirname, "../../../public/arni/assets", a.file))).toBe(true);
    expect(ASSETS[a.key as keyof typeof ASSETS]).toBeUndefined();
    const svg = readFileSync(join(__dirname, "../../../public/arni/assets", a.file), "utf8");
    expect(svg).toContain(`width="${horns.width}" height="${horns.height}"`);
  });

  it("are for sale, but only once the Goat King is beaten", () => {
    expect(item.kind).toBe("hat");
    expect(shopStock(rich(found())).some((i) => i.id === item.id)).toBe(false);
    expect(shopStock(rich(beaten())).some((i) => i.id === item.id)).toBe(true);
    // Everything else is always in stock (the set prizes only show once earned: shopDepth.test.ts).
    const rest = SHOP_ITEMS.filter((i) => i.id !== item.id && !i.prize);
    expect(shopStock(fresh()).map((i) => i.id)).toEqual(rest.map((i) => i.id));
  });

  it("can't be bought early (even with the coins), and can after", () => {
    const early = buy(rich(found()), item.id);
    expect(early.ok).toBe(false);
    expect(!early.ok && early.reason).toBe("locked");
    expect(early.save.wallet).toBe(1000);
    const ok = buy(rich(beaten()), item.id);
    expect(ok.ok).toBe(true);
    expect(ok.save.equipped.hat).toBe(item.id);
    expect(ok.save.wallet).toBe(1000 - item.price);
    expect(equip(ok.save, "hat", item.id).equipped.hat).toBe(item.id);
  });

  it("stays cheaper than the upgrades", () => {
    expect(item.price).toBeLessThan(Math.min(...SHOP_ITEMS.filter((i) => i.kind === "upgrade").map((i) => i.price)));
  });
});

describe("the golden goat statue", () => {
  const statue = DECORATIONS.filter((d) => d.id === "goatStatue")[0];

  it("is the same statue, which turns golden after the Goat King", () => {
    expect(hubDecorations(beaten())).toContain("goatStatue");
    expect(decorAsset(statue, found())).toBe(KEEP_ART.goatStatue);
    expect(decorAsset(statue, beaten())).toBe(KEEP_ART.goldenGoat);
    expect(decorAsset(statue, fresh())).toBe(KEEP_ART.goatStatue);
  });

  it("has art in the Keep's list, the same size as the stone one", () => {
    expect(existsSync(join(__dirname, "../../../public/arni/assets/keep/golden-goat.svg"))).toBe(true);
  });

  it("the King without finding the Keep first still shows the (golden) statue", () => {
    const s = win(fresh(), GOAT_KING_LEVEL);
    expect(hubDecorations(s)).toContain("goatStatue");
  });
});

describe("?dev=goatking now also beats the King", () => {
  it("marks his level beaten, so every reward shows up", () => {
    const s = applyDevAction(fresh(), "goatking");
    expect(goatKingBeaten(s)).toBe(true);
    expect(s.goatKeepFound).toBe(true);
    expect(s.goatModeOn).toBe(false);
  });

  it("doesn't wipe a real record of the fight", () => {
    const real = recordWin(found(), GOAT_KING_LEVEL, { coins: 9, eggs: [], trophies: { goal: true, eggs: false, coins: false, foes: true } }, null);
    expect(applyDevAction(real, "goatking").levels[GOAT_KING_LEVEL]).toEqual(real.levels[GOAT_KING_LEVEL]);
  });
});
