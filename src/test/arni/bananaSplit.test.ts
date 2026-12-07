import { describe, it, expect } from "vitest";
import { BANANA_SPLIT, SPLIT, type SplitState } from "../../lib/arni/bananaSplit.js";
import { BOSSES, bossName, type BossSense } from "../../lib/arni/bossDef.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { bossFloor, findArena } from "../../lib/arni/arena.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { TUNING } from "../../lib/arni/tuning.js";

const B = BANANA_SPLIT;
const sense = (over: Partial<BossSense> = {}): BossSense => ({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true, ...over });

function run(s: SplitState, ms: number, sn: BossSense = sense()): { s: SplitState; events: string[]; cracks: number } {
  const events: string[] = [];
  let cracks = 0;
  for (let t = 0; t < ms; t += 16) {
    const out = B.step(s, sn, 16);
    s = out.state;
    events.push(...out.events);
    cracks += out.actions.filter((a) => a.kind === "crack").length;
  }
  return { s, events, cracks };
}

/** Slide into a wall, get dizzy. */
const dizzy = (s: SplitState) => run(run(s, SPLIT.introMs + 50).s, 32, sense({ wallAhead: true })).s;

/** Split, then wait until both halves have landed from a hop (open to a hit). */
function splitAndLand(s: SplitState): SplitState {
  let x = B.hit(dizzy(s)).state;
  for (let i = 0; i < 400 && !(B.parts(x).every((p) => p.vulnerable)); i++) x = B.step(x, sense({ arniDx: 0 }), 16).state;
  return x;
}

describe("Banana Split", () => {
  it("has its own name on the HUD's health bar (Rex keeps his)", () => {
    expect(bossName("bananaSplit")).toBe("BANANA SPLIT");
    expect(bossName("rex")).toBe("REX");
  });

  it("is a known boss with its art in the Peaks list", () => {
    expect(BOSSES.bananaSplit).toBeDefined();
    const keys = peaksAssetList().map((a) => a.key);
    expect(keys).toContain(B.texture(B.initial(5, {})));
    for (const p of B.parts(splitAndLand(B.initial(5, {})))) expect(keys).toContain(p.texture);
  });

  it("slides at Arni across the ice, and only a crash into the wall leaves it open", () => {
    const s = run(B.initial(5, {}), SPLIT.introMs + 200).s;
    expect(B.mode(s)).toBe("slide");
    expect(B.vulnerable(s)).toBe(false);
    expect(B.hit(s).result).toBe("immune");
    const out = B.step(s, sense({ wallAhead: true }), 16);
    expect(B.mode(out.state)).toBe("dizzy");
    expect(out.events).toContain("crash");
    expect(out.actions.some((a) => a.kind === "crack")).toBe(true);
    expect(B.vulnerable(out.state)).toBe(true);
    expect(B.harmless(out.state)).toBe(true);
  });

  it("a hit while dizzy splits it into two halves that come at Arni from both sides", () => {
    const hit = B.hit(dizzy(B.initial(5, {})));
    expect(hit.result).toBe("hit");
    expect(B.mode(hit.state)).toBe("split");
    const later = run(hit.state, 600, sense({ arniDx: 0 })).s;
    const [l, r] = B.parts(later);
    expect(l.dx).toBeLessThan(0);
    expect(r.dx).toBeGreaterThan(0);
  });

  it("each half hops (dangerous), then wobbles where it lands (open to a hit), cracking the ice", () => {
    const s = B.hit(dizzy(B.initial(5, {}))).state;
    const { s: mid, cracks } = run(s, 2000, sense({ arniDx: 0 }));
    expect(cracks).toBeGreaterThan(0);
    let seenHop = false;
    let x = mid;
    for (let i = 0; i < 200; i++) {
      x = B.step(x, sense({ arniDx: 0 }), 16).state;
      for (const p of B.parts(x)) if (!p.down && !p.vulnerable) seenHop = seenHop || !p.harmless;
    }
    expect(seenHop).toBe(true);
  });

  it("knock both halves down and it joins back together, faster", () => {
    let s = splitAndLand(B.initial(5, {}));
    const before = B.hitsLeft(s);
    s = B.hitPart(s, 0).state;
    expect(B.parts(s)[0].down).toBe(true);
    expect(B.hitsLeft(s)).toBe(before - 1);
    expect(B.hitPart(s, 0).result).toBe("immune");
    s = B.hitPart(s, 1).state;
    expect(B.mode(s)).toBe("rejoin");
    s = run(s, SPLIT.rejoinMs + 50).s;
    expect(B.mode(s)).toBe("slide");
    expect(B.parts(s)).toEqual([]);
    const speed = (st: SplitState) => Math.abs(B.step(st, sense(), 16).vx);
    expect(speed(s)).toBeGreaterThan(speed(run(B.initial(5, {}), SPLIT.introMs + 50).s));
  });

  it("is beaten after its last round; harder levels have more rounds", () => {
    const rounds = (d: number) => B.maxHits(B.initial(d, {})) / 3;
    expect(rounds(1)).toBe(2);
    expect(rounds(10)).toBe(3);
    let s = B.initial(1, {});
    let result = "";
    for (let r = 0; r < 2; r++) {
      s = splitAndLand(s);
      s = B.hitPart(s, 0).state;
      const out = B.hitPart(s, 1);
      s = run(out.state, SPLIT.rejoinMs + 50).s;
      result = out.result;
    }
    expect(result).toBe("defeated");
    expect(B.defeated(s)).toBe(true);
    expect(B.hitsLeft(s)).toBe(0);
  });

  it("the whole banana can't be hit while split (only its halves can)", () => {
    const s = splitAndLand(B.initial(5, {}));
    expect(B.hit(s).result).toBe("immune");
    expect(B.harmless(s)).toBe(true);
  });
});

describe("its lake (w3-5)", () => {
  const def = levelById("w3-5")!;
  const level = parseLevel(def.rows);

  it("is World 3's last level, a boss fight with Banana Split", () => {
    expect(def.goal).toBe("boss");
    expect(def.boss).toBe("bananaSplit");
  });

  it("at this level's difficulty its first slide is slower than Arni runs (jumpable), and difficulty stays on the 1–10 scale", () => {
    expect(def.difficulty).toBeGreaterThanOrEqual(1);
    expect(def.difficulty).toBeLessThanOrEqual(10);
    const s = run(B.initial(def.difficulty, {}), SPLIT.introMs + 50).s;
    expect(Math.abs(B.step(s, sense(), 16).vx)).toBeLessThan(TUNING.runSpeed);
  });

  it("the arena floor is a frozen lake: thin ice over slush, with solid ice at both ends", () => {
    const a = findArena(level)!;
    const floor = level.tiles[a.floorTy + 1].slice(a.leftTx, a.rightTx + 1);
    expect(floor.filter((k) => k === "thinIce").length).toBeGreaterThanOrEqual(8);
    expect(floor[0]).not.toBe("thinIce");
    expect(floor[floor.length - 1]).not.toBe("thinIce");
    const under = level.tiles[a.floorTy + 2].slice(a.leftTx, a.rightTx + 1);
    floor.forEach((k, i) => {
      if (k === "thinIce") expect(under[i]).toBe("lava");
    });
  });

  it("the boss has its own floor across the whole lake, so broken ice never drops it into the slush", () => {
    const a = findArena(level)!;
    const f = bossFloor(a);
    expect(f.top).toBe((a.floorTy + 1) * TILE_SIZE);
    expect(f.left).toBe(a.leftTx * TILE_SIZE);
    expect(f.right).toBe((a.rightTx + 1) * TILE_SIZE);
    expect(f.bottom).toBeGreaterThan(f.top);
  });
});
