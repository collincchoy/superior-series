import { describe, it, expect } from "vitest";
import { levelById, eggsExpected, nextLevelId } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { findArena } from "../../lib/arni/arena.js";
import { isSolidTile } from "../../lib/arni/level/collision.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { GOAT_KING, KING } from "../../lib/arni/goatKing.js";
import { summonSpots } from "../../lib/arni/bossSummons.js";
import { BOSS_SONGS } from "../../lib/arni/decorations.js";
import { BOSS_HIT_INSET } from "../../lib/arni/bossDef.js";
import { FAINTED } from "../../lib/arni/goats.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { BOSS_VOICES } from "../../lib/arni/scenes/systems/bossVoices.js";
import { goatified } from "../../lib/arni/assets.js";
import { GOAT_SKINS } from "../../lib/arni/goatArt.js";
import { KEEP_ART } from "../../lib/arni/keepArt.js";
import { emptySave, recordWin } from "../../lib/arni/save.js";
import { victoryText } from "../../lib/arni/victory.js";
import { levelBadges } from "../../lib/arni/levelMap.js";

const def = levelById("w3b-4")!;
const level = parseLevel(def.rows);
const arena = findArena(level)!;

describe("K4: The Goat King's Throne (w3b-4)", () => {
  it("is the Goat King's level: on his throne, difficulty 8", () => {
    expect(def.name).toBe("The Goat King's Throne");
    expect(def.goal).toBe("boss");
    expect(def.boss).toBe("goatKing");
    expect(def.bossOnThrone).toBe(true);
    expect(def.difficulty).toBe(8);
    expect(def.theme).toBe("keep");
  });

  it("is 100 × 16 with no eggs", () => {
    expect(level.width).toBe(100);
    expect(level.height).toBe(16);
    expect(level.spawns.filter((s) => s.kind === "egg")).toHaveLength(0);
    expect(eggsExpected(def)).toBe(0);
  });

  it("has its two checkpoints, the heart amber, and the approach's goats where the draft puts them", () => {
    const at = (kind: string) => level.spawns.filter((s) => s.kind === kind).map((s) => `${s.tx},${s.ty}`);
    expect(at("checkpoint")).toEqual(["28,13", "63,13"]);
    expect(at("kid")).toHaveLength(6);
    expect(at("fainter")).toEqual(["42,13", "45,13", "48,13"]);
    expect(at("screamer")).toEqual(["53,13"]);
  });

  it("has a 30-wide arena from the gate at x 66 to the wall, the King at x 91 (the throne fills x 92–96), and no pits", () => {
    expect(arena.gateTx).toBe(66);
    expect(arena.leftTx).toBe(67);
    expect(arena.rightTx).toBe(96);
    expect(arena.floorTy).toBe(13);
    expect(arena.rex).toEqual({ tx: 91, ty: 13 });
    for (let x = arena.leftTx; x <= arena.rightTx; x++) expect(isSolidTile(level, x, 14), `floor ${x}`).toBe(true);
  });

  it("has two scaffolds at s9 and a high beam at s5 over the dais, 4 rows above them", () => {
    const runs = (row: number) => {
      const out: string[] = [];
      let start = -1;
      for (let x = arena.leftTx; x <= arena.rightTx + 1; x++) {
        const one = x <= arena.rightTx && level.tiles[row][x] === "branch";
        if (one && start < 0) start = x;
        if (!one && start >= 0) {
          out.push(`${start}-${x - 1}`);
          start = -1;
        }
      }
      return out;
    };
    expect(runs(10)).toEqual(["70-74", "82-86"]);
    expect(runs(9)).toEqual([]);
    expect(runs(5)).toEqual([]);
    expect(runs(6)).toEqual(["85-90"]); // 4 rows above the scaffolds: a goat step, not the eggs-only 5
  });

  it("puts the scaffolds within a charged jump of the floor (4 rows, not 5)", () => {
    const rise = (v: number) => (v * v) / (2 * TUNING.gravity);
    const charged = TUNING.jumpVelocity + FAINTED.chargeFraction * (TUNING.chargedJumpVelocity - TUNING.jumpVelocity);
    const up = (arena.floorTy + 1 - 10) * T;
    expect(up).toBe(4 * T);
    expect(rise(charged)).toBeGreaterThan(up);
    expect(rise(TUNING.jumpVelocity)).toBeLessThan(up);
  });

  it("hangs the high beam over the dais: its right end is right beside the King, high above his crown", () => {
    const beamEnd = 90;
    expect(arena.rex.tx - beamEnd).toBe(1);
    // Walking off the end, Arni falls onto the crown: the beam's top is well above it.
    const beamTop = 6 * T;
    const crownTop = (arena.floorTy + 1) * T - (GOAT_KING.height - BOSS_HIT_INSET.top);
    expect(crownTop - beamTop).toBeGreaterThan(2 * T);
    // And within a run-off's drift: his hitbox starts within a tile of the beam's end.
    expect((arena.rex.tx + 0.5) * T - (GOAT_KING.width / 2 - BOSS_HIT_INSET.side) - (beamEnd + 1) * T).toBeLessThan(T);
  });

  it("can all be reached", () => {
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });
});

describe("where the Goat King's goats appear", () => {
  const inArena = (x: number) => x >= arena.leftTx * T && x <= (arena.rightTx + 1) * T;
  const standsOn = (x: number, feetY: number) => {
    const tile = level.tiles[Math.round(feetY / T)]?.[Math.floor(x / T)];
    return tile != null && TILE_PROPS[tile].standable;
  };

  it("drops fainters from the throne onto the floor in front of it", () => {
    const spots = summonSpots(level, arena, "throne", 2);
    expect(spots).toHaveLength(2);
    for (const p of spots) {
      expect(inArena(p.x)).toBe(true);
      expect(p.x).toBeLessThan(arena.rex.tx * T);
      expect(p.x).toBeGreaterThan((arena.rex.tx - 8) * T);
      expect(p.landY).toBe((arena.floorTy + 1) * T);
    }
  });

  it("puts phase 2's fainters on both scaffolds and on the floor by the dais", () => {
    const spots = summonSpots(level, arena, "scaffolds", 3);
    expect(spots).toHaveLength(3);
    for (const p of spots) {
      expect(inArena(p.x)).toBe(true);
      expect(standsOn(p.x, p.landY)).toBe(true);
    }
    const onScaffolds = spots.filter((p) => p.landY === 10 * T).map((p) => Math.floor(p.x / T));
    expect(onScaffolds.some((x) => x >= 70 && x <= 74)).toBe(true);
    expect(onScaffolds.some((x) => x >= 82 && x <= 86)).toBe(true);
    // And one on the floor in front of his dais: a step up to his crown while he's out of breath.
    expect(spots.some((p) => p.landY === (arena.floorTy + 1) * T && p.x > (arena.rex.tx - 6) * T)).toBe(true);
  });

  it("lines phase 3's fainters up in a row across the floor", () => {
    const spots = summonSpots(level, arena, "row", 4);
    expect(spots).toHaveLength(4);
    const xs = spots.map((p) => p.x);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(3 * T);
    for (const p of spots) expect(p.landY).toBe((arena.floorTy + 1) * T);
    expect(Math.min(...xs)).toBeGreaterThan((arena.leftTx + 1) * T);
    expect(Math.max(...xs)).toBeLessThan((arena.rex.tx - 1) * T);
  });

  it("brings kid herds in from the right, side by side, inside the arena", () => {
    const spots = summonSpots(level, arena, "right", KING.kidCap);
    expect(spots).toHaveLength(KING.kidCap);
    for (const p of spots) expect(inArena(p.x)).toBe(true);
    expect(spots[0].x).toBeGreaterThan(spots[spots.length - 1].x);
  });

  it("asks for no more spots than it was given", () => {
    expect(summonSpots(level, arena, "throne", 0)).toEqual([]);
  });
});

describe("the Goat King's music, goat mode and the save", () => {
  it("plays his own tune for the fight, the way other bosses choose theirs", () => {
    expect(BOSS_SONGS.goatKing).toBe("goatKing");
    expect(BOSS_VOICES.goatKing().music).toBe("goatKing");
  });

  it("goatifies as himself (he's already a goat): no goat skin replaces any of his art", () => {
    const own = [KEEP_ART.goatKing, KEEP_ART.goatKingCharge, KEEP_ART.goatKingDizzy, KEEP_ART.goatKingSeated, KEEP_ART.goatThrone, GOAT_KING.defeatedTexture];
    for (const k of own) {
      expect(goatified(k, true)).toBe(k);
      expect(GOAT_SKINS[k]).toBeUndefined();
    }
  });

  it("records the win like any boss level: a level record for w3b-4 (what the Keep's rewards key off)", () => {
    const s = recordWin(emptySave("w1-1"), def.id, { eggs: [], coins: 3, trophies: { goal: true, eggs: false, coins: false, foes: false } }, nextLevelId(def.id));
    expect(s.levels["w3b-4"]).toBeDefined();
    expect(s.levels["w3b-4"].trophies.goal).toBe(true);
    expect(nextLevelId(def.id)).toBeNull();
  });

  it("names him on the victory screen and the level map (Rex's own lines are unchanged)", () => {
    const v = victoryText({ goal: "boss", finale: false, boss: "goatKing" });
    expect(v.title).toBe("You beat the Goat King!");
    expect(v.goalTrophy).toBe("Beat the Goat King");
    expect(v.goalIcon).toBe(KEEP_ART.goatKing);
    expect(victoryText({ goal: "boss", finale: false })).toEqual({ title: "You beat Rex!", blurb: "Rex will be back…\non to the next level!", goalTrophy: "Beat Rex", goalIcon: "rex", art: { texture: "rex-defeated", scale: 0.75 } });
    expect(victoryText({ goal: "boss", finale: false, boss: "rex" }).title).toBe("You beat Rex!");
    const b = levelBadges(def, { unlocked: true, trophies: { goal: true, eggs: false, coins: false, foes: false }, eggs: [] })!;
    expect(b.badges[0]).toEqual({ icon: KEEP_ART.goatKing, label: "Beat the Goat King", got: true });
  });
});
