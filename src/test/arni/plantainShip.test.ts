import { describe, it, expect } from "vitest";
import { arniInTheWay, BOW_DX, NEST_OFFSET, PLANTAIN, PLANTAIN_BOSS, STERN_RISE, swingOffset, type PlantainState } from "../../lib/arni/plantain.js";
import { BOSS_HIT_INSET, type BossAction, type BossSense } from "../../lib/arni/bossDef.js";
import { LEVEL_W4_5, W4_5_WATER } from "../../lib/arni/level/levels/w4-5.js";
import { parseLevel, spawnPoint } from "../../lib/arni/level/parseLevel.js";
import { findArena, findArenas } from "../../lib/arni/arena.js";
import { isSolidTile } from "../../lib/arni/level/collision.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { crewLandings } from "../../lib/arni/crew.js";
import { CANNON } from "../../lib/arni/cannon.js";
import { SKY_REX_BOSS, type SkyRexState } from "../../lib/arni/skyRex.js";

/** Captain Plantain's new ship: one full deck, a raised stern, crates, rigging; lobs from afar; stomped off his rope. */
const B = PLANTAIN_BOSS;
const sense = (over: Partial<BossSense> = {}): BossSense => ({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true, ...over });
const ready = (): PlantainState => ({ ...(B.initial(5, {}) as PlantainState), mode: "reload", t: 0 });
type Cannon = Extract<BossAction, { kind: "cannon" }>;
/** His next shot, with `sn` all the way. */
function nextShot(s: PlantainState, sn: BossSense): { shot: Cannon; events: string[] } {
  const events: string[] = [];
  for (let t = 0; t < 10000; t += 16) {
    const out = B.step(s, sn, 16);
    s = out.state;
    events.push(...out.events);
    const c = out.actions.find((a): a is Cannon => a.kind === "cannon");
    if (c) return { shot: c, events };
  }
  throw new Error("no shot");
}
const level = parseLevel(LEVEL_W4_5);
const arena = findArena(level)!;
const home = spawnPoint(arena.rex.tx, arena.rex.ty);
const deckTop = (arena.floorTy + 1) * T;

describe("the ship", () => {
  it("is one main deck from the gate to the stern, with no hole in it", () => {
    for (let tx = arena.leftTx; tx <= arena.rightTx; tx++) for (const d of [1, 2]) expect(isSolidTile(level, tx, arena.floorTy + d), `${tx},${d}`).toBe(true);
    expect(arena.rightTx - arena.leftTx + 1).toBe(20);
    expect(findArenas(level)).toEqual([arena]);
  });
  it("has his post on a raised stern, one easy step up", () => {
    expect(arena.floorTy - arena.rex.ty).toBe(1);
    expect(deckTop - home.y).toBe(STERN_RISE);
    expect(isSolidTile(level, arena.rex.tx, arena.floorTy)).toBe(true);
  });
  it("has two or three crates out on the main deck, clear of both posts", () => {
    const crates: number[] = [];
    level.tiles[arena.floorTy].forEach((k, tx) => k === "crate" && crates.push(tx));
    expect(crates.length).toBeGreaterThanOrEqual(2);
    expect(crates.length).toBeLessThanOrEqual(3);
    for (const tx of crates) expect(tx).toBeGreaterThan(arena.gateTx + 4);
  });
  it("the swing carries him clear over every crate", () => {
    const half = PLANTAIN.size.width / 2;
    for (let u = 0; u <= 1.0001; u += 0.01) {
      const o = swingOffset(BOW_DX, PLANTAIN.swingArc, u, -STERN_RISE);
      const x = home.x + o.dx;
      const feet = home.y - o.lift;
      level.tiles[arena.floorTy].forEach((k, tx) => {
        if (k === "crate" && x + half > tx * T && x - half < (tx + 1) * T) expect(feet, `u=${u.toFixed(2)}`).toBeLessThanOrEqual(arena.floorTy * T);
      });
    }
    expect(swingOffset(BOW_DX, PLANTAIN.swingArc, 1, -STERN_RISE).lift).toBeCloseTo(-STERN_RISE, 6);
  });
  it("Arni can stomp him mid-swing: a plain jump off a crate clears his head, and the rigging is higher still", () => {
    const mid = swingOffset(BOW_DX, PLANTAIN.swingArc, 0.5, -STERN_RISE);
    const head = deckTop - (home.y - mid.lift) + PLANTAIN.size.height - BOSS_HIT_INSET.top;
    expect(head).toBeLessThan(T + 185);
    expect(head).toBeGreaterThan(185); // not from the bare deck
  });
  it("knee-deep covers the main deck and leaves the stern dry; phase 3 covers both but not the nest", () => {
    if (W4_5_WATER.kind !== "steps") throw new Error("steps");
    const [, knee, deep] = W4_5_WATER.surfaces;
    expect(knee * T).toBeLessThan(deckTop);
    expect(knee * T).toBeGreaterThan(home.y);
    expect(deep * T).toBeLessThan(home.y - 48);
    expect(deep * T).toBeGreaterThan(home.y - NEST_OFFSET.rise);
  });
  it("the crew lands on open main deck only", () => {
    for (let i = 0; i < 20; i++) {
      const [p] = crewLandings(level, arena, (arena.leftTx + 1) * T, home.x, 1, () => i / 20);
      expect(p.landY).toBe(deckTop);
      expect(isSolidTile(level, Math.floor(p.x / T), arena.floorTy)).toBe(false);
    }
  });
});

describe("his shots", () => {
  it("up close: straight at Arni; from afar: a high lob, called out", () => {
    const near = nextShot(ready(), sense({ arniDx: -300 }));
    expect(near.shot.shot).toBeUndefined();
    const far = nextShot(ready(), sense({ arniDx: -(PLANTAIN.lobBeyond + 20) }));
    expect(far.shot).toMatchObject({ shot: "lob", ms: PLANTAIN.lobMs, dx: -(PLANTAIN.lobBeyond + 20) });
    expect(far.events).toContain("aimLob");
    expect(PLANTAIN.lobMs).toBeGreaterThanOrEqual(1000);
  });
  it("never lobs from the crow's nest (the water would swallow it)", () => {
    expect(nextShot({ ...ready(), phase: 3 }, sense({ arniDx: -900 })).shot.shot).toBeUndefined();
  });
  it("a skipper from the stern clears the stern's edge and lands on the water short of Arni; with Arni too near for that, a ball", () => {
    const edge = (() => {
      let tx = arena.rex.tx;
      while (isSolidTile(level, tx - 1, arena.floorTy) && level.tiles[arena.floorTy][tx - 1] === "ground") tx--;
      return tx * T - home.x;
    })();
    if (W4_5_WATER.kind !== "steps") throw new Error("steps");
    const surface = W4_5_WATER.surfaces[1] * T - home.y; // below his feet
    for (const post of [-PLANTAIN.landSlack, 0, PLANTAIN.landSlack]) {
      const sn = (arniDx: number) => sense({ altitude: STERN_RISE, homeDx: -post, arniDx, arniDy: STERN_RISE });
      const s = { ...ready(), phase: 2 as const, shots: 1, postX: post };
      const { shot } = nextShot(s, sn(-900));
      expect(shot.shot).toBe("skip");
      expect(shot.dx).toBeGreaterThan(-900);
      // The straight line from the muzzle (60 px ahead, 44 up) is still over the stern as it passes the edge.
      const u = (edge - post + 60) / (shot.dx + 60);
      expect(-44 + u * (surface + 44), `post ${post}`).toBeLessThan(0);
      expect(nextShot(s, sn(edge - post - 60)).shot.shot).toBeUndefined();
    }
  });
  it("a skipper or a roller he can't reach Arni with (Arni up on the stern) becomes a cannonball", () => {
    // From the bow (altitude 0), Arni on the stern (64 px up).
    const onStern = sense({ arniDx: 300, arniDy: -STERN_RISE, altitude: 0 });
    expect(nextShot({ ...ready(), phase: 2, shots: 1 }, onStern).shot.shot).toBeUndefined();
    expect(nextShot({ ...ready(), shots: 2 }, onStern).shot.shot).toBeUndefined();
    const onDeck = sense({ arniDx: 300, arniDy: 0, altitude: 0 });
    expect(nextShot({ ...ready(), phase: 2, shots: 1 }, onDeck).shot.shot).toBe("skip");
    expect(nextShot({ ...ready(), shots: 2 }, onDeck).shot.shot).toBe("roll");
  });
});

describe("on the rope", () => {
  const swinging = (): PlantainState => ({ ...ready(), mode: "swing", t: 300, post: "bow", postX: BOW_DX });
  it("a stomp or a whipped ball knocks him off, stunned, for no health; a whip or fire does nothing", () => {
    for (const how of ["stomp", "reflect"] as const) {
      const out = B.hit(swinging(), how);
      expect(out.result).toBe("hit");
      expect(out.state.mode).toBe("stunned");
      expect(B.hitsLeft(out.state)).toBe(B.hitsLeft(swinging()));
    }
    for (const how of ["whip", "fire", "pound"] as const) expect(B.hit(swinging(), how).result).toBe("immune");
    expect(B.harmless(swinging())).toBe(true);
  });
  it("swings down to the bow and back up to the stern", () => {
    const go = (s: PlantainState, sn: BossSense) => {
      for (let t = 0; t < 10000; t += 16) {
        const out = B.step(s, sn, 16);
        s = out.state;
        const a = out.actions.find((x): x is Extract<BossAction, { kind: "ropeSwing" }> => x.kind === "ropeSwing");
        if (a) return a;
      }
      throw new Error("no swing");
    };
    expect(go({ ...ready(), postShots: 1 }, sense({ homeDx: 0, altitude: STERN_RISE })).rise).toBe(-STERN_RISE);
    expect(go({ ...ready(), postShots: 1, post: "bow", postX: BOW_DX }, sense({ homeDx: -BOW_DX, arniDx: 300, altitude: 0 })).rise).toBe(STERN_RISE);
  });
  it("knocked down mid-deck, he takes to the rope again when he has recovered", () => {
    const s: PlantainState = { ...swinging(), mode: "stunned", t: 0 };
    const mid = sense({ homeDx: -BOW_DX / 2, altitude: 0 });
    let st = s;
    const acts: BossAction[] = [];
    for (let t = 0; t < PLANTAIN.stunMs[0] + 100; t += 16) {
      const out = B.step(st, mid, 16);
      st = out.state;
      acts.push(...out.actions);
    }
    expect(acts).toContainEqual({ kind: "ropeSwing", dx: BOW_DX / 2, ms: PLANTAIN.swingMs, arc: PLANTAIN.swingArc, rise: 0 });
  });
  it("a landing never comes down on Arni, even when the decks are at different heights", () => {
    // Arni on the stern post, Captain on the bow: he must land beside Arni.
    const s = { ...ready(), postShots: 1, post: "bow" as const, postX: BOW_DX };
    let st: PlantainState = s;
    for (let t = 0; t < 10000 && st.mode !== "swing"; t += 16) st = B.step(st, sense({ homeDx: -BOW_DX, arniDx: -BOW_DX, arniDy: -STERN_RISE, altitude: 0 }), 16).state;
    expect(st.mode).toBe("swing");
    expect(arniInTheWay(0 - st.postX, 0)).toBe(false);
  });
});

describe("the flood", () => {
  it("brings the crates back once it settles, each time", () => {
    let s: PlantainState = { ...ready(), mode: "flood", t: 0, phase: 2 };
    const acts: BossAction[] = [];
    for (let t = 0; t < PLANTAIN.floodMs + 50; t += 16) {
      const out = B.step(s, sense(), 16);
      s = out.state;
      acts.push(...out.actions);
    }
    expect(acts.filter((a) => a.kind === "restock")).toHaveLength(1);
  });
  it("he climbs to the nest from the deck he stands on, however high it is", () => {
    const s: PlantainState = { ...ready(), mode: "flood", t: PLANTAIN.floodMs, phase: 3 };
    const at = (altitude: number) => B.step(s, sense({ altitude, homeDx: 0 }), 16).actions.find((a) => a.kind === "perch");
    expect(at(STERN_RISE)).toMatchObject({ rise: NEST_OFFSET.rise });
    expect(at(0)).toMatchObject({ rise: NEST_OFFSET.rise + STERN_RISE });
  });
});

describe("Sky Rex takes the same cannon", () => {
  it("on the roof, a dud whipped along the floor hits him while he is stuck in it; on the deck it doesn't", () => {
    const s = SKY_REX_BOSS.initial(5, {}) as SkyRexState;
    const roof: SkyRexState = { ...s, phase: 3, hits: 4, mode: "dizzy", stuck: true };
    const out = SKY_REX_BOSS.hit(roof, "reflect");
    expect(out.result).toBe("hit");
    expect(SKY_REX_BOSS.hitsLeft(out.state)).toBe(SKY_REX_BOSS.hitsLeft(roof) - 1);
    expect(SKY_REX_BOSS.hit({ ...s, phase: 2, hits: 2, mode: "dizzy" }, "reflect").result).toBe("immune");
    expect(CANNON.straightBoost).toBeGreaterThan(1);
  });
});
