import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { LEVELS, levelRows } from "../../lib/arni/level/levels/index.js";
import { levelMinimapSvg, MINIMAP_COLORS } from "../../lib/arni/level/minimap.js";

const root = resolve(__dirname, "../../..");

describe("levelMinimapSvg", () => {
  const w5 = LEVELS.filter((l) => l.id === "w5-1")[0];
  const w4 = LEVELS.filter((l) => l.id === "w4-4")[0];

  it("draws a sized, well-formed SVG with the start and the legend", () => {
    const svg = levelMinimapSvg(w5, levelRows(w5, true));
    expect(svg.startsWith("<svg ")).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).toContain(`data-level="w5-1"`);
    expect(svg).toContain(MINIMAP_COLORS.start);
    expect(svg).toContain("Cloud Steps");
  });

  it("uses a colour per kind of thing: one-way, hazard, wind, enemies, eggs, checkpoints", () => {
    const rows = ["P.C..g.E.N", "+..^..>...", "##########"];
    const svg = levelMinimapSvg({ ...w5, water: undefined }, rows);
    for (const k of ["solid", "oneWay", "hazard", "wind", "enemy", "egg", "checkpoint", "nest", "start"] as const) expect(svg, k).toContain(MINIMAP_COLORS[k]);
  });

  it("draws the water of a level that has some", () => {
    expect(w4.water).toBeDefined();
    expect(levelMinimapSvg(w4, levelRows(w4, true))).toContain(MINIMAP_COLORS.water);
  });

  it("draws every level in play without throwing", () => {
    for (const d of LEVELS) expect(levelMinimapSvg(d, levelRows(d, true)).length, d.id).toBeGreaterThan(200);
  });
});

describe("scripts/arni-minimaps.ts", () => {
  it("writes one SVG for the level it is asked for, into the folder it is given", () => {
    const out = mkdtempSync(join(tmpdir(), "arni-minimaps-"));
    try {
      execFileSync(process.execPath, ["--experimental-strip-types", "--import", "./scripts/arni/register-ts.mjs", "scripts/arni-minimaps.ts", out, "w1-1"], { cwd: root, stdio: "pipe" });
      expect(readdirSync(out)).toEqual(["w1-1.svg"]);
      expect(readFileSync(join(out, "w1-1.svg"), "utf8")).toContain("<svg ");
      expect(existsSync(join(out, "w1-2.svg"))).toBe(false);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }, 60000);
});
