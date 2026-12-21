import { describe, it, expect } from "vitest";
import {
  DEV_CONCERT_JUMP,
  DEV_ENDING_JUMP,
  DEV_HOLD_SLOP,
  DEV_SANDBOXES,
  DEV_SAVE_ACTIONS,
  PREVIEW_SANDBOXES,
  inDevCorner,
  isDevKey,
  isConcertJump,
  isEndingJump,
  movedTooFar,
  parseLevelJump,
  queueLevelJump,
  setShowAllDecor,
  takeLevelJump,
  withoutDevParams,
} from "../../lib/arni/devTools.js";
import { showsAllDecor } from "../../lib/arni/decorations.js";
import { isPreview, resolvePreview, setPreview } from "../../lib/arni/preview.js";

function memory() {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
    removeItem: (k: string) => {
      delete data[k];
    },
  };
}

describe("dev panel: opening gesture", () => {
  const canvas = { left: 100, top: 50, width: 1000, height: 500 };

  it("only counts a press in the game picture's top-left corner", () => {
    expect(inDevCorner(110, 60, canvas)).toBe(true);
    expect(inDevCorner(100, 50, canvas)).toBe(true);
    // Just outside the corner zone, or outside the picture altogether (the letterbox).
    expect(inDevCorner(300, 60, canvas)).toBe(false);
    expect(inDevCorner(110, 200, canvas)).toBe(false);
    expect(inDevCorner(90, 60, canvas)).toBe(false);
    expect(inDevCorner(110, 40, canvas)).toBe(false);
  });

  it("keeps a usable corner on a small screen", () => {
    // A phone in landscape: the zone never shrinks below a fingertip.
    const phone = { left: 0, top: 0, width: 400, height: 200 };
    expect(inDevCorner(40, 40, phone)).toBe(true);
  });

  it("cancels the hold if the finger slides (a kid dragging around isn't holding still)", () => {
    expect(movedTooFar({ x: 10, y: 10 }, { x: 12, y: 13 })).toBe(false);
    expect(movedTooFar({ x: 10, y: 10 }, { x: 10 + DEV_HOLD_SLOP + 1, y: 10 })).toBe(true);
  });

  it("opens on a bare backtick, not with modifiers or key repeat", () => {
    const k = (key: string, extra: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; repeat: boolean }> = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, repeat: false, ...extra });
    expect(isDevKey(k("`"))).toBe(true);
    expect(isDevKey(k("~"))).toBe(false);
    expect(isDevKey(k("`", { metaKey: true }))).toBe(false);
    expect(isDevKey(k("`", { ctrlKey: true }))).toBe(false);
    expect(isDevKey(k("`", { repeat: true }))).toBe(false);
  });
});

describe("dev panel: jump to a level", () => {
  it("knows every sandbox, and which ones need the preview's art", () => {
    expect(DEV_SANDBOXES).toContain("test");
    expect(DEV_SANDBOXES).toContain("cutie");
    for (const s of PREVIEW_SANDBOXES) expect(DEV_SANDBOXES).toContain(s);
    expect(PREVIEW_SANDBOXES).not.toContain("test");
    expect(PREVIEW_SANDBOXES).not.toContain("nest");
  });

  it("reads a level number (1-based) or a sandbox name", () => {
    expect(parseLevelJump("3", 10)).toEqual({ levelIndex: 2 });
    expect(parseLevelJump("ice", 10)).toEqual({ levelIndex: -1, devLevel: "ice" });
  });

  it("clamps level numbers to the levels in play and ignores nonsense", () => {
    expect(parseLevelJump("99", 10)).toEqual({ levelIndex: 9 });
    expect(parseLevelJump("0", 10)).toEqual({ levelIndex: 0 });
    expect(parseLevelJump("banana", 10)).toBeNull();
    expect(parseLevelJump("", 10)).toBeNull();
  });

  it("queues a jump for the next boot only (it survives the reload, then it's gone)", () => {
    const session = memory();
    expect(takeLevelJump(session)).toBeNull();
    queueLevelJump(session, "ice");
    expect(takeLevelJump(session)).toBe("ice");
    expect(takeLevelJump(session)).toBeNull();
  });
});

describe("dev panel: show every decoration", () => {
  it("is a switch for this visit, and ?dev=decor still works", () => {
    const session = memory();
    expect(showsAllDecor("", session)).toBe(false);
    setShowAllDecor(session, true);
    expect(showsAllDecor("", session)).toBe(true);
    setShowAllDecor(session, false);
    expect(showsAllDecor("", session)).toBe(false);
    expect(showsAllDecor("?preview=on&dev=decor", session)).toBe(true);
  });
});

describe("dev panel: save shortcuts", () => {
  it("offers every ?dev= save shortcut, each once", () => {
    const actions = DEV_SAVE_ACTIONS.map((a) => a.action).sort();
    expect(actions).toEqual(["beat10", "brent", "concert", "goat", "goatking", "intros", "keep", "nobrent", "noconcert", "nogoat", "nokeep"]);
  });
});

describe("dev panel: preview switch", () => {
  it("turns the preview on and off, remembered like ?preview=", () => {
    const storage = memory();
    setPreview(storage, true);
    expect(resolvePreview("", storage)).toBe(true);
    expect(isPreview()).toBe(true);
    setPreview(storage, false);
    expect(resolvePreview("", storage)).toBe(false);
  });
});

describe("dev panel: reloading", () => {
  it("drops the old dev params so they can't undo what the panel just did", () => {
    expect(withoutDevParams("?preview=on")).toBe("");
    expect(withoutDevParams("?preview=on&dev=goat&level=3")).toBe("");
    expect(withoutDevParams("?utm=x&preview=off&b=2")).toBe("?utm=x&b=2");
    expect(withoutDevParams("?previewer=1")).toBe("?previewer=1");
    expect(withoutDevParams("")).toBe("");
  });
});

describe("dev panel: Beat Sky Rex (play the ending)", () => {
  it("rides the same queued jump as the level picker, with its own name that is not a level or sandbox", () => {
    expect(DEV_ENDING_JUMP).toBe("ending");
    expect(isEndingJump(DEV_ENDING_JUMP)).toBe(true);
    expect(isEndingJump("ice")).toBe(false);
    expect(isEndingJump("3")).toBe(false);
    expect(isEndingJump(null)).toBe(false);
    expect(parseLevelJump(DEV_ENDING_JUMP, 10)).toBeNull();
    expect((DEV_SANDBOXES as readonly string[]).indexOf(DEV_ENDING_JUMP)).toBe(-1);
  });

  it("is taken once by the next boot", () => {
    const session = memory();
    queueLevelJump(session, DEV_ENDING_JUMP);
    expect(takeLevelJump(session)).toBe("ending");
    expect(takeLevelJump(session)).toBeNull();
  });
});

describe("dev panel: the concert", () => {
  it("opens the concert directly with its own jump name, not a level or sandbox", () => {
    expect(DEV_CONCERT_JUMP).toBe("concert");
    expect(isConcertJump("concert")).toBe(true);
    expect(isConcertJump("ending")).toBe(false);
    expect(isConcertJump(null)).toBe(false);
    expect(parseLevelJump(DEV_CONCERT_JUMP, 10)).toBeNull();
    expect((DEV_SANDBOXES as readonly string[]).indexOf(DEV_CONCERT_JUMP)).toBe(-1);
  });
});
