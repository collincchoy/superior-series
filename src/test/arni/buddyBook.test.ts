import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { perkAssetList } from "../../lib/arni/perkArt.js";
import { safariProblems, xmlProblem } from "./svgLint.js";
import { BABIES, GOLDEN_BABY, babiesIn, type BabySpecies, type Rarity } from "../../lib/arni/babies.js";
import { PERK_TABLE, compareToBuddy, perkIcon, perkLadder, perkSummary, speciesPerkName } from "../../lib/arni/buddy.js";
import { RARITY_ORDER, RARITY_STYLE, rarityRank } from "../../lib/arni/rarity.js";
import { BOOK_TITLE, TAB_MIN_LABEL_W, bookTabLabel, firstSelection, tabLayout } from "../../lib/arni/bookLayout.js";
import { buddyGuide, keeperAction, nearestZone } from "../../lib/arni/nestKeeper.js";
import { emptySave, recordWin } from "../../lib/arni/save.js";

const SPECIES: BabySpecies[] = ["raptor", "bolt", "woolly", "plesio", "ptero", "goat"];
const pick = (species: BabySpecies, rarity: Rarity) => {
  const b = BABIES.find((x) => x.species === species && x.rarity === rarity);
  if (!b) throw new Error(`no ${rarity} ${species}`);
  return b;
};

describe("the book's name", () => {
  it("is the Buddy Book", () => {
    expect(BOOK_TITLE).toBe("Buddy Book");
  });
});

describe("rarity styles", () => {
  it("go common → rare → super-rare → legendary", () => {
    expect(RARITY_ORDER).toEqual(["common", "rare", "super", "legendary"]);
    expect(rarityRank("common")).toBeLessThan(rarityRank("rare"));
    expect(rarityRank("rare")).toBeLessThan(rarityRank("super"));
    expect(rarityRank("super")).toBeLessThan(rarityRank("legendary"));
  });

  it("leave common plain, make rare green (not shiny), and super-rare and legendary shiny gold", () => {
    expect(RARITY_STYLE.common.highlight).toBe(false);
    expect(RARITY_STYLE.common.shiny).toBe(false);
    expect(RARITY_STYLE.rare.highlight).toBe(true);
    expect(RARITY_STYLE.rare.shiny).toBe(false);
    expect(RARITY_STYLE.rare.name).toBe("green");
    expect(RARITY_STYLE.super.shiny).toBe(true);
    expect(RARITY_STYLE.super.name).toBe("gold");
    expect(RARITY_STYLE.legendary.shiny).toBe(true);
    expect(RARITY_STYLE.legendary.rainbow).toBe(true);
    expect(RARITY_STYLE.super.rainbow).toBe(false);
  });

  it("give every tier a label and a frame that thickens as it gets rarer", () => {
    expect(RARITY_ORDER.map((r) => RARITY_STYLE[r].label)).toEqual(["Common", "Rare", "Super-rare", "Legendary"]);
    for (let i = 1; i < RARITY_ORDER.length; i++) {
      expect(RARITY_STYLE[RARITY_ORDER[i]].frameWidth).toBeGreaterThanOrEqual(RARITY_STYLE[RARITY_ORDER[i - 1]].frameWidth);
    }
    expect(RARITY_STYLE.rare.frame).not.toBe(RARITY_STYLE.super.frame);
  });
});

describe("perk summaries", () => {
  it("say what each species does in one short plain sentence", () => {
    for (const sp of [...SPECIES, "golden" as const]) {
      const s = perkSummary(sp);
      expect(s.length, sp).toBeGreaterThan(10);
      expect(s.length, sp).toBeLessThanOrEqual(80);
      expect(s.endsWith("."), sp).toBe(true);
      expect(s.includes("\n"), sp).toBe(false);
    }
    expect(perkSummary("raptor")).toMatch(/coins/i);
    expect(perkSummary("ptero")).toMatch(/fall/i);
  });

  it("differ for every species (no more repeated subtitle)", () => {
    const all = SPECIES.map(perkSummary);
    expect(new Set(all).size).toBe(all.length);
  });

  it("have a drawn icon each (no emoji), loaded from the perk art list", () => {
    const icons = [...SPECIES, "golden" as const].map(perkIcon);
    expect(new Set(icons).size).toBe(icons.length);
    const listed = perkAssetList().map((a) => a.key);
    for (const i of icons) {
      expect(i, i).toMatch(/^perk-[a-z-]+$/);
      expect(listed, i).toContain(i);
    }
  });
});

describe("perk ladders", () => {
  it("give common, rare and super-rare a short line each, using the tuning table", () => {
    for (const sp of SPECIES) {
      const ladder = perkLadder(sp);
      expect(ladder.map((r) => r.tier), sp).toEqual(["common", "rare", "super"]);
      for (const r of ladder) {
        for (const line of r.text.split("\n")) expect(line.length, `${sp} ${r.tier}: ${line}`).toBeLessThanOrEqual(22);
      }
    }
    const magnet = perkLadder("raptor").map((r) => r.text);
    expect(magnet[0]).toContain(String(PERK_TABLE.common.magnetTiles));
    expect(magnet[1]).toContain(String(PERK_TABLE.rare.magnetTiles));
    expect(magnet[2]).toContain(String(PERK_TABLE.super.magnetTiles));
    expect(magnet[2]).toMatch(/amber/);
  });

  it("show perks that come back at checkpoints", () => {
    expect(perkLadder("woolly")[2].text).toMatch(/checkpoint/);
    expect(perkLadder("ptero")[2].text).toMatch(/checkpoint/);
    expect(perkLadder("woolly")[1].text).toMatch(/2 hits/);
  });

  it("is empty for Rocco, whose roar has no tiers", () => {
    expect(perkLadder("golden")).toEqual([]);
  });
});

describe("comparing a new baby to your buddy", () => {
  it("cheers a stronger baby of the same kind", () => {
    const common = pick("raptor", "common");
    const rare = pick("raptor", "rare");
    expect(compareToBuddy(rare, common)).toBe(`Stronger ${speciesPerkName("raptor")} than ${common.name}!`);
  });

  it("names the different power when your buddy is another kind", () => {
    const kelp = pick("plesio", "common");
    const raptor = pick("raptor", "common");
    expect(compareToBuddy(raptor, kelp)).toBe(`${kelp.name}, your buddy, has ${speciesPerkName("plesio")} instead.`);
  });

  it("says nothing with no buddy, the same baby, or a weaker or equal one", () => {
    const common = pick("raptor", "common");
    const rare = pick("raptor", "rare");
    expect(compareToBuddy(common, null)).toBeNull();
    expect(compareToBuddy(common, common)).toBeNull();
    expect(compareToBuddy(common, rare)).toBeNull();
    expect(compareToBuddy(babiesIn("jungle")[1], babiesIn("jungle")[0])).toBeNull();
  });
});

describe("book tabs", () => {
  it("fit inside the panel for any number of pages", () => {
    for (let n = 1; n <= 8; n++) {
      const tabs = tabLayout(n, 40, 1240, 8);
      expect(tabs).toHaveLength(n);
      expect(tabs[0].x - tabs[0].w / 2).toBeGreaterThanOrEqual(40);
      expect(tabs[n - 1].x + tabs[n - 1].w / 2).toBeLessThanOrEqual(1240);
      for (let i = 1; i < n; i++) expect(tabs[i].x - tabs[i].w / 2).toBeGreaterThanOrEqual(tabs[i - 1].x + tabs[i - 1].w / 2);
    }
  });

  it("don't grow huge with few pages", () => {
    const [one] = tabLayout(1, 40, 1240, 8);
    expect(one.w).toBeLessThanOrEqual(240);
  });

  it("are wide enough for a label with 7 pages", () => {
    expect(tabLayout(7, 40, 1240, 8)[0].w).toBeGreaterThanOrEqual(TAB_MIN_LABEL_W);
  });

  it("use short labels that fit a tab", () => {
    for (const area of ["jungle", "factory", "peaks", "lagoon", "sky", "goat", "finale"] as const) {
      expect(bookTabLabel(area).length, area).toBeLessThanOrEqual(9);
    }
    expect(bookTabLabel("factory")).toBe("Factory");
    expect(bookTabLabel("finale")).toBe("Rocco");
  });
});

describe("the book's first selection on a page", () => {
  const slots = babiesIn("lagoon").map((baby, i) => ({ baby, hatched: i === 2 || i === 4 }));
  it("is your buddy when it's on the page", () => {
    expect(firstSelection(slots, babiesIn("lagoon")[4].id)).toBe(4);
  });
  it("else the first hatched baby", () => {
    expect(firstSelection(slots, null)).toBe(2);
    expect(firstSelection(slots, "pip")).toBe(2);
  });
  it("else the first slot", () => {
    expect(firstSelection(slots.map((s) => ({ ...s, hatched: false })), null)).toBe(0);
  });
});

describe("Nana Tess explains buddies", () => {
  // An egg earned: before that she keeps it to two pages (newStart.test.ts).
  const s = recordWin(emptySave("w1-1"), "w1-1", { eggs: [], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } }, "w1-2");

  it("in a few short pages", () => {
    const pages = buddyGuide(s, ["jungle"]);
    expect(pages.length).toBeGreaterThanOrEqual(4);
    expect(pages.length).toBeLessThanOrEqual(6);
    for (const p of pages) {
      expect(p.text.length, p.text).toBeLessThanOrEqual(170);
      expect(p.title.length, p.title).toBeLessThanOrEqual(30);
    }
  });

  it("covers buddies, the species powers, rarity, 3 eggs a level and the book", () => {
    const all = buddyGuide(s, ["jungle"]).map((p) => `${p.title} ${p.text}`).join(" ");
    expect(all).toMatch(/buddy/i);
    expect(all).toMatch(/own power/i);
    expect(all).toMatch(/the stronger its power/i);
    expect(all).not.toMatch(/trick/i);
    expect(all).toMatch(/Common/);
    expect(all).toMatch(/Rare/);
    expect(all).toMatch(/Super-rare/);
    expect(all).toMatch(/3 eggs/);
    expect(all).toMatch(/trophies/i);
    expect(all).toMatch(/Buddy Book/);
  });

  it("lists each kind once, known when any of its worlds is open (Starry Encore's babies are pterodactyls)", () => {
    const kinds = (open: Parameters<typeof buddyGuide>[1]) => buddyGuide(s, open).find((p) => p.kind === "species")?.species ?? [];
    expect(kinds(["gallery"]).map((x) => x.species)).toEqual(["raptor", "bolt", "woolly", "plesio", "ptero", "goat"]);
    expect(kinds(["gallery"]).filter((x) => x.known).map((x) => x.species)).toEqual(["ptero"]);
  });

  it("lists the powers of the kinds whose worlds are open, and keeps the rest a mystery", () => {
    const powers = buddyGuide(s, ["jungle", "factory"]).find((p) => p.kind === "species");
    expect(powers?.species?.map((x) => x.species)).toEqual(["raptor", "bolt", "woolly", "plesio", "ptero", "goat"]);
    const known = powers?.species?.filter((x) => x.known).map((x) => x.species);
    expect(known).toEqual(["raptor", "bolt"]);
    expect(buddyGuide(s, ["factory", "peaks"]).find((p) => p.kind === "species")?.species?.slice(1, 3).map((x) => x.label)).toEqual(["Bolt-babies", "Woollies"]);
  });

  it("shows a rarity page with every tier", () => {
    const r = buddyGuide(s, ["jungle"]).find((p) => p.kind === "rarity");
    expect(r).toBeTruthy();
  });
});

describe("walking up to the nest or Nana Tess", () => {
  it("hatches eggs first, wherever you are", () => {
    expect(keeperAction({ atNest: true, atKeeper: false, waiting: 2, hasBabies: true })).toBe("hatch");
    expect(keeperAction({ atNest: false, atKeeper: true, waiting: 2, hasBabies: false })).toBe("hatch");
  });
  it("at the nest with nothing to hatch: the book (once there are babies)", () => {
    expect(keeperAction({ atNest: true, atKeeper: false, waiting: 0, hasBabies: true })).toBe("book");
    expect(keeperAction({ atNest: true, atKeeper: false, waiting: 0, hasBabies: false })).toBe("talk");
  });
  it("Nana Tess can always be talked to", () => {
    expect(keeperAction({ atNest: false, atKeeper: true, waiting: 0, hasBabies: true })).toBe("talk");
    expect(keeperAction({ atNest: false, atKeeper: true, waiting: 0, hasBabies: false })).toBe("talk");
  });
  it("does nothing away from both", () => {
    expect(keeperAction({ atNest: false, atKeeper: false, waiting: 3, hasBabies: true })).toBeNull();
  });
});

describe("Rocco", () => {
  it("is legendary", () => {
    expect(GOLDEN_BABY.rarity).toBe("legendary");
  });
});

describe("perk icon art", () => {
  const dir = join(__dirname, "../../../public/arni/assets");
  const list = perkAssetList();
  it("is 64x64 SVG in perks/, never in the live manifest", () => {
    for (const a of list) {
      expect(a.file).toMatch(/^perks\/[a-z-]+\.svg$/);
      expect(existsSync(join(dir, a.file)), a.file).toBe(true);
      expect(ASSETS[a.key as keyof typeof ASSETS]).toBeUndefined();
      expect([a.width, a.height]).toEqual([64, 64]);
    }
  });
  describe.each(list)("$file", (a) => {
    const src = existsSync(join(dir, a.file)) ? readFileSync(join(dir, a.file), "utf8") : "";
    it("parses, at its listed size, and is safe for Safari 12", () => {
      expect(xmlProblem(src)).toBeNull();
      expect(/<svg[^>]*>/.exec(src)?.[0] ?? "").toContain('viewBox="0 0 64 64"');
      expect(safariProblems(src)).toEqual([]);
    });
  });
});

describe("which spot Arni is at", () => {
  const nest = { left: 0, right: 200, top: 0, bottom: 100 };
  const keeper = { left: 200, right: 330, top: 0, bottom: 100 };
  const arniAt = (x: number) => ({ left: x - 48, right: x + 48, top: 10, bottom: 100 });
  it("is the nest or Nana Tess when over only one", () => {
    expect(nearestZone(arniAt(80), nest, keeper)).toBe("nest");
    expect(nearestZone(arniAt(300), nest, keeper)).toBe("keeper");
    expect(nearestZone(arniAt(600), nest, keeper)).toBeNull();
  });
  it("is the nearer one when over both, so walking up beside her talks to her", () => {
    expect(nearestZone(arniAt(230), nest, keeper)).toBe("keeper");
    expect(nearestZone(arniAt(170), nest, keeper)).toBe("nest");
  });
  it("is only ever the nest without her (the live game)", () => {
    expect(nearestZone(arniAt(230), nest, null)).toBe("nest");
  });
});
