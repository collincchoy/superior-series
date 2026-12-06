import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { ASSETS, spawnTextureKey, tileTextureKey } from "../../lib/arni/assets.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import {
  applyGates,
  collectKey,
  doorGroup,
  doorGroups,
  enoughKeys,
  flipSwitch,
  initialMechanisms,
  mechanismAssetList,
  switchesHit,
  unlockDoor,
} from "../../lib/arni/mechanisms.js";
import { KEYS_TEST_LEVEL } from "../../lib/arni/level/levels/keysTestLevel.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";

// Two doors: a 2-tall one at column 3, a 1-tall one at column 6.
// A 2-tall gate at column 9, a switch at column 11, keys at columns 1 and 2.
const level = parseLevel([
  "...L.......",
  "...L..L..G.",
  "Pqq.......S",
  "#########G#",
]);

describe("the legend", () => {
  it("has keys (q), locked doors (L), switches (S) and gates (G)", () => {
    expect(level.tiles[0][3]).toBe("lockedDoor");
    expect(level.tiles[1][9]).toBe("switchGate");
    expect(level.spawns.filter((s) => s.kind === "key")).toHaveLength(2);
    expect(level.spawns.filter((s) => s.kind === "switch")).toHaveLength(1);
  });

  it("locked doors and closed gates are walls; open gates aren't anything", () => {
    expect(TILE_PROPS.lockedDoor.solid).toBe(true);
    expect(TILE_PROPS.lockedDoor.breakable).toBe(false);
    expect(TILE_PROPS.switchGate.solid).toBe(true);
    expect(TILE_PROPS.switchGateOpen).toEqual({ solid: false, oneWay: false, standable: false, hazard: false, breakable: false });
  });
});

describe("keys and locked doors", () => {
  it("a door is all the door tiles stacked together", () => {
    expect(doorGroup(level, 3, 1).sort((a, b) => a.ty - b.ty)).toEqual([{ tx: 3, ty: 0 }, { tx: 3, ty: 1 }]);
    expect(doorGroup(level, 6, 1)).toEqual([{ tx: 6, ty: 1 }]);
    expect(doorGroup(level, 0, 0)).toEqual([]);
    expect(doorGroups(level)).toHaveLength(2);
  });

  it("Arni starts with no keys and picks them up one by one", () => {
    let m = initialMechanisms();
    expect(m.keys).toBe(0);
    m = collectKey(collectKey(m));
    expect(m.keys).toBe(2);
  });

  it("without a key, the door stays shut", () => {
    const r = unlockDoor(level, initialMechanisms(), 3, 1);
    expect(r.opened).toEqual([]);
    expect(r.level).toBe(level);
  });

  it("with a key, walking into the door opens all of it and uses the key", () => {
    const r = unlockDoor(level, collectKey(initialMechanisms()), 3, 0);
    expect(r.opened).toHaveLength(2);
    expect(r.level.tiles[0][3]).toBeNull();
    expect(r.level.tiles[1][3]).toBeNull();
    expect(r.level.tiles[1][6]).toBe("lockedDoor"); // the other door is still locked
    expect(r.mech.keys).toBe(0);
  });

  it("levels have a key for every door", () => {
    expect(enoughKeys(level)).toBe(true);
    expect(enoughKeys(parseLevel(["P.L", "###"]))).toBe(false);
    for (const l of LEVELS) expect(enoughKeys(parseLevel(l.rows)), l.id).toBe(true);
    expect(enoughKeys(parseLevel(KEYS_TEST_LEVEL))).toBe(true);
  });
});

describe("switches and gates", () => {
  const nowhere = { left: -999, right: -998, top: -999, bottom: -998 };

  it("gates start closed, and a switch flips them open and shut", () => {
    let m = initialMechanisms();
    expect(m.gatesOpen).toBe(false);
    m = flipSwitch(m);
    expect(m.gatesOpen).toBe(true);
    expect(flipSwitch(m).gatesOpen).toBe(false);
  });

  it("opening turns every gate tile into an open gate, closing turns them back", () => {
    const open = applyGates(level, true, nowhere);
    expect(open.level.tiles[1][9]).toBe("switchGateOpen");
    expect(open.level.tiles[3][9]).toBe("switchGateOpen");
    expect(open.changed).toHaveLength(2);
    const shut = applyGates(open.level, false, nowhere);
    expect(shut.level.tiles[1][9]).toBe("switchGate");
    expect(shut.waiting).toBe(false);
  });

  it("a gate never closes on Arni: it waits until he's out of the way", () => {
    const open = applyGates(level, true, nowhere).level;
    const inGate = { left: 9 * T + 10, right: 9 * T + 54, top: T + 4, bottom: 2 * T - 4 };
    const r = applyGates(open, false, inGate);
    expect(r.level.tiles[1][9]).toBe("switchGateOpen");
    expect(r.level.tiles[3][9]).toBe("switchGate");
    expect(r.waiting).toBe(true);
    expect(applyGates(r.level, false, nowhere).level.tiles[1][9]).toBe("switchGate");
  });

  it("the tail whip flips a switch it touches", () => {
    const sw = { left: 10 * T, right: 11 * T + 10, top: 2 * T, bottom: 3 * T };
    expect(switchesHit(level, sw)).toEqual([{ tx: 10, ty: 2 }]);
    expect(switchesHit(level, { left: 0, right: T, top: 2 * T, bottom: 3 * T })).toEqual([]);
  });
});

describe("art (preview only)", () => {
  it("every new tile and spawn has art in the preview list, not the live manifest", () => {
    const list = mechanismAssetList();
    const keys = list.map((a) => a.key);
    for (const k of ["lockedDoor", "switchGate", "switchGateOpen"] as const) expect(keys).toContain(tileTextureKey(k, "single"));
    for (const k of ["key", "switch"] as const) expect(keys).toContain(spawnTextureKey(k));
    for (const a of list) {
      expect(a.key in ASSETS, a.key).toBe(false);
      expect(existsSync(join(__dirname, "../../../public/arni/assets", a.file)), a.file).toBe(true);
    }
  });
});

describe("the keys sandbox", () => {
  it("has keys, doors, a switch and gates, and ends at the nest", () => {
    const l = parseLevel(KEYS_TEST_LEVEL);
    expect(l.spawns.some((s) => s.kind === "key")).toBe(true);
    expect(l.spawns.some((s) => s.kind === "switch")).toBe(true);
    expect(doorGroups(l).length).toBeGreaterThan(0);
    expect(l.tiles.some((row) => row.indexOf("switchGate") >= 0)).toBe(true);
    expect(l.spawns.some((s) => s.kind === "nest")).toBe(true);
  });
});
