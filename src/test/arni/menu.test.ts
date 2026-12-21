import { describe, it, expect } from "vitest";
import { PAUSE_OPTIONS, moveSelection, pauseOptions } from "../../lib/arni/menu.js";

describe("pause menu", () => {
  it("offers resume, checkpoint, restart, level map, then music & sound toggles — resume first", () => {
    expect(PAUSE_OPTIONS.map((o) => o.id)).toEqual(["resume", "checkpoint", "restart", "levels", "music", "sfx"]);
  });

  it("in the World Hub there's no checkpoint, restart or level map to go back to", () => {
    expect(pauseOptions("hub").map((o) => o.id)).toEqual(["resume", "wishBook", "music", "sfx"]);
    expect(pauseOptions("level")).toEqual(PAUSE_OPTIONS);
  });

  it("in the World Hub with babies hatched, Buddies opens the Buddy Book (never in a level)", () => {
    expect(pauseOptions("hub", { buddies: true }).map((o) => o.id)).toEqual(["resume", "buddies", "wishBook", "music", "sfx"]);
    expect(pauseOptions("level", { buddies: true })).toEqual(PAUSE_OPTIONS);
  });

  it("on touch screens, a Controls switch (pad / buttons) sits just above the music & sound toggles", () => {
    expect(pauseOptions("level", { controls: true }).map((o) => o.id)).toEqual(["resume", "checkpoint", "restart", "levels", "controls", "music", "sfx"]);
    expect(pauseOptions("hub", { controls: true, buddies: true }).map((o) => o.id)).toEqual(["resume", "buddies", "wishBook", "controls", "music", "sfx"]);
    expect(pauseOptions("level").map((o) => o.id)).not.toContain("controls");
  });

  it("once moved into the World Hub, a level's way out is the hub, not the level map", () => {
    const at = (l: ReturnType<typeof pauseOptions>) => l.find((o) => o.id === "levels" || o.id === "hub");
    expect(at(pauseOptions("level", { movedIn: true }))).toEqual({ id: "hub", label: "Return to World Hub" });
    expect(at(pauseOptions("level"))).toEqual({ id: "levels", label: "Level Map" });
    expect(pauseOptions("level", { movedIn: true, controls: true }).map((o) => o.id)).toEqual(["resume", "checkpoint", "restart", "hub", "controls", "music", "sfx"]);
    expect(at(pauseOptions("hub", { movedIn: true }))).toBeUndefined();
  });

  it("at the concert: keep playing, start the show again, or go back to the hub (no checkpoint, no map)", () => {
    expect(pauseOptions("concert").map((o) => o.id)).toEqual(["resume", "restart", "hub", "music", "sfx"]);
    expect(pauseOptions("concert").find((o) => o.id === "restart")?.label).toBe("Restart Show");
    expect(pauseOptions("concert", { movedIn: true, buddies: true })).toEqual(pauseOptions("concert"));
  });

  it("moves selection and wraps around", () => {
    expect(moveSelection(0, 1, 3)).toBe(1);
    expect(moveSelection(2, 1, 3)).toBe(0);
    expect(moveSelection(0, -1, 3)).toBe(2);
  });
});
