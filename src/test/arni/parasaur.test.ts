import { describe, expect, it } from "vitest";
import { AREA_SPECIES, BABIES, BABY_AREAS, babiesIn, type Rarity } from "../../lib/arni/babies.js";
import { PERK_TABLE, encoreHit, perkAbility, perkAtCheckpoint, perkLadder, perksFor, speciesPerkName, startPerks } from "../../lib/arni/buddy.js";
import { damage, initialHealth, type Health } from "../../lib/arni/health.js";
import { worldEntered } from "../../lib/arni/hub.js";
import { emptySave } from "../../lib/arni/save.js";
import { TUNING } from "../../lib/arni/tuning.js";

const lastHeart = (): Health => ({ ...initialHealth(), hearts: 1 });
const baby = (r: Rarity) => babiesIn("gallery").filter((b) => b.rarity === r)[0];

describe("Starry Encore's babies are their own kind", () => {
  it("every world has its own species, shared with no other world", () => {
    const kinds = BABY_AREAS.map((a) => AREA_SPECIES[a]);
    expect(new Set(kinds).size).toBe(BABY_AREAS.length);
    expect(AREA_SPECIES.gallery).toBe("parasaur");
  });

  it("keeps the ids saves already hold, so hatched ones just change kind", () => {
    expect(babiesIn("gallery").map((b) => b.id)).toEqual(["daub", "swirl", "ochre", "sunpetal", "impasto", "starling"]);
    for (const b of babiesIn("gallery")) expect(`${b.look} ${b.quirk}`, b.id).not.toMatch(/\bwings?\b|pterodactyl/i);
  });

  it("each has its own crest", () => {
    const crests = babiesIn("gallery").map((b) => b.art.feature);
    expect(new Set(crests).size).toBe(crests.length);
  });

  it("has a perk no other species has", () => {
    expect(speciesPerkName("parasaur")).toBe("Encore");
    for (const b of BABIES) if (b.species !== "parasaur") expect(perksFor(b).perk).not.toBe("encore");
  });
});

describe("Encore: the hit that takes the last heart gets Arni back up on the spot", () => {
  it("comes back with 1 / 2 / 1 hearts and the usual flash, once", () => {
    for (const r of ["common", "rare", "super"] as const) {
      const hit = encoreHit(perksFor(baby(r)), damage(lastHeart()));
      expect(hit.saved, r).toBe(true);
      expect(hit.result, r).toBe("hurt");
      expect(hit.health.hearts, r).toBe(PERK_TABLE[r].encoreHearts);
      expect(hit.health.invulnMs, r).toBe(TUNING.invulnMs);
      const again = encoreHit(hit.state, damage(lastHeart()));
      expect(again.saved, r).toBe(false);
      expect(again.result, r).toBe("dead");
      expect(again.health.hearts, r).toBe(0);
    }
    expect(PERK_TABLE.common.encoreHearts).toBe(1);
    expect(PERK_TABLE.rare.encoreHearts).toBe(2);
    expect(PERK_TABLE.super.encoreHearts).toBe(1);
  });

  it("isn't spent on a hit with hearts to spare, or one that is ignored", () => {
    const st = perksFor(baby("common"));
    const hurt = encoreHit(st, damage(initialHealth()));
    expect(hurt).toMatchObject({ state: st, result: "hurt", saved: false });
    const flash = encoreHit(st, damage({ ...lastHeart(), invulnMs: 500 }));
    expect(flash).toMatchObject({ state: st, result: "ignored", saved: false });
  });

  it("does nothing for any other buddy, or none", () => {
    for (const p of ["magnet", "radar", "fluff", "tough", "catch", "sureFooted", "roar", null] as const) {
      expect(encoreHit(startPerks(p, "super"), damage(lastHeart()))).toMatchObject({ result: "dead", saved: false });
    }
  });

  it("only a super-rare one gets it back at a checkpoint", () => {
    for (const r of ["common", "rare", "super"] as const) {
      const used = { ...perksFor(baby(r)), encoreLeft: 0 };
      expect(perkAtCheckpoint(used, initialHealth()).state.encoreLeft, r).toBe(r === "super" ? 1 : 0);
    }
    const full = perksFor(baby("super"));
    expect(perkAtCheckpoint(full, initialHealth()).state).toBe(full);
  });

  it("says so in the book", () => {
    expect(perkAbility(baby("common"))).toMatch(/1 heart, once per level/);
    expect(perkAbility(baby("rare"))).toMatch(/2 hearts, once per level/);
    expect(perkAbility(baby("super"))).toMatch(/1 heart.*checkpoint/);
    expect(perkLadder("parasaur").map((x) => x.text)).toEqual(["Back up, 1 heart", "Back up, 2 hearts", "1 heart, and again\nevery checkpoint"]);
  });
});

describe("the Buddy Book has a page for every world you can get into", () => {
  const s = emptySave("w1-1");

  it("Starry Encore has no door, so its page comes with saying yes to Brent", () => {
    expect(worldEntered(s, "4b")).toBe(false);
    expect(worldEntered({ ...s, encoreFound: true }, "4b")).toBe(true);
  });

  it("every other world's page comes with its door", () => {
    expect(worldEntered(s, "1")).toBe(true);
    expect(worldEntered(s, "2")).toBe(false);
    expect(worldEntered(s, "3b")).toBe(false);
    expect(worldEntered({ ...s, goatKeepFound: true }, "3b")).toBe(true);
  });
});
