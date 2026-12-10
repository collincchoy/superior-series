import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS, goatified } from "../../lib/arni/assets.js";
import { GOAT_SKINS } from "../../lib/arni/goatArt.js";
import { mechanismAssetList } from "../../lib/arni/mechanisms.js";
import { exitAssetList } from "../../lib/arni/exitArt.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { NEST_KEEPER_ART, NEST_KEEPER_NAME, buddyStepLine, keeperBubbleShows, keeperGreeting, keeperTalks, nestKeeperAssetList, tourLine } from "../../lib/arni/nestKeeper.js";
import { babyById } from "../../lib/arni/babies.js";
import { BABIES } from "../../lib/arni/babies.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = nestKeeperAssetList();

describe("the nest keeper", () => {
  it("has one name, in one constant", () => {
    expect(NEST_KEEPER_NAME).toBe("Nana Tess");
  });

  describe("art", () => {
    it("lists an idle and a talking pose, each once", () => {
      const keys = list.map((a) => a.key);
      expect(new Set(keys).size).toBe(keys.length);
      expect([...keys].sort()).toEqual(Object.values(NEST_KEEPER_ART).sort());
      expect(keys.length).toBe(2);
    });

    it("namespaces keys so they never collide with live or preview art", () => {
      const taken = new Set<string>([...Object.keys(ASSETS), ...mechanismAssetList().map((a) => a.key), ...peaksAssetList().map((a) => a.key), ...exitAssetList().map((a) => a.key)]);
      for (const a of list) {
        expect(a.key.startsWith("keeper-"), a.key).toBe(true);
        expect(taken.has(a.key), a.key).toBe(false);
        expect(a.file, a.key).toMatch(/^keeper\/[a-z0-9-]+\.svg$/);
        expect(existsSync(join(assetDir, a.file)), a.file).toBe(true);
      }
    });

    it("draws both poses on the same canvas, so the swap doesn't jump", () => {
      expect(new Set(list.map((a) => `${a.width}x${a.height}`)).size).toBe(1);
    });

    it("is never in the live manifest", () => {
      for (const a of list) expect(ASSETS[a.key as keyof typeof ASSETS]).toBeUndefined();
    });

    describe.each(list)("$file", (a) => {
      const src = existsSync(join(assetDir, a.file)) ? readFileSync(join(assetDir, a.file), "utf8") : "";
      it("parses as XML with an <svg> root and the listed size", () => {
        expect(xmlProblem(src)).toBeNull();
        const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
        expect(root).toContain(`width="${a.width}"`);
        expect(root).toContain(`height="${a.height}"`);
        expect(root).toContain(`viewBox="0 0 ${a.width} ${a.height}"`);
      });
      it("avoids features Safari 12 can't draw", () => {
        expect(safariProblems(src)).toEqual([]);
      });
    });

    it("the two poses differ (the mouth opens)", () => {
      const [idle, talk] = list.map((a) => readFileSync(join(assetDir, a.file), "utf8"));
      expect(idle).not.toBe(talk);
    });

    it("keeps her a grown-up dino in goat mode: no skin swap, and goat mode leaves her key alone", () => {
      for (const a of list) {
        expect(GOAT_SKINS[a.key], a.key).toBeUndefined();
        expect(goatified(a.key, true), a.key).toBe(a.key);
        expect(goatified(a.key, false), a.key).toBe(a.key);
      }
    });
  });

  describe("her one-line bubbles", () => {
    const all = [tourLine("nest", 0), tourLine("more", 9), tourLine("door", 0), keeperGreeting(3, false), keeperGreeting(0, true), keeperGreeting(0, false)];

    it("are a single short line each", () => {
      for (const l of all) {
        expect(l.length, l).toBeGreaterThan(0);
        expect(l.length, l).toBeLessThanOrEqual(90);
        expect(l.includes("\n"), l).toBe(false);
      }
    });

    it("lead Arni through the walkthrough", () => {
      expect(tourLine("nest", 0)).toBe("You brought eggs home! Let's hatch one.");
      expect(tourLine("more", 9)).toBe("You've got 9 more eggs!");
      expect(tourLine("more", 1)).toBe("You've got 1 more egg!");
      expect(tourLine("door", 0)).toMatch(/3 eggs to earn/);
      expect(tourLine("door", 0)).toMatch(/trophies behind each door/);
      // The door arrow can be off camera from the nest, so the line says where to go.
      expect(tourLine("door", 0)).toMatch(/World 1 door/);
    });

    it("greets outside the walkthrough by what's waiting", () => {
      expect(keeperGreeting(3, true)).toMatch(/3 eggs/);
      expect(keeperGreeting(1, true)).toMatch(/1 egg\b/);
      expect(keeperGreeting(0, true)).toMatch(/Buddy Book/);
      expect(keeperGreeting(0, false)).toMatch(/eggs/);
    });

    it("explains the buddy perk with this baby's own numbers", () => {
      const common = BABIES.find((b) => b.species === "raptor" && b.rarity === "common");
      const rare = BABIES.find((b) => b.species === "woolly" && b.rarity === "rare");
      expect(common && rare).toBeTruthy();
      if (!common || !rare) return;
      const line = buddyStepLine(common);
      expect(line.startsWith(`${common.name} `)).toBe(true);
      expect(line).toMatch(/Every kind of baby has its own trick, and rarer babies do it better\.$/);
      expect(line).toMatch(/coins/);
      expect(buddyStepLine(rare)).toMatch(/2 hits/);
      expect(babyById(common.id)).toBe(common);
    });
  });
});

describe("the keeper's own bubble during the walkthrough", () => {
  it("only her pinned walkthrough line talks while the tour is on, even at the door step", () => {
    for (const step of ["nest", "more", "door"] as const) expect(keeperBubbleShows(step, true), step).toBe(false);
  });
  it("after the tour she greets Arni when he walks up", () => {
    expect(keeperBubbleShows(null, true)).toBe(true);
    expect(keeperBubbleShows(null, false)).toBe(false);
  });
  it("she wears her talking pose when Arni is near, and through the hatch steps", () => {
    expect(keeperTalks(null, true)).toBe(true);
    expect(keeperTalks(null, false)).toBe(false);
    expect(keeperTalks("nest", false)).toBe(true);
    expect(keeperTalks("more", false)).toBe(true);
    expect(keeperTalks("door", false)).toBe(false);
  });
});
