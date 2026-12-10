import { describe, it, expect } from "vitest";
import { mapTitleY, moveInButtonY, MOVE_IN_HEIGHT, MOVE_IN_PULSE, SUMMARY_LINE_BOTTOM, MAP_ROW_Y } from "../../lib/arni/mapLabels.js";

describe("level map titles", () => {
  it("live (preview off) keeps the original title heights", () => {
    expect(mapTitleY("region0", false)).toBe(150);
    expect(mapTitleY("region1", false)).toBe(416);
    expect(mapTitleY("world", false)).toBe(280);
  });
  it("preview lifts them clear of Arni's marker", () => {
    expect(mapTitleY("region0", true)).toBe(140);
    expect(mapTitleY("region1", true)).toBe(406);
    expect(mapTitleY("world", true)).toBe(140);
  });
});

describe("the Move into the World Hub button", () => {
  it("sits below the summary line, even at the top of its pulse", () => {
    const top = moveInButtonY() - (MOVE_IN_HEIGHT * MOVE_IN_PULSE) / 2;
    expect(top).toBeGreaterThan(SUMMARY_LINE_BOTTOM);
  });
  it("stays well above the first row of levels", () => {
    const bottom = moveInButtonY() + (MOVE_IN_HEIGHT * MOVE_IN_PULSE) / 2;
    expect(bottom).toBeLessThan(MAP_ROW_Y[0] - 60);
  });
});
