import { describe, it, expect } from "vitest";
import {
  ENCORE_WORLD,
  KEEP_WORLD,
  LEVELS,
  WORLDS,
  eggsExpected,
  isSecretWorld,
  levelById,
  levelsInPlay,
  nextLevelId,
  worldLabel,
} from "../../lib/arni/level/levels/index.js";
import { doorState, findEncore, totalEggs } from "../../lib/arni/hub.js";
import { brentHubPrompt, meetBrent } from "../../lib/arni/brent.js";
import { emptySave, loadSave } from "../../lib/arni/save.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";
import { PINNED_RARE, WORLD_AREA } from "../../lib/arni/pinned.js";
import { AREA_EGG_COUNT, AREA_SPECIES, babiesIn, babyById } from "../../lib/arni/babies.js";
import { backdropFor, type Backdrop } from "../../lib/arni/backdrop.js";
import { themed } from "../../lib/arni/assets.js";
import { galleryTileKey } from "../../lib/arni/galleryArt.js";
import { worldLevelLabel } from "../../lib/arni/mapNodes.js";

const fresh = () => emptySave(LEVEL_IDS[0]);

describe("Starry Encore, the Van Gogh bonus world (4-B)", () => {
  it("is a secret world numbered 4-B", () => {
    const w = WORLDS.find((x) => x.id === ENCORE_WORLD);
    expect(ENCORE_WORLD).toBe("4b");
    expect(w).toMatchObject({ name: "Starry Encore", label: "4-B", secret: true });
    expect(isSecretWorld(ENCORE_WORLD)).toBe(true);
    expect(worldLabel(ENCORE_WORLD)).toBe("4-B");
  });

  it("has two levels: Sunflowers, then Starry Night", () => {
    const levels = LEVELS.filter((l) => l.world === ENCORE_WORLD);
    expect(levels.map((l) => [l.id, l.name, l.theme])).toEqual([
      ["w4b-1", "Sunflowers", "sunflowers"],
      ["w4b-2", "Starry Night", "starry"],
    ]);
    for (const l of levels) expect(eggsExpected(l), l.id).toBe(3);
  });

  it("labels its levels E-1 and E-2 on the map", () => {
    expect(worldLevelLabel(ENCORE_WORLD, 1)).toBe("E-1");
    expect(worldLevelLabel(KEEP_WORLD, 1)).toBe("K-1");
  });

  it("plays in order inside the world, and never walks in or out of it", () => {
    expect(nextLevelId("w4b-1")).toBe("w4b-2");
    expect(nextLevelId("w4b-2")).toBeNull();
    expect(nextLevelId("w3b-4")).toBeNull();
  });

  it("stays out of play until found, and doesn't need the Keep to be found", () => {
    const has = (keep: boolean, encore: boolean) => levelsInPlay(true, keep, encore).some((l) => l.world === ENCORE_WORLD);
    expect(has(false, false)).toBe(false);
    expect(has(true, false)).toBe(false);
    expect(has(false, true)).toBe(true);
    expect(levelsInPlay(true, false, true).some((l) => l.world === KEEP_WORLD)).toBe(false);
    expect(levelsInPlay(false, true, true).some((l) => l.world === ENCORE_WORLD)).toBe(false);
  });

  it("counts its eggs only once found", () => {
    expect(totalEggs(true, true) - totalEggs(true, false)).toBe(6);
    expect(totalEggs(false, true) - totalEggs(false, false)).toBe(6);
  });

  it("has no hub door: Brent is the way in", () => {
    expect(doorState(fresh(), ENCORE_WORLD)).toBe("hidden");
    expect(doorState(findEncore(fresh()), ENCORE_WORLD)).toBe("hidden");
  });

  it("finding it opens its first level, once", () => {
    const s = findEncore(fresh());
    expect(s.encoreFound).toBe(true);
    expect(s.unlocked).toContain("w4b-1");
    expect(s.unlocked).not.toContain("w4b-2");
    expect(findEncore(s)).toBe(s);
  });

  it("is saved as found, and an old save hasn't found it", () => {
    const old: Record<string, unknown> = { ...fresh() };
    delete old.encoreFound;
    const load = (raw: string) => loadSave({ getItem: () => raw, setItem: () => undefined }, LEVEL_IDS);
    expect(load(JSON.stringify(old)).encoreFound).toBe(false);
    expect(load(JSON.stringify(findEncore(fresh()))).encoreFound).toBe(true);
  });

  it("Brent asks if Arni is ready to rock, then back for an encore once it's found", () => {
    const met = meetBrent(fresh());
    expect(brentHubPrompt(met)).toBe("Okay, ready to rock?");
    expect(brentHubPrompt(findEncore(met))).toBe("Back for an encore?");
  });

  describe("its babies", () => {
    it("hatch from a painted gallery area: 4 commons, a rare and a super-rare", () => {
      expect(WORLD_AREA[ENCORE_WORLD]).toBe("gallery");
      expect(AREA_EGG_COUNT.gallery).toBe(6);
      const pool = babiesIn("gallery");
      expect(pool).toHaveLength(6);
      expect(pool.filter((b) => b.rarity === "common")).toHaveLength(4);
      expect(pool.filter((b) => b.rarity === "rare")).toHaveLength(1);
      expect(pool.filter((b) => b.rarity === "super")).toHaveLength(1);
      for (const b of pool) expect(b.species, b.id).toBe(AREA_SPECIES.gallery);
    });

    it("pin the rare to Sunflowers and the super-rare to Starry Night", () => {
      expect(babyById(PINNED_RARE["w4b-1"])?.rarity).toBe("rare");
      expect(babyById(PINNED_RARE["w4b-2"])?.rarity).toBe("super");
      expect(babyById(PINNED_RARE["w4b-1"])?.area).toBe("gallery");
      expect(babyById(PINNED_RARE["w4b-2"])?.area).toBe("gallery");
    });
  });

  describe("its painted look", () => {
    it("draws Sunflowers in the warm palette and Starry Night in the night one", () => {
      expect(themed("ground-top", "sunflowers")).toBe(galleryTileKey("sun", "ground-top"));
      expect(themed("branch-mid", "starry")).toBe(galleryTileKey("night", "branch-mid"));
      expect(themed("ground-crack", "starry")).toBe(galleryTileKey("night", "ground-fill"));
      expect(themed("platform", "sunflowers")).toBe(galleryTileKey("sun", "platform"));
    });

    it("has each level's painting behind it", () => {
      const keys = (b: Backdrop) => [b.sky, b.far];
      expect(keys(backdropFor("sunflowers"))).toEqual(["gallery-bg-sun-sky", "gallery-bg-sun-flowers"]);
      expect(keys(backdropFor("starry"))).toEqual(["gallery-bg-night-sky", "gallery-bg-night-village"]);
      expect(backdropFor("starry").farHeight).toBe(420);
    });

    it("levels look themselves up by id", () => {
      expect(levelById("w4b-2")?.world).toBe(ENCORE_WORLD);
    });
  });
});
