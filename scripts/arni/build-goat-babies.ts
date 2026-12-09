/**
 * Writes goat mode's baby goats into public/arni/assets/goat/baby-<id>.svg
 * (removing any baby-*.svg there it no longer makes).
 *
 *   node scripts/arni/build-goat-babies.ts
 *
 * The pure generation is in scripts/arni/goat-baby-build.ts; the parts are the
 * baby art in scripts/arni/baby-art.ts. Rerun after a roster or art change.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { goatBabyFiles } from "./goat-baby-build.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = resolve(root, "public/arni/assets/goat");
mkdirSync(outDir, { recursive: true });

const files = goatBabyFiles();
for (const [name, svg] of Object.entries(files)) writeFileSync(resolve(outDir, name), svg);
for (const f of readdirSync(outDir)) {
  if ((f.startsWith("baby-") || f.startsWith("rocco-")) && f.endsWith(".svg") && !(f in files)) {
    rmSync(resolve(outDir, f));
    console.log("Removed stale", f);
  }
}
console.log(`Wrote ${Object.keys(files).length} baby goats to ${outDir}`);
