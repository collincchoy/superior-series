import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ARNI_COLORS, TRAIL_FX, arniTexture, colorFile, hatAnchor, neckAnchor, recolorArni, trailAnchor } from "../../lib/arni/cosmetics.js";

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

describe("where the trail comes from", () => {
  // Tail tips in the 96×96 sprites (feet at the bottom middle): idle (4, 44), crouch (2, 76).
  const tip = { stand: { x: 4 - 48, y: 44 - 96 }, crouch: { x: 2 - 48, y: 76 - 96 } };

  it("starts just past the tip of Arni's tail, so the tail doesn't cover it", () => {
    for (const pose of ["stand", "crouch"] as const) {
      const a = trailAnchor(pose, 1);
      expect(a.x).toBeLessThan(tip[pose].x);
      expect(a.x).toBeGreaterThan(tip[pose].x - 16);
      expect(Math.abs(a.y - tip[pose].y)).toBeLessThanOrEqual(8);
    }
  });

  it("is behind him whichever way he faces", () => {
    expect(trailAnchor("stand", -1).x).toBe(-trailAnchor("stand", 1).x);
    expect(trailAnchor("stand", -1).y).toBe(trailAnchor("stand", 1).y);
  });

  it("streams out behind him and lingers, rather than puffing up from his bottom", () => {
    expect(TRAIL_FX.lifespanMs).toBeGreaterThanOrEqual(900);
    expect(TRAIL_FX.driftBack).toBeGreaterThan(0);
  });
});

describe("where the ice-breath scarf sits", () => {
  it("is round his neck: in the crouch art it drops to his tucked-in neck, still above his feet", () => {
    const stand = neckAnchor("stand", 1, 0);
    const crouch = neckAnchor("crouch", 1, 0);
    // The crouch art fills the bottom ~44px; his neck is low in it.
    expect(crouch.y).toBeGreaterThan(stand.y);
    expect(crouch.y).toBeLessThan(-12);
    expect(crouch.y).toBeGreaterThan(-40);
  });

  it("turns with Arni's sprite, so it stays on his neck through a whip spin or a ground pound", () => {
    for (const pose of ["stand", "crouch"] as const) {
      const up = neckAnchor(pose, 1, 0);
      const flipped = neckAnchor(pose, 1, 180);
      expect(flipped.x).toBeCloseTo(-up.x);
      expect(flipped.y).toBeCloseTo(-up.y);
      expect(flipped.angle).toBe(180);
      const quarter = neckAnchor(pose, 1, 90);
      expect(quarter.x).toBeCloseTo(-up.y);
      expect(quarter.y).toBeCloseTo(up.x);
    }
  });

  it("mirrors when he faces left", () => {
    const r = neckAnchor("stand", 1, 0);
    const l = neckAnchor("stand", -1, 0);
    expect(l.x).toBe(-r.x);
    expect(l.y).toBe(r.y);
    expect(l.flip).toBe(true);
  });

  it("sits lower on Baby Arni, whose neck is nearer his feet", () => {
    for (const pose of ["stand", "crouch"] as const) {
      expect(neckAnchor(pose, 1, 0, true).y).toBeGreaterThan(neckAnchor(pose, 1, 0).y);
    }
  });
});
