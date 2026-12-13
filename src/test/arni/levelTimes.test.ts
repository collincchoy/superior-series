import { describe, it, expect } from "vitest";
import { emptySave, loadSave, recordWin, storeSave, type LevelResult, type SaveData } from "../../lib/arni/save.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";
import { ARNI_LEVEL_IDS, isLevelId } from "../../lib/arni/levelId.js";
import { TARGET_TIMES } from "../../lib/arni/targetTimes.js";
import { bestTime, bestTimesRows, endTimeLine, endTimes, formatTime, isPerfect, markStopwatchIntro, medalRowXs, shareText, TARGET_SETTER, targetCaption, startMedals, stopwatch, stopwatchUnlocked, timeSummary, type TargetTimes } from "../../lib/arni/levelTimes.js";
import { levelTrophies, worldTrophyCount } from "../../lib/arni/trophyRow.js";
import { eggsRescued } from "../../lib/arni/save.js";
import { earnedEggs } from "../../lib/arni/nest.js";
import { saveWin, loadPreviewSave } from "../../lib/arni/saveStore.js";

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

/** A perfect run: the goal, every egg and every baddie, all in this one run. */
const win = (timeMs?: number): LevelResult => ({ eggs: [true, true, true], coins: 5, trophies: { goal: true, eggs: true, coins: false, foes: true }, timeMs });
/** A run that reached the goal but missed eggs and baddies. */
const sloppy = (timeMs?: number): LevelResult => ({ eggs: [true, false, false], coins: 5, trophies: { goal: true, eggs: false, coins: false, foes: false }, timeMs });

const beaten = (ms: number): SaveData => recordWin(emptySave("w1-1"), "w1-2", win(ms), "w1-3");

describe("level ids", () => {
  it("the typed union lists every level, in play order", () => {
    expect([...ARNI_LEVEL_IDS]).toEqual([...LEVEL_IDS]);
    expect(isLevelId("w3b-2")).toBe(true);
    expect(isLevelId("w9-9")).toBe(false);
  });

  it("baked target times are only for real levels, and positive", () => {
    for (const id of Object.keys(TARGET_TIMES)) {
      expect(isLevelId(id)).toBe(true);
      const ms = TARGET_TIMES[id as keyof typeof TARGET_TIMES];
      expect(typeof ms === "number" && ms > 0 && isFinite(ms)).toBe(true);
    }
  });
});

describe("a perfect run", () => {
  const t = (goal: boolean, eggs: boolean, foes: boolean) => ({ goal, eggs, coins: false, foes });
  it("is the goal with every egg and every baddie in one run, never through the secret exit", () => {
    expect(isPerfect(t(true, true, true), false)).toBe(true);
    expect(isPerfect(t(true, true, false), false)).toBe(false);
    expect(isPerfect(t(true, false, true), false)).toBe(false);
    expect(isPerfect(t(true, true, true), true)).toBe(false);
  });

  it("only a perfect run's time is kept as the best", () => {
    expect(bestTime(recordWin(emptySave("w1-1"), "w1-2", sloppy(30_000), "w1-3"), "w1-2")).toBeNull();
    // Eggs one run and baddies the next earn all three trophies, but no time.
    let s = recordWin(emptySave("w1-1"), "w1-2", { ...sloppy(30_000), trophies: { goal: true, eggs: true, coins: false, foes: false } }, "w1-3");
    s = recordWin(s, "w1-2", { ...sloppy(31_000), trophies: { goal: true, eggs: false, coins: false, foes: true } }, "w1-3");
    expect(stopwatchUnlocked(s, "w1-2")).toBe(true);
    expect(bestTime(s, "w1-2")).toBeNull();
    // A faster sloppy run never replaces a perfect one.
    expect(bestTime(recordWin(beaten(57_000), "w1-2", sloppy(20_000), "w1-3"), "w1-2")).toBe(57_000);
  });

  it("times saved before perfect runs counted (bestMs) are dropped", () => {
    const st = new FakeStorage();
    storeSave(st, emptySave("w1-1"));
    const raw = JSON.parse(st.getItem("arni-save-v2")!);
    raw.levels["w1-1"] = { eggs: [true], coins: 0, trophies: { goal: true }, bestMs: 30_000 };
    st.setItem("arni-save-v2", JSON.stringify(raw));
    expect(bestTime(loadSave(st, LEVEL_IDS), "w1-1")).toBeNull();
  });
});

describe("best time per level (preview save)", () => {
  it("a finished run keeps its time, and only a faster one replaces it", () => {
    let s = beaten(57_000);
    expect(bestTime(s, "w1-2")).toBe(57_000);
    s = recordWin(s, "w1-2", win(63_000), "w1-3");
    expect(bestTime(s, "w1-2")).toBe(57_000);
    s = recordWin(s, "w1-2", win(49_200), "w1-3");
    expect(bestTime(s, "w1-2")).toBe(49_200);
  });

  it("a win without a time (older callers) keeps the best that was there", () => {
    let s = beaten(57_000);
    s = recordWin(s, "w1-2", win(undefined), "w1-3");
    expect(bestTime(s, "w1-2")).toBe(57_000);
    expect(bestTime(recordWin(emptySave("w1-1"), "w1-2", win(undefined), null), "w1-2")).toBeNull();
  });

  it("is null for a level never beaten", () => {
    expect(bestTime(emptySave("w1-1"), "w1-2")).toBeNull();
  });

  it("survives a store and load; junk times are dropped", () => {
    const st = new FakeStorage();
    storeSave(st, beaten(49_200));
    expect(bestTime(loadSave(st, LEVEL_IDS), "w1-2")).toBe(49_200);
    const raw = JSON.parse(st.getItem("arni-save-v2")!);
    raw.levels["w1-2"].perfectMs = "fast";
    raw.levels["w1-1"] = { eggs: [], coins: 0, trophies: { goal: true }, perfectMs: -3 };
    st.setItem("arni-save-v2", JSON.stringify(raw));
    const s = loadSave(st, LEVEL_IDS);
    expect(bestTime(s, "w1-2")).toBeNull();
    expect(bestTime(s, "w1-1")).toBeNull();
  });

  it("an old save without times loads as before", () => {
    const st = new FakeStorage();
    const old = emptySave("w1-1");
    old.levels["w1-1"] = { eggs: [true], coins: 3, trophies: { goal: true, eggs: false, coins: false, foes: false } };
    storeSave(st, old);
    const s = loadSave(st, LEVEL_IDS);
    expect(s.levels["w1-1"]).toEqual(old.levels["w1-1"]);
    expect("perfectMs" in s.levels["w1-1"]).toBe(false);
  });

  it("saveWin records the time in the preview save, and never in the live v1 save", () => {
    const st = new FakeStorage();
    saveWin(st, true, 1, { eggsFound: [true, true, true], coins: 0, trophies: { goal: true, eggs: true, coins: false, foes: true }, timeMs: 41_000 });
    expect(bestTime(loadPreviewSave(st), "w1-2")).toBe(41_000);
    const live = new FakeStorage();
    saveWin(live, false, 1, { eggsFound: [false, false, false], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false }, timeMs: 41_000 });
    expect(live.getItem("arni-save")).not.toContain("41000");
    expect(live.getItem("arni-save-v2")).toBeNull();
  });
});

describe("the end card's time line", () => {
  it("formats m:ss like the card always has", () => {
    expect(formatTime(57_000)).toBe("0:57");
    expect(formatTime(49_499)).toBe("0:49");
    expect(formatTime(125_600)).toBe("2:06");
    expect(formatTime(0)).toBe("0:00");
  });

  it("a first finish shows just this run's time", () => {
    expect(endTimeLine(57_000, null)).toEqual({ text: "Time: 0:57", newBest: false });
  });

  it("a slower run shows the best beside it", () => {
    expect(endTimeLine(57_000, 49_000)).toEqual({ text: "Time: 0:57 · Best: 0:49", newBest: false });
  });

  it("a faster run says New best!, beside the best it beat", () => {
    expect(endTimeLine(45_000, 49_000)).toEqual({ text: "Time: 0:45 · Best: 0:49", newBest: true });
    expect(endTimeLine(49_000, 49_000).newBest).toBe(false);
  });
});

describe("stopwatch badge (target times)", () => {
  const targets: TargetTimes = { "w1-2": 50_000 };

  it("levels without a target show nothing", () => {
    expect(stopwatch(beaten(10_000), "w1-3", targets)).toBeNull();
    expect(stopwatch(beaten(10_000), "w1-2", {})).toBeNull();
  });

  it("stays hidden until the level's three trophies are all earned", () => {
    expect(stopwatchUnlocked(emptySave("w1-1"), "w1-2")).toBe(false);
    expect(stopwatch(emptySave("w1-1"), "w1-2", targets)).toBeNull();
    const two = recordWin(emptySave("w1-1"), "w1-2", { ...sloppy(), trophies: { goal: true, eggs: true, coins: false, foes: false } }, "w1-3");
    expect(stopwatch(two, "w1-2", targets)).toBeNull();
    const three = recordWin(two, "w1-2", { ...sloppy(), trophies: { goal: true, eggs: false, coins: false, foes: true } }, "w1-3");
    expect(stopwatch(three, "w1-2", targets)).toEqual({ targetMs: 50_000, earned: false });
  });

  it("is won when the best time is at or under the target", () => {
    expect(stopwatch(beaten(51_000), "w1-2", targets)).toEqual({ targetMs: 50_000, earned: false });
    expect(stopwatch(beaten(50_000), "w1-2", targets)!.earned).toBe(true);
    expect(stopwatch(beaten(31_000), "w1-2", targets)!.earned).toBe(true);
  });

  it("gives no egg and never counts toward trophies, accolades or the hub door counts", () => {
    const slow = beaten(99_000);
    const fast = beaten(1_000);
    expect(stopwatch(slow, "w1-2", targets)!.earned).toBe(false);
    expect(stopwatch(fast, "w1-2", targets)!.earned).toBe(true);
    expect(levelTrophies(fast, "w1-2")).toEqual(levelTrophies(slow, "w1-2"));
    expect(levelTrophies(fast, "w1-2")!.length).toBe(3);
    expect(worldTrophyCount(fast, "1")).toEqual(worldTrophyCount(slow, "1"));
    expect(earnedEggs(fast)).toEqual(earnedEggs(slow));
    expect(eggsRescued(fast)).toBe(eggsRescued(slow));
  });
});

describe("the level-start medals", () => {
  const targets: TargetTimes = { "w1-2": 50_000 };
  const allThree = (ms: number): SaveData => recordWin(emptySave("w1-1"), "w1-2", { eggs: [true, true, true], coins: 0, trophies: { goal: true, eggs: true, coins: false, foes: true }, timeMs: ms }, "w1-3");

  it("show just the trophies until all three are earned", () => {
    const m = startMedals(emptySave("w1-1"), "w1-2", targets)!;
    expect(m.trophies.map((t) => t.earned)).toEqual([false, false, false]);
    expect(m.stopwatch).toBeNull();
  });

  it("then show the stopwatch while it is missing, and nothing once everything is won", () => {
    expect(startMedals(allThree(60_000), "w1-2", targets)).toEqual({ trophies: levelTrophies(allThree(60_000), "w1-2"), stopwatch: { targetMs: 50_000, earned: false } });
    expect(startMedals(allThree(40_000), "w1-2", targets)).toBeNull();
    expect(startMedals(allThree(60_000), "w1-2", {})).toBeNull();
  });
});

describe("a centred row of medals", () => {
  it("spreads 3 or 4 medals evenly around the middle", () => {
    expect(medalRowXs(3, 46)).toEqual([-46, 0, 46]);
    expect(medalRowXs(4, 46)).toEqual([-69, -23, 23, 69]);
    expect(medalRowXs(1, 46)).toEqual([0]);
  });
});

describe("the level map's summary line", () => {
  const targets: TargetTimes = { "w1-2": 50_000 };
  it("adds the best time, and the target with a tick once won", () => {
    expect(timeSummary(beaten(57_000), "w1-2", targets)).toBe("Best 0:57 · Collin's time 0:50 ✗");
    expect(timeSummary(beaten(42_000), "w1-2", targets)).toBe("Best 0:42 · Collin's time 0:50 ✓");
    expect(timeSummary(beaten(57_000), "w1-2", {})).toBe("Best 0:57");
  });
  it("says nothing before the stopwatch unlocks", () => {
    expect(timeSummary(emptySave("w1-1"), "w1-2", {})).toBeNull();
    expect(timeSummary(emptySave("w1-1"), "w1-2", targets)).toBeNull();
  });
});

describe("the hub's Best Times board", () => {
  const targets: TargetTimes = { "w1-2": 50_000 };
  const save = (): SaveData => {
    let s = recordWin(emptySave("w1-1"), "w1-2", win(57_000), "w1-3");
    s = recordWin(s, "w1-1", win(30_400), "w1-2");
    // Beaten, not perfectly: not on the board.
    s = recordWin(s, "w1-3", sloppy(20_000), "w1-4");
    // All three trophies over two runs, no perfect run yet: on the board, waiting for a time.
    s = recordWin(s, "w1-4", { ...sloppy(), trophies: { goal: true, eggs: true, coins: false, foes: false } }, "w1-5");
    s = recordWin(s, "w1-4", { ...sloppy(), trophies: { goal: true, eggs: false, coins: false, foes: true } }, "w1-5");
    return s;
  };

  it("lists every level whose stopwatch is unlocked, in play order, with its best perfect run", () => {
    const rows = bestTimesRows(save(), targets);
    expect(rows.map((r) => r.levelId)).toEqual(["w1-1", "w1-2", "w1-4"]);
    expect(rows[2].bestMs).toBeNull();
    expect(rows[0]).toEqual({ levelId: "w1-1", world: "1", name: "Sunny Start", bestMs: 30_400, stopwatch: null });
    expect(rows[1].stopwatch).toEqual({ targetMs: 50_000, earned: false });
    expect(bestTimesRows(emptySave("w1-1"), targets)).toEqual([]);
  });

  it("shares as a title, then one paste-ready line per level for targetTimes.ts", () => {
    expect(shareText(save())).toBe(["Arni vs. Rex: my best times", '  "w1-1": 30400, // Sunny Start 0:30', '  "w1-2": 57000, // Branch Hop 0:57'].join("\n"));
    expect(shareText(emptySave("w1-1"))).toBe("Arni vs. Rex: no best times yet");
  });
});

describe("the end card's times", () => {
  const targets: TargetTimes = { "w1-2": 50_000, "w1-3": 40_000 };
  const run = (timeMs: number, eggs = 3, foesLeft = 0, secret = false) => ({ timeMs, eggs, eggsTotal: 3, foesLeft, foesTotal: 12, secret });
  const two = (): SaveData => recordWin(emptySave("w1-1"), "w1-2", { ...sloppy(), trophies: { goal: true, eggs: true, coins: false, foes: false } }, "w1-3");

  it("the target is Collin's time", () => {
    expect(TARGET_SETTER).toBe("Collin");
    expect(targetCaption(50_000)).toBe("Collin 0:50");
  });

  it("before the stopwatch unlocks: just the time, no stopwatch", () => {
    const before = emptySave("w1-1");
    const after = recordWin(before, "w1-2", sloppy(41_000), "w1-3");
    expect(endTimes(before, after, "w1-2", run(41_000, 1, 3), targets)).toEqual({ text: "Time: 0:41", newBest: false, stopwatch: null, intro: null });
  });

  it("the first time ever all three are earned: the banner, and the stopwatch popping in", () => {
    const before = two();
    const after = recordWin(before, "w1-2", { ...sloppy(55_000), trophies: { goal: true, eggs: false, coins: false, foes: true } }, "w1-3");
    const t = endTimes(before, after, "w1-2", run(55_000, 1, 0), targets);
    expect(t.stopwatch).toEqual({ targetMs: 50_000, earned: false, thisRun: false, pop: true });
    expect(t.intro).toEqual({ title: "New: Beat Collin's time!", line: "Every egg and every baddie in one run, under 0:50" });
    expect(t.text).toBe("Time: 0:55");
  });

  it("all four in one run: the banner says it is done already, and the stopwatch pops in lit", () => {
    const before = emptySave("w1-1");
    const after = recordWin(before, "w1-2", win(45_000), "w1-3");
    const t = endTimes(before, after, "w1-2", run(45_000), targets);
    expect(t.stopwatch).toEqual({ targetMs: 50_000, earned: true, thisRun: true, pop: true });
    expect(t.intro).toEqual({ title: "New: Beat Collin's time!", line: "Every egg and every baddie in one run, under 0:50. You already did it!" });
  });

  it("the banner shows once in the whole game; later levels just pop their stopwatch in", () => {
    const before = markStopwatchIntro(two());
    const after = recordWin(before, "w1-2", win(55_000), "w1-3");
    const t = endTimes(before, after, "w1-2", run(55_000), targets);
    expect(t.intro).toBeNull();
    expect(t.stopwatch).toEqual({ targetMs: 50_000, earned: false, thisRun: false, pop: true });
  });

  it("the banner waits for a level with a target", () => {
    const before = recordWin(emptySave("w1-1"), "w1-4", { ...sloppy(), trophies: { goal: true, eggs: true, coins: false, foes: false } }, "w1-5");
    const after = recordWin(before, "w1-4", win(20_000), "w1-5");
    expect(endTimes(before, after, "w1-4", run(20_000), targets)).toEqual({ text: "Time: 0:20", newBest: false, stopwatch: null, intro: null });
  });

  it("after unlocking, a run that isn't perfect keeps the time row short; the medals show what it missed", () => {
    const before = beaten(45_000);
    const after = recordWin(before, "w1-2", sloppy(41_000), "w1-3");
    expect(endTimes(before, after, "w1-2", run(41_000, 1, 2), targets)).toEqual({ text: "Time: 0:41", newBest: false, stopwatch: { targetMs: 50_000, earned: true, thisRun: false, pop: false }, intro: null });
  });

  it("a secret exit after unlocking shows just the time, and never beats Collin", () => {
    const before = beaten(57_000);
    const t = endTimes(before, before, "w1-2", run(41_000, 3, 0, true), targets);
    expect(t.text).toBe("Time: 0:41");
    expect(t.stopwatch!.thisRun).toBe(false);
  });

  it("a perfect run shows the best it raced and New best!; beating Collin this run lights the stopwatch", () => {
    const before = beaten(57_000);
    const after = recordWin(before, "w1-2", win(45_000), "w1-3");
    expect(endTimes(before, after, "w1-2", run(45_000), targets)).toEqual({ text: "Time: 0:45 · Best: 0:57", newBest: true, stopwatch: { targetMs: 50_000, earned: true, thisRun: true, pop: true }, intro: null });
    const slower = recordWin(after, "w1-2", win(52_000), "w1-3");
    expect(endTimes(after, slower, "w1-2", run(52_000), targets)).toEqual({ text: "Time: 0:52 · Best: 0:45", newBest: false, stopwatch: { targetMs: 50_000, earned: true, thisRun: false, pop: false }, intro: null });
  });

  it("the intro flag survives a store and load", () => {
    const st = new FakeStorage();
    storeSave(st, markStopwatchIntro(emptySave("w1-1")));
    expect(loadSave(st, LEVEL_IDS).stopwatchIntroSeen).toBe(true);
    expect(emptySave("w1-1").stopwatchIntroSeen).toBe(false);
  });
});
