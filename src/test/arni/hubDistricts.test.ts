import { describe, expect, it } from "vitest";
import { DECORATIONS, type DecorId } from "../../lib/arni/decorations";
import { hubDoors } from "../../lib/arni/hub";
import { FURNITURE_SPOTS, TIME_BOARD, TROPHY_BOARD } from "../../lib/arni/hubLayout";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel";
import { parseLevel } from "../../lib/arni/level/parseLevel";

const T = 64;
const level = parseLevel(HUB_LEVEL);
const doors = hubDoors(level);
const doorX = (world: string) => {
  const d = doors.filter((x) => x.world === world)[0];
  if (!d) throw new Error(`no door ${world}`);
  return (d.tx + 0.5) * T;
};
const decor = (id: DecorId) => DECORATIONS.filter((d) => d.id === id)[0];

/**
 * The hub in three districts (2026-12-10): Home (nest, nest keeper, board),
 * Main Street (the world doors, each with its own boss's trophy beside it, the
 * shop, the Goat Keep corner), and Nest Park at the far end (the baby rewards).
 */
describe("hub districts", () => {
  it("Home holds only the nest, its keeper, the two boards and the swing: no trophy or reward stands before door 1", () => {
    const door1 = doorX("1");
    expect(TROPHY_BOARD.x).toBeLessThan(door1);
    // The Best Times board stands beside the trophy board.
    expect(TIME_BOARD.x).toBeGreaterThan(TROPHY_BOARD.x);
    expect(TIME_BOARD.x).toBeLessThan(door1);
    for (const d of DECORATIONS) if (!d.hang) expect(d.x, d.id).toBeGreaterThan(door1);
  });

  it("each boss's trophy stands right beside its own world's door, on the same ground", () => {
    const pairs: [DecorId, string][] = [
      ["rexStatue", "1"],
      ["rexThrone", "2"],
      ["bananaSplitStatue", "3"],
      ["plantainStatue", "4"],
      ["skyRexStatue", "5"],
    ];
    for (const [id, world] of pairs) {
      const d = decor(id);
      const door = doors.filter((x) => x.world === world)[0];
      expect(d.x - doorX(world), `${id} is just right of door ${world}`).toBeGreaterThan(0);
      expect(d.x - doorX(world), `${id} is just right of door ${world}`).toBeLessThanOrEqual(4.5 * T);
      expect(d.groundTy, `${id} stands on door ${world}'s ground`).toBe(door.ty);
    }
  });

  it("no other world's door stands between a trophy and its own door", () => {
    const pairs: [DecorId, string][] = [
      ["rexStatue", "1"],
      ["rexThrone", "2"],
      ["bananaSplitStatue", "3"],
      ["plantainStatue", "4"],
      ["skyRexStatue", "5"],
    ];
    for (const [id, world] of pairs) {
      const lo = doorX(world);
      const hi = decor(id).x;
      for (const d of doors) {
        const x = (d.tx + 0.5) * T;
        if (d.world !== world) expect(x > lo && x < hi, `door ${d.world} splits ${id} from door ${world}`).toBe(false);
      }
    }
  });

  it("Nest Park: every standing baby reward is past the last world door and the hard mode door", () => {
    const streetEnd = Math.max(doorX("5"), decor("hardDoor").x, decor("skyRexStatue").x);
    for (const d of DECORATIONS) {
      if (d.group !== "babies" || d.hang) continue;
      expect(d.x, d.id).toBeGreaterThan(streetEnd);
    }
  });

  it("the golden Arni is the park's finale: the last thing in the hub", () => {
    const golden = decor("goldenArni");
    for (const d of DECORATIONS) if (d !== golden) expect(d.x, d.id).toBeLessThan(golden.x);
  });

  it("the hard mode door closes Main Street: after door 5 and its statue", () => {
    expect(decor("hardDoor").x).toBeGreaterThan(decor("skyRexStatue").x);
  });

  it("furniture spots stay on Main Street (between door 1 and door 5)", () => {
    for (const f of FURNITURE_SPOTS) {
      expect(f.x, f.id).toBeGreaterThan(doorX("1"));
      expect(f.x, f.id).toBeLessThan(doorX("5"));
    }
  });
});
