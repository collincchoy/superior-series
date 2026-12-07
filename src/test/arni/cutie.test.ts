import { describe, it, expect } from "vitest";
import {
  afterRespawn,
  arriveHome,
  CUTIE,
  cutieProblems,
  cutieRect,
  doorRect,
  findCutie,
  guardRect,
  guardShove,
  homeSpot,
  isLost,
  mainDoor,
  MELT,
  meetsGuard,
  meltTimeline,
  noticesArni,
  reachCutie,
  startCutie,
} from "../../lib/arni/cutie.js";
import { SPAWN_CHARS } from "../../lib/arni/level/legend.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { CUTIE_TEST_LEVEL } from "../../lib/arni/level/levels/cutieTestLevel.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";
import { spawnTextureKey } from "../../lib/arni/assets.js";
import { KEEP_ART } from "../../lib/arni/keepArt.js";
import type { Rect } from "../../lib/arni/combat.js";

const T = 64;
/** Arni's standing body (48×96) with his feet at (x, y). */
const arniAt = (x: number, y: number): Rect => ({ left: x - 24, right: x + 24, top: y - 96, bottom: y });

describe("Cutie's letters", () => {
  it("u is Cutie and M is the main door (marked at its bottom-left tile)", () => {
    expect(SPAWN_CHARS.u).toBe("cutie");
    expect(SPAWN_CHARS.M).toBe("mainDoor");
  });

  it("draw with the keep art", () => {
    expect(spawnTextureKey("cutie")).toBe(KEEP_ART.cutie);
    expect(spawnTextureKey("mainDoor")).toBe(KEEP_ART.door);
  });
});

describe("Cutie: waiting, then following", () => {
  it("waits until Arni touches her, then follows", () => {
    const s = startCutie();
    expect(s.mode).toBe("waiting");
    const at = { x: 1000, y: 500 };
    expect(reachCutie(s, arniAt(800, 500), at).mode).toBe("waiting");
    expect(reachCutie(s, arniAt(980, 500), at).mode).toBe("following");
  });

  it("notices Arni a few tiles away (and bleats for him) while she waits", () => {
    const at = { x: 1000, y: 500 };
    expect(noticesArni(startCutie(), arniAt(1000 - CUTIE.noticePx + 10, 500), at)).toBe(true);
    expect(noticesArni(startCutie(), arniAt(1000 - CUTIE.noticePx - 40, 500), at)).toBe(false);
    const following = reachCutie(startCutie(), arniAt(1000, 500), at);
    expect(noticesArni(following, arniAt(1000, 500), at)).toBe(false);
  });

  it("her rect is her art's size around her feet", () => {
    const r = cutieRect({ x: 100, y: 200 });
    expect(r.bottom).toBe(200);
    expect(r.right - r.left).toBe(CUTIE.size);
  });

  it("is lost when she's more than about 8 tiles from Arni (then she pops back beside him)", () => {
    const f = reachCutie(startCutie(), arniAt(0, 0), { x: 0, y: 0 });
    expect(isLost(f, { x: 0, y: 0 }, { x: 7 * T, y: 0 })).toBe(false);
    expect(isLost(f, { x: 0, y: 0 }, { x: 0, y: 9 * T })).toBe(true);
    // Waiting (or home), she's never lost.
    expect(isLost(startCutie(), { x: 0, y: 0 }, { x: 50 * T, y: 0 })).toBe(false);
  });

  it("a checkpoint respawn keeps her following and pops her back beside Arni", () => {
    const f = reachCutie(startCutie(), arniAt(0, 0), { x: 0, y: 0 });
    expect(afterRespawn(f)).toEqual({ state: f, popBack: true });
    // Not found yet: she stays waiting where she is.
    expect(afterRespawn(startCutie())).toEqual({ state: startCutie(), popBack: false });
    // Home with the guard: she stays.
    expect(afterRespawn(arriveHome(f)).popBack).toBe(false);
  });

  it("follows further back than the buddy, so the two never sit on top of each other", () => {
    expect(CUTIE.behind).toBeGreaterThanOrEqual(82 + 48);
    expect(CUTIE.lagMs).toBeGreaterThan(260);
  });
});

describe("The guard and the main door", () => {
  const level = parseLevel(CUTIE_TEST_LEVEL);
  const door = mainDoor(level)!;

  it("finds the door and Cutie in the sandbox", () => {
    expect(door).not.toBeNull();
    expect(findCutie(level)).not.toBeNull();
  });

  it("the door is 2×3 tiles from its bottom-left tile; the guard (2 tiles wide) stands just left of it", () => {
    const d = doorRect(door);
    expect(d).toEqual({ left: door.tx * T, right: (door.tx + 2) * T, top: (door.ty - 2) * T, bottom: (door.ty + 1) * T });
    const g = guardRect(door);
    expect(g.right).toBeLessThanOrEqual(d.left);
    expect(g.left).toBeGreaterThanOrEqual((door.tx - 2) * T);
    expect(g.bottom).toBe(d.bottom);
  });

  it("walking into the guard without Cutie: a gentle shove back the way Arni came", () => {
    const g = guardRect(door);
    expect(guardShove(arniAt(g.left - 40, g.bottom), g)).toBe(0);
    expect(guardShove(arniAt(g.left + 10, g.bottom), g)).toBe(-1);
    expect(guardShove(arniAt(g.right - 5, g.bottom), g)).toBe(1);
  });

  it("melts when Cutie, following, comes near him and Arni is on the ground", () => {
    const g = guardRect(door);
    const f = reachCutie(startCutie(), arniAt(0, 0), { x: 0, y: 0 });
    const near = { x: g.left - CUTIE.meltRangePx + 20, y: g.bottom };
    expect(meetsGuard(f, near, g, true)).toBe(true);
    expect(meetsGuard(f, near, g, false)).toBe(false);
    expect(meetsGuard(startCutie(), near, g, true)).toBe(false);
    expect(meetsGuard(f, { x: g.left - CUTIE.meltRangePx - 40, y: g.bottom }, g, true)).toBe(false);
    // Up on a ledge above him doesn't count.
    expect(meetsGuard(f, { x: near.x, y: g.bottom - 3 * T }, g, true)).toBe(false);
  });

  it("afterwards she's home: beside the guard, done following", () => {
    const f = reachCutie(startCutie(), arniAt(0, 0), { x: 0, y: 0 });
    const home = arriveHome(f);
    expect(home.mode).toBe("home");
    expect(isLost(home, { x: 0, y: 0 }, { x: 99 * T, y: 0 })).toBe(false);
    const spot = homeSpot(guardRect(door));
    expect(spot.x).toBeLessThan(guardRect(door).left + 20);
    expect(spot.y).toBe(guardRect(door).bottom);
  });
});

describe("The melt moment", () => {
  const m = meltTimeline();

  it("lasts about two seconds, holding the level still", () => {
    expect(m.doneMs).toBeGreaterThanOrEqual(1800);
    expect(m.doneMs).toBeLessThanOrEqual(2600);
  });

  it("hearts float up and he bleats happily before he melts; the door opens before control comes back", () => {
    expect(m.hearts.length).toBe(MELT.hearts);
    expect(m.hearts[0]).toBeLessThan(m.meltMs);
    expect(m.bleatMs).toBeLessThanOrEqual(m.meltMs);
    expect(m.meltMs).toBeLessThan(m.doorMs);
    expect(m.doorMs).toBeLessThan(m.doneMs);
    expect(m.hearts[m.hearts.length - 1]).toBeLessThan(m.doneMs);
    for (let i = 1; i < m.hearts.length; i++) expect(m.hearts[i]).toBeGreaterThan(m.hearts[i - 1]);
  });

  it("has its sounds: Cutie's bleat, the guard's grumpy no and his happy melt (with goat-mode voices)", () => {
    for (const id of ["cutieBleat", "guardNo", "guardMelt"] as const) {
      expect(SFX[id]).toBeDefined();
      expect(BLEAT_VOICE[id], id).toBeDefined();
    }
  });
});

describe("The Cutie sandbox (?level=cutie)", () => {
  const level = parseLevel(CUTIE_TEST_LEVEL);

  it("is fully reachable (the model ignores walls, so the closed door doesn't count; see cutie.ts)", () => {
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });

  it("passes Cutie's own checks: door and guard fit, and it's drops only from her back to the guard", () => {
    expect(cutieProblems(level, jumpReach())).toEqual([]);
  });

  it("has the nest behind the door", () => {
    const nest = level.spawns.filter((s) => s.kind === "nest")[0];
    expect(nest.tx).toBeGreaterThan(mainDoor(level)!.tx + 1);
  });
});

describe("cutieProblems (level lint)", () => {
  const reach = jumpReach();

  it("a door needs Cutie, and Cutie needs a door", () => {
    expect(cutieProblems(parseLevel(["......", "P....M", "######"]), reach)).toContain("a main door M needs Cutie (u)");
    expect(cutieProblems(parseLevel(["......", "P..u..", "######"]), reach)).toContain("Cutie (u) needs a main door M");
  });

  it("the door's 2×3 and the guard's 2×2 cells must be open, on solid floor", () => {
    const blocked = parseLevel(["..u.....", ".====...", "........", "....#...", "P...#M..", "########"]);
    expect(cutieProblems(blocked, reach)).toContain("the guard's cells left of M aren't clear");
    const noFloor = parseLevel(["..u.....", ".====...", "........", "........", "P....M..", "######.#"]);
    expect(cutieProblems(noFloor, reach)).toContain("the main door M needs floor under it");
  });

  it("Arni must be able to bring her from her spot back to the guard", () => {
    // Cutie at the bottom of a shaft: Arni can drop in, but it's too deep to climb out of.
    const rows = ["..........", "..........", "..........", "P......M..", "###.######", "###.######", "###.######", "###.######", "###u######", "##########"];
    expect(cutieProblems(parseLevel(rows), reach)).toContain("Arni can't bring Cutie back to the guard");
  });

  it("a level without either has nothing to check", () => {
    expect(cutieProblems(parseLevel(["P..", "###"]), reach)).toEqual([]);
  });
});
