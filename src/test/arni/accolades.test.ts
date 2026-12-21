import { describe, it, expect } from "vitest";
import {
  ACCOLADES,
  accoladeKey,
  accoladesEarned,
  awardsEggs,
  foeWeight,
  parseAccoladeKey,
  placedMinions,
  withBoss,
} from "../../lib/arni/accolades.js";
import { AREA_EGG_COUNT, BABY_AREAS } from "../../lib/arni/babies.js";
import { LEVELS, levelsInPlay } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { WORLD_AREA } from "../../lib/arni/nest.js";
import { trophies } from "../../lib/arni/victory.js";

const lvl = (rows: string[]) => parseLevel(rows);

describe("a level's 3 accolades", () => {
  it("are goal, clutch and enemies, in that order", () => {
    expect(ACCOLADES).toEqual(["goal", "clutch", "enemies"]);
  });

  it("key a level's eggs by accolade, and read the key back", () => {
    expect(accoladeKey("w1-2", "goal")).toBe("w1-2#goal");
    expect(accoladeKey("w3b-1", "enemies")).toBe("w3b-1#enemies");
    expect(parseAccoladeKey("w1-2#clutch")).toEqual({ levelId: "w1-2", accolade: "clutch" });
    expect(parseAccoladeKey("w1-2#0")).toBeNull();
    expect(parseAccoladeKey("w1-2#Goal")).toBeNull();
    expect(parseAccoladeKey("#goal")).toBeNull();
  });

  it("are read from a level's trophies: clutch is All Eggs in one run, enemies is All Baddies", () => {
    expect(accoladesEarned({ goal: true, eggs: false, coins: true, foes: false })).toEqual(["goal"]);
    expect(accoladesEarned({ goal: true, eggs: true, coins: false, foes: true })).toEqual(["goal", "clutch", "enemies"]);
    expect(accoladesEarned({ goal: false, eggs: false, coins: true, foes: true })).toEqual(["enemies"]);
  });

  it("the Goat King's throne awards no eggs; every other level does", () => {
    expect(awardsEggs("w3b-4")).toBe(false);
    expect(awardsEggs("w9-9")).toBe(false);
    for (const def of LEVELS) if (def.id !== "w3b-4") expect(awardsEggs(def.id), def.id).toBe(true);
  });

  it("each area's babies match 3 × its egg-awarding levels (for areas whose levels are all built)", () => {
    const inPlay = levelsInPlay(true, true, true);
    let checked = 0;
    for (const area of BABY_AREAS) {
      const levels = inPlay.filter((d) => WORLD_AREA[d.world] === area);
      if (levels.length < (area === "goat" ? 4 : 5)) continue; // the world isn't built yet
      expect(levels.filter((d) => awardsEggs(d.id)).length * 3, area).toBe(AREA_EGG_COUNT[area]);
      checked++;
    }
    expect(checked).toBeGreaterThanOrEqual(4); // jungle, factory, peaks, goat
  });
});

describe("what counts for the enemies accolade", () => {
  it("counts beatable placed minions, a Mush as 3 (it splits in two)", () => {
    expect(foeWeight("bunchling")).toBe(1);
    expect(foeWeight("mush")).toBe(3);
    expect(foeWeight("miniMush")).toBe(1);
    expect(foeWeight("fainter")).toBe(0); // harmless: a platform, not a foe
  });

  it("counts a level map's minions, but not fainting goats, coins or eggs", () => {
    // g bunchling, m mush, Z fainting goat, E egg, o coin.
    const rows = ["............", "P.g..m..Z.Eo", "############"];
    expect(placedMinions(lvl(rows))).toBe(4);
    expect(placedMinions(lvl(["............", "P...........", "############"]))).toBe(0);
  });

  it("on a boss level, the boss counts too", () => {
    expect(withBoss({ total: 2, left: 0 }, "none")).toEqual({ total: 2, left: 0 });
    expect(withBoss({ total: 2, left: 0 }, "standing")).toEqual({ total: 3, left: 1 });
    expect(withBoss({ total: 0, left: 0 }, "beaten")).toEqual({ total: 1, left: 0 });
    expect(trophies({ coins: 0, eggs: 0, eggsTotal: 3, eggsFound: [false, false, false] }, 40, withBoss({ total: 0, left: 0 }, "beaten")).foes).toBe(true);
  });

  it("every level in play can award it (something to beat in each)", () => {
    for (const def of levelsInPlay(true, true, true)) {
      const minions = placedMinions(parseLevel(def.rows));
      const beatAll = withBoss({ total: minions, left: 0 }, def.goal === "boss" ? "beaten" : "none");
      const won = trophies({ coins: 0, eggs: 0, eggsTotal: 3, eggsFound: [false, false, false] }, 40, beatAll);
      expect(won.foes, def.id).toBe(true);
    }
  });
});
