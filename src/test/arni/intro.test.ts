import { describe, it, expect } from "vitest";
import { INTRO_CARDS } from "../../lib/arni/intro.js";
import { ASSETS } from "../../lib/arni/assets.js";

describe("the 'Rex escaped!' intro", () => {
  it("is 3–4 short cards", () => {
    expect(INTRO_CARDS.length).toBeGreaterThanOrEqual(3);
    expect(INTRO_CARDS.length).toBeLessThanOrEqual(4);
    for (const c of INTRO_CARDS) {
      expect(c.title.length).toBeGreaterThan(0);
      expect(c.text.length).toBeLessThanOrEqual(90); // one or two lines, big type
    }
  });

  it("only uses art that exists", () => {
    for (const c of INTRO_CARDS) for (const p of c.props) expect(ASSETS[p.key], p.key).toBeDefined();
  });
});
