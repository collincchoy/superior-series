import { describe, expect, it } from "vitest";
import type { Theme } from "../../lib/arni/assets";
import { LEVELS } from "../../lib/arni/level/levels/index";
import { levelListFor } from "../../lib/arni/hub";
import { nodeColour, worldLevelLabel } from "../../lib/arni/mapNodes";

describe("map node colour", () => {
  const themes: Theme[] = ["volcano", "factory", "peaks", "keep", "lagoon", "ship", "sky", "airship"];
  it("has its own colour for every theme, ship included", () => {
    const seen = new Set<number>();
    for (const t of themes) seen.add(nodeColour(t));
    expect(seen.size).toBe(themes.length);
  });
  it("keeps the colours the old map used", () => {
    expect(nodeColour("factory")).toBe(0x3f7fa6);
    expect(nodeColour("volcano")).toBe(0xd06a3c);
    expect(nodeColour("lagoon")).toBe(0x2fa6c6);
  });
  it("every level in the game gets a colour", () => {
    for (const l of LEVELS) expect(nodeColour(l.theme)).toBeGreaterThan(0);
  });
});

describe("worldLevelLabel", () => {
  it("numbers levels by world", () => {
    expect(worldLevelLabel("3", 1)).toBe("3-1");
    expect(worldLevelLabel("4", 5)).toBe("4-5");
    expect(worldLevelLabel("5", 2)).toBe("5-2");
    expect(worldLevelLabel("1", 3)).toBe("1-3");
  });
  it("calls Goat Keep's levels K-1 …", () => {
    expect(worldLevelLabel("3b", 1)).toBe("K-1");
    expect(worldLevelLabel("3b", 4)).toBe("K-4");
  });
  it("labels every level list slot", () => {
    for (const w of ["1", "2", "3", "3b", "4", "5"] as const) {
      const list = levelListFor(w);
      list.forEach((_, slot) => expect(worldLevelLabel(w, slot + 1)).toMatch(/^[1-5K]-\d$/));
    }
  });
});
