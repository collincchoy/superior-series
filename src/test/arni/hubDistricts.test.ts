import { describe, expect, it } from "vitest";
import { VIEW_HEIGHT } from "../../lib/arni/constants";
import { DECORATIONS, type DecorId } from "../../lib/arni/decorations";
import { brentHubSpot } from "../../lib/arni/brent";
import { hubDoors } from "../../lib/arni/hub";
import { LOWER_TY, UPPER_TY } from "../../lib/arni/hubFloors";
import { FURNITURE_SPOTS, TIME_BOARD, TROPHY_BOARD, WISH_STAND, hubSpringFires } from "../../lib/arni/hubLayout";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel";
import { parseLevel } from "../../lib/arni/level/parseLevel";
import { PLATFORM } from "../../lib/arni/platforms";
import { bodyFor } from "../../lib/arni/player";
import { TUNING } from "../../lib/arni/tuning";

const T = 64;
const level = parseLevel(HUB_LEVEL);
const doors = hubDoors(level);
const doorX = (world: string) => {
  const d = doors.filter((x) => x.world === world)[0];
  if (!d) throw new Error(`no door ${world}`);
  return (d.tx + 0.5) * T;
};
const decor = (id: DecorId) => DECORATIONS.filter((d) => d.id === id)[0];
const spawnX = (kind: "babyNest" | "shop") => (level.spawns.filter((s) => s.kind === kind)[0].tx + 0.5) * T;
const mushrooms: number[] = [];
for (let tx = 0; tx < level.width; tx++) if (level.tiles[LOWER_TY + 1][tx] === "bounce") mushrooms.push(tx);
const TROPHIES: [DecorId, string][] = [
  ["rexStatue", "1"],
  ["rexThrone", "2"],
  ["bananaSplitStatue", "3"],
  ["plantainStatue", "4"],
  ["skyRexStatue", "5"],
];

/** The hub on two floors (2026-12-21): the worlds upstairs, home, the shop and the rewards downstairs. */
describe("hub floors", () => {
  it("is about half as long as the old street, with home in the middle", () => {
    expect(level.width).toBeLessThanOrEqual(56);
    const start = level.playerStart.tx;
    expect(Math.abs(start - level.width / 2)).toBeLessThanOrEqual(3);
    // No more than about 5 seconds' run to either end.
    expect((Math.max(start, level.width - start) * T) / TUNING.runSpeed).toBeLessThan(6);
  });

  it("upstairs: every world's door, its boss's trophy, Brent and the hard mode door; nothing else", () => {
    for (const d of doors) expect(d.ty, d.world).toBe(UPPER_TY);
    const up = DECORATIONS.filter((d) => d.groundTy === UPPER_TY).map((d) => d.id);
    expect(up.sort()).toEqual([...TROPHIES.map(([id]) => id), "hardDoor"].sort());
    expect(brentHubSpot().ty).toBe(UPPER_TY);
    expect(decor("hardDoor").x).toBeGreaterThan(decor("skyRexStatue").x);
  });

  it("each boss's trophy stands just right of its own door, with no other door between", () => {
    for (const [id, world] of TROPHIES) {
      const gap = decor(id).x - doorX(world);
      expect(gap, id).toBeGreaterThan(0);
      expect(gap, id).toBeLessThanOrEqual(4.5 * T);
      for (const d of doors) {
        const x = (d.tx + 0.5) * T;
        if (d.world !== world) expect(x > doorX(world) && x < decor(id).x, `door ${d.world} splits ${id}`).toBe(false);
      }
    }
  });

  it("downstairs, left to right: the photo and goat statue, the shop, home, then the Wish Book and the baby rewards", () => {
    const home = [spawnX("babyNest"), TROPHY_BOARD.x, TIME_BOARD.x];
    for (const id of ["goatStatue", "familyPhoto"] as const) expect(decor(id).x, id).toBeLessThan(spawnX("shop"));
    for (const x of home) {
      expect(x).toBeGreaterThan(spawnX("shop"));
      expect(x).toBeLessThan(WISH_STAND.x);
    }
    for (const d of DECORATIONS) if (d.group === "babies" && !d.hang) expect(d.x, d.id).toBeGreaterThan(WISH_STAND.x);
    for (const d of DECORATIONS) if (d.id !== "goldenArni") expect(d.x, d.id).toBeLessThan(decor("goldenArni").x);
    for (const s of [TROPHY_BOARD, TIME_BOARD, WISH_STAND, ...FURNITURE_SPOTS]) expect(s.groundTy, s.id).toBe(LOWER_TY);
  });

  it("anything too tall for the gap between the floors stands in the open, past the end of the upper one", () => {
    const gap = (LOWER_TY - UPPER_TY) * T;
    for (const d of DECORATIONS) {
      if (d.groundTy !== LOWER_TY || d.hang || d.height < gap - 40) continue;
      for (let tx = Math.floor((d.x - d.width / 2) / T); tx <= Math.floor((d.x + d.width / 2 - 1) / T); tx++) expect(level.tiles[UPPER_TY + 1][tx], `${d.id} at ${tx}`).toBeNull();
    }
  });

  it("both floors are on screen at once", () => {
    const top = level.height * T - VIEW_HEIGHT;
    // The upper doors with their names and prompts.
    expect((UPPER_TY + 1) * T - 160 - 78 - 14).toBeGreaterThanOrEqual(top);
  });
});

describe("getting between the floors", () => {
  it("a mushroom each side of home, and a plain bounce clears the upper floor", () => {
    expect(mushrooms).toHaveLength(2);
    expect(mushrooms[0]).toBeLessThan(level.playerStart.tx);
    expect(mushrooms[1]).toBeGreaterThan(level.playerStart.tx);
    const rise = (TUNING.springVelocity * TUNING.springVelocity) / (2 * TUNING.gravity);
    expect(rise).toBeGreaterThan((LOWER_TY - UPPER_TY) * T + 30);
    // He comes up through a floor he can land on, with open air over it.
    for (const tx of mushrooms) {
      expect(level.tiles[UPPER_TY + 1][tx]).toBe("branch");
      for (let ty = UPPER_TY + 2; ty <= LOWER_TY; ty++) expect(level.tiles[ty][tx]).toBeNull();
    }
  });

  it("a moving platform in the gap over home is a way up without the mushrooms", () => {
    const lifts = level.spawns.filter((s) => s.kind === "platformV");
    expect(lifts).toHaveLength(1);
    const { tx, ty } = lifts[0];
    // It fills the gap, so he never has to squeeze past it.
    const floor = level.tiles[UPPER_TY + 1];
    for (let i = 0; i < PLATFORM.widthTiles; i++) expect(floor[tx + i]).toBeNull();
    expect(floor[tx - 1]).toBe("branch");
    expect(floor[tx + PLATFORM.widthTiles]).toBe("branch");
    // A plain jump gets him on at the bottom; at the top it is level with the upper floor.
    const jump = (TUNING.jumpVelocity * TUNING.jumpVelocity) / (2 * TUNING.gravity);
    expect((LOWER_TY + 1 - ty) * T).toBeLessThan(jump - 30);
    expect(ty - PLATFORM.rangeTiles).toBe(UPPER_TY + 1);
    // High enough at the bottom to walk under.
    expect((LOWER_TY + 1 - ty) * T - PLATFORM.heightPx).toBeGreaterThan(bodyFor("stand").height);
    // Beside the start, so a new player sees it move.
    expect(Math.abs(tx - level.playerStart.tx)).toBeLessThanOrEqual(4);
  });

  it("the moving platform passes in front of nothing at home", () => {
    const { tx } = level.spawns.filter((s) => s.kind === "platformV")[0];
    const right = (tx + PLATFORM.widthTiles) * T;
    expect(right - (TROPHY_BOARD.x - TROPHY_BOARD.width / 2)).toBeLessThanOrEqual(0);
    for (const s of FURNITURE_SPOTS) for (const m of mushrooms) expect(m * T >= s.x + s.width / 2 || (m + 1) * T <= s.x - s.width / 2, s.id).toBe(true);
  });

  it("stepping down: off either end, or through the gap over home; nothing stands over a gap", () => {
    const floor = level.tiles[UPPER_TY + 1];
    const gaps: number[] = [];
    for (let tx = 2; tx < level.width - 2; tx++) if (floor[tx] === null) gaps.push(tx);
    expect(gaps).toContain(2);
    expect(gaps).toContain(level.width - 3);
    expect(gaps.some((tx) => Math.abs(tx - level.playerStart.tx) <= 4)).toBe(true);
    for (const d of DECORATIONS.filter((x) => x.groundTy === UPPER_TY)) for (const tx of gaps) expect((tx + 1) * T <= d.x - d.width / 2 || tx * T >= d.x + d.width / 2, d.id).toBe(true);
    for (const d of doors) expect(gaps).not.toContain(d.tx);
  });

  it("walking over a hub mushroom doesn't launch him; hopping on it, or jumping off it, does", () => {
    expect(hubSpringFires({ wasGrounded: true, jump: false })).toBe(false);
    expect(hubSpringFires({ wasGrounded: false, jump: false })).toBe(true);
    expect(hubSpringFires({ wasGrounded: true, jump: true })).toBe(true);
  });
});
