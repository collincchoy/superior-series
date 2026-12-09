import { describe, it, expect } from "vitest";
import { SCOUT, scoutPath, scoutProblems, startScout, stepScout, type ScoutDef, type ScoutState } from "../../lib/arni/cutieScout.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { findSecretExit } from "../../lib/arni/goal.js";
import { findCutie, cutieProblems } from "../../lib/arni/cutie.js";
import { chaseProblems } from "../../lib/arni/chase.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";

const def: ScoutDef = {
  at: { tx: 10, ty: 5 },
  ledges: [
    { tx: 12, ty: 4, w: 2 },
    { tx: 15, ty: 2, w: 2 },
  ],
};
const cave = { tx: 20, ty: 0 };
const path = scoutPath(def, cave);

/** Step with Arni at `arniX` for `ms`; collect the events. */
function run(s: ScoutState, arniX: number, ms: number): { s: ScoutState; events: string[] } {
  const events: string[] = [];
  let cur = s;
  for (let t = 0; t < ms; t += 16) {
    const r = stepScout(cur, path, { arniX, dtMs: 16 });
    cur = r.state;
    if (r.event) events.push(r.event);
  }
  return { s: cur, events };
}

describe("the scout's path", () => {
  it("starts on the ground, then the ledges' centres (standing on top), then the cave", () => {
    expect(path).toHaveLength(4);
    expect(path[0]).toEqual({ x: 10 * T + T / 2, y: 6 * T });
    expect(path[1]).toEqual({ x: 13 * T, y: 4 * T });
    expect(path[2]).toEqual({ x: 16 * T, y: 2 * T });
    expect(path[3]).toEqual({ x: 20 * T + T / 2, y: 1 * T });
  });

  it("only goes right and up, never back left", () => {
    for (let i = 1; i < path.length; i++) {
      expect(path[i].x).toBeGreaterThan(path[i - 1].x);
      expect(path[i].y).toBeLessThanOrEqual(path[i - 1].y);
    }
  });
});

describe("the scout's state machine", () => {
  it("waits quietly while Arni is far away (more than 8 tiles)", () => {
    const r = run(startScout(), path[0].x - 10 * T, 2000);
    expect(r.s.phase).toBe("waiting");
    expect(r.events).toEqual([]);
  });

  it("starts calling when Arni walks up within 8 tiles, with no regard for the avalanche", () => {
    const r = run(startScout(), path[0].x - 7 * T, 100);
    expect(r.s.phase).toBe("calling");
    expect(r.events[0]).toBe("call");
    expect(SCOUT.noticePx).toBe(8 * T);
  });

  it("keeps bleating every so often while she calls", () => {
    const r = run(startScout(), path[0].x - 6 * T, SCOUT.callEveryMs * 3 + 100);
    expect(r.events.filter((e) => e === "call").length).toBeGreaterThanOrEqual(3);
    expect(r.s.at).toBe(0);
  });

  it("stays put while Arni is further than about 4 tiles", () => {
    const r = run(startScout(), path[0].x - 5 * T, 3000);
    expect(r.s.phase).toBe("calling");
    expect(r.s.at).toBe(0);
  });

  it("hops to the first ledge when Arni gets within 4 tiles, then waits there", () => {
    const first = run(startScout(), path[0].x - 3 * T, 50);
    expect(first.events).toContain("hop");
    expect(first.s.phase).toBe("hopping");
    const landed = run(first.s, path[0].x - 3 * T, SCOUT.hopMs + 100);
    expect(landed.events).toContain("land");
    expect(landed.s).toMatchObject({ phase: "calling", at: 1 });
  });

  it("waits on each ledge until Arni is close to THAT ledge", () => {
    let s = run(startScout(), path[0].x - 3 * T, 50 + SCOUT.hopMs + 100).s;
    expect(s.at).toBe(1);
    s = run(s, path[0].x - 3 * T, 3000).s;
    expect(s).toMatchObject({ phase: "calling", at: 1 });
    const r = run(s, path[1].x - 2 * T, SCOUT.hopMs + 100);
    expect(r.events).toContain("hop");
    expect(r.s.at).toBe(2);
  });

  it("never goes back left, however Arni moves", () => {
    let s = startScout();
    let lastAt = 0;
    for (const x of [0, path[0].x, path[0].x - 6 * T, path[1].x, 0, path[1].x - 8 * T, path[2].x, 0]) {
      s = run(s, x, 800).s;
      expect(s.at).toBeGreaterThanOrEqual(lastAt);
      lastAt = s.at;
    }
  });

  it("goes into the cave after the second ledge and is then gone", () => {
    let s = startScout();
    const events: string[] = [];
    for (const x of [path[0].x, path[1].x, path[2].x, path[3].x]) {
      const r = run(s, x, SCOUT.hopMs + 200);
      s = r.s;
      events.push(...r.events);
    }
    expect(events[events.length - 1]).toBe("enter");
    expect(s.phase).toBe("gone");
    expect(run(s, path[0].x, 3000).events).toEqual([]);
  });

  it("a sprint straight past her still sets her off, and she leads him up to the cave", () => {
    // Arni runs right at full speed from 12 tiles away, never slowing or stopping.
    let cur = startScout();
    const events: string[] = [];
    const speed = 340; // px/s, his run speed
    for (let t = 0; t < 6000; t += 16) {
      const x = path[0].x - 12 * T + (speed * t) / 1000;
      const r = stepScout(cur, path, { arniX: x, dtMs: 16 });
      cur = r.state;
      if (r.event) events.push(r.event);
    }
    expect(events).toContain("call");
    expect(events).toContain("hop");
    expect(events[events.length - 1]).toBe("enter");
    expect(cur.phase).toBe("gone");
  });
});

describe("the scout's level lint", () => {
  it("complains when there is no secret exit to go into", () => {
    const lvl = parseLevel(["P..", "###"]);
    expect(scoutProblems(lvl, { at: { tx: 1, ty: 0 }, ledges: [] }, null)).toContain("the scout needs a secret exit @ to lead to");
  });

  it("complains about ledges that aren't solid, or that go back left", () => {
    const lvl = parseLevel(["P.....@", "#######"]);
    const exit = findSecretExit(lvl)!;
    expect(scoutProblems(lvl, { at: { tx: 3, ty: 0 }, ledges: [{ tx: 1, ty: 0, w: 2 }] }, exit).length).toBeGreaterThan(0);
  });
});

describe("Avalanche Pass's scout (w3-4)", () => {
  const w34 = levelById("w3-4")!;
  const level = parseLevel(w34.rows);
  const cutieScout = w34.cutieScout!;

  it("is a scout field on the level, not a u: no main door needed, no follower", () => {
    expect(cutieScout).toBeDefined();
    expect(findCutie(level)).toBeNull();
    expect(cutieProblems(level, jumpReach())).toEqual([]);
  });

  it("waits at x 173, the first safe column after the chase stops (172)", () => {
    expect(cutieScout.at.tx).toBe(w34.chase!.stopCol + 1);
    expect(cutieScout.at.tx).toBe(173);
  });

  it("leads the whole secret climb: two hidden ledges, the shelf, three scaffolds up, then the summit to the cave", () => {
    expect(cutieScout.ledges).toEqual([
      { tx: 173, ty: 16, w: 2 },
      { tx: 176, ty: 14, w: 2 },
      { tx: 180, ty: 12, w: 2 },
      { tx: 186, ty: 10, w: 2 },
      { tx: 189, ty: 8, w: 2 },
      { tx: 192, ty: 6, w: 2 },
      { tx: 198, ty: 4, w: 2 },
    ]);
    const exit = findSecretExit(level)!;
    expect(scoutProblems(level, cutieScout, exit)).toEqual([]);
    expect(scoutPath(cutieScout, exit)).toHaveLength(9);
  });

  it("starts on the ground, 5 tiles before the nest", () => {
    const nest = level.spawns.filter((s) => s.kind === "nest")[0];
    expect(nest.tx - cutieScout.at.tx).toBe(5);
  });

  it("changes nothing the other level checks see", () => {
    expect(chaseProblems(level, w34.chase!)).toEqual([]);
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });

  it("no other level has a scout", () => {
    for (const id of ["w3-3", "w3-5", "w3b-1"]) expect(levelById(id)!.cutieScout).toBeUndefined();
  });
});
