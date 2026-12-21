import { describe, it, expect } from "vitest";
import { EXIT, FRAME_GOAL, eggsHome, framePortalRect, goalArtOf, portalRect } from "../../lib/arni/exit.js";
import { GALLERY_ART, galleryAssetList } from "../../lib/arni/galleryArt.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { exitAssetList } from "../../lib/arni/exitArt.js";

describe("the exit gate (Arni 2: where a level without a boss ends)", () => {
  it("Arni has to step into the opening, not just brush the stone", () => {
    const frame = exitAssetList().filter((a) => a.key === "exit-portal-frame")[0];
    const r = portalRect(1000, 600);
    expect(r.bottom).toBe(600);
    expect(r.right - r.left).toBeLessThan(frame.width * 0.7);
    expect((r.left + r.right) / 2).toBe(1000);
    expect(600 - r.top).toBeLessThan(frame.height);
  });
});

describe("bringing the eggs home", () => {
  it("each egg found this level flies into the gate in turn, and is counted", () => {
    const plan = eggsHome([true, false, true]);
    expect(plan.flights.map((f) => f.egg)).toEqual([0, 2]);
    expect(plan.flights.map((f) => f.count)).toEqual([1, 2]);
    expect(plan.flights[1].atMs - plan.flights[0].atMs).toBe(EXIT.eggGapMs);
  });

  it("then Arni steps through once the last egg is in", () => {
    const plan = eggsHome([true, true, true]);
    const last = plan.flights[plan.flights.length - 1];
    expect(plan.stepInMs).toBeGreaterThanOrEqual(last.atMs + EXIT.flightMs);
    expect(plan.doneMs).toBeGreaterThan(plan.stepInMs);
  });

  it("is short: three eggs take under three seconds, and no eggs barely pauses", () => {
    expect(eggsHome([true, true, true]).doneMs).toBeLessThanOrEqual(3000);
    const none = eggsHome([false, false, false]);
    expect(none.flights).toEqual([]);
    expect(none.doneMs).toBeLessThanOrEqual(1000);
  });
});

describe("the painting-frame goal (a LevelDef.goalArt option)", () => {
  it("is the gate unless a level asks for the frame, and only Starry Night does", () => {
    expect(goalArtOf({})).toBe("gate");
    expect(goalArtOf({ goalArt: "frame" })).toBe("frame");
    expect(goalArtOf(undefined)).toBe("gate");
    expect(levelById("w4b-2")?.goalArt).toBe("frame");
    expect(levelById("w4b-1")?.goalArt).toBeUndefined();
  });

  it("is touched inside the picture, feet on the ground, within the painted frame's size", () => {
    const art = galleryAssetList().filter((a) => a.key === GALLERY_ART.goalFrame)[0];
    expect(FRAME_GOAL.width).toBe(art.width);
    expect(FRAME_GOAL.height).toBe(art.height);
    const r = framePortalRect(1000, 600);
    expect(r.bottom).toBe(600);
    expect((r.left + r.right) / 2).toBe(1000);
    expect(r.right - r.left).toBeLessThan(art.width);
    expect(600 - r.top).toBeLessThan(art.height);
  });
});
