import { describe, it, expect } from "vitest";
import {
  KEEP_WORLD,
  LEVELS,
  LIVE_LEVEL_COUNT,
  WORLDS,
  eggsExpected,
  isSecretWorld,
  levelById,
  levelsInPlay,
  nextLevelId,
  nextLevelIndex,
  oldMapLevels,
  worldLabel,
  type LevelDef,
} from "../../lib/arni/level/levels/index.js";
import { devAction, doorState, findGoatKeep, hubDoors, levelListFor, withoutDevAction } from "../../lib/arni/hub.js";
import { emptySave } from "../../lib/arni/save.js";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { SPAWN_CHARS } from "../../lib/arni/level/legend.js";
import { findSecretExit } from "../../lib/arni/goal.js";
import { jumpReach, reachableCells, unreachableThings } from "../../lib/arni/level/reachability.js";
import { chaseProblems } from "../../lib/arni/chase.js";
import { spawnTextureKey, themed } from "../../lib/arni/assets.js";
import { backdropFor } from "../../lib/arni/backdrop.js";
import { songForLevel } from "../../lib/arni/audio/music.js";
import { KEEP_ART, keepAssetList } from "../../lib/arni/keepArt.js";
import { KEEP_EXTRA_ART, keepExtraAssetList } from "../../lib/arni/keepExtraArt.js";
import { AI, aiStartle, initialAi, stepAi, type AiSense, type AiState } from "../../lib/arni/enemyAi.js";
import { grazesOn } from "../../lib/arni/goats.js";
import { WORLD_AREA } from "../../lib/arni/nest.js";
import { victoryText } from "../../lib/arni/victory.js";
import { GOATS_TEST_LEVEL } from "../../lib/arni/level/levels/goatsTestLevel.js";

const keep = LEVELS.filter((l) => l.world === KEEP_WORLD);
const key = (tx: number, ty: number) => `${tx},${ty}`;

describe("Goat Keep: a secret world 3-B", () => {
  it("is world 3-B, 'Goat Keep', in the keep theme, marked secret (worlds 4–5 aren't built: the list has a gap)", () => {
    expect(KEEP_WORLD).toBe("3b");
    expect(worldLabel(KEEP_WORLD)).toBe("3-B");
    expect(worldLabel("3")).toBe("3");
    expect(WORLDS.filter((w) => w.id === KEEP_WORLD)[0]).toMatchObject({ name: "Goat Keep", theme: "keep", secret: true });
    expect(isSecretWorld(KEEP_WORLD)).toBe(true);
    for (const w of ["1", "2", "3"] as const) expect(isSecretWorld(w)).toBe(false);
  });

  it("has four levels with explicit ids w3b-1 … w3b-4, in the keep theme; the last is the boss", () => {
    expect(keep.map((l) => l.id)).toEqual(["w3b-1", "w3b-2", "w3b-3", "w3b-4"]);
    for (const l of keep) expect(l.theme).toBe("keep");
    expect(keep.slice(0, 3).every((l) => l.goal === "nest")).toBe(true);
    expect(keep[3].goal).toBe("boss");
    expect(levelListFor(KEEP_WORLD).map((i) => LEVELS[i].id)).toEqual(["w3b-1", "w3b-2", "w3b-3", "w3b-4"]);
  });

  it("its eggs hatch goat kids", () => {
    expect(WORLD_AREA[KEEP_WORLD]).toBe("goat");
  });

  it("comes last in LEVELS, so the levels in play stay a prefix of LEVELS", () => {
    const first = LEVELS.indexOf(keep[0]);
    expect(LEVELS.slice(first).every((l) => isSecretWorld(l.world))).toBe(true);
  });

  it("is out of the normal play order: w3-4 still leads to w3-5, the last normal level leads nowhere, w3b-4 ends it", () => {
    expect(nextLevelId("w3-4")).toBe("w3-5");
    expect(nextLevelId("w3-5")).toBe("w4-1");
    expect(nextLevelId("w4-5")).toBe("w5-1");
    expect(nextLevelId("w5-5")).toBeNull();
    expect(nextLevelId("w3b-1")).toBe("w3b-2");
    expect(nextLevelId("w3b-3")).toBe("w3b-4");
    expect(nextLevelId("w3b-4")).toBeNull();
  });

  it("is only in play in the preview, once the Keep has been found", () => {
    expect(levelsInPlay(false)).toEqual(LEVELS.slice(0, LIVE_LEVEL_COUNT));
    expect(levelsInPlay(false, true)).toEqual(LEVELS.slice(0, LIVE_LEVEL_COUNT));
    expect(levelsInPlay(true).some((l) => l.world === KEEP_WORLD)).toBe(false);
    expect(levelsInPlay(true, true, true)).toEqual(LEVELS);
  });

  it("Next Level follows the play order, never into a world that isn't in play", () => {
    const idx = (id: string) => LEVELS.indexOf(levelById(id)!);
    expect(nextLevelIndex(idx("w1-1"), false, true)).toBe(idx("w1-2"));
    expect(nextLevelIndex(idx("w2-5"), false, true)).toBeNull(); // the live game ends at Rex's Throne
    expect(nextLevelIndex(idx("w2-5"), true, true)).toBe(idx("w3-1"));
    expect(nextLevelIndex(idx("w3-5"), true, true)).toBe(idx("w4-1"));
    expect(nextLevelIndex(idx("w4-5"), true, true)).toBe(idx("w5-1"));
    expect(nextLevelIndex(idx("w5-5"), true, true)).toBeNull();
    expect(nextLevelIndex(idx("w3b-1"), true, true)).toBe(idx("w3b-2"));
    expect(nextLevelIndex(idx("w3b-4"), true, true)).toBeNull();
    expect(nextLevelIndex(-1, true, true)).toBeNull();
  });
});

describe("eggs per level", () => {
  const fake = (over: Partial<LevelDef>): LevelDef => ({ ...levelById("w3-5")!, ...over });

  it("every level hides 3, except a boss level in a secret world (the Goat King's throne has none)", () => {
    expect(eggsExpected(levelById("w3b-4")!)).toBe(0);
    expect(eggsExpected(levelById("w3b-1")!)).toBe(3);
    expect(eggsExpected(levelById("w3-5")!)).toBe(3); // a normal world's boss level keeps the rule
    expect(eggsExpected(levelById("w2-5")!)).toBe(3);
    expect(eggsExpected(fake({ world: KEEP_WORLD, goal: "nest" }))).toBe(3);
  });

  it("so the Keep holds 9 eggs once its levels are in (one per goat kid)", () => {
    expect(keep.reduce((n, l) => n + eggsExpected(l), 0)).toBe(9);
  });
});

describe("the hub's Keep door", () => {
  const fresh = emptySave("w1-1");

  it("is hidden until the Keep is found, then simply open", () => {
    expect(doorState(fresh, KEEP_WORLD)).toBe("hidden");
    expect(doorState({ ...fresh, goatKeepFound: true }, KEEP_WORLD)).toBe("open");
  });

  it("is next to World 3's door (where it's found), before World 4's", () => {
    expect(hubDoors(parseLevel(HUB_LEVEL)).map((d) => d.world)).toEqual(["1", "2", "3", KEEP_WORLD, "4", "5"]);
  });

  it("finding the Keep marks it found and opens its first level (and nothing else)", () => {
    const s = findGoatKeep(fresh);
    expect(s.goatKeepFound).toBe(true);
    expect(s.unlocked).toContain("w3b-1");
    expect(s.unlocked).not.toContain("w3b-2");
    expect(findGoatKeep(s)).toEqual(s);
    expect(fresh.goatKeepFound).toBe(false);
  });

  it("?dev=keep / ?dev=nokeep find (or forget) the Keep for testing", () => {
    expect(devAction("?preview=on&dev=keep")).toBe("keep");
    expect(devAction("?dev=nokeep")).toBe("nokeep");
    expect(withoutDevAction("?preview=on&dev=keep")).toBe("?preview=on");
  });
});

describe("the secret exit `@`", () => {
  it("is a spawn: the cave mouth", () => {
    expect(SPAWN_CHARS["@"]).toBe("secretExit");
    expect(spawnTextureKey("secretExit")).toBe(KEEP_EXTRA_ART.caveMouth);
  });

  it("is found in a level by findSecretExit", () => {
    expect(findSecretExit(parseLevel(["P..@", "####"]))).toEqual({ tx: 3, ty: 0 });
    expect(findSecretExit(parseLevel(["P..N", "####"]))).toBeNull();
  });

  describe("in Avalanche Pass (w3-4)", () => {
    const def = levelById("w3-4")!;
    const level = parseLevel(def.rows);
    const exit = findSecretExit(level)!;

    it("leads to w3b-1", () => {
      expect(def.secretExit).toEqual({ to: "w3b-1" });
      expect(levelById(def.secretExit!.to)!.world).toBe(KEEP_WORLD);
    });

    it("sits after the chase stops, right of the nest, up hidden ledges, and can be reached", () => {
      expect(exit.tx).toBeGreaterThan(def.chase!.stopCol);
      expect(exit.tx).toBeGreaterThan(level.spawns.filter((s) => s.kind === "nest")[0].tx);
      expect(unreachableThings(level, jumpReach())).toEqual([]);
      expect(chaseProblems(level, def.chase!)).toEqual([]);
    });
  });

  describe("Avalanche Pass's secret climb (w3-4)", () => {
    const def = levelById("w3-4")!;
    const level = parseLevel(def.rows);
    const exit = findSecretExit(level)!;
    const nest = level.spawns.filter((s) => s.kind === "nest")[0];

    it("is a real climb, not a ledge over the nest: the cave is at least 8 rows up and 20 tiles on, out of sight from the nest", () => {
      expect(nest.ty - exit.ty).toBeGreaterThanOrEqual(8);
      expect(exit.tx - nest.tx).toBeGreaterThanOrEqual(20);
    });

    it("has a trail of coins up the climb, past the chase and above the nest", () => {
      const trail = level.spawns.filter((s) => s.kind === "coin" && s.tx > def.chase!.stopCol && s.ty < nest.ty);
      expect(trail.length).toBeGreaterThanOrEqual(12);
      // Every few tiles of the climb has a coin, all the way to the summit.
      expect(Math.max(...trail.map((c) => c.tx))).toBeGreaterThan(exit.tx - 8);
    });
  });

  it("the victory card says a secret trail was found, with the same trophies as the nest", () => {
    const t = victoryText({ goal: "nest", finale: false, secret: true });
    expect(t.title).toBe("You found a secret trail!");
    expect(t.blurb).toContain("Goat Keep");
    for (const line of t.blurb.split("\n")) expect(line.length).toBeLessThanOrEqual(victoryText({ goal: "nest", finale: false }).blurb.split("\n")[1].length);
    expect(t.goalTrophy).toBe(victoryText({ goal: "nest", finale: false }).goalTrophy);
  });

  it("only levels that have a `@` name a secretExit, and every secretExit leads to a real level", () => {
    for (const l of LEVELS) {
      const has = !!findSecretExit(parseLevel(l.rows));
      expect(!!l.secretExit, l.id).toBe(has);
      if (l.secretExit) expect(levelById(l.secretExit.to), l.id).toBeDefined();
    }
  });
});

describe("the keep theme", () => {
  const keys = new Set<string>(keepAssetList().map((a) => a.key));

  it("draws brick for ground and wooden scaffold for one-way ledges", () => {
    expect(themed("ground-top", "keep")).toBe(KEEP_ART.brickTop);
    expect(themed("ground-top-left", "keep")).toBe(KEEP_ART.brickTopLeft);
    expect(themed("ground-top-right", "keep")).toBe(KEEP_ART.brickTopRight);
    expect(themed("ground-top-solo", "keep")).toBe(KEEP_ART.brickTopSolo);
    for (const k of ["ground-fill", "ground-crystal", "ground-crack"] as const) expect(themed(k, "keep")).toBe(KEEP_ART.brickFill);
    expect(themed("branch-mid", "keep")).toBe(KEEP_ART.ledgeMid);
    expect(themed("branch-left", "keep")).toBe(KEEP_ART.ledgeLeft);
    expect(themed("branch-right", "keep")).toBe(KEEP_ART.ledgeRight);
    expect(themed("branch-solo", "keep")).toBe(KEEP_ART.ledgeSolo);
    for (const k of ["ground-top", "ground-fill", "branch-mid"] as const) expect(keys.has(themed(k, "keep"))).toBe(true);
  });

  it("draws `^` as the Keep's brambles, from the preview art lists", () => {
    expect(themed("thorns", "keep")).toBe(KEEP_EXTRA_ART.bramble);
    expect(themed("thorns", "volcano")).toBe("thorns");
    const extra = new Set<string>(keepExtraAssetList().map((a) => a.key));
    expect(extra.has(themed("thorns", "keep"))).toBe(true);
  });

  it("draws the secret exit as the cave mouth, loaded from the preview list", () => {
    expect(spawnTextureKey("secretExit")).toBe(KEEP_EXTRA_ART.caveMouth);
    expect(keepExtraAssetList().map((a) => a.key)).toContain(KEEP_EXTRA_ART.caveMouth);
    expect(KEEP_EXTRA_ART.hubDoor).toBe("keep-hub-door");
  });

  it("has the Keep's sky and walls behind it, and plays the Goat Keep tune", () => {
    const b = backdropFor("keep");
    expect(b).toMatchObject({ sky: KEEP_ART.bgSky, far: KEEP_ART.bgWalls });
    expect(b.farHeight).toBe(keepAssetList().filter((a) => a.key === KEEP_ART.bgWalls)[0].height);
    expect(songForLevel("keep")).toBe("goatKeep");
  });
});

describe("grazing: a fainting goat on brambles stays put", () => {
  const sense = (over: Partial<AiSense> = {}): AiSense => ({ grounded: true, wallAhead: false, wallBehind: false, groundAhead: true, arniDx: 2000, arniDy: 0, ...over });
  const steps = (s0: AiState, sn: AiSense, ms: number) => {
    let s = s0;
    const outs = [];
    for (let t = 0; t < ms; t += 16) {
      const out = stepAi(s, sn, 16);
      s = out.state;
      outs.push(out);
    }
    return { s, outs };
  };

  it("brambles (thorns) are grazing ground; nothing else is", () => {
    expect(grazesOn("thorns")).toBe(true);
    for (const k of ["ground", "ice", "lava", "branch", null, undefined] as const) expect(grazesOn(k)).toBe(false);
  });

  it("grazes in place: no patrol, still facing its spawn direction, never turning", () => {
    for (const over of [{}, { groundAhead: false }, { wallAhead: true }]) {
      const { s, outs } = steps(initialAi("fainter", -1), sense({ grazing: true, ...over }), 3000);
      expect(outs.every((o) => o.vx === 0)).toBe(true);
      expect(outs.some((o) => o.events.indexOf("turn") >= 0)).toBe(false);
      expect(s.facing).toBe(-1);
    }
  });

  it("off the brambles it wanders as before", () => {
    const { outs } = steps(initialAi("fainter", -1), sense(), 200);
    expect(outs.some((o) => o.vx !== 0)).toBe(true);
  });

  it("still startles and faints, and after getting up it grazes again", () => {
    const g = sense({ grazing: true });
    const down = steps(aiStartle(initialAi("fainter", -1)), g, AI.fainter.stiffMs + 100).s;
    expect(down.mode).toBe("fainted");
    const up = steps(down, g, AI.fainter.faintMs + AI.fainter.getUpGraceMs + 200);
    expect(up.s.mode).toBe("walk");
    expect(up.outs.every((o) => o.vx === 0)).toBe(true);
    expect(up.s.facing).toBe(-1);
  });
});

describe("reachability: goat steps", () => {
  const R = jumpReach();

  it("a fainter grazing on brambles is a goat step at its own cell", () => {
    // A short bramble pen; the ledge 5 rows up can only be reached from the goat's back.
    const rows = (goat: string) => [
      "....................",
      "....................",
      "..........oo........",
      "..........##........",
      "....................",
      "....................",
      "....................",
      `.P......${goat}...........`,
      "#######^^^##########",
      "####################",
    ];
    expect(unreachableThings(parseLevel(rows(".")), R).length).toBeGreaterThan(0);
    const cells = reachableCells(parseLevel(rows("Z")), R);
    expect(cells.has(key(8, 7))).toBe(true);
    expect(unreachableThings(parseLevel(rows("Z")), R)).toEqual([]);
  });

  it("a grazing goat on brambles 4 rows up with no other foothold can't be climbed onto; 3 rows up it can", () => {
    // A lone bramble tuft on a pillar, the goat on it; beyond, a ledge only its back reaches.
    const rows = (up: number) => {
      const out: string[] = [];
      const H = 14;
      for (let ty = 0; ty < H; ty++) {
        const floor = H - 2;
        const tuft = floor - up; // the bramble's row
        let r = "";
        for (let tx = 0; tx < 20; tx++) {
          if (ty >= floor) r += "#";
          else if (tx === 1 && ty === floor - 1) r += "P";
          else if (tx === 8 && ty === tuft) r += "^";
          else if (tx === 8 && ty > tuft) r += "#";
          else if (tx === 8 && ty === tuft - 1) r += "Z";
          else if (tx >= 12 && ty === tuft - 5) r += "#";
          else if (tx >= 12 && ty > tuft - 5) r += "#";
          else if (tx === 13 && ty === tuft - 6) r += "o";
          else r += ".";
        }
        out.push(r);
      }
      return out;
    };
    const goatCell = (up: number) => key(8, 14 - 2 - up - 1);
    expect(reachableCells(parseLevel(rows(3)), R).has(goatCell(3))).toBe(true);
    expect(reachableCells(parseLevel(rows(4)), R).has(goatCell(4))).toBe(false);
  });

  it("a goat under a low ceiling gives no step (Arni wouldn't fit on its back)", () => {
    const rows = (ceiling: string) => [
      "....................",
      "....................",
      "...........ooo......",
      "..........##########",
      "..........##########",
      `.......${ceiling}..##########`,
      "..........##########",
      ".P.....Z..##########",
      "####################",
    ];
    // 2 rows clear above the goat (row 5 is the ceiling): no room on its back.
    expect(unreachableThings(parseLevel(rows("^")), R).length).toBeGreaterThan(0);
    expect(unreachableThings(parseLevel(rows(".")), R)).toEqual([]);
  });

  it("the goats sandbox has a bramble pen of grazing goats, all within reach", () => {
    const l = parseLevel(GOATS_TEST_LEVEL);
    const grazing = l.spawns.filter((s) => s.kind === "fainter" && grazesOn(l.tiles[s.ty + 1]?.[s.tx]));
    expect(grazing.length).toBeGreaterThanOrEqual(2);
    expect(unreachableThings(l, R)).toEqual([]);
  });

  it("before moving in, Next Level never leaves the 10 v1 levels (preview on)", () => {
    const idx = (id: string) => LEVELS.indexOf(levelById(id)!);
    expect(nextLevelIndex(idx("w2-5"), true, false)).toBeNull();
    expect(nextLevelIndex(idx("w1-1"), true, false)).toBe(idx("w1-2"));
    expect(nextLevelIndex(idx("w2-4"), true, false)).toBe(idx("w2-5"));
    expect(nextLevelIndex(idx("w2-5"), true, true)).toBe(idx("w3-1"));
    // Preview off is unchanged whatever the save says.
    expect(nextLevelIndex(idx("w2-5"), false, true)).toBeNull();
    expect(nextLevelIndex(idx("w1-1"), false, false)).toBe(idx("w1-2"));
  });

  it("the old map (before moving in) lists only the 10 v1 levels, even with the Keep found", () => {
    const v1 = LEVELS.slice(0, LIVE_LEVEL_COUNT).map((_, i) => i);
    expect(oldMapLevels(true, false, false)).toEqual(v1);
    expect(oldMapLevels(true, false, true)).toEqual(v1);
    expect(oldMapLevels(false, false, false)).toEqual(v1);
    expect(oldMapLevels(false, true, true)).toEqual(v1);
    // Moved in: the preview's map is the whole of what's in play.
    expect(oldMapLevels(true, true, true, true)).toEqual(LEVELS.map((_, i) => i));
  });
});
