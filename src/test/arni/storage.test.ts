import { describe, it, expect } from "vitest";
import { safeStorage } from "../../lib/arni/storage.js";

describe("safeStorage", () => {
  it("uses the real storage when it works", () => {
    const real = { getItem: () => "x", setItem: () => {}, removeItem: () => {} };
    expect(safeStorage(() => real)).toBe(real);
  });

  it("falls back to memory when even touching localStorage throws (storage blocked)", () => {
    const s = safeStorage(() => {
      throw new Error("SecurityError");
    });
    expect(s.getItem("k")).toBeNull();
    s.setItem("k", "v");
    expect(s.getItem("k")).toBe("v");
    s.removeItem("k");
    expect(s.getItem("k")).toBeNull();
  });

  it("falls back to memory when there's no localStorage at all", () => {
    const s = safeStorage(() => undefined);
    s.setItem("a", "1");
    expect(s.getItem("a")).toBe("1");
  });
});
