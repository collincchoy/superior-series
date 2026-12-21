import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { introCards, scatterAssetList, SCATTER_SPECIES } from "../../lib/arni/intro.js";
import { ACCOLADES } from "../../lib/arni/accolades.js";
import { markV1Beaten } from "../../lib/arni/hub.js";
import { emptySave } from "../../lib/arni/save.js";
import { ASSETS } from "../../lib/arni/assets.js";

describe("the move-in intro", () => {
  const cards = introCards(markV1Beaten(emptySave("w1-1")));

  it("is the 4 story cards", () => {
    expect(cards.length).toBe(4);
    expect(cards.map((c) => c.title)).toEqual(["Rex escaped!", "…and all the eggs!", "Eggs everywhere!", "Bring them home!"]);
  });

  it("keeps every card to a short line of text", () => {
    for (const c of cards) {
      expect(c.title.length).toBeGreaterThan(0);
      expect(c.text.length).toBeLessThanOrEqual(90); // one or two lines, big type
    }
  });

  it("only uses art that exists", () => {
    for (const c of cards) for (const p of c.props) expect(ASSETS[p.key], p.key).toBeDefined();
  });

  it("no longer says how many eggs Arni held onto (the keeper does that in the hub)", () => {
    for (const c of cards) expect(c.title + c.text).not.toMatch(/held onto/i);
  });

  it("card 3 scatters five silhouettes and a mystery, and says they're not all dinos", () => {
    const c = cards[2];
    expect(c.silhouettes?.map((s) => s.species)).toEqual(["raptor", "bolt", "woolly", "plesio", "ptero"]);
    expect(SCATTER_SPECIES).toEqual(["raptor", "bolt", "woolly", "plesio", "ptero"]);
    expect(c.mystery).toBeDefined();
    expect(c.text).toMatch(/not all dinos/);
    for (const o of cards) if (o !== c) expect(o.silhouettes).toBeUndefined();
  });

  it("card 4 lights up the 3 trophy medals, one at a time, in a few words", () => {
    const c = cards[3];
    expect(c.slots).toEqual(ACCOLADES);
    expect(c.text).toBe("Earn 3 eggs in every level!");
    for (const o of cards) if (o !== c) expect(o.slots).toBeUndefined();
  });

  it("the first two cards are as before", () => {
    expect(cards[0].text).toMatch(/banana factory/);
    expect(cards[1].text).toMatch(/every egg|nest/i);
  });

  it("never says \"clutch\" (not a word players use)", () => {
    for (const c of cards) expect(`${c.title} ${c.text}`).not.toMatch(/clutch/i);
  });

  it("loads every scattered silhouette, with a file on disk", () => {
    const list = scatterAssetList();
    expect(list.map((a) => a.key)).toEqual(SCATTER_SPECIES.map((sp) => `silhouette-${sp}`));
    for (const a of list) expect(existsSync(join(__dirname, "../../../public/arni/assets", a.file)), a.file).toBe(true);
  });
});
