import { describe, it, expect } from "vitest";
import { SPEED_LINE, PALE_SKY, contrastRatio } from "../../lib/arni/speedLines.js";

describe("boss speed lines", () => {
  it("read against the pale sky (at least 4.5:1) and are thicker than the old 7px", () => {
    expect(contrastRatio(SPEED_LINE.color, PALE_SKY)).toBeGreaterThanOrEqual(4.5);
    expect(SPEED_LINE.thickness).toBeGreaterThan(7);
    expect(SPEED_LINE.alpha).toBeGreaterThanOrEqual(0.85);
  });
  it("the old white bars did not", () => {
    expect(contrastRatio(0xffffff, PALE_SKY)).toBeLessThan(2);
  });
});
