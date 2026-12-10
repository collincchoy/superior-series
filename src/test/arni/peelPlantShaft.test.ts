import { createHash } from "node:crypto";
import { describe, it, expect } from "vitest";
import { LEVELS, levelRows, type LevelDef } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { HOP_MARGIN_PX, hopMarginPx, liftProblems, plainJumpApexPx } from "../../lib/arni/level/liftLint.js";
import { levelBudgetProblems, levelScreens, DENSITY_BANDS } from "../../lib/arni/level/budget.js";
import { eggIds, previewEggMismatch } from "../../lib/arni/level/eggGuard.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { slamOpens } from "../../lib/arni/level/slamAudit.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { findArena } from "../../lib/arni/arena.js";
import { PLATFORM } from "../../lib/arni/platforms.js";

const isSolidAt = (l: Level, tx: number, ty: number): boolean => { const k = l.tiles[ty]?.[tx]; return k !== null && k !== undefined && TILE_PROPS[k].solid; };

const peel: LevelDef = LEVELS.filter((l) => l.id === "w2-3")[0];
const live = parseLevel(peel.rows);
const rows = peel.previewRows ?? [];
const level = (): Level => parseLevel(rows);

/** The lifts of the shaft: the stack that shares one column (the live map's old lift beside the pillar is left as it was). */
const shaftLifts = (l: Level) => {
  const lifts = l.spawns.filter((s) => s.kind === "platformV");
  const count = (tx: number) => lifts.filter((s) => s.tx === tx).length;
  const slot = lifts.map((s) => s.tx).sort((a, b) => count(b) - count(a))[0];
  return lifts.filter((s) => s.tx === slot);
};

/**
 * A 9-wide, 12-row room with one lift: its slot is cols 3-4 and it rests at row 11 (level with the
 * ledge to its left, boarding); its top is 3 rows up, and a ledge on the right (ground at row 6, two
 * above the top) is the way off. A standing Arni fills 2 rows.
 */
const shaft = (edit: (g: string[][]) => void = () => {}): Level => {
  const g = Array.from({ length: 12 }, () => Array.from({ length: 9 }, () => "."));
  for (const c of [0, 1, 2, 5, 6, 7, 8]) g[11][c] = "#";
  g[11][3] = "V";
  for (let c = 5; c < 9; c++) g[6][c] = "#";
  g[10][0] = "P";
  edit(g);
  return parseLevel(g.map((r) => r.join("")));
};

describe("liftProblems (a lift must not crush or strand Arni)", () => {
  it("a lift with a boarding ledge at its foot, an exit ledge at its top and clear air above is fine", () => {
    expect(liftProblems(shaft())).toEqual([]);
  });

  it("a ceiling over the lift's path, close enough to squash a rider, is a crush", () => {
    const p = liftProblems(shaft((g) => { g[6][3] = "#"; }));
    expect(p.map((x) => x.why)).toEqual(["crush"]);
    // a ceiling with room for a standing Arni above the lift's top (2 rows) is fine
    expect(liftProblems(shaft((g) => { g[5][3] = "#"; }))).toEqual([]);
  });

  it("a lift rising through solid ground is flagged", () => {
    const p = liftProblems(shaft((g) => { g[9][4] = "#"; }));
    expect(p.map((x) => x.why)).toContain("crush");
  });

  it("a lift with no ledge level with its foot can't be boarded", () => {
    const p = liftProblems(shaft((g) => { for (let c = 0; c < 9; c++) if (c !== 3) g[11][c] = "."; }));
    expect(p.map((x) => x.why)).toContain("noBoarding");
  });

  it("a lift with no ledge near its top strands whoever rides it up", () => {
    const p = liftProblems(shaft((g) => { for (let c = 5; c < 9; c++) g[6][c] = "."; }));
    expect(p.map((x) => x.why)).toContain("noExit");
  });

  it("an exit ledge too high for a jump from the lift's top doesn't count", () => {
    const p = liftProblems(shaft((g) => { for (let c = 5; c < 9; c++) { g[6][c] = "."; g[4][c] = "#"; } }));
    expect(p.map((x) => x.why)).toContain("noExit");
  });

  describe("chains of lockstep lifts (hopping lift to lift)", () => {
    /** Lifts stacked at the given rows, alternating sides, in a walled shaft with a floor. */
    const chain = (ys: number[]) =>
      parseLevel(
        Array.from({ length: 30 }, (_, y) => {
          const r = "#........#".split("");
          if (y === 29) return "##########";
          ys.forEach((ly, i) => {
            if (ly === y) r[i % 2 ? 4 : 1] = "V";
          });
          if (y === 28) r[8] = "P";
          return r.join("");
        }),
      );
    const why = (ys: number[]) => liftProblems(chain(ys)).map((p) => p.why);

    it("a plain jump peaks about 177 px up (60 Hz steps), under 3 tiles", () => {
      expect(plainJumpApexPx()).toBeGreaterThan(170);
      expect(plainJumpApexPx()).toBeLessThan(195);
    });

    it("the target keeps moving: a hop 2 rows (128 px) up misses at some launch phase, one row (64 px) clears the margin", () => {
      expect(hopMarginPx(128)).toBeLessThan(HOP_MARGIN_PX);
      expect(hopMarginPx(256)).toBeLessThan(0);
      expect(hopMarginPx(64)).toBeGreaterThanOrEqual(HOP_MARGIN_PX);
    });

    it("lifts 4 rows or 2 rows apart are no way on or off for each other", () => {
      expect(why([27, 23, 19])).toEqual(expect.arrayContaining(["noBoarding", "noExit"]));
      expect(why([27, 25, 23])).toContain("noExit");
      expect(liftProblems(chain([27, 25, 23])).some((p) => p.ty === 25 && p.why === "noBoarding")).toBe(true);
    });

    it("lifts 1 row apart chain: the middle one boards and exits through its neighbours", () => {
      const p = liftProblems(chain([27, 26, 25]));
      expect(p.filter((x) => x.ty === 26)).toEqual([]);
    });
  });

  it("every lift in every level in play (preview maps) is safe, or listed here with a reason", () => {
    const known: string[] = [];
    for (const d of LEVELS) {
      if (known.indexOf(d.id) >= 0) continue;
      expect(liftProblems(parseLevel(levelRows(d, true))), d.id).toEqual([]);
    }
  });
});

describe("C6c: Peel Plant's lift shaft (previewRows)", () => {
  it("the live map is untouched: rows are byte-identical to what shipped", () => {
    expect(peel.rows).toHaveLength(14);
    expect(peel.rows.every((r) => r.length === 192)).toBe(true);
    const hash = createHash("sha256").update(peel.rows.join("\n")).digest("hex");
    expect(hash).toBe("79c172e606bdc04376ef96f53f57f03ca9467f2bac9bf9cab1d1ac0945834480");
    expect(levelRows(peel, false)).toBe(peel.rows);
  });

  it("the preview has its own, taller map with the same width", () => {
    expect(rows.length).toBeGreaterThanOrEqual(30);
    expect(rows.every((r) => r.length === 192)).toBe(true);
    expect(levelRows(peel, true)).toBe(peel.previewRows);
  });

  it("keeps the level's 3 eggs, ids and save keys", () => {
    expect(previewEggMismatch(peel)).toBeNull();
    expect(eggIds(rows)).toEqual(["0", "1", "2"]);
    expect(peel.id).toBe("w2-3");
    expect(peel.name).toBe("Peel Plant");
  });

  it("still starts at the far left and ends at Rex's arena at the right, on the same floor line", () => {
    const l = level();
    const drop = l.height - live.height; // the preview is this many rows taller: everything on the old rows sits this much lower
    expect(l.playerStart).toEqual({ tx: live.playerStart.tx, ty: live.playerStart.ty + drop });
    const a = findArena(l);
    const b = findArena(live);
    expect(a).not.toBeNull();
    expect(a!.gateTx).toBe(b!.gateTx);
    expect(a!.leftTx).toBe(b!.leftTx);
    expect(a!.rightTx).toBe(b!.rightTx);
  });

  it("holds every minion the live map has (World 2 is not trimmed) and stays in World 2's band", () => {
    const l = level();
    expect(placedMinions(l)).toBeGreaterThanOrEqual(placedMinions(live));
    const per = placedMinions(l) / levelScreens(l);
    expect(per).toBeGreaterThanOrEqual(DENSITY_BANDS["2"][0]);
    expect(per).toBeLessThanOrEqual(DENSITY_BANDS["2"][1]);
    expect(levelBudgetProblems(peel, l)).toEqual([]);
  });

  it("checkpoints are at least 35 tiles apart on either axis, and the shaft has one", () => {
    const cps = level().spawns.filter((s) => s.kind === "checkpoint");
    expect(cps.length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < cps.length; i++)
      for (let j = i + 1; j < cps.length; j++) {
        const far = Math.abs(cps[i].tx - cps[j].tx) >= 35 || Math.abs(cps[i].ty - cps[j].ty) >= 35;
        expect(far, `${cps[i].tx},${cps[i].ty} and ${cps[j].tx},${cps[j].ty}`).toBe(true);
      }
    expect(cps.some((c) => c.ty < 20)).toBe(true);
  });

  it("has a vertical lift shaft: a stack of lifts climbing 20+ rows, each one safe", () => {
    const l = level();
    const lifts = shaftLifts(l);
    expect(lifts.length).toBeGreaterThanOrEqual(5);
    const top = Math.min(...lifts.map((s) => s.ty - PLATFORM.rangeTiles));
    const bottom = Math.max(...lifts.map((s) => s.ty));
    expect(bottom - top).toBeGreaterThanOrEqual(20);
    // consecutive stages are 5 rows apart: a lift's 3 tiles of rise plus a 2-tile hop (a charged jump, 4, can't skip one)
    const ys = lifts.map((s) => s.ty).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBe(5);
    // the old lift beside the pillar stays, and is safe too
    expect(l.spawns.filter((s) => s.kind === "platformV").length).toBe(lifts.length + 1);
    expect(liftProblems(l)).toEqual([]);
  });

  it("the shaft has foes and hazards on the way", () => {
    const l = level();
    const slot = shaftLifts(l)[0].tx;
    const x0 = slot - 10;
    const x1 = slot + 30;
    const foes = l.spawns.filter((s) => isEnemyKind(s.kind) && s.tx >= x0 && s.tx <= x1);
    expect(foes.length).toBeGreaterThanOrEqual(8);
    let hazards = 0;
    for (let ty = 0; ty < l.height; ty++) for (let tx = x0; tx <= x1; tx++) { const k = l.tiles[ty][tx]; if (k !== null && TILE_PROPS[k].hazard) hazards++; }
    expect(hazards).toBeGreaterThanOrEqual(4);
    // several heights: foes sit on at least 4 different floors of the climb
    expect(new Set(foes.map((s) => s.ty)).size).toBeGreaterThanOrEqual(5);
  });

  it("classic powers are placed for the until-hit rule: each has foes to use it on within a screen or two", () => {
    const l = level();
    const classic = ["fire", "sword", "pound"];
    const ambers = Object.keys(l.amberContents).filter((k) => classic.indexOf(l.amberContents[k]) >= 0);
    expect(ambers.length).toBeGreaterThanOrEqual(3);
    // at least one of each classic kind is on the level
    for (const kind of classic) expect(ambers.some((k) => l.amberContents[k] === kind), kind).toBe(true);
    const foes = l.spawns.filter((s) => isEnemyKind(s.kind));
    for (const k of ambers) {
      const [tx, ty] = k.split(",").map(Number);
      // a screen or two: 30 columns across, 17 rows up or down
      const near = foes.filter((s) => Math.abs(s.tx - tx) <= 30 && Math.abs(s.ty - ty) <= 17);
      expect(near.length, `${l.amberContents[k]} amber at ${k}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("no ledge-blind walker in the shaft stands on a ledge with a drop beside it, and the lift landing and checkpoint are calm", () => {
    // Bunchlings (and kids, frostlings) walk off ledges and wake at load: over a drop they are gone before Arni arrives.
    const l = level();
    const BLIND = ["bunchling", "kid", "frostling"];
    const standable = (tx: number, ty: number) => { const k = l.tiles[ty]?.[tx]; return k !== null && k !== undefined && TILE_PROPS[k].standable; };
    for (const sp of l.spawns) {
      if (BLIND.indexOf(sp.kind) < 0 || sp.tx < 116) continue;
      for (let tx = sp.tx - 1; tx <= sp.tx + 1; tx++) expect(standable(tx, sp.ty + 1), `${sp.kind} at ${sp.tx},${sp.ty}: no floor at ${tx}`).toBe(true);
      // walk the run of floor both ways: it must end in a wall, not a drop
      for (const dir of [-1, 1]) {
        let tx = sp.tx;
        while (standable(tx + dir, sp.ty + 1) && !isSolidAt(l, tx + dir, sp.ty)) tx += dir;
        expect(isSolidAt(l, tx + dir, sp.ty), `${sp.kind} at ${sp.tx},${sp.ty} walks off the ledge at ${tx + dir}`).toBe(true);
      }
    }
    // the top ledge (where lift 5 lands) and its checkpoint: no charger or walker within 6 columns on the catwalk row
    const cp = l.spawns.filter((s) => s.kind === "checkpoint" && s.ty < 20)[0];
    for (const sp of l.spawns) {
      if (["peelback", "bunchling", "bruiser", "mush", "spotter"].indexOf(sp.kind) < 0) continue;
      const calm = Math.abs(sp.tx - cp.tx) >= 6 || Math.abs(sp.ty - cp.ty) > 3;
      expect(calm, `${sp.kind} at ${sp.tx},${sp.ty} is near the top checkpoint`).toBe(true);
    }
  });

  it("everything is reachable (normal Arni, with the slam as a base move), and the slam opens nothing early", () => {
    const l = level();
    expect(unreachableThings(l, jumpReach(), undefined, { slam: true })).toEqual([]);
    expect(slamOpens(l)).toEqual([]);
  });

  it("the live game (preview off) still sees the old map: levelRows is rows", () => {
    expect(levelRows(peel, false)).toBe(peel.rows);
    expect(parseLevel(levelRows(peel, false)).height).toBe(14);
  });
});
