import { describe, it, expect } from "vitest";
import { parseLevel, tileVariant } from "../../lib/arni/level/parseLevel.js";
import { SPAWN_CHARS, TILE_CHARS, TILE_PROPS } from "../../lib/arni/level/legend.js";
import { exposedFaces, isSolidTile, rectHitsSolid } from "../../lib/arni/level/collision.js";
import { isSafeGround } from "../../lib/arni/buddy.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { SKY_TEST_LEVEL } from "../../lib/arni/level/levels/skyTestLevel.js";
import { megaSmashTargets } from "../../lib/arni/megaArni.js";
import { MEGA } from "../../lib/arni/tuning.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import {
  BALLOON,
  CLOUD,
  ISLAND,
  balloonCellBlocked,
  balloonWobbleAngle,
  islandClearance,
  islandCollides,
  islandOffset,
  islandPhaseMs,
  islandVelocity,
  landOnBalloon,
  ridePosition,
  stepBalloon,
  type BalloonState,
} from "../../lib/arni/sky.js";

describe("clouds (+)", () => {
  const level = parseLevel(["P.+.", "####"]);

  it("+ is a cloud tile", () => {
    expect(TILE_CHARS["+"]).toBe("cloud");
    expect(level.tiles[0][2]).toBe("cloud");
  });

  it("is a one-way platform like a branch: stand on it, not solid, not a hazard, never breakable", () => {
    const p = TILE_PROPS.cloud;
    expect(p.oneWay).toBe(true);
    expect(p.solid).toBe(false);
    expect(p.standable).toBe(true);
    expect(p.hazard).toBe(false);
    expect(p.breakable).toBe(false);
    expect(p.diggable).toBe(false);
    expect(p.slippery).toBe(false);
    expect({ ...p }).toEqual({ ...TILE_PROPS.branch });
  });

  it("lets Arni up through it from below and the sides (not solid for collision)", () => {
    expect(isSolidTile(level, 2, 0)).toBe(false);
    expect(rectHitsSolid(level, 2 * T + 8, 0, 2 * T + 56, T)).toBe(false);
  });

  it("counts as ground for the buddy, and never covers a neighbour's face", () => {
    const l = parseLevel(["P.", "+#"]);
    expect(isSafeGround(l, 0, 0)).toBe(true);
    expect(exposedFaces(l, 1, 1).left).toBe(true);
  });

  it("has end caps like a branch row", () => {
    const row = parseLevel(["P..+++.+.", "#########"]);
    expect(tileVariant(row, 3, 0)).toBe("topLeft");
    expect(tileVariant(row, 4, 0)).toBe("top");
    expect(tileVariant(row, 5, 0)).toBe("topRight");
    expect(tileVariant(row, 7, 0)).toBe("topSolo");
  });

  it("has a small landing squash and puff, and no bounce", () => {
    expect(CLOUD.squashScaleY).toBeGreaterThan(0.6);
    expect(CLOUD.squashScaleY).toBeLessThan(1);
    expect(CLOUD.squashMs).toBeLessThanOrEqual(200);
    expect(CLOUD.puffCount).toBeGreaterThan(0);
    expect("bounce" in CLOUD).toBe(false);
  });
});

describe("bobbing islands (Q)", () => {
  it("Q is a spawn, not a tile", () => {
    expect(SPAWN_CHARS.Q).toBe("island");
    const l = parseLevel(["PQ..", "####"]);
    expect(l.spawns.some((s) => s.kind === "island" && s.tx === 1)).toBe(true);
    expect(l.tiles[0][1]).toBeNull();
  });

  it("is a few tiles wide and bobs a few tiles in total, only up and down", () => {
    expect(ISLAND.widthTiles).toBeGreaterThanOrEqual(2);
    expect(ISLAND.bobTiles * 2).toBeGreaterThanOrEqual(2);
    expect(ISLAND.bobTiles * 2).toBeLessThanOrEqual(4);
    for (let t = 0; t < ISLAND.periodMs; t += 100) expect(islandOffset(t, 0).dx).toBe(0);
  });

  it("starts at rest (its spawn position) and never strays further than the bob", () => {
    expect(Math.abs(islandOffset(0, 0).dy)).toBe(0);
    const max = ISLAND.bobTiles * T;
    let lo = 0, hi = 0;
    for (let t = 0; t < ISLAND.periodMs * 2; t += 25) {
      const dy = islandOffset(t, 0).dy;
      lo = Math.min(lo, dy);
      hi = Math.max(hi, dy);
    }
    expect(lo).toBeCloseTo(-max, 0);
    expect(hi).toBeCloseTo(max, 0);
  });

  it("repeats every period and moves smoothly", () => {
    for (const phase of [0, 1234]) {
      for (let t = 0; t < ISLAND.periodMs; t += 50) {
        expect(islandOffset(t + ISLAND.periodMs, phase).dy).toBeCloseTo(islandOffset(t, phase).dy, 5);
        expect(Math.abs(islandOffset(t + 50, phase).dy - islandOffset(t, phase).dy)).toBeLessThan(10);
      }
    }
  });

  it("islandVelocity is the true rate of change (px/s), and slow", () => {
    for (let t = 0; t < ISLAND.periodMs; t += 250) {
      const a = islandOffset(t, 500).dy;
      const b = islandOffset(t + 1, 500).dy;
      const v = islandVelocity(t + 0.5, 500);
      expect(v.vx).toBe(0);
      expect(v.vy).toBeCloseTo((b - a) * 1000, 0);
      expect(Math.abs(v.vy)).toBeLessThan(120);
    }
  });

  it("neighbours bob out of step, deterministically, within one period", () => {
    expect(islandPhaseMs(3)).toBe(islandPhaseMs(3));
    expect(islandPhaseMs(3)).not.toBe(islandPhaseMs(4));
    for (let tx = 0; tx < 200; tx++) {
      expect(islandPhaseMs(tx)).toBeGreaterThanOrEqual(0);
      expect(islandPhaseMs(tx)).toBeLessThan(ISLAND.periodMs);
    }
  });
});

describe("balloon platforms (0)", () => {
  it("0 is a solid, standable tile that no tool breaks", () => {
    expect(TILE_CHARS["0"]).toBe("balloon");
    const p = TILE_PROPS.balloon;
    expect(p.solid).toBe(true);
    expect(p.standable).toBe(true);
    expect(p.hazard).toBe(false);
    expect(p.breakable).toBe(false);
    expect(p.diggable).toBe(false);
  });

  const steady: BalloonState = { phase: "steady", ms: 0 };
  const idle = { blocked: false };

  it("sits still until Arni lands", () => {
    const r = stepBalloon(steady, 5000, idle);
    expect(r.state).toEqual(steady);
    expect(r.event).toBeNull();
  });

  it("wobbles for about 1 s after a landing, then pops", () => {
    expect(BALLOON.wobbleMs).toBeGreaterThanOrEqual(800);
    expect(BALLOON.wobbleMs).toBeLessThanOrEqual(1200);
    let s = landOnBalloon(steady);
    expect(s.phase).toBe("wobble");
    let r = stepBalloon(s, BALLOON.wobbleMs - 1, idle);
    expect(r.state.phase).toBe("wobble");
    expect(r.event).toBeNull();
    r = stepBalloon(r.state, 2, idle);
    expect(r.state.phase).toBe("popped");
    expect(r.event).toBe("pop");
    s = r.state;
    expect(s.ms).toBe(0);
  });

  it("a second landing while wobbling doesn't restart the wobble", () => {
    const mid = stepBalloon(landOnBalloon(steady), 600, idle).state;
    expect(landOnBalloon(mid)).toEqual(mid);
  });

  it("is gone for about 4 s, then grows back", () => {
    expect(BALLOON.regrowMs).toBeGreaterThanOrEqual(3500);
    expect(BALLOON.regrowMs).toBeLessThanOrEqual(4500);
    const popped = stepBalloon(landOnBalloon(steady), BALLOON.wobbleMs, idle).state;
    let r = stepBalloon(popped, BALLOON.regrowMs - 1, idle);
    expect(r.state.phase).toBe("popped");
    expect(r.event).toBeNull();
    r = stepBalloon(r.state, 2, idle);
    expect(r.state).toEqual({ phase: "steady", ms: 0 });
    expect(r.event).toBe("grow");
  });

  it("never grows back into Arni: it waits while he's in its cell, then grows once he's out", () => {
    const popped: BalloonState = { phase: "popped", ms: BALLOON.regrowMs + 10 };
    for (let i = 0; i < 50; i++) {
      const r = stepBalloon(popped, 100, { blocked: true });
      expect(r.state.phase).toBe("popped");
      expect(r.event).toBeNull();
    }
    expect(stepBalloon(popped, 16, { blocked: false }).event).toBe("grow");
  });

  it("works frame by frame as well as in big steps", () => {
    let s = landOnBalloon(steady);
    const events: string[] = [];
    for (let t = 0; t < 6000; t += 16) {
      const r = stepBalloon(s, 16, idle);
      s = r.state;
      if (r.event) events.push(r.event);
    }
    expect(events).toEqual(["pop", "grow"]);
  });

  it("the cell is blocked only while Arni overlaps it", () => {
    const cell = { tx: 3, ty: 2 };
    const arni = (left: number, top: number) => ({ left, right: left + 44, top, bottom: top + 78 });
    expect(balloonCellBlocked(cell.tx, cell.ty, arni(3 * T + 10, 2 * T - 20))).toBe(true);
    expect(balloonCellBlocked(cell.tx, cell.ty, arni(3 * T - 44, 2 * T))).toBe(false); // beside it: touching only
    expect(balloonCellBlocked(cell.tx, cell.ty, arni(3 * T + 10, 3 * T))).toBe(false); // just below
    expect(balloonCellBlocked(cell.tx, cell.ty, arni(3 * T + 10, 2 * T - 78))).toBe(false); // standing on top
  });

  it("wobbles a little more as it goes, within a few degrees", () => {
    for (let ms = 0; ms <= BALLOON.wobbleMs; ms += 10) expect(Math.abs(balloonWobbleAngle(ms))).toBeLessThanOrEqual(8);
    const early = Math.max(...Array.from({ length: 20 }, (_, i) => Math.abs(balloonWobbleAngle(i * 10))));
    const late = Math.max(...Array.from({ length: 20 }, (_, i) => Math.abs(balloonWobbleAngle(BALLOON.wobbleMs - 200 + i * 10))));
    expect(late).toBeGreaterThan(early);
  });
});

describe("reachability knows the sky terrain", () => {
  const reach = jumpReach();

  const stairs = (middle: string) => [
    "..........",
    "..........",
    "......E...",
    "......+...",
    "..........",
    `....${middle}.....`,
    "..........",
    "..........",
    "..+.......",
    "..........",
    "P.........",
    "##########",
  ];

  it("clouds are standable: a staircase of them, a few rows apart, leads to an egg", () => {
    expect(unreachableThings(parseLevel(stairs("+")), reach)).toEqual([]);
  });

  it("…and with a step missing the same egg is out of reach (so the test above is about the clouds)", () => {
    expect(unreachableThings(parseLevel(stairs(".")), reach).map((u) => u.what)).toContain("egg");
  });

  it("an egg too high above a cloud is still flagged (clouds don't add height)", () => {
    const l = parseLevel([
      "..E...",
      "......",
      "......",
      "......",
      "......",
      "..+...",
      "......",
      "......",
      "......",
      "......",
      "P.....",
      "######",
    ]);
    expect(unreachableThings(l, reach).length).toBeGreaterThan(0);
  });

  it("a balloon counts as standable ground: it can be the middle step", () => {
    expect(unreachableThings(parseLevel(stairs("0")), reach)).toEqual([]);
  });

  const withIsland = (eggRow: number, island: boolean) => {
    // Ground stand row 9; the island's spawn row is 8, so riders stand in row 7 (2 up from the ground).
    const rows = Array.from({ length: 10 }, () => "..........");
    rows[eggRow] = "...E......";
    if (island) rows[8] = "...Q......";
    rows[9] = "P.........";
    return parseLevel([...rows, "##########"]);
  };

  it("an island is standable at its rest position (its spawn cell's top): it gets Arni to an egg he couldn't reach without it", () => {
    expect(unreachableThings(withIsland(4, false), reach).map((u) => u.what)).toContain("egg");
    expect(unreachableThings(withIsland(4, true), reach)).toEqual([]);
  });

  it("an island only counts at rest: an egg only reachable from its high end is still flagged", () => {
    expect(unreachableThings(withIsland(1, true), reach).map((u) => u.what)).toContain("egg");
  });

  it("reachability never counts a balloon or island as a goal and doesn't flag them", () => {
    const l = parseLevel(["P.Q...", "..0...", "######"]);
    expect(unreachableThings(l, reach)).toEqual([]);
  });
});

describe("sky sounds", () => {
  const NEW = ["cloudPuff", "skyBalloonWobble", "skyBalloonPop"] as const;
  it("exist, are short and cheap, and have a goat-mode bleat that renders", async () => {
    const { SFX } = await import("../../lib/arni/audio/sfx.js");
    const { BLEAT_VOICE, bleatFor } = await import("../../lib/arni/audio/bleats.js");
    const { renderSfx } = await import("../../lib/arni/audio/synth.js");
    for (const id of NEW) {
      expect(SFX[id], id).toBeDefined();
      expect(SFX[id].ms, id).toBeLessThanOrEqual(400);
      expect(BLEAT_VOICE[id], id).toBeDefined();
      expect(renderSfx(bleatFor(id), 22050).length, id).toBeGreaterThan(0);
    }
  });
});

describe("an island is a solid obstacle for the reachability lint", () => {
  const reach = jumpReach();
  const shaft = (island: boolean) =>
    parseLevel([
      "##.E.##",
      "##...##",
      island ? "##Q..##" : "##...##",
      "##...##",
      "##...##",
      "##P..##",
      "#######",
    ]);

  it("without the island the egg above the shaft is out of reach", () => {
    expect(unreachableThings(shaft(false), reach).map((u) => u.what)).toContain("egg");
  });

  it("an island sealing the shaft doesn't let Arni jump up through it", () => {
    expect(unreachableThings(shaft(true), reach).map((u) => u.what)).toContain("egg");
  });

  it("but it can still be reached from the side (and so is what's on top of it)", () => {
    const side = parseLevel(["..........", "..........", "..E.......", "..Q.......", "..........", "..........", "P.........", "##########"]);
    expect(unreachableThings(side, reach)).toEqual([]);
  });
});

describe("islandClearance: room for the whole bob, and for Arni above and below", () => {
  const T64 = T;
  const open = (rows: string[]) => islandClearance(parseLevel(rows));

  it("passes with open air around the island (a pit under it, nothing above)", () => {
    expect(open(["..........", "..........", "..........", "..........", "..........", "..........", "..........", "..Q.......", "..........", "..........", "..........", "..........", "P.........", "##########"])).toEqual([]);
  });

  it("flags ground too close under the lowest point (Arni's height plus the island's reach down)", () => {
    // Island top (y0) at row 7; lowest bottom is y0 + 40 + 96; Arni needs 78 more.
    const need = Math.ceil((ISLAND.heightPx + ISLAND.bobTiles * T64 + 78) / T64);
    const rows = Array.from({ length: 16 }, () => "..........");
    rows[0] = "P.........";
    rows[7] = "..Q.......";
    rows[7 + need - 1] = "..#.......";
    expect(open(rows).length).toBeGreaterThan(0);
    rows[7 + need - 1] = "..........";
    rows[7 + need] = "..#.......";
    expect(open(rows)).toEqual([]);
  });

  it("flags a ceiling in the room Arni needs above the highest point", () => {
    const need = Math.ceil((ISLAND.bobTiles * T64 + 78) / T64);
    const rows = Array.from({ length: 16 }, () => "..........");
    rows[15] = "P.........";
    rows[8] = "..Q.......";
    rows[8 - need] = "..=.......";
    expect(open(rows).length).toBeGreaterThan(0);
    rows[8 - need] = "..........";
    rows[8 - need - 1] = "..=.......";
    expect(open(rows)).toEqual([]);
  });

  it("flags a solid tile inside the swept columns, and ignores ones beside the island", () => {
    const rows = Array.from({ length: 16 }, () => "..........");
    rows[0] = "P.........";
    rows[8] = "..Q.......";
    rows[8 + 1] = "......#...";
    expect(open(rows)).toEqual([]);
    rows[8 - 1] = "....#.....";
    expect(open(rows).length).toBeGreaterThan(0);
  });

  it("also checks one column each side in the rows above it (a rider overhangs the edge)", () => {
    const rows = Array.from({ length: 16 }, () => "...........");
    rows[0] = "P..........";
    rows[8] = "...Q.......";
    rows[6] = "..#........"; // column 2: one left of the island's columns 3-5
    expect(open(rows).length).toBeGreaterThan(0);
    rows[6] = "......#...."; // column 6: one right
    expect(open(rows).length).toBeGreaterThan(0);
    rows[6] = "#.........#"; // two columns away: fine
    expect(open(rows)).toEqual([]);
    rows[6] = "...........";
    rows[10] = "..#........"; // beside it below the island is no problem
    expect(open(rows)).toEqual([]);
  });

  it("every level in play (and the sandbox) leaves its islands room", () => {
    for (const def of LEVELS) expect(islandClearance(parseLevel(def.rows)), def.id).toEqual([]);
    expect(islandClearance(parseLevel(SKY_TEST_LEVEL))).toEqual([]);
  });
});

describe("riding an island never carries Arni into a wall", () => {
  const level = parseLevel(["P.......", "..####..", "........", "........", "########"]);
  const body = { left: 4 * T, width: 44, height: 78 };

  it("returns the glued position when it's clear", () => {
    expect(ridePosition(level, body, 4 * T, 0)).toEqual({ x: body.left, y: 4 * T - 78 });
  });

  it("carries him sideways by how far the island moved", () => {
    expect(ridePosition(level, body, 4 * T, 10)?.x).toBe(body.left + 10);
  });

  it("refuses (null: unglue him) when the glued spot overlaps the tiles above", () => {
    expect(ridePosition(level, body, 3 * T, 0)).toBeNull();
  });
});

describe("islandCollides: solid, but never crushing", () => {
  const box = (left: number, top: number, w: number, h: number) => ({ left, top, right: left + w, bottom: top + h });
  const slab = box(0, 300, 192, 40);

  it("catches Arni landing on top (even a rising island carries him)", () => {
    expect(islandCollides(box(60, 222, 44, 78), slab, 20, -30, false)).toBe(true);
    expect(islandCollides(box(60, 222, 44, 78), slab, 0, 100, true)).toBe(true);
  });

  it("is solid from the side and from below, when Arni isn't already inside it", () => {
    expect(islandCollides(box(-50, 300, 44, 78), slab, 0, 0, true)).toBe(true);
    expect(islandCollides(box(60, 345, 44, 78), slab, -50, 0, false)).toBe(true); // below, island rising away or at rest
  });

  it("lets a descending island through Arni standing on the ground under it (no crushing)", () => {
    expect(islandCollides(box(60, 345, 44, 78), slab, 80, 0, true)).toBe(false);
  });

  it("but a descending island still stops him jumping up into it from below in the air", () => {
    expect(islandCollides(box(60, 345, 44, 78), slab, 80, -200, false)).toBe(true);
  });

  it("doesn't shove him if he's already overlapping it", () => {
    expect(islandCollides(box(60, 310, 44, 78), slab, 0, 0, false)).toBe(false);
  });
});

describe("Mega Arni and the sky terrain", () => {
  const level = parseLevel(["P.....", ".+0...", "#####."]);
  const mega = MEGA.bodies.stand;

  it("his smash leaves clouds, balloons and the ground alone", () => {
    const body = { left: 0, right: mega.width, top: 3 * T - mega.height, bottom: 3 * T };
    const hit = megaSmashTargets(level, body, []).map((t) => t.kind);
    expect(hit).not.toContain("cloud");
    expect(hit).not.toContain("balloon");
    expect(hit).not.toContain("ground");
  });

  it("a popped balloon waits for a Mega-sized Arni overhanging its cell, but never for good", () => {
    const cell = { tx: 2, ty: 1 };
    // Wide enough that his body reaches into the cell from the side while his centre is a column away.
    const body = { left: cell.tx * T - mega.width + 10, right: cell.tx * T + 10, top: cell.ty * T - 10, bottom: cell.ty * T - 10 + mega.height };
    expect(balloonCellBlocked(cell.tx, cell.ty, body)).toBe(true);
    const popped: BalloonState = { phase: "popped", ms: BALLOON.regrowMs + 5 };
    expect(stepBalloon(popped, 16, { blocked: true }).event).toBeNull();
    expect(stepBalloon(popped, 16, { blocked: balloonCellBlocked(cell.tx, cell.ty, { ...body, left: body.left - 200, right: body.right - 200 }) }).event).toBe("grow");
  });
});
