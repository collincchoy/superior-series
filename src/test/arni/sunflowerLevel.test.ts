import { describe, expect, it } from "vitest";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { levelScreens } from "../../lib/arni/level/budget.js";
import { isEnemyKind } from "../../lib/arni/combat.js";

const def = levelById("w4b-1")!;
const level = parseLevel(def.rows);

describe("w4b-1 Sunflowers", () => {
  it("is a real level, not World 3's placeholder", () => {
    expect(def.rows.join("")).toContain("8");
    expect(def.rows.join("\n")).not.toContain("PLACEHOLDER");
  });

  it("is about as long as a World 3 level", () => {
    expect(level.width).toBeGreaterThanOrEqual(120);
    expect(level.width).toBeLessThanOrEqual(190);
  });

  it("teaches the flower: the first one is over safe ground, the first chain is over a pit", () => {
    const flowers = level.spawns.filter((s) => s.kind === "sunflower").sort((a, b) => a.tx - b.tx);
    expect(flowers.length).toBeGreaterThanOrEqual(8);
    const first = flowers[0];
    // ground under the first flower's column (nothing to fall into)
    expect(level.tiles[13][first.tx]).toBe("ground");
    const chain = flowers.filter((f) => f.tx > 36 && f.tx < 60);
    expect(chain.length).toBeGreaterThanOrEqual(3);
    for (const f of chain) expect(level.tiles[13][f.tx]).toBeNull();
  });

  it("has a road of flowers over the field's minions, both spotters and the first thorn pit (part 3)", () => {
    const road = level.spawns.filter((s) => s.kind === "sunflower" && s.ty === 9).map((s) => s.tx);
    const from = Math.min(...road);
    const to = Math.max(...road) + 2;
    const under = level.spawns.filter((s) => isEnemyKind(s.kind) && s.tx >= from && s.tx < to);
    expect(under.length).toBeGreaterThanOrEqual(4);
    expect(level.tiles[level.height - 1].slice(from, to)).toContain("thorns");
    // the field below isn't pens: its only walls are the two at the pit
    expect(level.tiles[11].slice(from, to).filter((k) => k === "ground").length).toBe(2);
  });

  it("thorn pits are two tiles deep, so running through one means climbing out", () => {
    level.tiles[level.height - 1].forEach((k, tx) => {
      if (k !== "thorns") return;
      expect([level.tiles[12][tx], level.tiles[13][tx]], `col ${tx}`).toEqual([null, null]);
    });
  });

  it("uses only minions that have painted art in this world", () => {
    const kinds = new Set(level.spawns.filter((s) => isEnemyKind(s.kind)).map((s) => s.kind));
    for (const k of kinds) expect(["bunchling", "peelback", "spotter"]).toContain(k);
    expect(kinds.size).toBe(3);
  });

  it("sits in the 4-B density band", () => {
    const per = placedMinions(level) / levelScreens(level);
    expect(per).toBeGreaterThanOrEqual(1.5);
    expect(per).toBeLessThanOrEqual(2.5);
  });
});
