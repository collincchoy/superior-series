import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { BABIES, GOLDEN_BABY, ROCCO_BEAM } from "../../lib/arni/babies.js";
import { FINAL_BOSS } from "../../lib/arni/bossDef.js";
import { canBeBuddy, currentBuddy, perksFor, bookPages } from "../../lib/arni/buddy.js";
import {
  GOLDEN_HATCH,
  completeEnding,
  endingAutoAdvanceMs,
  endingCards,
  endingOwed,
  endingPlays,
  endingTap,
  canFastForward,
  endingHint,
  partyBabies,
  rescueRocco,
  roccoAssetList,
} from "../../lib/arni/ending.js";
import { ASSETS } from "../../lib/arni/assets.js";
import { emptySave, loadSave, storeSave, SAVE_KEY, hasRocco, type SaveData, type StorageLike } from "../../lib/arni/save.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";

const fresh = (): SaveData => emptySave("w1-1");
const assets = join(__dirname, "../../../public/arni/assets");

function memory(): StorageLike & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => void (data[k] = v) };
}

describe("when the ending plays (a pure function of the level def and the save)", () => {
  const skyRexLevel = { goal: "boss" as const, boss: FINAL_BOSS };

  it("beating the final boss in a real level plays it, first time", () => {
    expect(endingPlays(skyRexLevel, fresh(), true)).toEqual({ first: true });
  });

  it("is not the first time once the ending has been seen (hardUnlocked)", () => {
    expect(endingPlays(skyRexLevel, { ...fresh(), hardUnlocked: true }, true)).toEqual({ first: false });
  });

  it("never for any other boss, a nest level, a dev sandbox, or with the preview off", () => {
    for (const boss of ["rex", "bananaSplit", "goatKing", "plantain"] as const) expect(endingPlays({ goal: "boss", boss }, fresh(), true), boss).toBeNull();
    expect(endingPlays({ goal: "nest" }, fresh(), true)).toBeNull();
    expect(endingPlays(undefined, fresh(), true)).toBeNull();
    expect(endingPlays(skyRexLevel, fresh(), false)).toBeNull();
  });

  it("v1's Rex levels (no boss named, or Rex) never play it", () => {
    expect(endingPlays({ goal: "boss" }, fresh(), true)).toBeNull();
  });
});

describe("an ending still owed (the app was closed before the hatch)", () => {
  // A stand-in for w5-5 (it lands in PR F): found through FINAL_BOSS, never by id.
  const levels = [
    { id: "w1-5", goal: "boss" as const, boss: "rex" as const },
    { id: "wx-9", goal: "boss" as const, boss: FINAL_BOSS },
  ];
  const beaten = (id: string): SaveData => ({ ...fresh(), levels: { [id]: { eggs: [], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } } } });

  it("is owed when the final boss's level is beaten and the ending never saved", () => {
    expect(endingOwed(beaten("wx-9"), true, levels)).toBe(true);
  });

  it("not before the final boss is beaten (another boss doesn't count), nor once the ending has played", () => {
    expect(endingOwed(fresh(), true, levels)).toBe(false);
    expect(endingOwed(beaten("w1-5"), true, levels)).toBe(false);
    expect(endingOwed({ ...beaten("wx-9"), hardUnlocked: true }, true, levels)).toBe(false);
    // Rocco home but the credits unfinished: still owed.
    expect(endingOwed({ ...beaten("wx-9"), roccoHome: true }, true, levels)).toBe(true);
  });

  it("never with the preview off, or with no final-boss level in the game yet", () => {
    expect(endingOwed(beaten("wx-9"), false, levels)).toBe(false);
    expect(endingOwed(beaten("wx-9"), true, [levels[0]])).toBe(false);
  });

  it("plays as a first viewing, because Rocco is not saved yet", () => {
    expect(endingPlays(levels[1], beaten("wx-9"), true)).toEqual({ first: true });
  });
});

describe("the save: hardUnlocked and Rocco", () => {
  it("starts false, and survives a save and load", () => {
    expect(fresh().hardUnlocked).toBe(false);
    const store = memory();
    storeSave(store, { ...fresh(), hardUnlocked: true });
    expect(loadSave(store, LEVEL_IDS).hardUnlocked).toBe(true);
  });

  it("the sanitizer only accepts a real true, and fills it in for older saves", () => {
    const store = memory();
    const raw = JSON.parse(JSON.stringify(fresh())) as Record<string, unknown>;
    delete raw.hardUnlocked;
    store.data[SAVE_KEY] = JSON.stringify(raw);
    expect(loadSave(store, LEVEL_IDS).hardUnlocked).toBe(false);
    for (const bad of ["true", 1, "yes", {}, null]) {
      store.data[SAVE_KEY] = JSON.stringify({ ...raw, hardUnlocked: bad });
      expect(loadSave(store, LEVEL_IDS).hardUnlocked, String(bad)).toBe(false);
    }
  });

  it("Rocco is yours once the ending has played, and only then (he is never in a level egg)", () => {
    expect(hasRocco(fresh())).toBe(false);
    expect(hasRocco({ ...fresh(), hardUnlocked: true })).toBe(true);
    expect(canBeBuddy(fresh(), "rocco")).toBe(false);
    expect(canBeBuddy({ ...fresh(), hardUnlocked: true }, "rocco")).toBe(true);
  });

  it("a save with Rocco as the buddy keeps him on load, and without the ending he is dropped", () => {
    const store = memory();
    storeSave(store, { ...fresh(), hardUnlocked: true, buddy: "rocco" });
    expect(loadSave(store, LEVEL_IDS).buddy).toBe("rocco");
    storeSave(store, { ...fresh(), hardUnlocked: false, buddy: "rocco" });
    expect(loadSave(store, LEVEL_IDS).buddy).toBeNull();
  });

  it("Rocco as buddy gives the roar perk", () => {
    const s = { ...fresh(), hardUnlocked: true, buddy: "rocco" };
    expect(currentBuddy(s)).toBe(GOLDEN_BABY);
    expect(perksFor(currentBuddy(s)).perk).toBe("roar");
  });

  it("the Buddy Book gets a Rocco page once he is home", () => {
    expect(bookPages(fresh(), ["jungle"]).map((p) => p.label)).toEqual(["Volcanic Jungle"]);
    const pages = bookPages({ ...fresh(), hardUnlocked: true }, ["jungle"]);
    expect(pages).toHaveLength(2);
    expect(pages[1].slots).toEqual([{ baby: GOLDEN_BABY, hatched: true }]);
  });
});

describe("completeEnding (saved when the Golden Egg hatches)", () => {
  it("the first time: hardUnlocked, and Rocco becomes the buddy", () => {
    const s = completeEnding({ ...fresh(), buddy: null });
    expect(s.hardUnlocked).toBe(true);
    expect(s.buddy).toBe("rocco");
  });

  it("takes Rocco over from whoever was the buddy on the first viewing", () => {
    const withBuddy: SaveData = { ...fresh(), hatched: { "w1-1#goal": BABIES[0].id }, buddy: BABIES[0].id };
    expect(completeEnding(withBuddy).buddy).toBe("rocco");
  });

  it("a later viewing leaves the buddy alone (a kid who switched back keeps their pick)", () => {
    const again = completeEnding({ ...fresh(), hardUnlocked: true, buddy: null });
    expect(again.hardUnlocked).toBe(true);
    expect(again.buddy).toBeNull();
  });

  it("changes nothing else", () => {
    const before = { ...fresh(), wallet: 12, movedIn: true };
    const after = completeEnding(before);
    expect({ ...after, hardUnlocked: false, familyPhoto: false, roccoHome: false, buddy: null }).toEqual({ ...before, hardUnlocked: false, familyPhoto: false, roccoHome: false, buddy: null });
  });
});

describe("an interrupted ending (Rocco saved at the pop, the ending seen only when the credits finish)", () => {
  const skyRexLevel = { goal: "boss" as const, boss: FINAL_BOSS };
  const levels = [{ id: "w1-1", goal: "boss" as const, boss: FINAL_BOSS }];
  const beaten = (): SaveData => ({ ...fresh(), levels: { "w1-1": { eggs: [], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } } } });

  it("the pop keeps Rocco (home, and the buddy) but does not count the ending as seen", () => {
    const s = rescueRocco(beaten());
    expect(s.roccoHome).toBe(true);
    expect(s.buddy).toBe("rocco");
    expect(s.hardUnlocked).toBe(false);
    expect(hasRocco(s)).toBe(true);
    expect(canBeBuddy(s, "rocco")).toBe(true);
  });

  it("closing the app after the pop: Rocco is kept, the ending is owed, and it replays as an unskippable first viewing", () => {
    const store = memory();
    storeSave(store, rescueRocco(beaten()));
    const back = loadSave(store, LEVEL_IDS);
    expect(back.buddy).toBe("rocco");
    expect(hasRocco(back)).toBe(true);
    expect(endingOwed(back, true, levels)).toBe(true);
    expect(endingPlays(skyRexLevel, back, true)).toEqual({ first: true });
  });

  it("a replay's pop leaves a buddy the kid has since changed alone", () => {
    const s = rescueRocco({ ...rescueRocco(beaten()), buddy: null });
    expect(s.buddy).toBeNull();
  });

  it("finishing the credits: seen, no longer owed, later viewings skippable", () => {
    const done = completeEnding(rescueRocco(beaten()));
    expect(done.hardUnlocked).toBe(true);
    expect(endingOwed(done, true, levels)).toBe(false);
    expect(endingPlays(skyRexLevel, done, true)).toEqual({ first: false });
  });
});

describe("the save: roccoHome", () => {
  it("round-trips, only a real true counts, and an old save with hardUnlocked has Rocco home", () => {
    const store = memory();
    storeSave(store, { ...fresh(), roccoHome: true, buddy: "rocco" });
    const back = loadSave(store, LEVEL_IDS);
    expect(back.roccoHome).toBe(true);
    expect(back.hardUnlocked).toBe(false);
    expect(back.buddy).toBe("rocco");
    const raw = JSON.parse(JSON.stringify(fresh())) as Record<string, unknown>;
    delete raw.roccoHome;
    store.data[SAVE_KEY] = JSON.stringify(raw);
    expect(loadSave(store, LEVEL_IDS).roccoHome).toBe(false);
    for (const bad of ["true", 1, {}, null]) {
      store.data[SAVE_KEY] = JSON.stringify({ ...raw, roccoHome: bad });
      expect(loadSave(store, LEVEL_IDS).roccoHome, String(bad)).toBe(false);
    }
    store.data[SAVE_KEY] = JSON.stringify({ ...raw, hardUnlocked: true, buddy: "rocco" });
    const old = loadSave(store, LEVEL_IDS);
    expect(old.roccoHome).toBe(true);
    expect(old.buddy).toBe("rocco");
  });

  it("the Buddy Book page and the buddy pick come with Rocco being home", () => {
    const home = { ...fresh(), roccoHome: true };
    expect(bookPages(home, ["jungle"])).toHaveLength(2);
    expect(canBeBuddy(home, "rocco")).toBe(true);
  });
});

describe("the party card's words", () => {
  const party = (cards: ReturnType<typeof endingCards>) => cards[2];
  it("says every baby came out when some have hatched, and shows them", () => {
    const c = party(endingCards(["a", "b"]));
    expect(c.text).toBe("Every baby came out to celebrate.");
    expect(c.props).toHaveLength(4);
  });

  it("uses other words when no baby has hatched, with just Arni and Rocco", () => {
    const c = party(endingCards([]));
    expect(c.text).toBe("Everyone came out to celebrate!");
    expect(c.props).toHaveLength(2);
  });
});

describe("the Golden Egg hatch and what can be skipped", () => {
  it("is a scripted timeline in order, with the pop after the cracks and the card after the pop", () => {
    const t = GOLDEN_HATCH;
    expect(t.wobbleMs.length).toBeGreaterThanOrEqual(3);
    expect([...t.wobbleMs]).toEqual([...t.wobbleMs].sort((a, b) => a - b));
    expect(t.crackMs[0]).toBeGreaterThan(t.wobbleMs[t.wobbleMs.length - 1]);
    expect(t.crackMs[1]).toBeGreaterThan(t.crackMs[0]);
    expect(t.flashMs).toBeGreaterThan(t.crackMs[1]);
    expect(t.popMs).toBeGreaterThan(t.flashMs);
    expect(t.cardMs).toBeGreaterThan(t.popMs);
    expect(t.chirpMs).toBeGreaterThan(t.popMs);
    expect(t.doneMs).toBeGreaterThanOrEqual(t.chirpMs);
  });

  it("a tap in the hatch skips only to its end, with Rocco there; the next tap moves on", () => {
    expect(endingTap("hatch", false)).toBe("skipHatch");
    expect(endingTap("hatch", true)).toBe("next");
  });

  it("after that a tap never skips: it turns the cards, and does nothing in the credits or the photo", () => {
    expect(endingTap("cards", true)).toBe("next");
    expect(endingTap("credits", true)).toBe("none");
    expect(endingTap("finale", true)).toBe("none");
  });

  it("tells the player what a press does: the cards are only tapped, the credits only held", () => {
    expect(endingHint("hatch", false)).toMatch(/^tap to skip/i);
    expect(endingHint("hatch", true)).toMatch(/^tap to continue/i);
    expect(endingHint("cards", true)).toMatch(/^tap to continue/i);
    for (const stage of ["credits", "finale"] as const) expect(endingHint(stage, true), stage).toBe("Hold to ▶▶");
  });

  it("only the credits and the family photo can be fast-forwarded", () => {
    expect((["hatch", "cards", "credits", "finale"] as const).filter(canFastForward)).toEqual(["credits", "finale"]);
  });

  it("a later viewing plays itself from the hatch to the cards on a timer; the first waits for taps", () => {
    expect(endingAutoAdvanceMs(true, "hatch")).toBeNull();
    expect(endingAutoAdvanceMs(true, "cards")).toBeNull();
    expect(endingAutoAdvanceMs(false, "hatch")).toBeGreaterThan(0);
    expect(endingAutoAdvanceMs(false, "cards")).toBeGreaterThan(1000);
    // The credits scroll on their own either way.
    expect(endingAutoAdvanceMs(false, "credits")).toBeNull();
    expect(endingAutoAdvanceMs(true, "credits")).toBeNull();
  });

  it("uses a golden egg shell and Rocco's art, all of which exist", () => {
    const list = roccoAssetList();
    const keys = list.map((a) => a.key);
    expect(keys).toContain("baby-rocco");
    expect(keys).toContain("shell-egg-golden");
    expect(keys).toContain("shell-egg-golden-top");
    expect(keys).toContain("shell-egg-golden-bottom");
    for (let i = 1; i <= ROCCO_BEAM.lights.length; i++) expect(keys).toContain(`rocco-lights-${i}`);
    expect(keys).toContain("rocco-roar");
    expect(keys).toContain("rocco-beam");
    expect(new Set(keys).size).toBe(keys.length);
    for (const a of list) {
      expect(existsSync(join(assets, a.file)), a.file).toBe(true);
      expect(ASSETS[a.key as keyof typeof ASSETS], `${a.key} stays out of the live manifest`).toBeUndefined();
    }
  });
});

describe("the party title cards", () => {
  it("has a few cards, each with a title and a short line, and Rocco on the first", () => {
    const cards = endingCards([]);
    expect(cards.length).toBeGreaterThanOrEqual(3);
    for (const c of cards) {
      expect(c.title.length).toBeGreaterThan(0);
      expect(c.text.length).toBeGreaterThan(0);
      expect(c.text.length).toBeLessThan(110);
    }
    expect(cards[0].props.map((p) => p.texture)).toContain("baby-rocco");
  });

  it("the last card is the hub party, with a few of the player's own babies", () => {
    const babies = BABIES.slice(0, 3).map((b) => b.id);
    const party = endingCards(babies)[endingCards(babies).length - 1];
    expect(party.title).toMatch(/party/i);
    for (const id of babies) expect(party.props.map((p) => p.texture)).toContain(`baby-${id}`);
  });

  it("partyBabies picks the newest hatches, never Rocco, at most 5", () => {
    const hatched: Record<string, string> = {};
    BABIES.slice(0, 8).forEach((b, i) => (hatched[`w1-${i}#goal`] = b.id));
    const party = partyBabies({ ...fresh(), hatched });
    expect(party).toHaveLength(5);
    expect(party).not.toContain("rocco");
    expect(partyBabies(fresh())).toEqual([]);
  });
});
