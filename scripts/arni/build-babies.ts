/**
 * Builds every baby dino sprite, species base, silhouette, egg shell and
 * Rocco's roar beam frames into public/arni/assets/babies/ (removing any SVG
 * there it no longer makes), and refreshes the roster data inside
 * public/arni/baby-lab.html and the roster tables in docs/arni-babies.md.
 *
 *   node scripts/arni/build-babies.ts
 *
 * (Node 22.18+ runs TypeScript directly.) The roster lives in
 * src/lib/arni/babies.ts; the parts live in scripts/arni/baby-art.ts; the
 * pure generation is in scripts/arni/baby-build.ts. A test
 * (src/test/arni/babies-generated.test.ts) fails if the committed files are
 * out of date, so rerun this after any roster or art change.
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { babyFiles, withLabData, withRosterTables } from "./baby-build.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = resolve(root, "public/arni/assets/babies");
mkdirSync(outDir, { recursive: true });

const files = babyFiles();
for (const [name, svg] of Object.entries(files)) writeFileSync(resolve(outDir, name), svg);
for (const f of readdirSync(outDir)) {
  if (f.endsWith(".svg") && !(f in files)) {
    rmSync(resolve(outDir, f));
    console.log("Removed stale", f);
  }
}
console.log(`Wrote ${Object.keys(files).length} SVGs to ${outDir}`);

for (const [rel, refresh] of [
  ["public/arni/baby-lab.html", withLabData],
  ["docs/arni-babies.md", withRosterTables],
] as const) {
  const file = resolve(root, rel);
  writeFileSync(file, refresh(readFileSync(file, "utf8")));
  console.log("Updated", rel);
}
