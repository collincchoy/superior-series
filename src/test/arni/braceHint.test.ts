import { describe, it, expect } from "vitest";
import { BRACE_HINT_MS, braceHintDue, braceHintText, braceLearned } from "../../lib/arni/braceHint.js";

describe("the brace prompt (Goat King, phase 2+)", () => {
  it("reads right for the controls the player has", () => {
    expect(braceHintText(false)).toBe("⬇ Brace!");
    expect(braceHintText(true)).toBe("Hold ⬇ to brace!");
  });

  it("shows on every scream windup until Arni has braced once, then never again", () => {
    expect(braceHintDue("screamWindup", false)).toBe(true);
    expect(braceHintDue("screamWindup", true)).toBe(false);
  });

  it("only a scream's windup asks for it", () => {
    for (const e of ["scream", "stamp", "paw", "charge", "breath", "herd", "dizzy"]) expect(braceHintDue(e, false), e).toBe(false);
  });

  it("Arni has braced when he is grounded and crouched while the King winds up or screams", () => {
    expect(braceLearned("screamWindup", true, "crouch")).toBe(true);
    expect(braceLearned("scream", true, "crouch")).toBe(true);
    expect(braceLearned("scream", false, "crouch")).toBe(false);
    expect(braceLearned("scream", true, "stand")).toBe(false);
    expect(braceLearned("breath", true, "crouch")).toBe(false);
    expect(braceLearned("herd", true, "crouch")).toBe(false);
  });

  it("stays up for about the length of a windup", () => {
    expect(BRACE_HINT_MS).toBeGreaterThanOrEqual(600);
    expect(BRACE_HINT_MS).toBeLessThanOrEqual(1400);
  });
});
