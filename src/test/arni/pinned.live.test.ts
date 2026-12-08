import { describe, it, expect } from "vitest";
import { babiesIn, pickHatch } from "../../lib/arni/babies.js";

// pickHatch has no production caller since the hybrid draw (pinned.ts); it stays as-is.
// Golden values captured before the hybrid draw (PR 2): pickHatch itself is unchanged,
// and nothing the live game runs touches the hatch at all.
describe("preview off is unchanged", () => {
  it("pickHatch is still the same weighted draw", () => {
    expect(pickHatch("jungle", [], 0)?.id).toBe("pip");
    expect(pickHatch("jungle", [], 0.5)?.id).toBe("puddle");
    expect(pickHatch("jungle", [], 0.99)?.id).toBe("prismo");
    expect(pickHatch("sky", [], 0.97)?.id).toBe("plume");
    const goats = babiesIn("goat");
    expect(pickHatch("goat", goats.slice(0, 8).map((b) => b.id), 0.5)?.id).toBe(goats[8].id);
  });
});
