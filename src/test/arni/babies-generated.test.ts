import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { babyFiles, withLabData, withRosterTables } from "../../../scripts/arni/baby-build.ts";

/**
 * The baby SVGs, the Baby Lab's roster data and the doc's roster tables are
 * all generated from src/lib/arni/babies.ts + scripts/arni/baby-art.ts.
 * These tests regenerate them in memory and fail if the committed copies
 * have drifted, e.g. after a roster or art edit without a rebuild.
 */
const root = resolve(__dirname, "../../..");
const babyDir = resolve(root, "public/arni/assets/babies");
const REBUILD = "out of date: run `node scripts/arni/build-babies.ts` and commit the result";

describe("generated baby files are up to date", () => {
  const files = babyFiles();

  it("every generated SVG matches the committed file", () => {
    for (const [name, svg] of Object.entries(files)) {
      expect(readFileSync(resolve(babyDir, name), "utf8"), `${name} ${REBUILD}`).toBe(svg);
    }
  });

  it("the babies folder has no leftover SVGs the generator no longer makes", () => {
    const extra = readdirSync(babyDir).filter((f) => f.endsWith(".svg") && !(f in files));
    expect(extra, `stale files, ${REBUILD}`).toEqual([]);
  });

  it("the Baby Lab's roster data matches the roster", () => {
    const html = readFileSync(resolve(root, "public/arni/baby-lab.html"), "utf8");
    expect(withLabData(html) === html, `baby-lab.html ${REBUILD}`).toBe(true);
  });

  it("the roster tables in docs/arni-babies.md match the roster", () => {
    const doc = readFileSync(resolve(root, "docs/arni-babies.md"), "utf8");
    expect(withRosterTables(doc) === doc, `arni-babies.md ${REBUILD}`).toBe(true);
  });
});
