import { describe, it, expect } from "vitest";
import { GOAT_SKINS } from "../../lib/arni/goatArt.js";
import { BOSS_SPRITES, GOAT_EXCEPTIONS, MINION_SPRITES, isNonCreature, nonCreatureKeys } from "../../lib/arni/goatCoverage.js";
import { ASSETS } from "../../lib/arni/assets.js";
import { BABY_AREAS } from "../../lib/arni/babies.js";
import { babyAssetList } from "../../lib/arni/babyAssets.js";
import { accessoryAssetList } from "../../lib/arni/buddyAccessories.js";
import { cosmeticAssetList } from "../../lib/arni/cosmetics.js";
import { furnitureAssetList } from "../../lib/arni/hubFurniture.js";
import { treatAssetList } from "../../lib/arni/treats.js";
import { decorAssetList } from "../../lib/arni/decorations.js";
import { powerAssetList } from "../../lib/arni/powerups.js";
import { mechanismAssetList } from "../../lib/arni/mechanisms.js";
import { poundAssetList } from "../../lib/arni/poundArt.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { exitAssetList } from "../../lib/arni/exitArt.js";
import { peaksExtraAssetList } from "../../lib/arni/peaksExtraArt.js";
import { peaksTerrainAssetList } from "../../lib/arni/peaksTerrainArt.js";
import { keepAssetList } from "../../lib/arni/keepArt.js";
import { keepExtraAssetList } from "../../lib/arni/keepExtraArt.js";
import { babyArniAssetList } from "../../lib/arni/babyArni.js";
import { megaArniAssetList } from "../../lib/arni/megaArni.js";
import { lagoonAssetList } from "../../lib/arni/lagoonArt.js";
import { skyAssetList } from "../../lib/arni/skyArt.js";
import { oldPiecesAssetList } from "../../lib/arni/oldPiecesArt.js";
import { skyMinionAssetList } from "../../lib/arni/skyMinionArt.js";
import { plantainAssetList } from "../../lib/arni/plantainArt.js";
import { skyRexAssetList } from "../../lib/arni/skyRexArt.js";
import { deckAssetList } from "../../lib/arni/airshipDeckArt.js";
import { scatterAssetList } from "../../lib/arni/intro.js";
import { roccoAssetList } from "../../lib/arni/ending.js";
import { familyAssetList } from "../../lib/arni/familyArt.js";
import { nestKeeperAssetList } from "../../lib/arni/nestKeeper.js";
import { brentAssetList } from "../../lib/arni/brent.js";

/**
 * Every texture the game loads (the live manifest plus every preview asset
 * list BootScene loads): a new sprite shows up here without anyone listing it.
 */
const universe = new Set<string>([
  ...Object.keys(ASSETS),
  ...[
    babyAssetList(BABY_AREAS), cosmeticAssetList(), decorAssetList(), powerAssetList(), mechanismAssetList(), poundAssetList(),
    peaksAssetList(), exitAssetList(), peaksExtraAssetList(), peaksTerrainAssetList(), keepAssetList(), keepExtraAssetList(),
    babyArniAssetList(), megaArniAssetList(), lagoonAssetList(), skyAssetList(), skyMinionAssetList(), oldPiecesAssetList(), plantainAssetList(),
    skyRexAssetList(), deckAssetList(), scatterAssetList(), roccoAssetList(), familyAssetList(), nestKeeperAssetList(), brentAssetList(), accessoryAssetList(), furnitureAssetList(), treatAssetList(),
  ].flatMap((l) => l.map((a) => a.key)),
]);

const listed = new Set<string>([...Object.values(MINION_SPRITES).flat(), ...Object.values(BOSS_SPRITES).flat()]);

describe("goat mode covers every sprite", () => {
  it("every texture has a goat look, an exception with a reason, or is explicitly non-creature art", () => {
    const unclassified = [...universe].filter((k) => !GOAT_SKINS[k] && !(k in GOAT_EXCEPTIONS) && !isNonCreature(k));
    expect(unclassified).toEqual([]);
  });

  it("every minion and boss sprite is a real texture with a goat look or an exception", () => {
    for (const k of listed) {
      expect(universe.has(k), `${k} isn't loaded by anything`).toBe(true);
      expect(GOAT_SKINS[k] || k in GOAT_EXCEPTIONS, k).toBeTruthy();
    }
  });

  it("every exception has a reason, names a real texture and isn't also skinned (no stale entries)", () => {
    for (const [k, why] of Object.entries(GOAT_EXCEPTIONS)) {
      expect(why.length, k).toBeGreaterThan(10);
      expect(universe.has(k), `${k} isn't a loaded texture`).toBe(true);
      expect(GOAT_SKINS[k], `${k} has a goat now: drop its exception`).toBeUndefined();
    }
  });

  it("the explicit non-creature keys name real textures with no goat or exception (no stale entries)", () => {
    for (const k of nonCreatureKeys()) {
      expect(universe.has(k), `${k} isn't a loaded texture`).toBe(true);
      expect(GOAT_SKINS[k] || k in GOAT_EXCEPTIONS, `${k} has a goat or exception: drop it from the non-creature set`).toBeFalsy();
    }
  });

  it("only the Keep's already-goat art and its scream ring remain as exceptions", () => {
    expect(Object.keys(GOAT_EXCEPTIONS).length).toBe(15);
    for (const k of Object.keys(GOAT_EXCEPTIONS)) expect(k.startsWith("keep-"), k).toBe(true);
  });

  it("the projectiles, debris and effects all have goat looks (sizes are checked by goatArt.test.ts)", () => {
    for (const k of ["peaks-snowball", "peaks-icicle", "peaks-icicle-shard", "plantain-cannonball", "peaks-x-icebreath-puff", "peaks-avalanche-chunk-1", "peaks-avalanche-chunk-2", "peaks-avalanche-chunk-3", "peaks-avalanche-puff", "enemy-fire", "peel", "goo", "fireball"]) {
      expect(GOAT_SKINS[k], k).toBeDefined();
    }
  });
});
