import { describe, it, expect } from "vitest";
import {
  canMoveIn,
  devAction,
  hubInteract,
  withoutDevAction,
  doorState,
  hubDoors,
  levelListFor,
  markV1Beaten,
  moveIn,
  MOVE_IN_EGGS_MAX,
  startScreen,
  totalEggs,
  v1Beaten,
} from "../../lib/arni/hub.js";
import { eggsRescued, emptySave, recordWin, type SaveData } from "../../lib/arni/save.js";
import { V1_LEVEL_IDS } from "../../lib/arni/saveV1.js";
import { waitingEggs } from "../../lib/arni/nest.js";
import { KEEP_WORLD, LEVELS, WORLDS, eggsExpected, type WorldId } from "../../lib/arni/level/levels/index.js";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { emptyInput } from "../../lib/arni/input.js";

const win = { eggs: [true, false, false], coins: 5, trophies: { goal: true, eggs: false, coins: false, foes: false } };

function beat(s: SaveData, ids: readonly string[]): SaveData {
  return ids.reduce((acc, id) => recordWin(acc, id, win, null), s);
}

describe("moving into the World Hub", () => {
  it("needs all 10 v1 levels beaten", () => {
    const fresh = emptySave("w1-1");
    expect(v1Beaten(fresh)).toBe(false);
    expect(canMoveIn(fresh)).toBe(false);
    const nine = beat(fresh, V1_LEVEL_IDS.slice(0, 9));
    expect(v1Beaten(nine)).toBe(false);
    const ten = beat(fresh, V1_LEVEL_IDS);
    expect(v1Beaten(ten)).toBe(true);
    expect(canMoveIn(ten)).toBe(true);
  });

  it("happens once: after moving in the button is gone", () => {
    const moved = moveIn(beat(emptySave("w1-1"), V1_LEVEL_IDS));
    expect(moved.movedIn).toBe(true);
    expect(canMoveIn(moved)).toBe(false);
  });

  describe("the eggs Arni held onto", () => {
    const all = { eggs: [true, true, true], coins: 5, trophies: { goal: true, eggs: true, coins: false, foes: true } };
    // Levels 1–3 fully cleared in one run (every baddie too), level 4 with two eggs, the rest with one.
    const played = (): SaveData => {
      let s = beat(emptySave("w1-1"), V1_LEVEL_IDS);
      for (const id of V1_LEVEL_IDS.slice(0, 3)) s = recordWin(s, id, all, null);
      return recordWin(s, V1_LEVEL_IDS[3], { ...win, eggs: [true, true, false] }, null);
    };

    it("a goal egg for every beaten v1 level, plus clutch where All Eggs was won, and enemies never", () => {
      const moved = moveIn(played());
      const want: string[] = [];
      V1_LEVEL_IDS.forEach((id, i) => {
        want.push(`${id}#goal`);
        if (i < 3) want.push(`${id}#clutch`);
      });
      expect(waitingEggs(moved)).toEqual(want);
      expect(eggsRescued(moved)).toBe(13);
      for (const id of V1_LEVEL_IDS) expect(moved.levels[id].trophies.foes).toBe(false);
    });

    it("gives at most 20 eggs, and the 10 goal eggs when no level was fully cleared", () => {
      expect(MOVE_IN_EGGS_MAX).toBe(20);
      let s = beat(emptySave("w1-1"), V1_LEVEL_IDS);
      for (const id of V1_LEVEL_IDS) s = recordWin(s, id, all, null);
      expect(waitingEggs(moveIn(s))).toHaveLength(20);
      expect(waitingEggs(moveIn(beat(emptySave("w1-1"), V1_LEVEL_IDS)))).toHaveLength(10);
    });

    it("?dev=beat10 then moving in gives the 10 goal eggs", () => {
      const moved = moveIn(markV1Beaten(emptySave("w1-1")));
      expect(waitingEggs(moved)).toEqual(V1_LEVEL_IDS.map((id) => `${id}#goal`));
    });

    it("leaves coins, eggs found, the goal and All Eggs trophies and unlocks alone", () => {
      const before = played();
      const moved = moveIn(before);
      expect(moved.wallet).toBe(before.wallet);
      expect(moved.unlocked).toEqual(before.unlocked);
      for (const id of V1_LEVEL_IDS) {
        expect(moved.levels[id].trophies.goal).toBe(true);
        expect(moved.levels[id].trophies.eggs).toBe(before.levels[id].trophies.eggs);
        expect(moved.levels[id].eggs).toEqual(before.levels[id].eggs);
      }
    });

    it("leaves other worlds' accolades alone", () => {
      const s = recordWin(played(), "w3-1", all, null);
      expect(moveIn(s).levels["w3-1"].trophies.foes).toBe(true);
    });
  });

  it("decides the start screen: level map, then the intro once, then the hub", () => {
    const fresh = emptySave("w1-1");
    expect(startScreen(fresh, false)).toBe("select");
    expect(startScreen(fresh, true)).toBe("select");
    const moved = moveIn(beat(fresh, V1_LEVEL_IDS));
    expect(startScreen(moved, false)).toBe("select"); // preview off: the live game, always
    expect(startScreen(moved, true)).toBe("intro");
    expect(startScreen({ ...moved, introSeen: true }, true)).toBe("hub");
  });
});

describe("dev shortcut ?dev=beat10", () => {
  it("is read from the URL", () => {
    expect(devAction("?preview=on&dev=beat10")).toBe("beat10");
    expect(devAction("?dev=beat10&preview=on")).toBe("beat10");
    expect(devAction("?preview=on")).toBeNull();
    expect(devAction("?dev=beat100")).toBeNull();
  });

  it("is dropped from the URL once applied (so a reload or a preview reset doesn't redo it)", () => {
    expect(withoutDevAction("?preview=on&dev=beat10")).toBe("?preview=on");
    expect(withoutDevAction("?dev=beat10&preview=on")).toBe("?preview=on");
    expect(withoutDevAction("?dev=beat10")).toBe("");
    expect(withoutDevAction("?preview=on")).toBe("?preview=on");
  });

  it("marks the 10 levels beaten, keeping eggs, coins and wallet already earned", () => {
    const before = recordWin(emptySave("w1-1"), "w1-2", { ...win, coins: 30 }, "w1-3");
    const after = markV1Beaten(before);
    expect(v1Beaten(after)).toBe(true);
    expect(canMoveIn(after)).toBe(true);
    for (const id of V1_LEVEL_IDS) expect(after.unlocked).toContain(id);
    expect(after.levels["w1-2"]).toEqual(before.levels["w1-2"]);
    expect(after.levels["w2-5"].trophies.goal).toBe(true);
    expect(after.levels["w2-5"].eggs.some(Boolean)).toBe(false);
    expect(after.wallet).toBe(before.wallet);
    expect(after.movedIn).toBe(false);
  });
});

describe("hub doors", () => {
  it("World 1 is always open; each later world opens when the one before's boss is beaten", () => {
    const fresh = emptySave("w1-1");
    expect(doorState(fresh, "1")).toBe("open");
    expect(doorState(fresh, "2")).toBe("locked");
    const w1 = beat(fresh, ["w1-1", "w1-2", "w1-3", "w1-4", "w1-5"]);
    expect(doorState(w1, "2")).toBe("open");
  });

  it("World 3's door (Frozen Peaks) opens once Rex's Throne is beaten", () => {
    expect(WORLDS.filter((w) => w.id === "3")[0].name).toBe("Frozen Peaks");
    const w1 = beat(emptySave("w1-1"), V1_LEVEL_IDS.slice(0, 5));
    expect(doorState(w1, "3")).toBe("locked");
    expect(doorState(beat(emptySave("w1-1"), V1_LEVEL_IDS), "3")).toBe("open");
    expect(levelListFor("3").map((i) => LEVELS[i].id)).toEqual(["w3-1", "w3-2", "w3-3", "w3-4", "w3-5"]);
  });

  it("a world id that isn't a world is 'coming soon', and World 5 (Sky) is locked until the Lagoon's boss, then open", () => {
    const all = beat(emptySave("w1-1"), V1_LEVEL_IDS);
    expect(doorState(all, "6" as unknown as WorldId)).toBe("soon");
    expect(doorState(emptySave("w1-1"), "5")).toBe("locked");
    expect(doorState(all, "5")).toBe("locked");
    expect(doorState(beat(all, ["w4-5"]), "5")).toBe("open");
    expect(levelListFor("5").map((i) => LEVELS[i].id)).toEqual(["w5-1", "w5-2", "w5-3", "w5-4", "w5-5"]);
  });

  it("each door's level list is that world's levels, in order", () => {
    expect(levelListFor("1").map((i) => LEVELS[i].id)).toEqual(["w1-1", "w1-2", "w1-3", "w1-4", "w1-5"]);
    expect(levelListFor("2").map((i) => LEVELS[i].id)).toEqual(["w2-1", "w2-2", "w2-3", "w2-4", "w2-5"]);
  });

  it("counts every egg in the game (a secret world's only once it's found)", () => {
    const eggs = (ls: readonly (typeof LEVELS)[number][]) => ls.reduce((n, l) => n + eggsExpected(l), 0);
    expect(totalEggs(true, true)).toBe(eggs(LEVELS));
    expect(totalEggs(false)).toBe(eggs(LEVELS.filter((l) => !WORLDS.some((w) => w.id === l.world && w.secret))));
    expect(totalEggs(true) - totalEggs(false)).toBe(9);
    expect(totalEggs(false, true) - totalEggs(false)).toBe(6);
  });
});

describe("the World Hub level", () => {
  const level = parseLevel(HUB_LEVEL);

  it("has six world doors, left to right, with the secret Keep's between World 3's and World 4's", () => {
    const doors = hubDoors(level);
    expect(doors.map((d) => d.world)).toEqual(["1", "2", "3", KEEP_WORLD, "4", "5"]);
    for (let i = 1; i < doors.length; i++) expect(doors[i].tx).toBeGreaterThan(doors[i - 1].tx);
  });

  it("puts Goat Keep's door up on a branch beside World 3's (the Keep is found in World 3)", () => {
    const doors = hubDoors(level);
    const keep = doors.filter((d) => d.world === KEEP_WORLD)[0];
    const w3 = doors.filter((d) => d.world === "3")[0];
    expect(level.tiles[keep.ty + 1][keep.tx]).toBe("branch");
    expect(keep.ty).toBeLessThan(w3.ty);
    expect(keep.tx - w3.tx).toBeGreaterThan(0);
    expect(keep.tx - w3.tx).toBeLessThanOrEqual(8);
  });

  it("is a safe place: no minions, hazards, eggs, coins, boss or goal", () => {
    expect(level.spawns.filter((s) => isEnemyKind(s.kind) || ["egg", "coin", "rex", "gate", "nest"].indexOf(s.kind) >= 0)).toEqual([]);
    for (const row of level.tiles) for (const t of row) if (t) expect(TILE_PROPS[t].hazard, t).toBe(false);
  });

  it("every door can be reached", () => {
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });

  it("has the babies' nest near the start", () => {
    const nests = level.spawns.filter((s) => s.kind === "babyNest");
    expect(nests).toHaveLength(1);
    expect(nests[0].tx).toBeLessThan(hubDoors(level)[0].tx);
  });

  it("has one shop, on the ground between the World 1 and World 2 doors", () => {
    const shops = level.spawns.filter((s) => s.kind === "shop");
    expect(shops).toHaveLength(1);
    const [w1, w2] = hubDoors(level);
    expect(shops[0].tx).toBeGreaterThan(w1.tx + 1);
    expect(shops[0].tx).toBeLessThan(w2.tx - 1);
    expect(level.tiles[shops[0].ty + 1][shops[0].tx]).toBe("ground");
  });

  it("can't be fallen out of: the bottom row is solid ground", () => {
    const bottom = level.tiles[level.height - 1];
    expect(bottom.every((t) => t === "ground")).toBe(true);
  });
});

describe("using things in the World Hub (doors, nest, shop, jukebox, statue)", () => {
  it("is WHIP only: neither JUMP nor ↑ (which also jumps) walks Arni in", () => {
    expect(hubInteract({ ...emptyInput(), jump: true })).toBe(false);
    expect(hubInteract({ ...emptyInput(), attack: true })).toBe(true);
    expect(hubInteract({ ...emptyInput(), up: true })).toBe(false);
    expect(hubInteract(emptyInput())).toBe(false);
  });
});
