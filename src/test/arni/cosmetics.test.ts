import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ARNI_COLORS, HATS, TRAIL_FX, arniTexture, colorFile, cosmeticAssetList, hatAnchor, hatArt, headKind, neckAnchor, recolorArni, trailAnchor, type HeadKind } from "../../lib/arni/cosmetics.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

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
    expect(a.angle - b.angle).toBe(180);
  });

  it("tips the same way round his head when he faces left", () => {
    expect(hatAnchor("head", "stand", -1, 0).angle).toBe(-hatAnchor("head", "stand", 1, 0).angle);
  });
});

describe("hats on each of Arni's heads", () => {
  const HEADS: HeadKind[] = ["arni", "goat", "baby", "goatBaby"];
  /** Each head's outline in the 96×96 art: left, right and top edge. */
  const SKULL: Record<HeadKind, Record<"stand" | "crouch", { left: number; right: number; top: number }>> = {
    arni: { stand: { left: 51, right: 93, top: 16 }, crouch: { left: 58, right: 93, top: 58 } },
    goat: { stand: { left: 53, right: 91, top: 17 }, crouch: { left: 62, right: 92, top: 60 } },
    baby: { stand: { left: 34, right: 77, top: 47 }, crouch: { left: 42, right: 86, top: 60 } },
    goatBaby: { stand: { left: 35, right: 76, top: 47 }, crouch: { left: 42, right: 86, top: 60 } },
  };

  it("knows which head he has", () => {
    expect([headKind(false, false), headKind(true, false), headKind(false, true), headKind(true, true)]).toEqual(HEADS);
  });

  it("puts every head hat's brow on the top of the skull, not above or beside it", () => {
    for (const head of HEADS) {
      for (const pose of ["stand", "crouch"] as const) {
        const a = hatAnchor("head", pose, 1, 0, head);
        const s = SKULL[head][pose];
        expect(Math.abs(a.y + 96 - s.top), `${head} ${pose}`).toBeLessThanOrEqual(2);
        expect(Math.abs(a.x + 48 - (s.left + s.right) / 2), `${head} ${pose}`).toBeLessThanOrEqual(3);
      }
    }
  });

  it("only the two-eyed heads use a hat's front drawing, and both drawings load", () => {
    const files = cosmeticAssetList();
    for (const h of HATS) {
      for (const head of HEADS) {
        const art = hatArt(h, head);
        expect(art.key, `${h.id} ${head}`).toBe(h.front && head !== "arni" ? `hat-${h.id}-front` : `hat-${h.id}`);
        const file = files.filter((f) => f.key === art.key)[0];
        expect([file.width, file.height], art.key).toEqual([art.width, art.height]);
        const svg = readFileSync(join(ASSETS, file.file), "utf8");
        expect(svg, art.key).toContain(`width="${art.width}" height="${art.height}" viewBox="0 0 ${art.width} ${art.height}"`);
        expect(xmlProblem(svg), art.key).toBeNull();
        expect(safariProblems(svg), art.key).toEqual([]);
      }
    }
  });

  it("anything worn over the eyes or ears has a front drawing", () => {
    for (const h of HATS) expect(!!h.front, h.id).toBe(h.anchor !== "head");
  });

  it("the near earmuff stays clear of Arni's eye", () => {
    // His eye in each pose's art: centre x and half-width with its outline.
    const eyeLeft = { stand: 76 - 8.3, crouch: 80 - 7.3 };
    for (const pose of ["stand", "crouch"] as const) {
      const a = hatAnchor("ear", pose, 1, 0);
      expect(a.x + 48 + 9 * a.scale, pose).toBeLessThanOrEqual(eyeLeft[pose] + 1);
    }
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

  it("lingers long enough to stream out behind him", () => {
    expect(TRAIL_FX.lifespanMs).toBeGreaterThanOrEqual(900);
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
