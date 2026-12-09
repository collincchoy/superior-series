import { describe, it, expect } from "vitest";
import { mapTitleY } from "../../lib/arni/mapLabels.js";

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
