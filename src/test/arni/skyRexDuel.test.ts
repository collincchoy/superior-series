import { describe, it, expect } from "vitest";
import { BOSSES, type BossAction, type BossSense } from "../../lib/arni/bossDef.js";
import { SKY_REX, SKY_REX_BOSS as B, SKY_REX_SCHEDULE, moveAt, skyRexConfig, type SkyRexState } from "../../lib/arni/skyRex.js";
import { PLANTAIN } from "../../lib/arni/plantain.js";
import { SKY_REX_ART } from "../../lib/arni/skyRexArt.js";
import { BOSS_VOICES } from "../../lib/arni/scenes/systems/bossVoices.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { findArenas } from "../../lib/arni/arena.js";
import { jetSignSpot } from "../../lib/arni/airshipRoof.js";
import { stageEntry } from "../../lib/arni/bossStages.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";

/**
 * Sky Rex's roof duel (phase 3) and the deck's roller (phase 2). On the roof he takes off on a rocket
 * pack: bomb runs, dive bombs that leave him stuck head first, and his cannon. Arni's jet pack is the
 * quick way to him (a stomp in mid-air knocks him down); a dive is the way without it.
 */
const DT = 16;
const WIDTH = 19 * T;

interface World {
  s: SkyRexState;
  /** Rex's middle and height over the floor; Arni's middle and height. */
  x: number;
  alt: number;
  ax: number;
  aAlt: number;
  ms: number;
  log: { ms: number; mode: string; x: number; alt: number; vx: number; events: string[]; actions: BossAction[] }[];
}

function world(s: SkyRexState, o: Partial<World> = {}): World {
  return { s, x: WIDTH * 0.75, alt: 0, ax: 200, aAlt: 0, ms: 0, log: [], ...o };
}
/** Arena physics for a flying Rex: he moves exactly as told, between the walls and down to the floor. */
function tick(w: World): void {
  const sense: BossSense = {
    arniDx: w.ax - w.x,
    arniDy: w.alt - w.aAlt,
    wallAhead: w.s.facing < 0 ? w.x <= 60 : w.x >= WIDTH - 60,
    grounded: w.alt <= 0,
    altitude: w.alt,
    partBounds: { left: 50 - w.x, right: WIDTH - 50 - w.x },
  };
  const out = B.step(w.s, sense, DT);
  w.s = out.state;
  w.x = Math.max(54, Math.min(WIDTH - 54, w.x + (out.vx * DT) / 1000));
  if (out.fly) w.alt = Math.max(0, w.alt - (out.fly.vy * DT) / 1000);
  w.ms += DT;
  w.log.push({ ms: w.ms, mode: w.s.mode, x: w.x, alt: w.alt, vx: out.vx, events: out.events, actions: out.actions });
}
function until(w: World, done: (w: World) => boolean, maxMs = 30000): World {
  const end = w.ms + maxMs;
  do tick(w);
  while (!done(w) && w.ms < end);
  expect(done(w), `still ${w.s.mode} after ${maxMs} ms`).toBe(true);
  return w;
}
const events = (w: World) => ([] as string[]).concat(...w.log.map((l) => l.events));
const actions = (w: World) => ([] as BossAction[]).concat(...w.log.map((l) => l.actions));

/** Rex on the roof, as the deck's last hit hands him over. */
function onRoof(difficulty = 8): World {
  let s = B.initial(difficulty, {}) as SkyRexState;
  s = B.hit({ ...s, phase: 2, hits: 2 * s.cfg.hitsPerPhase - 1, mode: "dizzy", t: 0 }, "stomp").state;
  expect(s.phase).toBe(3);
  return world(B.carry!(s));
}
const hovering = (difficulty = 8) => until(onRoof(difficulty), (w) => w.s.mode === "hover");
/** Hovering with `move` next. */
function nextUp(move: "bombRun" | "dive" | "cannon", o: Partial<World> = {}): World {
  const w = hovering();
  return world({ ...w.s, step: SKY_REX_SCHEDULE[3].indexOf(move), t: 0 }, { x: w.x, alt: w.alt, ...o });
}

describe("phase 2: Plantain's roller on the deck", () => {
  it("joins the plain ball in phase 2 only", () => {
    expect(SKY_REX_SCHEDULE[2]).toContain("roller");
    expect(SKY_REX_SCHEDULE[2]).toContain("cannon");
    expect(SKY_REX_SCHEDULE[1]).not.toContain("roller");
    expect(SKY_REX_SCHEDULE[3]).not.toContain("roller");
  });

  it("is called out as he aims, then rolls one ball toward Arni at the ship's speed", () => {
    const base = B.initial(8, {}) as SkyRexState;
    const w = world({ ...base, phase: 2, hits: 3, mode: "pause", t: 1e5, step: SKY_REX_SCHEDULE[2].indexOf("roller") });
    until(w, () => actions(w).length > 0);
    expect(events(w)).toContain("aimRoll");
    expect(actions(w)).toEqual([{ kind: "cannon", dx: -1, dy: 0, speed: PLANTAIN.rollSpeed, shot: "roll" }]);
    const aimed = w.log.filter((l) => l.mode === "aim").length * DT;
    expect(aimed).toBeGreaterThanOrEqual(600);
  });

  it("the plain ball isn't called a roller, and the two sound different", () => {
    const lines = (evs: string[]) => {
      const said: string[] = [];
      BOSS_VOICES.skyRex().onEvents(evs, { say: (t: string) => void said.push(t), play: () => {}, shake: () => {}, dust: () => {}, wobble: () => {} } as never);
      return said;
    };
    expect(lines(["aim", "aimRoll"])).toHaveLength(1);
    expect(lines(["aim", "aimRoll"])).not.toEqual(lines(["aim"]));
  });
});

describe("phase 3: he takes to the air", () => {
  it("shouts, then lifts off to his hover height and stays about there", () => {
    const w = hovering();
    const ev = events(w);
    expect(ev.filter((e) => e === "phase3")).toHaveLength(1);
    expect(ev).toContain("takeoff");
    expect(Math.abs(w.alt - SKY_REX.hoverAlt)).toBeLessThan(20);
    for (let i = 0; i < 30; i++) {
      tick(w);
      if (w.s.mode !== "hover") break;
      expect(Math.abs(w.alt - SKY_REX.hoverAlt)).toBeLessThan(30);
    }
  });

  it("flies only in phase 3", () => {
    const s = B.initial(8, {}) as SkyRexState;
    for (const phase of [1, 2] as const) expect(B.step({ ...s, phase, mode: "pause" }, { arniDx: -300, arniDy: 0, wallAhead: false, grounded: true }, DT).fly).toBeUndefined();
    expect(hovering().s.phase).toBe(3);
    expect(B.flight!(s)).toBeNull();
    expect(B.flight!(hovering().s)).not.toBeNull();
  });

  it("hovers out of a normal jump's reach, even from the high ledge, with room above his head to stomp it", () => {
    const head = SKY_REX.hoverAlt + SKY_REX.size.height;
    expect(head).toBeGreaterThan(4 * T + 185 + 12);
    // the roof's ceiling is 10 rows up
    expect(10 * T - head).toBeGreaterThan(2 * T);
    // and clear over Arni on the high ledge
    expect(SKY_REX.hoverAlt).toBeGreaterThanOrEqual(4 * T + 72);
  });

  it("moves are the bomb run, the dive and the cannon, with a dive at least every other move", () => {
    expect(new Set(SKY_REX_SCHEDULE[3])).toEqual(new Set(["bombRun", "dive", "cannon"]));
    for (let i = 0; i < 12; i++) expect([moveAt(3, i), moveAt(3, i + 1)]).toContain("dive");
  });
});

describe("the bomb run", () => {
  it("warns, then crosses toward the far wall dropping bombs with a safe gap between their bursts", () => {
    const w = nextUp("bombRun");
    until(w, () => w.s.mode === "bombRun");
    expect(w.log.filter((l) => l.mode === "bombAim").length * DT).toBeGreaterThanOrEqual(500);
    const from = w.x;
    until(w, () => w.s.mode === "hover");
    expect(Math.abs(w.x - from)).toBeGreaterThan(WIDTH / 2);
    const drops = w.log.filter((l) => l.actions.some((a) => a.kind === "bomb"));
    expect(drops.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < drops.length; i++) {
      const gap = Math.abs(drops[i].x - drops[i - 1].x) - 2 * (SKY_REX.bomb.speed * SKY_REX.bomb.lifeMs) / 1000;
      expect(gap).toBeGreaterThanOrEqual(80);
    }
  });

  it("goes the long way whichever side he is on", () => {
    for (const x of [100, WIDTH - 100]) {
      const w = nextUp("bombRun", { x });
      until(w, () => w.s.mode === "bombRun");
      tick(w);
      expect(Math.sign(w.log[w.log.length - 1].vx)).toBe(x < WIDTH / 2 ? 1 : -1);
    }
  });
});

describe("the dive bomb", () => {
  it("lines up over Arni, marks the spot for at least 0.8 s without moving, then drops straight on it", () => {
    const w = nextUp("dive");
    until(w, () => w.s.mode === "diveAim");
    const x = w.x;
    expect(Math.abs(x - w.ax)).toBeLessThan(30);
    w.ax += 300; // Arni gets out of the way: the mark stays
    until(w, () => w.s.mode === "dive");
    expect(w.log.filter((l) => l.mode === "diveAim").length * DT).toBeGreaterThanOrEqual(800 - DT);
    expect(B.flight!(w.s)!.mark).toBe(true);
    until(w, () => w.s.mode === "dizzy");
    expect(w.x).toBeCloseTo(x, 5);
    expect(w.alt).toBe(0);
  });

  it("leaves him stuck upside down and open on the floor for 2 s or more, then he takes off again", () => {
    const w = nextUp("dive");
    until(w, () => w.s.mode === "dizzy");
    expect(events(w)).toContain("stuck");
    expect(B.flight!(w.s)!.upsideDown).toBe(true);
    expect(B.vulnerable(w.s)).toBe(true);
    expect(B.harmless(w.s)).toBe(true);
    const from = w.ms;
    until(w, () => w.s.mode !== "dizzy");
    expect(w.ms - from).toBeGreaterThanOrEqual(2000);
    expect(w.s.mode).toBe("takeoff");
    expect(B.flight!(w.s)!.upsideDown).toBe(false);
  });

  it("hurts on the way down", () => {
    const w = until(nextUp("dive"), (x) => x.s.mode === "dive");
    expect(B.harmless(w.s)).toBe(false);
  });

  it("gives up lining up on an Arni who keeps running, so it can't stall", () => {
    const w = nextUp("dive");
    const maxMs = SKY_REX.stalkMaxMs + 3000;
    until(w, (v) => {
      v.ax = v.x > WIDTH / 2 ? 100 : WIDTH - 100;
      return v.s.mode === "diveAim";
    }, maxMs);
  });
});

describe("knocking him out of the sky", () => {
  it("a stomp in mid-air or a whipped-back ball drops him: no health lost, dizzy on the floor, not stuck", () => {
    for (const how of ["stomp", "reflect"] as const) {
      for (const mode of ["hover", "bombAim", "bombRun", "stalk", "diveAim", "aim"] as const) {
        const w = hovering();
        const out = B.hit({ ...w.s, mode, t: 20 }, how);
        expect(out.result, `${mode} ${how}`).toBe("hit");
        expect(out.state.mode).toBe("fall");
        expect(B.hitsLeft(out.state)).toBe(B.hitsLeft(w.s));
        expect(B.harmless(out.state)).toBe(true);
        const v = until(world(out.state, { alt: w.alt }), (x) => x.s.mode === "dizzy", 2000);
        expect(v.alt).toBe(0);
        expect(B.flight!(v.s)!.upsideDown).toBe(false);
      }
    }
  });

  it("a follow-up hit as he falls counts", () => {
    const fall = B.hit(hovering().s, "stomp").state;
    const out = B.hit(fall, "whip");
    expect(out.result).toBe("hit");
    expect(B.hitsLeft(out.state)).toBe(B.hitsLeft(fall) - 1);
  });

  it("a tail whip, fire or a pound in the air is shrugged off, and so is a stomp as he takes off or dives", () => {
    const s = hovering().s;
    for (const how of ["whip", "fire", "pound"] as const) expect(B.hit(s, how).result).toBe("immune");
    for (const mode of ["takeoff", "dive"] as const) expect(B.hit({ ...s, mode }, "stomp").result).toBe("immune");
  });

  it("on the deck a stomp still only counts while he's dizzy", () => {
    const s = B.initial(8, {}) as SkyRexState;
    for (const mode of ["pause", "aim"] as const) expect(B.hit({ ...s, phase: 2, mode }, "stomp").result).toBe("immune");
  });

  it("after a hit in phase 3 he ends up flying again", () => {
    const w = until(nextUp("dive"), (x) => x.s.mode === "dizzy");
    w.s = B.hit(w.s, "stomp").state;
    expect(w.s.mode).toBe("hurt");
    until(w, (x) => x.s.mode === "hover");
    expect(Math.abs(w.alt - SKY_REX.hoverAlt)).toBeLessThan(20);
  });
});

describe("the duel as a whole", () => {
  it("is winnable without ever leaving the ground (only the dives' openings), at every difficulty", () => {
    for (let d = 1; d <= 15; d++) {
      const w = onRoof(d);
      until(w, (x) => {
        if (x.s.mode === "dizzy" && x.s.t > 600) x.s = B.hit(x.s, "stomp").state;
        return B.defeated(x.s);
      }, 120000);
    }
  });

  it("the arena instance passes his flying through, and other bosses never fly", () => {
    const rex = BOSSES.skyRex(8, {});
    expect(rex.flight()).toBeNull();
    for (const id of ["rex", "bananaSplit", "goatKing", "plantain"] as const) {
      const b = BOSSES[id](5, {});
      expect(b.flight()).toBeNull();
      expect(b.step({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true }, DT).fly).toBeUndefined();
    }
  });

  it("wears the right picture for each new move", () => {
    const s = hovering().s;
    const t = (mode: SkyRexState["mode"]) => B.texture({ ...s, mode });
    expect(t("hover")).toBe(SKY_REX_ART.idle);
    expect(t("bombAim")).toBe(SKY_REX_ART.fire);
    expect(t("dive")).toBe(SKY_REX_ART.dash);
    expect(t("fall")).toBe(SKY_REX_ART.hurt);
  });

  it("every new moment has a short line or a sound", () => {
    for (const e of ["takeoff", "bombAim", "diveMark", "dive", "stuck", "thud"]) {
      let n = 0;
      const say = (line: string) => {
        n++;
        expect(line.length, line).toBeLessThanOrEqual(30);
      };
      BOSS_VOICES.skyRex().onEvents([e], { say, play: () => void n++, shake: () => {}, dust: () => {}, wobble: () => {} } as never);
      expect(n, e).toBeGreaterThan(0);
    }
  });

  it("keeps the aim window on the cannon from the air", () => {
    const w = nextUp("cannon");
    until(w, () => actions(w).length > 0);
    expect(actions(w)).toHaveLength(skyRexConfig(8).volley[3]);
    expect(w.s.mode).toBe("hover");
  });
});

describe("the jet pack is handed to Arni", () => {
  const level = parseLevel(LEVELS.find((l) => l.id === "w5-5")!.rows);
  const roof = findArenas(level)[1];
  const [tx, ty] = Object.keys(level.amberContents)[0].split(",").map(Number);
  it("hangs within a tile of where he lands, in a plain jump's reach from the floor", () => {
    expect(Math.abs((tx + 0.5) * T - stageEntry(roof).x)).toBeLessThanOrEqual(T);
    expect(roof.floorTy - ty).toBe(3);
  });
  it("has a sign right over it, on the roof only", () => {
    expect(jetSignSpot(level, roof)).toEqual({ x: (tx + 0.5) * T, bottom: ty * T - 14 });
    expect(jetSignSpot(level, { ...roof, leftTx: tx + 1 })).toBeNull();
  });
  it("leaves room for Rex to pass beneath it", () => {
    expect((roof.floorTy - ty) * T).toBeGreaterThan(SKY_REX.size.height);
  });
});
