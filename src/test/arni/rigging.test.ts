import { describe, it, expect } from "vitest";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { plantainConfig } from "../../lib/arni/plantain.js";
import { CALM_MS } from "../../lib/arni/level/calmLint.js";
import { REX_POD, RIG_SHOTS, canAimFrom, podMuzzle, rigConfig, rigPerch, rigRespawn, rigStart, rigStep, spreadTargets, type RigShot, type RigState } from "../../lib/arni/rigging.js";
import { CANNON } from "../../lib/arni/cannon.js";

const UP = { arniDown: false, aimable: true };

/** Run the rigging clock for `ms` in `dt` steps, collecting the events with the time they came at. */
function run(cfg = rigConfig(8), ms = 30000, dt = 16, sense: { arniDown: boolean; aimable: boolean } = UP, from: RigState = rigStart(cfg)) {
  const s = from;
  const out: { at: number; e: string }[] = [];
  for (let t = 0; t < ms; t += dt) for (const e of rigStep(s, cfg, dt, sense)) out.push({ at: t + dt, e });
  return { out, s };
}

describe("rigging Rex's clock (stage 1: the rigging)", () => {
  it("gives Arni a breather: no line and no ball in the first moments", () => {
    const cfg = rigConfig(8);
    const { out } = run(cfg, Math.min(cfg.firstTauntMs, cfg.firstFireMs) - 50);
    expect(out).toEqual([]);
  });

  it("taunts, then fires, then keeps doing both on their own beats", () => {
    const cfg = rigConfig(8);
    const { out } = run(cfg, 40000);
    const taunts = out.filter((o) => o.e === "taunt");
    const fires = out.filter((o) => o.e === "fire");
    expect(taunts.length).toBeGreaterThanOrEqual(4);
    expect(fires.length).toBeGreaterThanOrEqual(8);
    expect(taunts[0].at).toBeGreaterThanOrEqual(cfg.firstTauntMs);
    expect(fires[0].at).toBeGreaterThanOrEqual(cfg.firstFireMs);
    // every ball is announced first, aimMs ahead
    const aims = out.filter((o) => o.e === "aim");
    expect(aims).toHaveLength(fires.length);
    aims.forEach((a, i) => expect(fires[i].at - a.at).toBeGreaterThanOrEqual(cfg.aimMs - 20));
    // a steady beat: never two balls closer than the reload
    for (let i = 1; i < fires.length; i++) expect(fires[i].at - fires[i - 1].at).toBeGreaterThanOrEqual(cfg.fireEveryMs - 20);
  });

  it("holds every clock while Arni is down (a death spin is not a target)", () => {
    const cfg = rigConfig(8);
    const { out, s } = run(cfg, 60000, 16, { arniDown: true, aimable: true });
    expect(out).toEqual([]);
    // ...and nothing was used up: the first line still comes after the same wait once he is back
    expect(s).toEqual(rigStart(cfg));
    const after = run(cfg, cfg.firstFireMs + cfg.aimMs + 100, 16, UP, s).out;
    expect(after.some((o) => o.e === "fire")).toBe(true);
  });

  it("a ball that has no shot (Arni out of sight, level with or above Rex) waits and fires as soon as there is one", () => {
    const cfg = rigConfig(8);
    const blind = run(cfg, cfg.firstFireMs + 3000, 16, { arniDown: false, aimable: false });
    expect(blind.out.filter((o) => o.e === "fire")).toEqual([]);
    // the shot comes back: he fires within the retry wait, not a whole reload later
    const back = run(cfg, cfg.retryMs + cfg.aimMs + 80, 16, UP, blind.s);
    expect(back.out.filter((o) => o.e === "fire")).toHaveLength(1);
  });

  it("a long frame never fires twice at once", () => {
    const cfg = rigConfig(8);
    const events = rigStep(rigStart(cfg), cfg, 60000, UP);
    expect(events.filter((e) => e === "taunt").length).toBeLessThanOrEqual(1);
    // it takes the warning first: a long frame never skips straight to the shot
    expect(events).not.toContain("fire");
    expect(events).toContain("aim");
  });

  it("allocates nothing a frame: the state is updated in place and the events are shared", () => {
    const cfg = rigConfig(8);
    const s = rigStart(cfg);
    expect(rigStep(s, cfg, 16, UP)).toBe(rigStep(s, cfg, 16, UP));
    const before = { ...s };
    rigStep(s, cfg, 16, UP);
    expect(s.taunt).toBeLessThan(before.taunt);
  });

  it("is quicker at a higher difficulty but never faster than a kid can read", () => {
    expect(rigConfig(10).fireEveryMs).toBeLessThan(rigConfig(1).fireEveryMs);
    for (const d of [1, 3, 8, 10, 15]) {
      const c = rigConfig(d);
      expect(c.fireEveryMs).toBeGreaterThanOrEqual(2600);
      expect(c.ballSpeed).toBeLessThanOrEqual(plantainConfig(d).ballSpeed);
      expect(c.firstFireMs).toBeGreaterThanOrEqual(3000);
    }
    expect(rigConfig({ difficulty: 8, hard: true }).fireEveryMs).toBeGreaterThanOrEqual(2600);
  });
});

describe("where rigging Rex hangs", () => {
  const cfg = rigConfig(8);
  const WORLD = 118 * T;

  it("settles above Arni, never below the top of the level and never off its sides", () => {
    let p = { x: 40 * T, bottom: 10 * T };
    for (let i = 0; i < 600; i++) p = rigPerch(p, { x: 40 * T, top: 30 * T }, cfg, 16, WORLD);
    expect(p.bottom).toBeCloseTo(30 * T - cfg.aboveGap, 0);
    expect(p.x).toBeCloseTo(40 * T + 0, -2);
    // high in the level: held at the top margin, in view
    for (let i = 0; i < 600; i++) p = rigPerch(p, { x: 2 * T, top: 3 * T }, cfg, 16, WORLD);
    expect(p.bottom).toBeGreaterThanOrEqual(cfg.minBottom);
    expect(p.x).toBeGreaterThanOrEqual(cfg.sideMargin);
    for (let i = 0; i < 600; i++) p = rigPerch(p, { x: WORLD + 500, top: 30 * T }, cfg, 16, WORLD);
    expect(p.x).toBeLessThanOrEqual(WORLD - cfg.sideMargin);
  });

  it("is never higher than the top of the view the scene gives him, however high Arni climbs", () => {
    let p = { x: 40 * T, bottom: 20 * T };
    for (let i = 0; i < 600; i++) p = rigPerch(p, { x: 40 * T, top: 12 * T }, cfg, 16, WORLD, undefined, 9 * T + 100);
    expect(p.bottom).toBeGreaterThanOrEqual(9 * T + 100);
    expect(p.bottom).toBeCloseTo(9 * T + 100, 0);
  });

  it("eases toward Arni: a long climb never snaps him across the screen in one frame", () => {
    let p = { x: 5 * T, bottom: 20 * T };
    const next = rigPerch(p, { x: 60 * T, top: 2 * T }, cfg, 16, WORLD);
    expect(Math.abs(next.x - p.x)).toBeLessThan(T);
    expect(Math.abs(next.bottom - p.bottom)).toBeLessThan(T);
  });

  it("fills the object it is given (no allocation per frame)", () => {
    const out = { x: 0, bottom: 0 };
    const r = rigPerch({ x: 5 * T, bottom: 20 * T }, { x: 6 * T, top: 22 * T }, cfg, 16, WORLD, out);
    expect(r).toBe(out);
  });

  it("only takes a shot from above, in range", () => {
    const rex = { x: 20 * T, bottom: 10 * T };
    expect(canAimFrom(rex, { x: 20 * T, bottom: 15 * T }, cfg)).toBe(true);
    expect(canAimFrom(rex, { x: 26 * T, bottom: 14 * T }, cfg)).toBe(true);
    // level with him or above him: nothing to shoot down at
    expect(canAimFrom(rex, { x: 20 * T, bottom: 10 * T }, cfg)).toBe(false);
    expect(canAimFrom(rex, { x: 20 * T, bottom: 4 * T }, cfg)).toBe(false);
    // far off to the side (off screen)
    expect(canAimFrom(rex, { x: 40 * T, bottom: 15 * T }, cfg)).toBe(false);
  });
});

describe("rigging Rex: a calm respawn", () => {
  it("after a respawn the first ball waits until CALM_MS has passed, even if one was about to come", () => {
    const cfg = rigConfig(8);
    for (const lead of [0, 40, 700, 2500]) {
      // a clock part-way through: a ball due in `lead` ms, or already aimed
      const s: RigState = { taunt: 1000, fire: lead, aimed: lead === 40, shots: 0, shot: "ball" };
      rigRespawn(s, cfg);
      const { out } = run(cfg, 8000, 16, UP, s);
      const fire = out.find((o) => o.e === "fire")!;
      expect(fire.at, `lead ${lead}`).toBeGreaterThanOrEqual(CALM_MS);
      expect(out.find((o) => o.e === "aim")!.at, "the warning comes first").toBeLessThan(fire.at);
    }
  });

  it("never brings a ball forward: a later one stays later, and the beat after is unchanged", () => {
    const cfg = rigConfig(8);
    const s: RigState = { taunt: 500, fire: 9000, aimed: false, shots: 0, shot: "ball" };
    rigRespawn(s, cfg);
    expect(s.fire).toBe(9000);
    const t: RigState = { taunt: 500, fire: 100, aimed: false, shots: 0, shot: "ball" };
    rigRespawn(t, cfg);
    const { out } = run(cfg, 12000, 16, UP, t);
    const fires = out.filter((o) => o.e === "fire");
    expect(fires[1].at - fires[0].at).toBeGreaterThanOrEqual(cfg.fireEveryMs - 20);
  });
});

describe("rigging Rex: his shots mix it up", () => {
  it("cycles a single ball, a fanned spread, then a fused bomb, and the warning already knows which", () => {
    const cfg = rigConfig(8);
    const s = rigStart(cfg);
    const seen: { e: string; shot: RigShot }[] = [];
    for (let t = 0; t < 40000; t += 16) for (const e of rigStep(s, cfg, 16, UP)) if (e !== "taunt") seen.push({ e, shot: s.shot });
    const fired = seen.filter((x) => x.e === "fire").map((x) => x.shot);
    expect(fired.slice(0, 6)).toEqual(["ball", "spread", "bomb", "ball", "spread", "bomb"]);
    expect(RIG_SHOTS).toEqual(["ball", "spread", "bomb"]);
    // each aim names the shot it leads into
    for (let i = 0; i + 1 < seen.length; i += 2) {
      expect(seen[i].e).toBe("aim");
      expect(seen[i + 1].shot).toBe(seen[i].shot);
    }
  });

  it("a restart starts the cycle over with a plain ball", () => {
    expect(rigStart(rigConfig(8)).shot).toBe("ball");
    expect(rigStart(rigConfig(8)).shots).toBe(0);
  });

  it("a spread fans three balls round Arni with gaps wide enough to stand in", () => {
    const cfg = rigConfig(8);
    const ts = spreadTargets({ x: 500, y: 900 }, cfg);
    expect(ts).toHaveLength(3);
    expect(ts[1]).toEqual({ x: 500, y: 900 });
    expect(ts[0].x).toBeLessThan(500);
    expect(ts[2].x).toBeGreaterThan(500);
    // a gap between balls is wider than Arni (about 1 tile) plus a ball either side
    expect(ts[2].x - ts[1].x - CANNON.size).toBeGreaterThan(1.5 * T);
  });

  it("a bomb bursts a little above Arni's head after a fuse long enough to see coming", () => {
    for (const d of [1, 8, 15]) {
      const c = rigConfig(d);
      expect(c.bombFuseMs).toBeGreaterThanOrEqual(1100);
      expect(c.bombAbove).toBeGreaterThan(0);
      expect(c.pellets).toBeGreaterThanOrEqual(4);
      // the shards don't reach much further than a few tiles
      expect(c.pelletSpeed * (c.pelletLifeMs / 1000)).toBeLessThanOrEqual(3 * T);
    }
  });
});

describe("Rex's pod", () => {
  it("the cannon's muzzle hangs below and ahead of his feet, on the side he faces", () => {
    const feet = { x: 1000, bottom: 500 };
    const left = podMuzzle(feet, -1);
    const right = podMuzzle(feet, 1);
    expect(left.x).toBeLessThan(feet.x);
    expect(right.x).toBeGreaterThan(feet.x);
    expect(left.x - feet.x).toBeCloseTo(feet.x - right.x, 5);
    expect(left.y).toBeGreaterThan(feet.bottom);
    expect(left.y).toBe(right.y);
  });

  it("its rim hides his legs and its hull hangs below his feet", () => {
    expect(REX_POD.rimAboveFeet).toBeGreaterThan(30);
    expect(REX_POD.height).toBeGreaterThan(REX_POD.rimAboveFeet);
  });
});
