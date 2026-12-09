import { describe, it, expect } from "vitest";
import { DECORATIONS, decorAssetList, hubDecorations } from "../../lib/arni/decorations.js";
import { GOAT_STATUE_HINT, pressGoatStatue } from "../../lib/arni/goatStatue.js";
import { applyDevAction, devAction, hubDoors, withoutDevAction } from "../../lib/arni/hub.js";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { KEEP_WORLD } from "../../lib/arni/level/levels/index.js";
import { keepAssetList, KEEP_ART } from "../../lib/arni/keepArt.js";
import { needsReskin } from "../../lib/arni/goatArt.js";
import { emptySave } from "../../lib/arni/save.js";

describe("the hub goat statue (a decoration, worked out from the save)", () => {
  const statue = DECORATIONS.filter((d) => d.id === "goatStatue")[0];

  it("is hidden until Goat Keep is found, then appears", () => {
    const s = emptySave("w1-1");
    expect(hubDecorations(s)).not.toContain("goatStatue");
    expect(hubDecorations({ ...s, goatKeepFound: true })).toContain("goatStatue");
  });

  it("draws the Keep's stone goat, which is loaded with the Keep art (not twice, not from the live manifest)", () => {
    expect(statue.asset).toBe(KEEP_ART.goatStatue);
    expect(keepAssetList().some((a) => a.key === statue.asset)).toBe(true);
    expect(decorAssetList().some((a) => a.key === statue.asset)).toBe(false);
  });

  it("stands on the ground near the Keep's hub door (up on its branch)", () => {
    const keep = hubDoors(parseLevel(HUB_LEVEL)).filter((d) => d.world === KEEP_WORLD)[0];
    const keepDoorX = (keep.tx + 0.5) * 64;
    expect(Math.abs(statue.x - keepDoorX)).toBeLessThan(4 * 64);
  });
});

describe("pressing WHIP at the goat statue", () => {
  const found = { ...emptySave("w1-1"), goatKeepFound: true };

  it("gives a one-line hint while goat mode is locked, and changes nothing", () => {
    const r = pressGoatStatue(found);
    expect(r.kind).toBe("hint");
    expect(GOAT_STATUE_HINT).toMatch(/Goat King/);
    expect(GOAT_STATUE_HINT).not.toContain("\n");
    if (r.kind === "hint") expect(r.text).toBe(GOAT_STATUE_HINT);
  });

  it("toggles goat mode on and off once it's unlocked, touching nothing else", () => {
    const unlocked = { ...found, goatModeUnlocked: true };
    const on = pressGoatStatue(unlocked);
    expect(on.kind).toBe("toggled");
    if (on.kind !== "toggled") return;
    expect(on.on).toBe(true);
    expect(on.save).toEqual({ ...unlocked, goatModeOn: true });
    const off = pressGoatStatue(on.save);
    expect(off.kind === "toggled" && off.on).toBe(false);
    if (off.kind === "toggled") expect(off.save).toEqual(unlocked);
  });

  it("a toggle makes the running skin stale, so everything reskins (preview only)", () => {
    expect(needsReskin(false, { goatModeOn: true }, true)).toBe(true);
    expect(needsReskin(false, { goatModeOn: true }, false)).toBe(false);
  });
});

describe("?dev=goatking (preview-only shortcut)", () => {
  it("is recognised and dropped from the URL like the other dev shortcuts", () => {
    expect(devAction("?preview=on&dev=goatking")).toBe("goatking");
    expect(devAction("?dev=goat")).toBe("goat");
    expect(withoutDevAction("?preview=on&dev=goatking")).toBe("?preview=on");
    expect(withoutDevAction("?dev=goatking")).toBe("");
  });

  it("finds the Keep and unlocks goat mode, leaving it off", () => {
    const s = applyDevAction(emptySave("w1-1"), "goatking");
    expect(s.goatKeepFound).toBe(true);
    expect(s.goatModeUnlocked).toBe(true);
    expect(s.goatModeOn).toBe(false);
    expect(s.unlocked).toContain("w3b-1");
  });

  it("keeps the other shortcuts working", () => {
    expect(applyDevAction(emptySave("w1-1"), "goat").goatModeOn).toBe(true);
    expect(applyDevAction({ ...emptySave("w1-1"), goatModeOn: true }, "nogoat").goatModeOn).toBe(false);
    expect(applyDevAction(emptySave("w1-1"), "keep").goatKeepFound).toBe(true);
    expect(applyDevAction({ ...emptySave("w1-1"), goatKeepFound: true }, "nokeep").goatKeepFound).toBe(false);
  });
});
