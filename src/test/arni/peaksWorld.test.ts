import { describe, it, expect } from "vitest";
import { backdropFor } from "../../lib/arni/backdrop.js";
import { themed } from "../../lib/arni/assets.js";
import { songForLevel } from "../../lib/arni/audio/music.js";
import { WORLDS, levelById } from "../../lib/arni/level/levels/index.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { peaksExtraAssetList } from "../../lib/arni/peaksExtraArt.js";
import { ASSETS } from "../../lib/arni/assets.js";

const sizeOf = (key: string) =>
  [...peaksAssetList(), ...peaksExtraAssetList()].filter((a) => a.key === key)[0] ??
  (key in ASSETS ? ASSETS[key as keyof typeof ASSETS] : undefined);

describe("World 3: Frozen Peaks", () => {
  it("is a world in the Peaks theme", () => {
    expect(WORLDS.filter((w) => w.id === 3)[0]).toMatchObject({ name: "Frozen Peaks", theme: "peaks" });
  });

  it("plays the Peaks tune", () => {
    expect(songForLevel("peaks")).toBe("peaks");
    expect(songForLevel("volcano")).toBe("volcano");
    expect(songForLevel("factory")).toBe("factory");
  });

  it("draws its own snowy terrain, the same size as the volcano's", () => {
    expect(themed("ground-top", "peaks")).toBe("peaks-t-ground-top");
    expect(themed("branch-mid", "peaks")).toBe("peaks-t-ledge-mid");
    expect(themed("thorns", "peaks")).toBe("peaks-t-spikes");
    expect(themed("lava", "peaks")).toBe("peaks-t-slush");
    expect(themed("platform", "peaks")).toBe("peaks-t-platform");
    // Ice and the rest are already World 3's own.
    expect(themed("peaks-ice-top", "peaks")).toBe("peaks-ice-top");
    expect(themed("checkpoint", "peaks")).toBe("checkpoint");
  });

  it("v1's themes draw what they always drew", () => {
    expect(themed("ground-top", "volcano")).toBe("ground-top");
    expect(themed("ground-top", "factory")).toBe("f-ground-top");
  });
});

describe("backdrops", () => {
  it("v1's themes keep their sky and hills", () => {
    expect(backdropFor("volcano")).toMatchObject({ sky: "bg-sky", far: "bg-jungle" });
    expect(backdropFor("factory")).toMatchObject({ sky: "bg-factory-wall", far: "bg-factory" });
  });

  it("the Peaks have snowy mountains; a climb gets the cliff, a cave the cave", () => {
    expect(backdropFor("peaks")).toMatchObject({ sky: "peaks-bg-sky", far: "peaks-bg-mountains" });
    expect(backdropFor("peaks", "climb").far).toBe("peaks-x-bg-climb");
    expect(backdropFor("peaks", "cave")).toMatchObject({ sky: "peaks-x-bg-cave", far: "peaks-x-bg-cave-far" });
  });

  it("carries the far layer's height, whichever art list it comes from", () => {
    for (const b of [backdropFor("volcano"), backdropFor("peaks"), backdropFor("peaks", "climb"), backdropFor("peaks", "cave")]) {
      expect(b.farHeight).toBe(sizeOf(b.far)!.height);
      expect(sizeOf(b.sky)).toBeDefined();
    }
  });

  it("The Big Climb uses the cliff backdrop", () => {
    expect(levelById("w3-2")?.backdrop).toBe("climb");
  });
});
