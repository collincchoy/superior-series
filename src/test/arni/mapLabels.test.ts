import { describe, it, expect } from "vitest";
import { mapTitleY, MEDAL_ABOVE, MEDAL_R, MEDAL_TOP, NODE_R, MAP_ROW_Y } from "../../lib/arni/mapLabels.js";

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

describe("the trophy medals over the first row", () => {
  it("uses the real medal geometry: the first row's medals reach up to MEDAL_TOP", () => {
    expect(MEDAL_TOP).toBe(MAP_ROW_Y[0] - NODE_R - MEDAL_ABOVE - MEDAL_R);
    expect(MEDAL_TOP).toBeLessThan(MAP_ROW_Y[0] - NODE_R);
  });
});
