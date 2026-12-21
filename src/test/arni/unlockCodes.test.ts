import { describe, it, expect } from "vitest";
import { babyById } from "../../lib/arni/babies.js";
import { setBuddy } from "../../lib/arni/buddy.js";
import { carryOverV1 } from "../../lib/arni/carryOver.js";
import { canContinue, emptySave, hasSave, resetSave, type SaveData } from "../../lib/arni/save.js";
import { loadPreviewSave, updatePreviewSave } from "../../lib/arni/saveStore.js";
import * as v1 from "../../lib/arni/saveV1.js";
import { moveIn, startScreen } from "../../lib/arni/hub.js";
import { tourStep } from "../../lib/arni/tour.js";
import { CODE_KEYS, CODE_LENGTH, UNLOCK_CODES, codeKey, giftHint, redeemCode, type UnlockCode } from "../../lib/arni/unlockCodes.js";
import { VIEW_WIDTH } from "../../lib/arni/constants.js";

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

const fresh = (): SaveData => emptySave("w1-1");
const CODES: [UnlockCode, string][] = [["MADI", "madi"], ["ELLA", "ella"], ["MAKA", "makayla"]];

function redeemed(code: string, s = fresh()): SaveData {
  const r = redeemCode(s, code);
  if (r.kind === "unknown") throw new Error(`${code} isn't a code`);
  return r.save;
}

describe("unlock codes", () => {
  it("each code gives its own kid's buddy", () => {
    expect(Object.keys(UNLOCK_CODES).sort()).toEqual(["ELLA", "MADI", "MAKA"]);
    for (const [code, id] of CODES) {
      const r = redeemCode(fresh(), code);
      expect(r.kind).toBe("new");
      if (r.kind === "unknown") continue;
      expect(r.baby.id).toBe(id);
      expect(r.save.gifts).toEqual([id]);
    }
  });

  it("doesn't mind small letters or spaces", () => {
    expect(redeemCode(fresh(), " madi ").kind).toBe("new");
    expect(redeemCode(fresh(), "Ella").kind).toBe("new");
  });

  it("says no to anything else, including names every object has", () => {
    for (const bad of ["", "MAD", "ZZZZ", "MAKAYLA", "toString", "constructor"]) expect(redeemCode(fresh(), bad).kind, bad).toBe("unknown");
  });

  it("a code used twice is recognised and gives nothing twice", () => {
    const s = redeemed("MADI");
    const again = redeemCode(s, "MADI");
    expect(again.kind).toBe("already");
    expect(again.kind !== "unknown" && again.save).toBe(s);
  });

  it("all three can be collected on one device", () => {
    expect(redeemed("MAKA", redeemed("ELLA", redeemed("MADI"))).gifts).toEqual(["madi", "ella", "makayla"]);
  });

  it("doesn't swap the buddy you have", () => {
    const s = redeemed("MADI", { ...fresh(), buddy: "pip", hatched: { "w1-1#goal": "pip" } });
    expect(s.buddy).toBe("pip");
  });

  it("the reward says where to find the buddy: after the first hatch, or in the Buddy Book right away", () => {
    const madi = babyById("madi")!;
    expect(giftHint(redeemed("MADI"), madi)).toBe("Hatch your first baby, then find Madi in the Buddy Book!");
    expect(giftHint(redeemed("MADI", { ...fresh(), hatched: { "w1-1#goal": "pip" } }), madi)).toBe("Find Madi any time in the Buddy Book!");
  });
});

describe("a player who beat all of Arni 1 (the launch sheet's kids)", () => {
  const veteran = () => {
    const st = new FakeStorage();
    const best: v1.SaveData["best"] = {};
    v1.V1_LEVEL_IDS.forEach((_, i) => (best[i] = { eggs: 3, coins: 5, trophies: { rex: true, eggs: true, coins: true } }));
    v1.storeSave(st, { version: 1, unlocked: v1.V1_LEVEL_IDS.length, best });
    // At launch, before the start menu.
    expect(carryOverV1(st)).toBe(true);
    return st;
  };
  const redeem = (st: FakeStorage) => updatePreviewSave(st, (s) => redeemed("MADI", s));

  it("code first: still Continue, the story, and Nana Tess's guided first hatch", () => {
    const st = veteran();
    const before = loadPreviewSave(st);
    redeem(st);
    expect(canContinue(st)).toBe(true);
    const s = updatePreviewSave(st, moveIn);
    expect(s).toEqual({ ...before, movedIn: true, gifts: ["madi"] });
    expect(startScreen(s, true)).toBe("intro");
    expect(s.buddy).toBeNull();
    expect(tourStep(s)).toBe("nest");
  });

  it("game first: a code typed halfway leaves the guide where it was", () => {
    const st = veteran();
    const step = tourStep(updatePreviewSave(st, moveIn));
    expect(tourStep(redeem(st))).toBe(step);
  });
});

describe("typing a code", () => {
  it("takes letters, up to the code's length, and rubs out the last", () => {
    expect(codeKey("", "m")).toBe("M");
    expect(codeKey("MAD", "I")).toBe("MADI");
    expect(codeKey("MADI", "X")).toBe("MADI");
    expect(codeKey("MAD", "Backspace")).toBe("MA");
    expect(codeKey("", "Backspace")).toBe("");
    for (const other of ["Shift", "1", " ", "é", "Enter"]) expect(codeKey("MA", other), other).toBe("MA");
  });

  it("every code can be typed: right length, letters only", () => {
    for (const code of Object.keys(UNLOCK_CODES)) expect(code).toMatch(new RegExp(`^[A-Z]{${CODE_LENGTH}}$`));
  });

  it("the on-screen keys have every letter once, big enough to tap, inside the screen, never overlapping", () => {
    expect(CODE_KEYS.filter((k) => k.key !== "Backspace").map((k) => k.key).sort().join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    expect(CODE_KEYS.some((k) => k.key === "Backspace")).toBe(true);
    CODE_KEYS.forEach((k, i) => {
      expect(Math.min(k.w, k.h)).toBeGreaterThanOrEqual(76);
      expect(k.x - k.w / 2).toBeGreaterThanOrEqual(20);
      expect(k.x + k.w / 2).toBeLessThanOrEqual(VIEW_WIDTH - 20);
      expect(k.y + k.h / 2).toBeLessThanOrEqual(700);
      for (const o of CODE_KEYS.slice(i + 1)) {
        expect(Math.abs(k.x - o.x) >= (k.w + o.w) / 2 || Math.abs(k.y - o.y) >= (k.h + o.h) / 2, `${k.key}/${o.key}`).toBe(true);
      }
    });
  });
});

describe("gifts in the save", () => {
  it("stay, along with a special buddy, after closing the game", () => {
    const st = new FakeStorage();
    updatePreviewSave(st, (s) => setBuddy(redeemed("MAKA", s), "makayla"));
    const s = loadPreviewSave(st);
    expect(s.gifts).toEqual(["makayla"]);
    expect(s.buddy).toBe("makayla");
  });

  it("a save from before codes loads with none, and junk is dropped", () => {
    const st = new FakeStorage();
    updatePreviewSave(st, (s) => s);
    const key = [...st.data.keys()][0];
    const put = (gifts: unknown, buddy: string | null = null) => st.setItem(key, JSON.stringify({ ...fresh(), gifts, buddy }));
    put(undefined);
    expect(loadPreviewSave(st).gifts).toEqual([]);
    put("madi");
    expect(loadPreviewSave(st).gifts).toEqual([]);
    put(["pip", "madi", "madi", 3, "rocco"], "ella");
    expect(loadPreviewSave(st)).toMatchObject({ gifts: ["madi"], buddy: null });
  });

  it("a code typed before the first game leaves New Game (and the story) in place, and the gift is kept", () => {
    const st = new FakeStorage();
    expect(canContinue(st)).toBe(false);
    updatePreviewSave(st, (s) => redeemed("MADI", s));
    expect(hasSave(st)).toBe(true);
    expect(canContinue(st)).toBe(false);
    const s = updatePreviewSave(st, (x) => ({ ...x, movedIn: true }));
    expect(startScreen(s, true)).toBe("intro");
    expect(s.gifts).toEqual(["madi"]);
    expect(canContinue(st)).toBe(true);
  });

  it("a save with levels beaten can be continued, and a reset wipes the gifts too", () => {
    const st = new FakeStorage();
    updatePreviewSave(st, (s) => ({ ...redeemed("MADI", s), levels: { "w1-1": { eggs: [], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } } } }));
    expect(canContinue(st)).toBe(true);
    resetSave(st);
    expect(loadPreviewSave(st).gifts).toEqual([]);
  });
});
