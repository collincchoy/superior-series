import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { BOSSES, bossName, type BossId } from "../../lib/arni/bossDef.js";
import { BOSS_INFO } from "../../lib/arni/bossInfo.js";
import { summonSpots } from "../../lib/arni/bossSummons.js";
import { victoryText } from "../../lib/arni/victory.js";
import { findArena } from "../../lib/arni/arena.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { PEAKS_ART } from "../../lib/arni/peaksArt.js";
import { KEEP_ART } from "../../lib/arni/keepArt.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";

// Every boss is data: the shared runtime and screens read it, and never ask which boss they have.
const IDS: BossId[] = ["rex", "bananaSplit", "goatKing"];

describe("each boss's behaviour is data on its definition", () => {
  it("says whether it's kept inside the arena: every boss but Rex (the live game's Rex is unchanged)", () => {
    expect(BOSSES.rex(3, {}).staysInArena).toBe(false);
    expect(BOSSES.bananaSplit(6, {}).staysInArena).toBe(true);
    expect(BOSSES.goatKing(8, { throne: true }).staysInArena).toBe(true);
  });
});

describe("summon spots (shared by every boss)", () => {
  const level = parseLevel(levelById("w2-5")!.rows);
  const a = findArena(level)!;

  it("'spread' is where Rex's minions have always dropped in: either side of the arena, facing in turn", () => {
    expect(summonSpots(level, a, "spread", 2)).toEqual([
      { x: (a.leftTx + 2) * T, landY: (a.floorTy + 1) * T, facing: 1 },
      { x: (a.rightTx - 2) * T, landY: (a.floorTy + 1) * T, facing: -1 },
    ]);
    expect(summonSpots(level, a, "spread", 0)).toEqual([]);
  });
});

describe("each boss's names, pictures and victory words are one table", () => {
  it("has every boss", () => {
    for (const id of IDS) expect(BOSS_INFO[id], id).toBeDefined();
  });

  it("names the health bar as before", () => {
    expect(IDS.map(bossName)).toEqual(["REX", "BANANA SPLIT", "GOAT KING"]);
  });

  it("keeps Rex's victory screen exactly as the live game shows it", () => {
    for (const boss of [undefined, "rex"] as const) {
      expect(victoryText({ goal: "boss", finale: false, boss })).toEqual({
        title: "You beat Rex!",
        blurb: "Rex will be back…\non to the next level!",
        goalTrophy: "Beat Rex",
        goalIcon: "rex",
        art: { texture: "rex-defeated", scale: 0.75 },
      });
    }
    expect(victoryText({ goal: "boss", finale: true }).title).toBe("Rex is beaten for good!");
  });

  it("gives the new bosses their own words and pictures", () => {
    expect(victoryText({ goal: "boss", finale: false, boss: "bananaSplit" })).toEqual({
      title: "You beat Banana Split!",
      blurb: "Hooray!\nOn you go!",
      goalTrophy: "Beat Banana Split",
      goalIcon: PEAKS_ART.bananaSplit,
      art: { texture: PEAKS_ART.bananaSplit, scale: 0.55 },
    });
    expect(victoryText({ goal: "boss", finale: false, boss: "goatKing" })).toMatchObject({
      title: "You beat the Goat King!",
      blurb: "Crown off!\nThe goats cheer!",
      goalIcon: KEEP_ART.goatKing,
      art: { texture: KEEP_ART.goatKing, scale: 0.55 },
    });
  });

  it("a nest (or a secret exit) shows the nest", () => {
    expect(victoryText({ goal: "nest", finale: false }).art).toEqual({ texture: "goal-nest", scale: 1 });
    expect(victoryText({ goal: "nest", finale: false, secret: true }).art).toEqual({ texture: "goal-nest", scale: 1 });
  });
});

describe("the shared boss code never asks which boss it has", () => {
  const read = (p: string) => readFileSync(new URL(`../../lib/arni/${p}`, import.meta.url), "utf8");

  it("no comparisons with a boss id outside the boss tables", () => {
    for (const p of ["scenes/systems/Boss.ts", "victory.ts", "levelMap.ts", "scenes/VictoryScene.ts", "scenes/LevelScene.ts", "bossDef.ts"]) {
      expect(read(p), p).not.toMatch(/[!=]==\s*"(rex|bananaSplit|goatKing)"/);
    }
  });

  it("the arena runtime doesn't import any one boss's module", () => {
    expect(read("scenes/systems/Boss.ts")).not.toMatch(/from "\.\.\/\.\.\/(goatKing|bananaSplit|boss)\.js"/);
  });
});

describe("Rex's finale after moving in", () => {
  it("says he got away on a replay, and 'beaten for good' only the first time", () => {
    expect(victoryText({ goal: "boss", finale: true }).title).toBe("Rex is beaten for good!");
    expect(victoryText({ goal: "boss", finale: true, movedIn: false }).title).toBe("Rex is beaten for good!");
    const again = victoryText({ goal: "boss", finale: true, movedIn: true });
    expect(again.title).toBe("Rex got away… again!");
    expect(again.blurb).not.toMatch(/for good/);
    expect(again.goalTrophy).toBe("Beat Rex");
    // Not the finale, or another boss: unchanged.
    expect(victoryText({ goal: "boss", finale: false, movedIn: true }).title).toBe("You beat Rex!");
  });
});
