import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { familyFiles } from "../../../scripts/arni/family-draw.js";
import { ASSETS } from "../../lib/arni/assets.js";
import { VIEW_WIDTH } from "../../lib/arni/constants.js";
import { decorShowcase, hubDecorations } from "../../lib/arni/decorations.js";
import { completeEnding, rescueRocco } from "../../lib/arni/ending.js";
import { FAMILY_ART, familyAssetList } from "../../lib/arni/familyArt.js";
import { FAMILY, FINALE, PHOTO_TILES, awardFamilyPhoto, finaleDone, finaleFrame, finalePose, tileAlpha } from "../../lib/arni/familyPhoto.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";
import { SAVE_KEY, emptySave, loadSave, storeSave, type StorageLike } from "../../lib/arni/save.js";
import { wishBook } from "../../lib/arni/wishBook.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const CX = VIEW_WIDTH / 2;
const fresh = () => emptySave("w1-1");
const store = () => {
  const data: Record<string, string> = {};
  const s: StorageLike & { data: Record<string, string> } = { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
  return s;
};

describe("the finale: the family, the hug, the gold frame", () => {
  const xs = (t: number) => FAMILY.map((m) => finalePose(m, t).x);
  const spread = (t: number) => Math.max(...xs(t)) - Math.min(...xs(t));

  it("all five are there, and they walk in from off screen", () => {
    expect(FAMILY.map((m) => m.who).sort()).toEqual(["dad", "ella", "madi", "makayla", "mom"]);
    for (const x of xs(0)) expect(x < 0 || x > VIEW_WIDTH).toBe(true);
  });

  it("they line up as in the photo: Dad, then Madi, Mom and Makayla in the middle, Ella on the right", () => {
    const at = (who: string) => finalePose(FAMILY.filter((m) => m.who === who)[0], FINALE.leanMs).x;
    expect(at("dad")).toBeLessThan(at("madi"));
    expect(at("madi")).toBeLessThan(at("mom"));
    expect(at("mom")).toBeLessThan(at("ella"));
    expect(Math.abs(at("makayla") - CX)).toBeLessThan(80);
  });

  it("then lean in for a hug in the middle of the screen", () => {
    expect(spread(FINALE.hugMs)).toBeLessThan(spread(FINALE.leanMs));
    const mid = xs(FINALE.hugMs).reduce((a, b) => a + b, 0) / FAMILY.length;
    expect(Math.abs(mid - CX)).toBeLessThan(40);
    for (const m of FAMILY) expect(finalePose(m, FINALE.hugMs).frame).toBe(`family-${m.who}-hug`);
  });

  it("the frame comes in from off screen after the hug and settles in the centre before the photo develops", () => {
    expect(finaleFrame(FINALE.frameMs).x).toBeGreaterThan(VIEW_WIDTH);
    expect(FINALE.frameMs).toBeGreaterThanOrEqual(FINALE.hugMs);
    expect(finaleFrame(FINALE.framedMs).x).toBe(CX);
    expect(FINALE.developMs).toBeGreaterThanOrEqual(FINALE.framedMs);
  });

  it("the pixels turn into the smooth photo square by square, from the middle out", () => {
    const n = PHOTO_TILES.cols * PHOTO_TILES.rows;
    const all = (t: number) => Array.from({ length: n }, (_, i) => tileAlpha(i, t));
    expect(all(FINALE.developMs).every((a) => a === 0)).toBe(true);
    expect(all(FINALE.developedMs).every((a) => a === 1)).toBe(true);
    const half = all((FINALE.developMs + FINALE.developedMs) / 2);
    const centre = Math.floor(PHOTO_TILES.rows / 2) * PHOTO_TILES.cols + Math.floor(PHOTO_TILES.cols / 2);
    expect(half[centre]).toBe(1);
    expect(half[0]).toBeLessThan(1);
  });

  it("holds on the finished photo, then ends", () => {
    expect(finaleDone(FINALE.developedMs + 2500)).toBe(false);
    expect(finaleDone(FINALE.doneMs)).toBe(true);
  });
});

describe("the family photo, a World Hub collectable", () => {
  it("isn't there to begin with, and the ending awards it", () => {
    expect(fresh().familyPhoto).toBe(false);
    expect(hubDecorations(fresh())).not.toContain("familyPhoto");
    expect(rescueRocco(fresh()).familyPhoto).toBe(false);
    expect(completeEnding(fresh()).familyPhoto).toBe(true);
    expect(hubDecorations(awardFamilyPhoto(fresh()))).toContain("familyPhoto");
  });

  it("awarding it twice changes nothing", () => {
    const once = awardFamilyPhoto(fresh());
    expect(awardFamilyPhoto(once)).toBe(once);
  });

  it("is saved, and only a real true counts", () => {
    const s = store();
    storeSave(s, awardFamilyPhoto(fresh()));
    expect(loadSave(s, LEVEL_IDS).familyPhoto).toBe(true);
    const raw = JSON.parse(s.data[SAVE_KEY]);
    s.data[SAVE_KEY] = JSON.stringify({ ...raw, familyPhoto: "yes" });
    expect(loadSave(s, LEVEL_IDS).familyPhoto).toBe(false);
  });

  it("is a surprise: no outline in the hub, and a Wish Book card that doesn't name it", () => {
    expect(decorShowcase(fresh(), false).filter((d) => d.id === "familyPhoto")[0].state).toBe("hidden");
    const card = wishBook(fresh(), false).flatMap((s) => [...s.entries]).filter((e) => e.id === "familyPhoto")[0];
    expect(card.state).toBe("secret");
    expect(card.hint).not.toMatch(/photo|family/i);
  });
});

describe("the family art", () => {
  it("Madi is as tall as Ella, give or take an inch, and looks it when they line up", () => {
    const art = familyFiles();
    const top = (who: "madi" | "ella") => Number(/<rect x="\d+" y="(\d+)"/.exec(art[`family/${who}-stand.svg`])?.[1]) * 5;
    expect(top("madi") - top("ella")).toBe(5);
    const headAt = (who: "madi" | "ella") => FAMILY.filter((m) => m.who === who)[0].y - 365 + top(who);
    expect(headAt("madi") - headAt("ella")).toBeGreaterThan(0);
    expect(headAt("madi") - headAt("ella")).toBeLessThanOrEqual(12);
  });

  it("every texture has its file and stays out of the live manifest", () => {
    const list = familyAssetList();
    expect(list.map((a) => a.key).sort()).toEqual(Object.values(FAMILY_ART).sort());
    for (const a of list) {
      expect(existsSync(join(assetDir, a.file)), a.file).toBe(true);
      expect(ASSETS[a.key as keyof typeof ASSETS]).toBeUndefined();
      expect(readFileSync(join(assetDir, a.file), "utf8"), a.file).toContain(`width="${a.width}" height="${a.height}"`);
    }
  });

  it("is well-formed, old-Safari safe and up to date (run: node scripts/arni/build-family.ts)", () => {
    for (const [rel, svg] of Object.entries(familyFiles())) {
      expect(xmlProblem(svg), rel).toBeNull();
      expect(safariProblems(svg), rel).toEqual([]);
      const p = join(assetDir, rel);
      expect(existsSync(p) ? readFileSync(p, "utf8") : "", `${rel} out of date`).toBe(svg);
    }
  });
});
