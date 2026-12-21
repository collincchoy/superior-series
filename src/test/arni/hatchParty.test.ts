import { describe, it, expect } from "vitest";
import { babiesIn, type Baby } from "../../lib/arni/babies.js";
import { endSlots } from "../../lib/arni/endHatch.js";
import { cardAbility, cardNote, cardStrength, eggsToHatch, hatchGroup, leaveParty, partyTimeline, partyTitle } from "../../lib/arni/hatchParty.js";
import { waitingEggs } from "../../lib/arni/nest.js";
import { emptySave, recordWin, type SaveData } from "../../lib/arni/save.js";

const won = (id: string, eggs: boolean, foes: boolean): SaveData =>
  recordWin(emptySave("w1-1"), id, { eggs: [true, true, true], coins: 0, trophies: { goal: true, eggs, coins: false, foes } }, null);
const run = { eggs: 3, eggsTotal: 3, foesLeft: 0 };
const keys = ["w1-1#goal", "w1-1#clutch", "w1-1#enemies"];
const jungle = (r: Baby["rarity"]) => babiesIn("jungle").filter((b) => b.rarity === r);

describe("leaving the end card hatches the level's waiting eggs together", () => {
  it("every egg still waiting on the card, in order", () => {
    const s = won("w1-1", true, true);
    expect(eggsToHatch(endSlots(s, "w1-1", run))).toEqual(keys);
    expect(eggsToHatch(endSlots({ ...s, hatched: { "w1-1#clutch": "ember" } }, "w1-1", run))).toEqual(["w1-1#goal", "w1-1#enemies"]);
  });

  it("nothing waiting: nothing to show", () => {
    const s = hatchGroup(won("w1-1", true, true), keys, () => 0.4).save;
    expect(eggsToHatch(endSlots(s, "w1-1", run))).toEqual([]);
  });

  it("hatches each into a different baby, all in one save", () => {
    const out = hatchGroup(won("w1-1", true, true), keys, () => 0.4);
    expect(out.babies).toHaveLength(3);
    expect(new Set(out.babies.map((b) => b.id)).size).toBe(3);
    expect(waitingEggs(out.save)).toEqual([]);
  });

  it("passes over an egg that can't hatch, and picks no buddy by itself", () => {
    const out = hatchGroup(won("w1-1", false, false), keys, () => 0.4);
    expect(out.babies).toHaveLength(1);
    expect(out.save.buddy).toBeNull();
  });
});

describe("the group hatch is quick", () => {
  it("one plain egg is under 2 seconds; three with a rare are under 4", () => {
    expect(partyTimeline(["common"]).cardsMs).toBeLessThan(2000);
    expect(partyTimeline(["common", "common", "rare"]).cardsMs).toBeLessThan(4000);
    expect(partyTimeline(["common", "common", "super"]).cardsMs).toBeLessThan(4000);
  });

  it("they pop one after another, and only a rare or super glints first", () => {
    const t = partyTimeline(["common", "common", "rare"]);
    expect(t.eggs[0].popMs).toBeLessThan(t.eggs[1].crackMs);
    expect(t.eggs[1].popMs).toBeLessThan(t.eggs[2].glintMs!);
    expect(t.eggs[2].glintMs!).toBeLessThan(t.eggs[2].crackMs);
    expect(t.eggs[0].glintMs).toBeNull();
    expect(t.cardsMs).toBeGreaterThan(t.eggs[2].popMs);
  });
});

describe("the buddy choice", () => {
  const [a, b] = jungle("common");
  const rare = jungle("rare")[0];
  const s: SaveData = { ...won("w1-1", true, true), hatched: { "w1-1#goal": a.id, "w1-1#clutch": b.id } };

  it("keeping leaves the buddy alone", () => {
    const kept = { ...s, buddy: a.id };
    expect(leaveParty(kept, [b])).toBe(kept);
  });

  it("leaving with no buddy at all takes the first of the new babies", () => {
    expect(leaveParty(s, [b]).buddy).toBe(b.id);
  });

  it("a card says when the baby beats your buddy at its own power, and nothing else", () => {
    expect(cardNote(rare, a)).toBe(`Stronger than ${a.name}!`);
    expect(cardNote(b, a)).toBeNull();
    expect(cardNote(rare, null)).toBeNull();
    expect(cardNote(babiesIn("peaks")[0], a)).toBeNull();
  });

  it("its strength tells a rare from a common of the same kind", () => {
    expect(cardStrength(a)).toBe("3 tiles");
    expect(cardStrength(rare)).toBe("5 tiles");
    expect(cardStrength(jungle("super")[0])).toBe("7 tiles + amber");
  });

  it("a rarer goat kid is more sure-footed, and its card says so", () => {
    const goats = babiesIn("goat");
    const plain = goats.filter((g) => g.rarity === "common")[0];
    const special = goats.filter((g) => g.rarity !== "common")[0];
    expect(cardStrength(plain)).toBe("No knockback\nHalf wind push");
    expect(cardStrength(special)).toBe("No knockback\nQuarter wind push");
    expect(cardStrength(babiesIn("goat").filter((g) => g.rarity === "super")[0])).toBe("No knockback\nNo wind push");
    expect(cardNote(special, plain)).toBe(`Stronger than ${plain.name}!`);
  });

  it("its power is a short sentence", () => {
    expect(cardAbility(a)).toMatch(/^[A-Z].*\.$/);
  });

  it("the title counts them", () => {
    expect(partyTitle(1)).toBe("A new baby!");
    expect(partyTitle(3)).toBe("3 new babies!");
  });
});
