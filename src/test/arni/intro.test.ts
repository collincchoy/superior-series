import { describe, it, expect } from "vitest";
import { introCards } from "../../lib/arni/intro.js";
import { ASSETS } from "../../lib/arni/assets.js";

describe("the 'Rex escaped!' intro", () => {
  it("is 3–4 short cards", () => {
    for (const eggs of [0, 1, 4]) {
      const cards = introCards(eggs);
      expect(cards.length).toBeGreaterThanOrEqual(3);
      expect(cards.length).toBeLessThanOrEqual(4);
      for (const c of cards) {
        expect(c.title.length).toBeGreaterThan(0);
        expect(c.text.length).toBeLessThanOrEqual(90); // one or two lines, big type
      }
    }
  });

  it("only uses art that exists", () => {
    for (const eggs of [0, 1, 4]) for (const c of introCards(eggs)) for (const p of c.props) expect(ASSETS[p.key], p.key).toBeDefined();
  });

  it("says how many eggs Arni held onto and sends him to the nest to hatch them", () => {
    const cards = introCards(4);
    expect(cards.some((c) => /4 eggs/.test(c.title + c.text))).toBe(true);
    expect(cards.some((c) => /hatch/i.test(c.text))).toBe(true);
    expect(cards.some((c) => /buddy/i.test(c.title + c.text))).toBe(true);
    expect(cards[cards.length - 1].text).toMatch(/nest/i);
    expect(introCards(1).some((c) => /1 egg\b/.test(c.title + c.text))).toBe(true);
  });

  it("with no eggs saved, it ends at the doors instead", () => {
    const cards = introCards(0);
    expect(cards.some((c) => /eggs? (Arni )?held/i.test(c.title + c.text))).toBe(false);
    expect(cards[cards.length - 1].text).toMatch(/door/i);
  });
});
