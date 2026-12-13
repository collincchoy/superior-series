import { describe, it, expect } from "vitest";
import { emptySave, loadSave, recordWin, storeSave, type LevelResult, type SaveData } from "../../lib/arni/save.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";
import { ARNI_LEVEL_IDS, isLevelId } from "../../lib/arni/levelId.js";
import { TARGET_TIMES } from "../../lib/arni/targetTimes.js";
import { bestTime, bestTimesRows, endTimeLine, formatTime, medalRowXs, shareText, startMedals, stopwatch, timeSummary, type TargetTimes } from "../../lib/arni/levelTimes.js";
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

const win = (timeMs?: number): LevelResult => ({ eggs: [true, false, false], coins: 5, trophies: { goal: true, eggs: false, coins: false, foes: false }, timeMs });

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
    raw.levels["w1-2"].bestMs = "fast";
    raw.levels["w1-1"] = { eggs: [], coins: 0, trophies: { goal: true }, bestMs: -3 };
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
    expect("bestMs" in s.levels["w1-1"]).toBe(false);
  });

  it("saveWin records the time in the preview save, and never in the live v1 save", () => {
    const st = new FakeStorage();
    saveWin(st, true, 1, { eggsFound: [false, false, false], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false }, timeMs: 41_000 });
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

  it("is won when the best time is at or under the target", () => {
    expect(stopwatch(emptySave("w1-1"), "w1-2", targets)).toEqual({ targetMs: 50_000, earned: false });
    expect(stopwatch(beaten(51_000), "w1-2", targets)).toEqual({ targetMs: 50_000, earned: false });
    expect(stopwatch(beaten(50_000), "w1-2", targets)!.earned).toBe(true);
    expect(stopwatch(beaten(31_000), "w1-2", targets)!.earned).toBe(true);
  });

  it("gives no egg and never counts toward trophies, accolades or the hub door counts", () => {
    const slow = beaten(99_000);
    const fast = beaten(1_000);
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

  it("show the trophies, plus the stopwatch when the level has a target", () => {
    const m = startMedals(emptySave("w1-1"), "w1-2", targets)!;
    expect(m.trophies.map((t) => t.earned)).toEqual([false, false, false]);
    expect(m.stopwatch).toEqual({ targetMs: 50_000, earned: false });
    expect(startMedals(emptySave("w1-1"), "w1-3", targets)!.stopwatch).toBeNull();
  });

  it("still show while only the stopwatch is missing, and not once everything is won", () => {
    expect(startMedals(allThree(60_000), "w1-2", targets)).not.toBeNull();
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
    expect(timeSummary(beaten(57_000), "w1-2", targets)).toBe("Best 0:57 · Under 0:50 ✗");
    expect(timeSummary(beaten(42_000), "w1-2", targets)).toBe("Best 0:42 · Under 0:50 ✓");
    expect(timeSummary(beaten(57_000), "w1-2", {})).toBe("Best 0:57");
  });
  it("says nothing without a best time or a target", () => {
    expect(timeSummary(emptySave("w1-1"), "w1-2", {})).toBeNull();
    expect(timeSummary(emptySave("w1-1"), "w1-2", targets)).toBe("Under 0:50 ✗");
  });
});

describe("the hub's Best Times board", () => {
  const targets: TargetTimes = { "w1-2": 50_000 };
  const save = (): SaveData => {
    let s = recordWin(emptySave("w1-1"), "w1-2", win(57_000), "w1-3");
    s = recordWin(s, "w1-1", win(30_400), "w1-2");
    // Beaten before best times existed: no time to list.
    s = recordWin(s, "w1-3", win(undefined), "w1-4");
    return s;
  };

  it("lists every level with a best time, in play order, with its stopwatch", () => {
    const rows = bestTimesRows(save(), targets);
    expect(rows.map((r) => r.levelId)).toEqual(["w1-1", "w1-2"]);
    expect(rows[0]).toEqual({ levelId: "w1-1", world: "1", name: "Sunny Start", bestMs: 30_400, stopwatch: null });
    expect(rows[1].stopwatch).toEqual({ targetMs: 50_000, earned: false });
    expect(bestTimesRows(emptySave("w1-1"), targets)).toEqual([]);
  });

  it("shares as a title, then one paste-ready line per level for targetTimes.ts", () => {
    expect(shareText(save())).toBe(["Arni vs. Rex: my best times", '  "w1-1": 30400, // Sunny Start 0:30', '  "w1-2": 57000, // Branch Hop 0:57'].join("\n"));
    expect(shareText(emptySave("w1-1"))).toBe("Arni vs. Rex: no best times yet");
  });
});
