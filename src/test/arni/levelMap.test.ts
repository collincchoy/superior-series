import { describe, it, expect } from "vitest";
import { levelBadges } from "../../lib/arni/levelMap.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { PEAKS_ART } from "../../lib/arni/peaksArt.js";
import { EXIT_ART } from "../../lib/arni/exitArt.js";

const nest = levelById("w3-1")!;
const boss = levelById("w3-5")!;
/** levelBadges for a beaten level (never null). */
const shown = (...args: Parameters<typeof levelBadges>) => {
  const b = levelBadges(...args);
  if (!b) throw new Error("expected badges");
  return b;
};

const won = { goal: true, eggs: false, coins: false, foes: true };

describe("what the level map shows for a beaten level (Arni 2 preview)", () => {
  it("each egg on its own: found ones bright, missing ones dim", () => {
    const b = shown(nest, { unlocked: true, trophies: won, eggs: [true, false, true] });
    expect(b.eggs).toEqual([true, false, true]);
  });

  it("a badge per trophy, with the icon the end-of-level screen uses", () => {
    const b = shown(nest, { unlocked: true, trophies: won, eggs: [true, false, true] });
    expect(b.badges.map((x) => [x.icon, x.got])).toEqual([
      [EXIT_ART.portalFrame, true],
      ["banana-bunchling", true],
    ]);
  });

  it("a boss level shows that boss as its goal", () => {
    expect(shown(boss, { unlocked: true, trophies: won, eggs: [false, false, false] }).badges[0].icon).toBe(PEAKS_ART.bananaSplit);
    expect(shown(levelById("w1-1")!, { unlocked: true, trophies: won, eggs: [] }).badges[0].icon).toBe("rex");
  });

  it("spells it out for the selected level, like the end-of-level screen", () => {
    const b = shown(nest, { unlocked: true, trophies: won, eggs: [true, false, true], coins: 41 });
    expect(b.summary).toBe("Eggs 2/3 · Reach the Gate ✓ · All Baddies ✓ · Best coins 41");
    const missed = shown(nest, { unlocked: true, trophies: { ...won, foes: false }, eggs: [true, true, true] });
    expect(missed.summary).toBe("Eggs 3/3 · Reach the Gate ✓ · All Baddies ✗");
  });

  it("an unbeaten level has nothing to show yet", () => {
    expect(levelBadges(nest, { unlocked: true })).toBeNull();
  });
});
