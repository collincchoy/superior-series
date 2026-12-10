import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BABIES, GOLDEN_BABY, ROCCO_BEAM } from "../../lib/arni/babies.js";
import { BOSS_INFO } from "../../lib/arni/bossInfo.js";
import { FINAL_BOSS } from "../../lib/arni/bossDef.js";
import { canBeBuddy, currentBuddy, perksFor, bookPages } from "../../lib/arni/buddy.js";
import {
  CREDITS_MADE_BY,
  CREDITS_TESTERS,
  GOLDEN_HATCH,
  completeEnding,
  creditsPlan,
  creditsScroll,
  endingAutoAdvanceMs,
  endingCards,
  endingOwed,
  endingPlays,
  endingTap,
  layoutCredits,
  paradeBabies,
  paradeX,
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
    expect({ ...after, hardUnlocked: false, roccoHome: false, buddy: null }).toEqual({ ...before, hardUnlocked: false, roccoHome: false, buddy: null });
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
    expect(endingTap(true, "credits", true)).toBe("none");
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

  it("first viewing: a tap does nothing until the hatch is done, then goes card to card, and does nothing in the credits (they play out)", () => {
    expect(endingTap(true, "hatch", false)).toBe("none");
    expect(endingTap(true, "hatch", true)).toBe("next");
    expect(endingTap(true, "cards", true)).toBe("next");
    expect(endingTap(true, "credits", true)).toBe("none");
  });

  it("later viewings: a tap skips the whole thing, at any moment", () => {
    for (const stage of ["hatch", "cards", "credits"] as const) {
      expect(endingTap(false, stage, false), stage).toBe("skipAll");
      expect(endingTap(false, stage, true), stage).toBe("skipAll");
    }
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

describe("the credits", () => {
  const texts = (s: SaveData) =>
    creditsPlan(s)
      .filter((e) => e.kind !== "gap")
      .map((e) => (e.kind === "boss" ? e.boss : "text" in e ? e.text : ""));

  it("says who made it, then who gave ideas and testing, then the cast", () => {
    const t = texts(fresh());
    expect(t).toContain("Made by Collin & Claude");
    expect(CREDITS_MADE_BY).toBe("Collin & Claude");
    const ideas = t.indexOf("Ideas and testing by");
    expect(ideas).toBeGreaterThan(t.indexOf("Made by Collin & Claude"));
    // The testers follow, in order, from the one constant the user fills in.
    expect(t.slice(ideas + 1, ideas + 1 + CREDITS_TESTERS.length)).toEqual([...CREDITS_TESTERS]);
    expect(t.indexOf("Cast")).toBeGreaterThan(ideas + CREDITS_TESTERS.length);
  });

  it("has placeholder tester names in ONE exported constant for the user to fill in", () => {
    expect(CREDITS_TESTERS.length).toBeGreaterThanOrEqual(2);
    for (const name of CREDITS_TESTERS) expect(name).toMatch(/^Kid \d+$/);
    const src = readFileSync(join(__dirname, "../../lib/arni/ending.ts"), "utf8");
    expect(src.match(/Kid \d/g) ?? []).toHaveLength(CREDITS_TESTERS.length);
  });

  it("the cast lists the bosses, Sky Rex last of the main ones, and the Goat King only once the Keep is found", () => {
    const boss = (s: SaveData) => creditsPlan(s).flatMap((e) => (e.kind === "boss" ? [e.boss] : []));
    expect(boss(fresh())).toEqual(["rex", "bananaSplit", "plantain", "skyRex"]);
    expect(boss({ ...fresh(), goatKeepFound: true })).toEqual(["rex", "bananaSplit", "plantain", "skyRex", "goatKing"]);
    for (const b of boss({ ...fresh(), goatKeepFound: true })) expect(BOSS_INFO[b].name.length).toBeGreaterThan(0);
  });

  it("ends with a thank you, and has a parade of babies in it", () => {
    const plan = creditsPlan(fresh());
    const last = plan[plan.length - 1];
    expect(last.kind === "line" && /thank/i.test(last.text)).toBe(true);
    expect(plan.some((e) => e.kind === "parade")).toBe(true);
  });

  it("lays entries out top to bottom without overlapping, and the scroll runs to the end and holds", () => {
    const laid = layoutCredits(creditsPlan(fresh()));
    expect(laid.entries.length).toBe(creditsPlan(fresh()).length);
    for (let i = 1; i < laid.entries.length; i++) expect(laid.entries[i].y).toBeGreaterThanOrEqual(laid.entries[i - 1].y + laid.entries[i - 1].height);
    const end = creditsScroll(1e9, laid.total);
    expect(end.done).toBe(true);
    expect(creditsScroll(0, laid.total)).toEqual({ offset: 0, done: false });
    const a = creditsScroll(1000, laid.total).offset;
    const b = creditsScroll(2000, laid.total).offset;
    expect(b).toBeGreaterThan(a);
    expect(creditsScroll(1e9, laid.total).offset).toBe(creditsScroll(2e9, laid.total).offset);
  });

  it("a parade of babies: the player's own first (Rocco in front), filled out from the roster, no repeats", () => {
    const mine = BABIES.slice(10, 12).map((b) => b.id);
    const hatched: Record<string, string> = {};
    mine.forEach((id, i) => (hatched[`w1-${i}#goal`] = id));
    const ids = paradeBabies({ ...fresh(), hatched });
    expect(ids[0]).toBe("rocco");
    expect(ids.slice(1, 3).sort()).toEqual([...mine].sort());
    expect(ids.length).toBeGreaterThanOrEqual(12);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("parade walkers cross the screen left to right and wrap round", () => {
    const x0 = paradeX(0, 0, 12);
    const x1 = paradeX(0, 1000, 12);
    expect(x1).toBeGreaterThan(x0);
    // Neighbours are spaced out, and a walker that left the right edge comes back in at the left.
    expect(paradeX(0, 0, 12)).not.toBe(paradeX(1, 0, 12));
    let wrapped = false;
    let prev = paradeX(0, 0, 12);
    for (let t = 100; t < 120000; t += 100) {
      const x = paradeX(0, t, 12);
      if (x < prev) wrapped = true;
      prev = x;
    }
    expect(wrapped).toBe(true);
  });
});
