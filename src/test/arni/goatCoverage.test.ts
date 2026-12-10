import { describe, it, expect } from "vitest";
import { GOAT_SKINS, goatAssetList } from "../../lib/arni/goatArt.js";
import { BOSS_SPRITES, GOAT_EXCEPTIONS, MINION_SPRITES, PROJECTILE_SPRITES } from "../../lib/arni/goatCoverage.js";
import { PEAKS_ART } from "../../lib/arni/peaksArt.js";
import { PEAKS_EXTRA_ART } from "../../lib/arni/peaksExtraArt.js";
import { PLANTAIN_ART } from "../../lib/arni/plantainArt.js";

const all = new Set<string>([
  ...Object.values(MINION_SPRITES).flat(),
  ...Object.values(BOSS_SPRITES).flat(),
  ...PROJECTILE_SPRITES,
]);

describe("goat mode covers every minion, boss and projectile sprite", () => {
  it("each has a goat look or an explicit exception", () => {
    const missing = [...all].filter((k) => !GOAT_SKINS[k] && !(k in GOAT_EXCEPTIONS));
    expect(missing).toEqual([]);
  });

  it("every exception has a reason, names a real sprite and isn't also skinned (no stale entries)", () => {
    for (const [k, why] of Object.entries(GOAT_EXCEPTIONS)) {
      expect(why.length, k).toBeGreaterThan(10);
      expect(all.has(k), `${k} isn't a minion, boss or projectile sprite`).toBe(true);
      expect(GOAT_SKINS[k], `${k} has a goat now: drop its exception`).toBeUndefined();
    }
  });

  it("the exceptions are only goats already, scream rings and a few small effects", () => {
    expect(Object.keys(GOAT_EXCEPTIONS).length).toBeLessThanOrEqual(19);
  });

  it("the four projectiles the plan names have goat looks of the same size", () => {
    const sizes = new Map(goatAssetList().map((a) => [a.key, [a.width, a.height]]));
    const want: Array<[string, number, number]> = [
      [PEAKS_ART.snowball, 32, 32],
      [PEAKS_ART.icicle, 64, 64],
      [PEAKS_ART.icicleShard, 24, 24],
      [PLANTAIN_ART.cannonball, 32, 32],
      [PEAKS_EXTRA_ART.icebreathPuff, 56, 36],
    ];
    for (const [k, w, h] of want) {
      expect(GOAT_SKINS[k], k).toBeDefined();
      expect(sizes.get(GOAT_SKINS[k]), k).toEqual([w, h]);
    }
  });
});
