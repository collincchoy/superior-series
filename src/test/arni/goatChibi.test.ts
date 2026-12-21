import { describe, expect, it } from "vitest";
import { speciesPoints } from "../../../scripts/arni/baby-art.ts";
import { ROCCO_BEAM, type BabySpecies } from "../../lib/arni/babies.js";
import { accessoryAnchor, type AccessoryAnchor } from "../../lib/arni/buddyAccessories.js";

const SPECIES: BabySpecies[] = ["raptor", "bolt", "woolly", "plesio", "ptero", "goat", "parasaur", "golden"];
const ANCHORS: AccessoryAnchor[] = ["neck", "above", "back"];
const dist = ([ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]) => Math.hypot(ax - bx, ay - by);

/**
 * The goat kid buddies are chibi (the "Boing" look): a big round head on a
 * small bean body, with no snout. A long body under a small head with a big
 * muzzle oval read as a calf.
 */
describe("chibi goat kid buddies", () => {
  const g = speciesPoints("goat");

  it("has a big round head, about as wide as its body", () => {
    expect(g.headR).toBeGreaterThanOrEqual(g.tb.rx * 0.9);
    expect(2 * g.headR).toBeGreaterThan(2 * g.tb.ry);
  });

  it("has no snout: the mouth sits well inside the round head", () => {
    expect(dist(g.mouth, g.headC)).toBeLessThan(g.headR - 2);
  });

  it("Rocco's goat-mode roar spark sits on that round face", () => {
    expect(dist(ROCCO_BEAM.beamFromGoat, g.headC)).toBeLessThan(g.headR);
  });
});

describe("buddy accessory spots follow the art", () => {
  it("every species' neck, above and back spots are the art generator's own points", () => {
    for (const sp of SPECIES) {
      const pts = speciesPoints(sp);
      for (const a of ANCHORS) {
        const [x, y] = pts[a];
        expect(accessoryAnchor(sp, a), `${sp} ${a}`).toEqual({ x, y });
      }
    }
  });
});
