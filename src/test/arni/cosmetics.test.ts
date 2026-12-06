import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ARNI_COLORS, arniTexture, colorFile, hatAnchor, recolorArni } from "../../lib/arni/cosmetics.js";

const ASSETS = join(__dirname, "../../../public/arni/assets");
const base = (pose: string) => readFileSync(join(ASSETS, `arni-${pose}.svg`), "utf8");

describe("Arni's colours", () => {
  it("recolour swaps the body, outline and spikes, and nothing else", () => {
    const c = ARNI_COLORS[0];
    const out = recolorArni(base("idle"), c);
    for (const green of ["#7ee04a", "#3fae2a", "#1f5c14", "#ff8a3d"]) expect(out.toLowerCase()).not.toContain(green);
    expect(out).toContain(c.light);
    expect(out).toContain("#fff3a8"); // belly stays
    expect(out.length).toBeGreaterThan(base("idle").length - 40);
  });

  it("the generated colour files are up to date (run: node scripts/arni/build-arni-colors.ts)", () => {
    for (const c of ARNI_COLORS) {
      for (const pose of ["idle", "crouch"] as const) {
        const path = join(ASSETS, colorFile(c.id, pose));
        expect(existsSync(path), path).toBe(true);
        expect(readFileSync(path, "utf8"), path).toBe(recolorArni(base(pose), c));
      }
    }
  });

  it("picks the texture for the pose and colour", () => {
    expect(arniTexture(null, "stand")).toBe("arni-idle");
    expect(arniTexture(null, "crouch")).toBe("arni-crouch");
    expect(arniTexture(ARNI_COLORS[0].id, "stand")).toBe(`arni-${ARNI_COLORS[0].id}-idle`);
  });
});

describe("where a hat sits", () => {
  it("on top of the head, standing, facing right", () => {
    const a = hatAnchor("head", "stand", 1, 0);
    expect(a.x).toBeGreaterThan(0); // the head is toward the front
    expect(a.y).toBeLessThan(-70); // near the top of a 96px sprite
    expect(a.flip).toBe(false);
  });

  it("mirrors when Arni faces left", () => {
    const r = hatAnchor("head", "stand", 1, 0);
    const l = hatAnchor("head", "stand", -1, 0);
    expect(l.x).toBeCloseTo(-r.x);
    expect(l.y).toBeCloseTo(r.y);
    expect(l.flip).toBe(true);
  });

  it("drops when crouching, and the face anchor is below the head's", () => {
    expect(hatAnchor("head", "crouch", 1, 0).y).toBeGreaterThan(hatAnchor("head", "stand", 1, 0).y);
    expect(hatAnchor("face", "stand", 1, 0).y).toBeGreaterThan(hatAnchor("head", "stand", 1, 0).y);
  });

  it("turns with Arni (whip spin)", () => {
    const a = hatAnchor("head", "stand", 1, 180);
    const b = hatAnchor("head", "stand", 1, 0);
    expect(a.x).toBeCloseTo(-b.x);
    expect(a.y).toBeCloseTo(-b.y);
    expect(a.angle).toBe(180);
  });
});
