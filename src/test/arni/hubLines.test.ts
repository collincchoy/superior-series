import { describe, expect, it } from "vitest";
import { boardEntries, boardWindow, hubNudge, keeperLine, shopkeeperLine, type BoardEntry } from "../../lib/arni/hubLines";
import { keeperGreeting } from "../../lib/arni/nestKeeper";
import { emptySave, recordWin, type SaveData } from "../../lib/arni/save";
import { markV1Beaten } from "../../lib/arni/hub";
import { LEVELS, nextLevelId } from "../../lib/arni/level/levels/index";

const clear = { eggs: [false, false, false], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } };
const full = { eggs: [true, true, true], coins: 0, trophies: { goal: true, eggs: true, coins: false, foes: true } };

function win(s: SaveData, id: string, rec = clear): SaveData {
  return recordWin(s, id, rec, nextLevelId(id));
}
/** Every level of worlds 1-2 fully done (all 3 trophies). */
function allV1Full(): SaveData {
  let s = emptySave("w1-1");
  for (const l of LEVELS.slice(0, 10)) s = win(s, l.id, full);
  return s;
}

describe("hubNudge: what the hub's talkers point at (pure, from the save)", () => {
  it("a fresh save points at the first level's missing clear", () => {
    const n = hubNudge(emptySave("w1-1"));
    expect(n).toEqual({ kind: "trophy", levelId: "w1-1", accolade: "goal" });
  });

  it("points at the first beaten level that is missing eggs", () => {
    const n = hubNudge(win(emptySave("w1-1"), "w1-1"));
    expect(n).toEqual({ kind: "trophy", levelId: "w1-1", accolade: "clutch" });
  });

  it("then at all baddies, then moves on to the next level", () => {
    let s = win(emptySave("w1-1"), "w1-1", { ...clear, trophies: { goal: true, eggs: true, coins: false, foes: false } });
    expect(hubNudge(s)).toEqual({ kind: "trophy", levelId: "w1-1", accolade: "enemies" });
    s = win(s, "w1-1", full);
    expect(hubNudge(s)).toEqual({ kind: "trophy", levelId: "w1-2", accolade: "goal" });
  });

  it("announces a newly opened world before any missing trophy", () => {
    const s = win(allV1Full(), "w3-1", clear);
    // World 3 is open and has been played, so no 'new world' now...
    expect(hubNudge(s).kind).not.toBe("world");
    // ...but right after beating Rex's Throne (w2-5) with World 3 untouched, World 3 is the news.
    const fresh = hubNudge(allV1Full());
    expect(fresh).toEqual({ kind: "world", world: "3" });
  });

  it("never names a secret world and says nothing when all is done", () => {
    const s = allV1Full();
    expect(hubNudge(s)).not.toEqual({ kind: "world", world: "3b" });
    let done = s;
    for (const l of LEVELS) if (l.world !== "3b") done = win(done, l.id, full);
    // Goat King's throne awards nothing; the Keep stays hidden unless found.
    expect(hubNudge(done)).toEqual({ kind: "none" });
  });

  it("a level that is not unlocked yet is never pointed at", () => {
    const n = hubNudge(emptySave("w1-1"));
    expect(n.kind === "trophy" && n.levelId).toBe("w1-1");
  });
});

describe("Nana Tess and Barnaby", () => {
  it("Nana Tess keeps her egg and baby greetings first", () => {
    const s = emptySave("w1-1");
    expect(keeperLine(s, 2, false)).toBe(keeperGreeting(2, false));
  });

  it("with no eggs waiting she points at the missing trophy, by level name", () => {
    const s = win(emptySave("w1-1"), "w1-1");
    const line = keeperLine(s, 0, true);
    expect(line).toContain(LEVELS[0].name);
    expect(line).toMatch(/egg/i);
  });

  it("she says which world just opened", () => {
    const line = keeperLine(allV1Full(), 0, true);
    expect(line).toContain("Frozen Peaks");
    expect(line).toMatch(/open/i);
  });

  it("falls back to the old greeting when there is nothing to point at", () => {
    let done = allV1Full();
    for (const l of LEVELS) if (l.world !== "3b") done = win(done, l.id, full);
    expect(keeperLine(done, 0, true)).toBe(keeperGreeting(0, true));
  });

  it("Barnaby has a line for every case, and it names the level or world", () => {
    expect(shopkeeperLine(emptySave("w1-1"))).toContain(LEVELS[0].name);
    expect(shopkeeperLine(allV1Full())).toContain("Frozen Peaks");
    let done = allV1Full();
    for (const l of LEVELS) if (l.world !== "3b") done = win(done, l.id, full);
    expect(shopkeeperLine(done).length).toBeGreaterThan(0);
  });

  it("the two talkers do not word things the same", () => {
    const s = win(emptySave("w1-1"), "w1-1");
    expect(keeperLine(s, 0, true)).not.toBe(shopkeeperLine(s));
  });
});

describe("boardEntries: levels with a missing trophy", () => {
  const ids = (es: BoardEntry[]) => es.map((e) => e.levelId);

  it("lists unlocked and beaten levels that miss at least one trophy, in play order", () => {
    const s = win(emptySave("w1-1"), "w1-1");
    const es = boardEntries(s);
    expect(ids(es)[0]).toBe("w1-1");
    expect(ids(es)).toContain("w1-2"); // unlocked by beating w1-1
    expect(ids(es)).not.toContain("w1-3"); // still locked
  });

  it("says which trophies are missing, in the usual order", () => {
    const s = win(emptySave("w1-1"), "w1-1", { ...clear, trophies: { goal: true, eggs: false, coins: false, foes: true } });
    const e = boardEntries(s).filter((x) => x.levelId === "w1-1")[0];
    expect(e.missing).toEqual(["clutch"]);
  });

  it("drops a level once all 3 are earned", () => {
    const s = win(emptySave("w1-1"), "w1-1", full);
    expect(ids(boardEntries(s))).not.toContain("w1-1");
  });

  it("leaves out a level in a world whose door is still locked", () => {
    const s = markV1Beaten(emptySave("w1-1"));
    // w3-1 is unlocked by the v1 beat shortcut but World 3's door needs w2-5's record: it has one here.
    expect(ids(boardEntries(s))).toContain("w3-1");
    const noBoss = { ...s, levels: { ...s.levels } };
    delete noBoss.levels["w2-5"];
    expect(ids(boardEntries(noBoss))).not.toContain("w3-1");
  });

  it("hides Goat Keep until it is found and never lists the Goat King's throne", () => {
    const s = allV1Full();
    expect(boardEntries(s).some((e) => e.levelId.indexOf("w3b") === 0)).toBe(false);
    const found = { ...s, goatKeepFound: true, unlocked: s.unlocked.concat(["w3b-1", "w3b-4"]) };
    const keep = boardEntries(found).map((e) => e.levelId);
    expect(keep).toContain("w3b-1");
    expect(keep).not.toContain("w3b-4");
  });

  it("is empty when everything is done", () => {
    let done = allV1Full();
    for (const l of LEVELS) if (l.world !== "3b") done = win(done, l.id, full);
    expect(boardEntries(done)).toEqual([]);
  });
});

describe("boardWindow: which rows of a long board list show", () => {
  it("shows everything when it fits", () => {
    expect(boardWindow(0, 4, 7)).toBe(0);
    expect(boardWindow(3, 7, 7)).toBe(0);
  });
  it("scrolls just enough to keep the selection on screen", () => {
    expect(boardWindow(6, 20, 7)).toBe(0);
    expect(boardWindow(7, 20, 7)).toBe(1);
    expect(boardWindow(19, 20, 7)).toBe(13);
  });
  it("never starts before the first row or leaves blank rows at the end", () => {
    expect(boardWindow(0, 20, 7)).toBe(0);
    expect(boardWindow(18, 20, 7)).toBeLessThanOrEqual(13);
    expect(boardWindow(-3, 20, 7)).toBe(0);
  });
});
