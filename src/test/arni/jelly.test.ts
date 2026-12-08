import { describe, it, expect } from "vitest";
import { applySpring, initialPlayer, stepPlayer, type PlayerEnv, type PlayerState } from "../../lib/arni/player.js";
import { emptyInput } from "../../lib/arni/input.js";
import { TUNING as T } from "../../lib/arni/tuning.js";
import { TILE_CHARS, TILE_KINDS, TILE_PROPS, isSpringTile, SPAWN_CHARS, AMBER_CHARS } from "../../lib/arni/level/legend.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { abilitiesInReach, jumpReach, reachableCells } from "../../lib/arni/level/reachability.js";

const DT = 1000 / 60;

/** Rise (px) of a bounce launched from rest: dry, or in water with or without fins. */
function bounceRise(opts: { water: boolean; fins: boolean }): number {
  let state: PlayerState = applySpring(initialPlayer(), false);
  let y = 0;
  let top = 0;
  let vx = 0;
  let vy = state.vy;
  for (let i = 0; i < 240; i++) {
    const env: PlayerEnv = { grounded: false, canStand: true, vx, vy, canSwim: opts.fins, ...(opts.water ? { water: { submerged: 1 } } : {}) };
    state = stepPlayer(state, emptyInput(), env, DT).state;
    vx = state.vx;
    vy = state.vy;
    y += (vy * DT) / 1000;
    top = Math.min(top, y);
  }
  return -top;
}

describe("jellyfish (bounce pad)", () => {
  it("is a solid, standable tile on the letter J", () => {
    expect(TILE_CHARS.J).toBe("jelly");
    expect("J" in SPAWN_CHARS).toBe(false);
    expect("J" in AMBER_CHARS).toBe(false);
    expect(TILE_KINDS).toContain("jelly");
    expect(TILE_PROPS.jelly).toMatchObject({ solid: true, standable: true, hazard: false, breakable: false, diggable: false });
  });

  it("is harmless: not a hazard, unlike thorns", () => {
    expect(TILE_PROPS.jelly.hazard).toBe(false);
    expect(TILE_PROPS.thorns.hazard).toBe(true);
  });

  it("springs like the mushroom, and only the two are springs", () => {
    expect(isSpringTile("jelly")).toBe(true);
    expect(isSpringTile("bounce")).toBe(true);
    for (const k of TILE_KINDS) if (k !== "jelly" && k !== "bounce") expect(isSpringTile(k), k).toBe(false);
    expect(isSpringTile(null)).toBe(false);
  });

  it("launches Arni up as hard as the mushroom", () => {
    expect(applySpring(initialPlayer(), false).vy).toBe(-T.springVelocity);
    expect(applySpring(initialPlayer(), true).vy).toBe(-T.springVelocityHigh);
  });

  it("works out of water: a big bounce", () => {
    expect(bounceRise({ water: false, fins: false })).toBeGreaterThan(4 * 64);
  });

  it("works in water, with and without fins: still a big bounce (more than a stroke or a hop)", () => {
    for (const fins of [false, true]) expect(bounceRise({ water: true, fins }), `fins ${fins}`).toBeGreaterThan(3 * 64);
  });

  it("the reachability model treats a jelly exactly like a mushroom", () => {
    const rows = (pad: string) => [
      "...........",
      "...........",
      ".....=====.",
      "...........",
      "...........",
      "...........",
      "...........",
      `P...${pad}......`.slice(0, 11),
      "###########",
    ];
    const reach = jumpReach();
    const withJelly = reachableCells(parseLevel(rows("J")), reach);
    const withMushroom = reachableCells(parseLevel(rows("U")), reach);
    expect([...withJelly].sort()).toEqual([...withMushroom].sort());
    // ...and a plain block doesn't give the lift.
    expect(withJelly.size).toBeGreaterThan(reachableCells(parseLevel(rows("#")), reach).size);
    expect(abilitiesInReach(parseLevel(rows("J")), reach).size).toBe(0);
  });
});
