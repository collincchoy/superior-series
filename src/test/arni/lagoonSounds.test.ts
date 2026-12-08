import { describe, it, expect } from "vitest";
import { SFX, SFX_IDS, type SoundId } from "../../lib/arni/audio/sfx.js";
import { BLEAT_VOICE, bleatFor } from "../../lib/arni/audio/bleats.js";
import { renderSfx, type SfxRecipe } from "../../lib/arni/audio/synth.js";

/** The sounds PR 7 added for the Lagoon's gameplay events (the audit is in the PR body). */
const NEW: SoundId[] = ["flop", "deflate", "plunk"];

describe("Lagoon sound effects", () => {
  it("the new recipes exist", () => {
    for (const id of NEW) expect(SFX[id], id).toBeDefined();
  });

  it("each has a goat-mode bleat voice that renders", () => {
    for (const id of NEW) {
      expect(BLEAT_VOICE[id], id).toBeDefined();
      expect(renderSfx(bleatFor(id), 22050).length, id).toBeGreaterThan(0);
    }
  });

  it("they stay cheap for old iPads: short, at most one extra layer", () => {
    for (const id of NEW) {
      expect(SFX[id].ms, id).toBeLessThanOrEqual(400);
      expect(((SFX[id] as SfxRecipe).layers ?? []).length, id).toBeLessThanOrEqual(1);
    }
  });

  it("there is one rumble recipe for floods and tides, with a bellow bleat", () => {
    expect(SFX.floodRumble).toBeDefined();
    expect(BLEAT_VOICE.floodRumble).toBe("bellow");
    expect(SFX_IDS).not.toContain("tideRumble");
  });
});
