import { describe, it, expect } from "vitest";
import { BABIES, SPECIAL_BABIES, babyById, type SpecialBabyId } from "../../lib/arni/babies.js";
import { babyKey, babyScale, walkKeys } from "../../lib/arni/babyAssets.js";
import { bookPages, buddyPerk, canBeBuddy, compareToBuddy, currentBuddy, perkAbility, perkIcon, perkLadder, perksFor, setBuddy, speciesPerkName, startPerks } from "../../lib/arni/buddy.js";
import { accessorySpecies } from "../../lib/arni/buddyAccessories.js";
import { bookTabLabel } from "../../lib/arni/bookLayout.js";
import { FAMILY_ART, familyAssetList } from "../../lib/arni/familyArt.js";
import { hatchedBabies } from "../../lib/arni/nest.js";
import { perkAssetList } from "../../lib/arni/perkArt.js";
import { emptySave, type SaveData } from "../../lib/arni/save.js";

const fresh = (): SaveData => emptySave("w1-1");
const withGifts = (...gifts: SpecialBabyId[]): SaveData => ({ ...fresh(), gifts });

describe("the special-edition buddies", () => {
  it("aren't among the 90 babies, but can be looked up", () => {
    expect(BABIES).toHaveLength(90);
    expect(SPECIAL_BABIES.map((b) => b.name)).toEqual(["Madi", "Ella", "Makayla"]);
    for (const b of SPECIAL_BABIES) {
      expect(BABIES.some((o) => o.id === b.id)).toBe(false);
      expect(babyById(b.id)).toBe(b);
    }
  });

  it("have no power at all", () => {
    for (const b of SPECIAL_BABIES) {
      expect(buddyPerk(b)).toBeNull();
      expect(perksFor(b)).toEqual(startPerks(null));
      expect(perkLadder(b.species)).toEqual([]);
      expect(speciesPerkName(b.species)).toBe("Just for fun");
      expect(perkAbility(b)).toBe("comes along just for fun");
      expect(perkAssetList().map((a) => a.key)).toContain(perkIcon(b.species));
    }
  });

  it("the hatch card doesn't claim they have a power", () => {
    const pip = babyById("pip")!;
    expect(compareToBuddy(pip, SPECIAL_BABIES[0])).toBe("Madi, your buddy, is just for fun. Pip has Coin magnet!");
  });

  it("can be the buddy only once their code is redeemed", () => {
    expect(canBeBuddy(fresh(), "madi")).toBe(false);
    expect(setBuddy(fresh(), "madi").buddy).toBeNull();
    const s = withGifts("madi");
    expect(currentBuddy(setBuddy(s, "madi"))?.name).toBe("Madi");
    expect(canBeBuddy(s, "ella")).toBe(false);
  });

  it("wear the credits' pixel people, standing and walking, shown at buddy size", () => {
    const loaded = familyAssetList().map((a) => a.key as string);
    expect(babyKey("madi")).toBe(FAMILY_ART.madiStand);
    expect(babyKey("ella")).toBe(FAMILY_ART.ellaStand);
    expect(babyKey("makayla")).toBe(FAMILY_ART.makaylaStand);
    for (const b of SPECIAL_BABIES) {
      const walk = walkKeys(b.id);
      expect(walk).toHaveLength(2);
      for (const k of [babyKey(b.id), ...(walk ?? [])]) expect(loaded).toContain(k);
      // The person fills about 50 of the art's 73 rows (365 px): about a baby's 64 px.
      const tall = (50 / 73) * 365 * babyScale(b.id, 64);
      expect(tall).toBeGreaterThan(54);
      expect(tall).toBeLessThan(70);
    }
  });

  it("leaves the babies' own art and size alone", () => {
    expect(babyKey("pip")).toBe("baby-pip");
    expect(walkKeys("pip")).toBeNull();
    expect(babyScale("pip", 64)).toBeCloseTo(1 / 3);
  });

  it("keep their own look in goat mode, accessories too", () => {
    expect(accessorySpecies("friend", true)).toBe("friend");
    expect(accessorySpecies("raptor", true)).toBe("goat");
  });
});

describe("the Buddy Book's special page", () => {
  it("isn't there before a code is redeemed, and then shows only the ones you have", () => {
    expect(bookPages(fresh(), ["jungle"]).map((p) => p.area)).toEqual(["jungle"]);
    const pages = bookPages(withGifts("madi", "ella"), ["jungle"]);
    expect(pages.map((p) => p.area)).toEqual(["jungle", "special"]);
    expect(pages[1].slots.map((s) => [s.baby.name, s.hatched])).toEqual([["Madi", true], ["Ella", true]]);
    expect(bookTabLabel("special")).toBe("Special");
  });

  it("they don't count as rescued babies", () => {
    expect(hatchedBabies(withGifts("madi"))).toEqual([]);
  });
});
