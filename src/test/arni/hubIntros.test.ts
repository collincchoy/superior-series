import { describe, expect, it } from "vitest";
import { convertV1 } from "../../lib/arni/carryOver.js";
import { LOWER_TY } from "../../lib/arni/hubFloors.js";
import { INTROS, INTRO_IDS, REVEAL, atIntro, guidePoint, introArrow, introDue, introSpot, markIntro, markRevealed, revealDue, revealFocus, revealSteps } from "../../lib/arni/hubIntros.js";
import { applyDevAction } from "../../lib/arni/hub.js";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { emptySave, loadSave, recordWin, storeSave, type SaveData } from "../../lib/arni/save.js";
import * as v1 from "../../lib/arni/saveV1.js";

const level = parseLevel(HUB_LEVEL);
const settled: SaveData = { ...emptySave("w1-1"), movedIn: true, introSeen: true, tourDone: true };
const win = (s: SaveData, id: string, coins = 0, all = false): SaveData => recordWin(s, id, { eggs: [], coins, trophies: { goal: true, eggs: all, coins: false, foes: all } }, null);
const reload = (s: SaveData, drop: string[] = []) => {
  const store = new Map<string, string>();
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  storeSave(storage, s);
  for (const [k, v] of store) {
    const raw = JSON.parse(v);
    for (const d of drop) delete raw[d];
    store.set(k, JSON.stringify(raw));
  }
  return loadSave(storage, LEVEL_IDS);
};

describe("a boss beaten: the statue and the next door are shown off", () => {
  it("is due once, the next time he's home, with the next world's door", () => {
    expect(revealDue(settled)).toBeNull();
    const s = win(settled, "w1-5");
    expect(revealDue(s)).toEqual({ world: "1", statue: "rexStatue", door: "2" });
    expect(revealDue(markRevealed(s))).toBeNull();
    expect(revealDue(reload(markRevealed(s)))).toBeNull();
    expect(revealDue(reload(s))).toEqual(revealDue(s));
  });

  it("skips over Goat Keep and has no next door after World 5", () => {
    expect(revealDue(win(markRevealed(win(settled, "w1-5")), "w3-5"))).toEqual({ world: "3", statue: "bananaSplitStatue", door: "4" });
    expect(revealDue(win(settled, "w5-5"))).toEqual({ world: "5", statue: "skyRexStatue", door: null });
  });

  it("leaves out a door he has already played on through (Next Level skips the hub)", () => {
    expect(revealDue(win(win(settled, "w1-5"), "w2-1"))).toEqual({ world: "1", statue: "rexStatue", door: null });
  });

  it("several at once (a dev shortcut) show only the latest, and none are left over", () => {
    const s = win(win(settled, "w1-5"), "w2-5");
    expect(revealDue(s)?.world).toBe("2");
    expect(revealDue(markRevealed(s))).toBeNull();
  });

  it("never replays bosses beaten before this existed, or in Arni 1", () => {
    expect(revealDue(reload(win(settled, "w1-5"), ["revealed"]))).toBeNull();
    const best = v1.V1_LEVEL_IDS.map(() => ({ eggs: 0, coins: 0, trophies: { rex: true, eggs: false, coins: false } }));
    const old = { ...v1.loadSave({ getItem: () => null, setItem: () => undefined }, 10), unlocked: 10, best };
    const s = convertV1(old as v1.SaveData)!;
    expect(s.levels["w1-5"]).toBeTruthy();
    expect(revealDue({ ...s, movedIn: true, tourDone: true })).toBeNull();
  });

  it("waits for the first-visit walkthrough", () => {
    expect(revealDue({ ...win(settled, "w1-5"), tourDone: false })).toBeNull();
  });

  it("plays the statue, then the door, each once however the frames fall; a skip plays what's left", () => {
    const seen: string[] = [];
    for (let ms = 0; ms < REVEAL.endMs + 100; ms += 37) seen.push(...revealSteps(ms, ms + 37));
    expect(seen).toEqual(["statue", "door", "end"]);
    expect(revealSteps(REVEAL.statueMs + 1, Infinity)).toEqual(["door", "end"]);
    expect(REVEAL.endMs).toBeLessThanOrEqual(5500);
  });

  it("the camera glides from Arni to the statue to the door, and is still when each pops", () => {
    const f = (ms: number) => revealFocus(ms, 100, 500, 1500);
    expect(f(0)).toBe(100);
    expect(f(REVEAL.statueMs)).toBe(500);
    expect(f(REVEAL.doorMs)).toBe(1500);
    let prev = f(0);
    for (let ms = 16; ms <= REVEAL.endMs; ms += 16) {
      expect(f(ms)).toBeGreaterThanOrEqual(prev);
      prev = f(ms);
    }
    expect(revealFocus(REVEAL.doorMs, 100, 500, null)).toBe(500);
  });
});

describe("one introduction per return", () => {
  const rich = win(settled, "w1-1", 60);

  it("Barnaby first, once Arni can afford something", () => {
    expect(introDue(win(settled, "w1-1", 3), false)).not.toBe("shop");
    expect(introDue(rich, false)).toBe("shop");
  });

  it("a shopper already knows the shop", () => {
    expect(introDue({ ...rich, purchases: ["hat-party"] }, false)).not.toBe("shop");
  });

  it("then the Wish Book (once something in it is won), then the trophy board", () => {
    const boss = win(rich, "w1-5");
    const a = markIntro(boss, "shop");
    expect(introDue(a, false)).toBe("wishBook");
    const b = markIntro(a, "wishBook");
    expect(introDue(b, false)).toBe("trophies");
    expect(introDue(markIntro(b, "trophies"), false)).toBeNull();
    expect(introDue(reload(markIntro(b, "trophies")), false)).toBeNull();
    // Nothing won for the book yet: the board goes ahead.
    expect(introDue(markIntro(rich, "shop"), false)).toBe("trophies");
  });

  it("no trophy board while no beaten level is missing one", () => {
    const s = markIntro(markIntro(win(settled, "w1-1", 0, true), "shop"), "wishBook");
    expect(introDue(s, false)).toBeNull();
  });

  it("only one until he has been out to play, and none during the walkthrough", () => {
    expect(introDue(rich, true)).toBeNull();
    expect(introDue({ ...rich, tourDone: false }, false)).toBeNull();
  });

  it("each says who, in a line that fits, and stands downstairs", () => {
    for (const id of ["shop", "wishBook", "trophies"] as const) {
      expect(INTROS[id].line).toMatch(id === "trophies" ? /^Nana Tess: / : /^Barnaby: /);
      expect(INTROS[id].line.length).toBeLessThanOrEqual(110);
      const spot = introSpot(id, level);
      expect(spot).toBeTruthy();
      const feet = (LOWER_TY + 1) * 64;
      expect(atIntro(spot!, { x: spot!.x + 30, bottom: feet, grounded: true })).toBe(true);
      expect(atIntro(spot!, { x: spot!.x + 30, bottom: feet, grounded: false })).toBe(false);
      expect(atIntro(spot!, { x: spot!.x + 200, bottom: feet, grounded: true })).toBe(false);
      // Not from the floor above.
      expect(atIntro(spot!, { x: spot!.x, bottom: 7 * 64 + 2, grounded: true })).toBe(false);
    }
  });

  it("the dev shortcut shows them all again", () => {
    const s = markIntro(markRevealed(win(rich, "w1-5")), "shop");
    const again = applyDevAction(s, "intros");
    expect(revealDue(again)?.world).toBe("1");
    expect(introDue({ ...again, purchases: [] }, false)).toBe("shop");
  });
});

describe("the guide's arrow", () => {
  it("is clear of the line pinned between the floors", () => {
    // The hub's camera shows the bottom 720 px; the line's bottom edge is about 346 px down the screen.
    const screenTop = level.height * 64 - 720;
    for (const id of INTRO_IDS) expect(introArrow(id, level)!.y - 72 - screenTop).toBeGreaterThan(346);
    expect(introArrow("shop", level)).toMatchObject({ arrow: "▶" });
    expect(introArrow("shop", level)!.x).toBeLessThan(introSpot("shop", level)!.x - 100);
  });

  it("sits on its target in view, and at the edge pointing the way when it's off screen", () => {
    const at = { x: 1000, y: 500, arrow: "▼" as const };
    expect(guidePoint(at, 600)).toEqual(at);
    expect(guidePoint(at, 1400)).toMatchObject({ arrow: "◀", y: 500 });
    expect(guidePoint(at, 1400).x).toBeGreaterThan(1400);
    expect(guidePoint({ ...at, x: 3000 }, 0)).toMatchObject({ arrow: "▶" });
    expect(guidePoint({ ...at, x: 3000 }, 0).x).toBeLessThan(1280);
  });
});
