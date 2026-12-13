import { describe, it, expect } from "vitest";
import {
  DEV_RECORD_KEY,
  RECORDED_TARGETS_KEY,
  activeTargets,
  autoRecordTarget,
  clearRecorded,
  exportTargets,
  loadRecorded,
  recordTarget,
  recordsTargets,
  setRecording,
} from "../../lib/arni/targetRecorder.js";
import { SAVE_KEY, V1_SAVE_KEY } from "../../lib/arni/save.js";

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

describe("target recording mode", () => {
  it("is on with ?dev=record or the dev panel's switch for this visit", () => {
    const session = new FakeStorage();
    expect(recordsTargets("", session)).toBe(false);
    expect(recordsTargets("?preview=on&dev=record", session)).toBe(true);
    expect(recordsTargets("?dev=recording", session)).toBe(false);
    setRecording(session, true);
    expect(session.getItem(DEV_RECORD_KEY)).toBe("on");
    expect(recordsTargets("", session)).toBe(true);
    setRecording(session, false);
    expect(recordsTargets("", session)).toBe(false);
  });

  it("blocked storage just means off", () => {
    const broken = {
      getItem(): string | null {
        throw new Error("blocked");
      },
    };
    expect(recordsTargets("", broken)).toBe(false);
  });
});

describe("recorded target times", () => {
  it("keeps the latest time saved for each level, on this device, apart from both saves", () => {
    const st = new FakeStorage();
    expect(loadRecorded(st)).toEqual({});
    recordTarget(st, "w3-1", 52_340);
    recordTarget(st, "w4-2", 71_000);
    recordTarget(st, "w3-1", 50_100);
    expect(loadRecorded(st)).toEqual({ "w3-1": 50_100, "w4-2": 71_000 });
    expect(st.getItem(SAVE_KEY)).toBeNull();
    expect(st.getItem(V1_SAVE_KEY)).toBeNull();
    clearRecorded(st);
    expect(loadRecorded(st)).toEqual({});
  });

  it("drops junk: unknown levels, bad numbers, corrupt JSON", () => {
    const st = new FakeStorage();
    st.setItem(RECORDED_TARGETS_KEY, JSON.stringify({ "w3-1": 40_000, "w9-9": 3, "w4-1": -1, "w4-2": "fast" }));
    expect(loadRecorded(st)).toEqual({ "w3-1": 40_000 });
    st.setItem(RECORDED_TARGETS_KEY, "{oops");
    expect(loadRecorded(st)).toEqual({});
  });

  it("while recording, recorded times override the baked ones so the badge can be tried at once", () => {
    const baked = { "w3-1": 60_000, "w3-2": 80_000 };
    const recorded = { "w3-1": 50_000 };
    expect(activeTargets(baked, recorded, false)).toEqual(baked);
    expect(activeTargets(baked, recorded, true)).toEqual({ "w3-1": 50_000, "w3-2": 80_000 });
  });

  it("exports paste-ready lines for targetTimes.ts, in play order, with names and m:ss", () => {
    const text = exportTargets({ "w4-2": 71_000, "w3-1": 52_340 });
    expect(text).toBe(['  "w3-1": 52340, // Snowy Foothills 0:52', '  "w4-2": 71000, // Coral Drop 1:11'].join("\n"));
    expect(exportTargets({})).toBe("");
  });
});

describe("auto-saving a target while recording", () => {
  it("saves a run when the level has no target yet", () => {
    const st = new FakeStorage();
    expect(autoRecordTarget(st, "w3-1", 52_000, {})).toEqual({ saved: true, previousMs: null });
    expect(loadRecorded(st)).toEqual({ "w3-1": 52_000 });
  });

  it("saves only a run faster than the target in force (recorded, else baked)", () => {
    const st = new FakeStorage();
    const baked = { "w3-1": 50_000 };
    expect(autoRecordTarget(st, "w3-1", 55_000, baked)).toEqual({ saved: false, previousMs: 50_000 });
    expect(loadRecorded(st)).toEqual({});
    expect(autoRecordTarget(st, "w3-1", 48_000, baked)).toEqual({ saved: true, previousMs: 50_000 });
    expect(autoRecordTarget(st, "w3-1", 49_000, baked)).toEqual({ saved: false, previousMs: 48_000 });
    expect(autoRecordTarget(st, "w3-1", 48_000, baked)).toEqual({ saved: false, previousMs: 48_000 });
    expect(autoRecordTarget(st, "w3-1", 46_500, baked)).toEqual({ saved: true, previousMs: 48_000 });
    expect(loadRecorded(st)).toEqual({ "w3-1": 46_500 });
  });
});
