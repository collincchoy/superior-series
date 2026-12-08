import { describe, it, expect } from "vitest";
import { ASSETS } from "../../lib/arni/assets.js";
import { goatified } from "../../lib/arni/assets.js";
import { emptySave, recordWin } from "../../lib/arni/save.js";
import { tourStep } from "../../lib/arni/tour.js";
import { hatchNext } from "../../lib/arni/nest.js";

/** A cheap digest of a string, to pin a long list without pasting it. */
function digest(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

describe("preview off is unchanged by the nest keeper and the new intro", () => {
  it("the live ASSETS manifest holds no keeper art", () => {
    const keys = Object.keys(ASSETS).sort();
    expect(keys.length).toBe(GOLDEN_ASSET_COUNT);
    expect(digest(keys.join("|"))).toBe(GOLDEN_ASSET_DIGEST);
    expect(keys.some((k) => k.startsWith("keeper"))).toBe(false);
  });

  it("goat skins are unchanged for the live keys", () => {
    for (const k of ["arni-idle", "rex", "hub-nest", "egg"]) expect(goatified(k, false)).toBe(k);
  });

  it("a live (not moved in) save has no tour, with or without wins", () => {
    const all = { eggs: [true, true, true], coins: 0, trophies: { goal: true, eggs: true, coins: false, foes: false } };
    expect(tourStep(emptySave("w1-1"))).toBeNull();
    expect(tourStep(recordWin(emptySave("w1-1"), "w1-1", all, "w1-2"))).toBeNull();
    expect(hatchNext(emptySave("w1-1"), 0.5)).toBeNull();
  });
});

const GOLDEN_ASSET_COUNT = 78;
const GOLDEN_ASSET_DIGEST = -2024647434;
