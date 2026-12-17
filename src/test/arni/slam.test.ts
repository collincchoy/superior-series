import { describe, it, expect } from "vitest";
import { SLAM_MIN_AIR_PX, airBelowFeet, canSlam, slamShockwave, slamTouchesIceAndSwitches } from "../../lib/arni/slam.js";
import { slamTargets, whipTargets } from "../../lib/arni/blocks.js";
import { LEVELS, levelRows } from "../../lib/arni/level/levels/index.js";
import { waterSurfaceRows } from "../../lib/arni/water.js";
import { THIN_ICE, slamIceSchedule } from "../../lib/arni/ice.js";
import { TILE_PROPS, TILE_CHARS, TILE_KINDS } from "../../lib/arni/level/legend.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { tileTextureKey } from "../../lib/arni/assets.js";
import { POUND_ART, poundAssetList } from "../../lib/arni/poundArt.js";
import { applyGates, flipSwitch, initialMechanisms, latchPoundSwitch } from "../../lib/arni/mechanisms.js";
import { POUND_TEST_LEVEL } from "../../lib/arni/level/levels/poundTestLevel.js";
import { DEV_SANDBOXES, PREVIEW_SANDBOXES } from "../../lib/arni/devTools.js";
import { powerHint } from "../../lib/arni/powerHud.js";
import { jumpReach, unreachableThings, abilitiesInReach, reachableCells } from "../../lib/arni/level/reachability.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { stepPlayer, initialPlayer, type PlayerEnv } from "../../lib/arni/player.js";
import { inputFromTouches, touchButtonAt } from "../../lib/arni/touch.js";
import { emptyInput } from "../../lib/arni/input.js";

describe("slam rules: preview vs live", () => {
  it("live: the slam is the pound power, shockwave always (golden)", () => {
    expect(canSlam(false, false, false)).toBe(false);
    expect(canSlam(false, true, false)).toBe(true);
    expect(slamShockwave(false, true)).toBe(true);
    expect(slamShockwave(false, false)).toBe(true); // unreachable in play: a slam needs the power
    expect(slamTouchesIceAndSwitches(false)).toBe(false);
  });

  it("preview: anyone slams without the power; the power adds the shockwave", () => {
    expect(canSlam(true, false, false)).toBe(true);
    expect(canSlam(true, true, false)).toBe(true);
    expect(slamShockwave(true, false)).toBe(false);
    expect(slamShockwave(true, true)).toBe(true);
    expect(slamTouchesIceAndSwitches(true)).toBe(true);
  });

  it("Baby Arni can't slam in the preview", () => {
    expect(canSlam(true, false, true)).toBe(false);
    expect(canSlam(true, true, true)).toBe(false);
  });
});

describe("what a slam hits underfoot", () => {
  const level = parseLevel(["P.......", "..X_-A..", "########"]);
  const strip = (tx: number) => ({ left: tx * T + 4, right: (tx + 1) * T - 4, top: 2 * T - 10, bottom: 2 * T + 2 });

  it("finds crates, amber, thin ice and the pound switch", () => {
    expect(slamTargets(level, strip(2)).map((t) => t.kind)).toEqual(["crate"]);
    expect(slamTargets(level, strip(3)).map((t) => t.kind)).toEqual(["poundSwitch"]);
    expect(slamTargets(level, strip(4)).map((t) => t.kind)).toEqual(["thinIce"]);
    expect(slamTargets(level, strip(5)).map((t) => t.kind)).toEqual(["amber"]);
  });

  it("live path (whipTargets, what smashBelow uses with the preview off) never sees ice or switches: golden", () => {
    for (const tx of [2, 3, 4, 5]) expect(whipTargets(level, strip(tx)).map((t) => t.kind)).toEqual(tx === 2 ? ["crate"] : tx === 5 ? ["amber"] : []);
  });

  it("plain ground is left alone", () => {
    expect(slamTargets(level, { left: 4, right: T - 4, top: 3 * T - 10, bottom: 3 * T + 2 })).toEqual([]);
  });
});

describe("slam on thin ice", () => {
  it("skips the cracking wait: it starts giving way at once and goes sooner than a walk-on", () => {
    const s = slamIceSchedule();
    expect(s.breakingAtMs).toBe(0);
    expect(s.goneAtMs).toBeGreaterThan(0);
    expect(s.goneAtMs).toBeLessThan(THIN_ICE.goneAtMs);
  });
});

describe("the pound switch tile", () => {
  it("has a legend character and is solid, standable ground", () => {
    expect(TILE_KINDS).toContain("poundSwitch");
    const chars = Object.entries(TILE_CHARS).filter(([, k]) => k === "poundSwitch");
    expect(chars).toHaveLength(1);
    expect(TILE_PROPS.poundSwitch.solid).toBe(true);
    expect(TILE_PROPS.poundSwitch.standable).toBe(true);
    expect(TILE_PROPS.poundSwitch.breakable).toBe(false);
  });

  it("has its own art, outside the live manifest and the other lists", () => {
    expect(tileTextureKey("poundSwitch", "single")).toBe(POUND_ART.switchUp);
    const keys = poundAssetList().map((a) => a.key);
    expect(keys.sort()).toEqual([POUND_ART.switchDown, POUND_ART.switchUp].sort());
  });

  it("a press opens the same gates a whip switch does, and is one-shot: a second press never closes them", () => {
    const level = parseLevel(["P..G.", "._..G", "#####"]);
    const opened = latchPoundSwitch(initialMechanisms());
    expect(opened.gatesOpen).toBe(true);
    expect(applyGates(level, opened.gatesOpen, []).changed).toHaveLength(2);
    expect(latchPoundSwitch(opened)).toBe(opened);
    // the whip switch still toggles
    expect(flipSwitch(opened).gatesOpen).toBe(false);
    expect(flipSwitch(flipSwitch(initialMechanisms())).gatesOpen).toBe(false);
  });
});

describe("the pound sandbox", () => {
  const level = parseLevel(POUND_TEST_LEVEL);
  it("is a preview sandbox with a pound switch, a gate, thin ice, crates and a pound amber", () => {
    expect(DEV_SANDBOXES).toContain("pound");
    expect(PREVIEW_SANDBOXES).toContain("pound");
    const kinds = new Set(level.tiles.flat());
    for (const k of ["poundSwitch", "switchGate", "thinIce", "crate", "boulder", "amber"] as const) expect(kinds.has(k), k).toBe(true);
    expect(Object.values(level.amberContents)).toContain("pound");
  });
  it("is fully reachable with the slam as a base ability", () => {
    expect(unreachableThings(level, jumpReach(), undefined, { slam: true })).toEqual([]);
  });
});

describe("pound amber hint (shockwave)", () => {
  it("describes the shockwave, since the slam itself is free", () => {
    for (const touch of [true, false]) {
      const h = powerHint("pound", touch);
      expect(h).toMatch(/shock|stun/i);
      expect(h).toContain("in the air");
    }
    expect(powerHint("pound", false)).toContain("↓");
    expect(powerHint("pound", true)).not.toMatch(/\bPress\b/);
  });
});

describe("reachability: the slam is a base ability", () => {
  it("a slam-only amber is flagged without the slam and fine with it", () => {
    // Amber sealed under a low ceiling cannot be bonked (no room to jump up to it), but its top is walkable.
    const level = parseLevel(["###########", "P..........", "####A######", "###########"]);
    const plain = unreachableThings(level, jumpReach()).map((u) => `${u.what} ${u.tx},${u.ty}`);
    const slam = unreachableThings(level, jumpReach(), undefined, { slam: true }).map((u) => `${u.what} ${u.tx},${u.ty}`);
    expect(plain).toContain("amber 4,2");
    expect(slam).not.toContain("amber 4,2");
  });

  it("without the option nothing changes (live lint)", () => {
    const level = parseLevel(["###########", "P..........", "####A######", "###########"]);
    expect(unreachableThings(level, jumpReach(), undefined, {})).toEqual(unreachableThings(level, jumpReach()));
    expect(abilitiesInReach(level, jumpReach()).size).toBe(0);
    expect(reachableCells(level, jumpReach()).size).toBeGreaterThan(0);
  });
});

describe("player: the base slam (strict gates)", () => {
  const air = (over: Partial<PlayerEnv> = {}): PlayerEnv => ({ grounded: false, canStand: true, canPound: true, baseSlam: true, vx: 0, vy: 0, ...over });
  const falling = () => {
    let s = { ...initialPlayer(), grounded: false, downHeld: false, coyoteMs: 0 };
    s = stepPlayer(s, emptyInput(), air(), 16).state;
    return s;
  };
  const press = (env: PlayerEnv) => stepPlayer(falling(), { ...emptyInput(), down: true }, env, 16);

  it("slams in genuine mid-air", () => {
    const r = press(air());
    expect(r.events).toContain("poundStart");
    expect(r.state.vy).toBe(TUNING.poundSpeed);
  });

  it("does not slam in the coyote window right after walking off a ledge", () => {
    const base = { ...falling(), coyoteMs: 80 };
    const r = stepPlayer(base, { ...emptyInput(), down: true }, air(), 1);
    expect(r.events).not.toContain("poundStart");
  });

  it("does not slam while the jet pack thrusts", () => {
    const r = stepPlayer(falling(), { ...emptyInput(), down: true, jump: true }, air({ canJet: true }), 16);
    expect(r.state.jetting).toBe(true);
    expect(r.events).not.toContain("poundStart");
  });

  it("does not slam when touching water: ↓ stays a swim down", () => {
    expect(press(air({ water: { submerged: 0.2 } })).events).not.toContain("poundStart");
    const swim = press(air({ water: { submerged: 1 } }));
    expect(swim.events).not.toContain("poundStart");
    expect(swim.state.swimming).toBe(true);
  });

  it("does not slam on the ground", () => {
    const ground = stepPlayer({ ...initialPlayer(), grounded: true }, { ...emptyInput(), down: true }, { ...air(), grounded: true }, 16);
    expect(ground.events).not.toContain("poundStart");
    expect(ground.state.pose).toBe("crouch");
  });

  it("does not slam clinging to a wall (claws): ↓ slides down it", () => {
    const clinging = { ...falling(), clinging: 1 as const, wallSide: 1 as const };
    const r = stepPlayer(clinging, { ...emptyInput(), down: true }, air({ canClimb: true, wallRight: true }), 16);
    expect(r.events).not.toContain("poundStart");
    expect(r.state.pounding).toBe(false);
    expect(r.state.clinging).toBe(1);
  });

  it("base slam needs height: a ↓ within ~1.5 tiles of the floor does nothing", () => {
    expect(press(air({ airBelow: SLAM_MIN_AIR_PX - 1 })).events).not.toContain("poundStart");
    expect(press(air({ airBelow: SLAM_MIN_AIR_PX })).events).toContain("poundStart");
  });

  it("the pound power slams at any height; so do the live rules (golden)", () => {
    expect(press(air({ airBelow: 10, poundPower: true })).events).toContain("poundStart");
    expect(press({ ...air({ airBelow: 10 }), baseSlam: undefined }).events).toContain("poundStart");
  });

  it("a held ↓ from before the jump (a super jump) never slams", () => {
    const held = { ...falling(), downHeld: true, poundDownHeld: true };
    const r = stepPlayer(held, { ...emptyInput(), down: true }, air(), 16);
    expect(r.events).not.toContain("poundStart");
  });

  it("live rules (no baseSlam) keep the old gates: the coyote window and thrust don't block", () => {
    const base = { ...falling(), coyoteMs: 80 };
    const r = stepPlayer(base, { ...emptyInput(), down: true }, { ...air(), baseSlam: undefined }, 1);
    expect(r.events).toContain("poundStart");
  });
});

describe("player: on the move pad, only a straight ↓ pounds in the air", () => {
  const air = (over: Partial<PlayerEnv> = {}): PlayerEnv => ({ grounded: false, canStand: true, canPound: true, baseSlam: true, vx: 0, vy: 0, ...over });
  const pad = (over: Partial<PlayerEnv> = {}) => air({ straightDownPounds: true, ...over });
  const falling = () => stepPlayer({ ...initialPlayer(), grounded: false, downHeld: false, coyoteMs: 0 }, emptyInput(), air(), 16).state;
  const downRight = { ...emptyInput(), down: true, right: true };
  const downLeft = { ...emptyInput(), down: true, left: true };

  it("a diagonal ↓ in the air just steers: no pound", () => {
    for (const input of [downRight, downLeft]) {
      const r = stepPlayer(falling(), input, pad(), 16);
      expect(r.events).not.toContain("poundStart");
      expect(r.state.pounding).toBe(false);
    }
    expect(stepPlayer(falling(), downRight, pad(), 16).state.vx).toBeGreaterThan(0);
  });

  it("a straight ↓ in the air still pounds", () => {
    expect(stepPlayer(falling(), { ...emptyInput(), down: true }, pad(), 16).events).toContain("poundStart");
  });

  it("rolling a held diagonal round to straight ↓ pounds", () => {
    const a = stepPlayer(falling(), downRight, pad(), 16);
    expect(a.events).not.toContain("poundStart");
    const b = stepPlayer(a.state, { ...emptyInput(), down: true }, pad(), 16);
    expect(b.events).toContain("poundStart");
  });

  it("a straight ↓ held since the ground (a super jump) still never pounds", () => {
    const held = stepPlayer(falling(), { ...emptyInput(), down: true }, pad({ canPound: false }), 16).state;
    expect(stepPlayer(held, { ...emptyInput(), down: true }, pad(), 16).events).not.toContain("poundStart");
  });

  it("a diagonal ↓ on the ground still crouches", () => {
    const r = stepPlayer({ ...initialPlayer(), grounded: true }, downRight, pad({ grounded: true }), 16);
    expect(r.state.downHeld).toBe(true);
    expect(r.state.pose).not.toBe("stand");
  });

  it("keyboard and buttons (no flag) are unchanged: → + ↓ in the air pounds", () => {
    expect(stepPlayer(falling(), downRight, air(), 16).events).toContain("poundStart");
  });
});

describe("every level, with the slam as a base ability", () => {
  it("still has everything reachable (preview maps; water levels at each water line)", () => {
    for (const def of LEVELS) {
      const level = parseLevel(levelRows(def, true));
      if (def.water) for (const row of waterSurfaceRows(def.water)) expect(unreachableThings(level, jumpReach(), Math.ceil(row), { slam: true }), `${def.id} row ${row}`).toEqual([]);
      else expect(unreachableThings(level, jumpReach(), undefined, { slam: true }), def.id).toEqual([]);
    }
  });
});

describe("touch: the ▼ button is always there for a slam", () => {
  it("works with no SPECIAL power held (only SPECIAL is gated)", () => {
    const b = touchButtonAt(210, 455);
    expect(b?.id).toBe("down");
    expect(inputFromTouches([{ x: 210, y: 455 }]).down).toBe(true);
    expect(inputFromTouches([{ x: 210, y: 455 }], { specialEnabled: false }).down).toBe(true);
  });
});

describe("air below Arni's feet", () => {
  const level = parseLevel(["P.....", "......", "......", "..=...", "......", "######"]);
  const feet = (tx: number, bottomTy: number) => ({ left: tx * T + 8, right: tx * T + 52, top: bottomTy * T - 78, bottom: bottomTy * T });
  it("measures to the floor, to a branch, and caps at the max", () => {
    expect(airBelowFeet(level, feet(0, 2), 400)).toBe(3 * T);
    expect(airBelowFeet(level, feet(2, 2), 400)).toBe(1 * T); // the branch at row 3
    expect(airBelowFeet(level, feet(0, 2), 100)).toBe(100);
    expect(airBelowFeet(level, feet(0, 5), 400)).toBe(0);
  });
  it("takes the nearest floor under either edge", () => {
    const wide = { left: 2 * T - 20, right: 2 * T + 24, top: 0, bottom: 2 * T };
    expect(airBelowFeet(level, wide, 400)).toBe(1 * T);
  });
});
