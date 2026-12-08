import { describe, it, expect } from "vitest";
import { GUIDE, guidePath, guideProblems, inGuideZone, startGuide, stepGuide, type GuideDef, type GuideState } from "../../lib/arni/cutieGuide.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { findCutie, cutieProblems } from "../../lib/arni/cutie.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";

// A little hall: floor on row 5, a hole at x 1–2 (deep at x 1). She sits in the east corner (x 18).
const def: GuideDef = {
  at: { tx: 18, ty: 4 },
  zone: { tx0: 12, ty0: 0, tx1: 18, ty1: 4 },
  stops: [
    { tx: 12, ty: 4 },
    { tx: 6, ty: 4 },
    { tx: 1, ty: 6 },
  ],
};
const path = guidePath(def);
const feet = (tx: number, ty: number) => ({ x: tx * T + T / 2, y: (ty + 1) * T });
const inZone = feet(16, 4);
const outside = feet(8, 4);

/** Step with Arni's feet at `arni` for `ms`; collect the events. */
function run(s: GuideState, arni: { x: number; y: number }, ms: number): { s: GuideState; events: string[] } {
  const events: string[] = [];
  let cur = s;
  for (let t = 0; t < ms; t += 16) {
    const r = stepGuide(cur, def, path, { arniX: arni.x, arniY: arni.y, dtMs: 16 });
    cur = r.state;
    if (r.event) events.push(r.event);
  }
  return { s: cur, events };
}

describe("the guide's path", () => {
  it("is her corner, then each stop, feet on the floor under the tile", () => {
    expect(path).toEqual([feet(18, 4), feet(12, 4), feet(6, 4), feet(1, 6)]);
  });

  it("counts Arni as here only while his feet are inside the zone", () => {
    expect(inGuideZone(def.zone, inZone.x, inZone.y)).toBe(true);
    expect(inGuideZone(def.zone, outside.x, outside.y)).toBe(false);
    // Standing on the floor, his feet a hair into the floor tile (physics rounding) still count as here.
    expect(inGuideZone(def.zone, inZone.x, inZone.y + 0.01)).toBe(true);
    // Right under the zone (a lower hall) doesn't count.
    expect(inGuideZone(def.zone, inZone.x, feet(16, 9).y)).toBe(false);
  });
});

describe("the guide's state machine", () => {
  it("sits quietly while Arni is elsewhere, however long", () => {
    const r = run(startGuide(), outside, 30000);
    expect(r.s.phase).toBe("sitting");
    expect(r.events).toEqual([]);
  });

  it("sits quietly for a while even with Arni right here", () => {
    const r = run(startGuide(), inZone, GUIDE.lingerMs - 500);
    expect(r.s.phase).toBe("sitting");
    expect(r.events).toEqual([]);
  });

  it("calls once Arni has hung around here long enough (he's stuck)", () => {
    const r = run(startGuide(), inZone, GUIDE.lingerMs + 100);
    expect(r.s.phase).toBe("calling");
    expect(r.events).toEqual(["call"]);
  });

  it("starts the clock over when Arni leaves (he wasn't stuck)", () => {
    let s = run(startGuide(), inZone, GUIDE.lingerMs - 500).s;
    s = run(s, outside, 100).s;
    const r = run(s, inZone, GUIDE.lingerMs - 500);
    expect(r.s.phase).toBe("sitting");
  });

  it("calls for a moment before she sets off, even with Arni right beside her", () => {
    const s = run(startGuide(), path[0], GUIDE.lingerMs + 50).s;
    const early = run(s, path[0], GUIDE.minCallMs - 200);
    expect(early.s.phase).toBe("calling");
    expect(early.events).not.toContain("hop");
    const later = run(early.s, path[0], 400);
    expect(later.events).toContain("hop");
  });

  it("leaves her corner on her own after the first call, wherever in the dead end Arni is (the way on is the other way)", () => {
    const farInZone = feet(12, 0); // up on a shelf, 6 tiles from her corner
    const s = run(startGuide(), farInZone, GUIDE.lingerMs + 50).s;
    expect(s.phase).toBe("calling");
    const r = run(s, farInZone, GUIDE.minCallMs + GUIDE.hopMs + 100);
    expect(r.events).toContain("hop");
    expect(r.s).toMatchObject({ phase: "calling", at: 1 });
  });

  it("hops on to the next stop when Arni comes near hers, and waits there", () => {
    let s = run(startGuide(), path[0], GUIDE.lingerMs + GUIDE.minCallMs + 100).s;
    s = run(s, path[0], GUIDE.hopMs + 100).s;
    expect(s).toMatchObject({ phase: "calling", at: 1 });
    // Arni stays back in the corner (more than 4 tiles off): she keeps calling and waits.
    const r = run(s, path[0], 5000);
    expect(r.s).toMatchObject({ phase: "calling", at: 1 });
    expect(r.events.filter((e) => e === "call").length).toBeGreaterThanOrEqual(2);
  });

  it("gives up quietly once Arni has dropped below the hall ahead of her (no bleating where she can't be seen)", () => {
    let s = run(startGuide(), path[0], GUIDE.lingerMs + GUIDE.minCallMs + GUIDE.hopMs + 100).s;
    expect(s).toMatchObject({ phase: "calling", at: 1 });
    // He ran on, dropped down the hole and went off east along the hall below.
    const below = feet(16, 12);
    const r = run(s, below, 100);
    expect(r.events).toEqual(["leave"]);
    expect(r.s.phase).toBe("gone");
    expect(run(r.s, below, 20000).events).toEqual([]);
  });

  it("doesn't give up while Arni is still up in the hall, however far back", () => {
    const s = run(startGuide(), path[0], GUIDE.lingerMs + GUIDE.minCallMs + GUIDE.hopMs + 100).s;
    const r = run(s, feet(17, 4), 20000);
    expect(r.s.phase).toBe("calling");
    expect(r.events).not.toContain("leave");
  });

  it("leads him stop by stop and drops into the hole at the end, then is gone", () => {
    let s = run(startGuide(), path[0], GUIDE.lingerMs + 100).s;
    const events: string[] = [];
    for (const p of path) {
      const r = run(s, p, GUIDE.minCallMs + GUIDE.hopMs + 200);
      s = r.s;
      events.push(...r.events);
    }
    expect(events.filter((e) => e === "hop")).toHaveLength(path.length - 1);
    expect(events[events.length - 1]).toBe("enter");
    expect(s.phase).toBe("gone");
    expect(run(s, inZone, 20000).events).toEqual([]);
  });
});

describe("the guide's level lint", () => {
  const lvl = parseLevel([
    "P.................E",
    "...................",
    "...................",
    "...................",
    "...................",
    "#..################",
    "#..################",
    "#.#################",
  ]);

  it("is happy with a corner, floor under each stop, and a hole at the end", () => {
    expect(guideProblems(lvl, def)).toEqual([]);
  });

  it("complains about a stop with no floor, a last stop that isn't a hole, or a corner outside the zone", () => {
    expect(guideProblems(lvl, { ...def, stops: [{ tx: 1, ty: 4 }, { tx: 6, ty: 4 }] }).length).toBeGreaterThanOrEqual(2);
    expect(guideProblems(lvl, { ...def, zone: { tx0: 0, ty0: 0, tx1: 5, ty1: 4 } })).toContain("the guide's corner isn't in her zone");
  });
});

describe("The Ram Halls' guide (w3b-2)", () => {
  const w3b2 = levelById("w3b-2")!;
  const level = parseLevel(w3b2.rows);
  const guide = w3b2.cutieGuide!;

  it("sits in the dead end's corner, against the wall at x 130", () => {
    expect(guide.at).toEqual({ tx: 129, ty: 9 });
    expect(level.tiles[9][130]).toBe("ground");
  });

  it("watches the dead end: the floor past the goat step and the key shelf, not the lower hall", () => {
    expect(guide.zone).toEqual({ tx0: 119, ty0: 2, tx1: 129, ty1: 9 });
  });

  it("leads back west along the upper hall and drops into the chute (x 95–97)", () => {
    const last = guide.stops[guide.stops.length - 1];
    expect(last.tx).toBeGreaterThanOrEqual(95);
    expect(last.tx).toBeLessThanOrEqual(97);
    for (let i = 1; i < guide.stops.length; i++) expect(guide.stops[i].tx).toBeLessThan(guide.stops[i - 1].tx);
    expect(guideProblems(level, guide)).toEqual([]);
  });

  it("is a guide field, not a u: no follower, no main door, nothing else changes", () => {
    expect(findCutie(level)).toBeNull();
    expect(cutieProblems(level, jumpReach())).toEqual([]);
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });

  it("no other level has a guide", () => {
    for (const id of ["w3-4", "w3b-1", "w3b-3", "w3b-4"]) expect(levelById(id)!.cutieGuide).toBeUndefined();
  });
});
