import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { AMBER_CHARS } from "../../lib/arni/level/legend.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { abilitiesInReach, jumpReach, reachableCells, unreachableThings } from "../../lib/arni/level/reachability.js";
import {
  grantPower,
  hasPower,
  initialPowers,
  lastsWholeLevel,
  loseTimedPowers,
  POWER_INFO,
  powerAssetList,
  specialButtonFace,
  specialPower,
  tickPowers,
  tryBreathe,
} from "../../lib/arni/powerups.js";
import { FREEZE, frozenBlockRect, thawing } from "../../lib/arni/iceBreath.js";
import { ASSET_DIR } from "../../lib/arni/assets.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { ICE_BREATH_TEST_LEVEL } from "../../lib/arni/level/levels/iceBreathTestLevel.js";

const key = (tx: number, ty: number) => `${tx},${ty}`;

describe("the ice breath power", () => {
  it("comes from an amber marked i", () => {
    expect(AMBER_CHARS.i).toBe("iceBreath");
  });

  it("is a SPECIAL power that lasts the whole level and survives losing all hearts", () => {
    expect(POWER_INFO.iceBreath.slot).toBe("special");
    expect(lastsWholeLevel("iceBreath")).toBe(true);
    const p = grantPower(initialPowers(), "iceBreath");
    expect(hasPower(tickPowers(p, 600000), "iceBreath")).toBe(true);
    expect(hasPower(loseTimedPowers(p), "iceBreath")).toBe(true);
  });

  it("takes the SPECIAL slot from another level-long power (one at a time)", () => {
    let p = grantPower(initialPowers(), "jetpack");
    p = grantPower(p, "iceBreath");
    expect(hasPower(p, "jetpack")).toBe(false);
    expect(specialPower(p)).toBe("iceBreath");
    // A fire roar sits on top of it, and ice breath comes back after.
    p = grantPower(p, "fire", 1000);
    expect(specialPower(p)).toBe("fire");
    expect(specialPower(tickPowers(p, 1500))).toBe("iceBreath");
  });

  it("shows on the SPECIAL button with its pickup icon", () => {
    const face = specialButtonFace(grantPower(initialPowers(), "iceBreath").timers);
    expect(face?.power).toBe("iceBreath");
    expect(face?.icon).toBe("powerup-iceBreath");
    expect(face?.label).toBe("ICE");
  });

  it("has its icon in the preview art list, and the file exists", () => {
    const icon = powerAssetList().filter((a) => a.key === "powerup-iceBreath")[0];
    expect(icon).toBeDefined();
    expect(existsSync(resolve("public", ASSET_DIR, icon.file))).toBe(true);
  });

  it("one puff per press, with a short wait between", () => {
    const p = grantPower(initialPowers(), "iceBreath");
    const first = tryBreathe(p);
    expect(first.breathed).toBe(true);
    expect(tryBreathe(first.powers).breathed).toBe(false);
    expect(tryBreathe(tickPowers(first.powers, 1000)).breathed).toBe(true);
    expect(tryBreathe(initialPowers()).breathed).toBe(false);
  });
});

describe("frozen minions", () => {
  it("stay frozen for about 6 s, flickering near the end", () => {
    expect(FREEZE.ms).toBeGreaterThanOrEqual(5000);
    expect(FREEZE.ms).toBeLessThanOrEqual(7000);
    expect(thawing(FREEZE.ms)).toBe(false);
    expect(thawing(FREEZE.thawWarnMs - 1)).toBe(true);
    expect(thawing(0)).toBe(false); // already thawed
  });

  it("become a block one tile wide, sitting where the minion stood", () => {
    const r = frozenBlockRect(200, 640);
    expect(r).toEqual({ left: 200 - T / 2, right: 200 + T / 2, top: 640 - T, bottom: 640 });
  });
});

describe("reachability with ice breath", () => {
  // The egg's ledge is 5 rows up: one too high for a charged jump, but a frozen minion is a step.
  // (The amber is far from the ledge, so standing on it doesn't help.)
  const rows = [
    "............",
    ".........E..",
    "........####",
    "............",
    ".i..........",
    "............",
    "P......g....",
    "############",
  ];

  it("a frozen minion is a step up, once Arni has the power", () => {
    const l = parseLevel(rows);
    const egg = key(9, 1);
    expect(reachableCells(l, jumpReach()).has(egg)).toBe(false);
    expect(reachableCells(l, jumpReach(), new Set(["iceBreath"])).has(egg)).toBe(true);
    expect(abilitiesInReach(l, jumpReach()).has("iceBreath")).toBe(true);
    expect(unreachableThings(l, jumpReach())).toEqual([]);
  });

  it("without the amber the egg stays out of reach", () => {
    const l = parseLevel(rows.map((r) => r.replace("i", ".")));
    expect(unreachableThings(l, jumpReach()).map((u) => u.what)).toContain("egg");
  });

  it("the ice breath sandbox is fully reachable and has the power to try", () => {
    const l = parseLevel(ICE_BREATH_TEST_LEVEL);
    expect(Object.keys(l.amberContents).map((k) => l.amberContents[k])).toContain("iceBreath");
    expect(unreachableThings(l, jumpReach())).toEqual([]);
  });
});
