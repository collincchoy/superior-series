import { describe, it, expect } from "vitest";
import { PAUSE_OPTIONS, moveSelection, pauseOptions } from "../../lib/arni/menu.js";

describe("pause menu", () => {
  it("offers resume, checkpoint, restart, level map, then music & sound toggles — resume first", () => {
    expect(PAUSE_OPTIONS.map((o) => o.id)).toEqual(["resume", "checkpoint", "restart", "levels", "music", "sfx"]);
  });

  it("in the World Hub there's no checkpoint, restart or level map to go back to", () => {
    expect(pauseOptions("hub").map((o) => o.id)).toEqual(["resume", "music", "sfx"]);
    expect(pauseOptions("level")).toEqual(PAUSE_OPTIONS);
  });

  it("in the World Hub with babies hatched, Buddies opens the Buddy Book (never in a level)", () => {
    expect(pauseOptions("hub", { buddies: true }).map((o) => o.id)).toEqual(["resume", "buddies", "music", "sfx"]);
    expect(pauseOptions("level", { buddies: true })).toEqual(PAUSE_OPTIONS);
  });

  it("moves selection and wraps around", () => {
    expect(moveSelection(0, 1, 3)).toBe(1);
    expect(moveSelection(2, 1, 3)).toBe(0);
    expect(moveSelection(0, -1, 3)).toBe(2);
  });
});
