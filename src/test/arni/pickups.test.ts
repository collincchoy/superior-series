import { describe, it, expect } from "vitest";
import { addCoins, collectEgg, initialScore } from "../../lib/arni/pickups.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";

describe("score", () => {
  const level = parseLevel(["P.o.E..E", "########"]);

  it("starts empty and knows how many eggs are hidden in the level", () => {
    expect(initialScore(level)).toEqual({ coins: 0, eggs: 0, eggsTotal: 2, eggsFound: [false, false] });
  });

  it("adds coins", () => {
    expect(addCoins(initialScore(level), 3).coins).toBe(3);
  });

  it("remembers which egg was found", () => {
    const s = collectEgg(initialScore(level), 1);
    expect(s.eggsFound).toEqual([false, true]);
    expect(s.eggs).toBe(1);
  });

  it("counts each egg once and ignores unknown egg indexes", () => {
    let s = collectEgg(initialScore(level), 0);
    s = collectEgg(s, 0);
    s = collectEgg(s, 5);
    expect(s.eggs).toBe(1);
    s = collectEgg(s, 1);
    expect(s.eggs).toBe(2);
  });
});
