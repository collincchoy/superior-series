/**
 * Builds the credits' pixel people, the family portrait and its gold frame
 * into public/arni/assets/family/ (and the framed photo that stands in the
 * World Hub into decor/).
 *
 *   node scripts/arni/build-family.ts
 *
 * The drawing lives in family-draw.ts. A test (src/test/arni/familyPhoto.test.ts)
 * fails if the committed files are out of date, so rerun this after any change.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { familyFiles } from "./family-draw.ts";

const assets = resolve(dirname(fileURLToPath(import.meta.url)), "../../public/arni/assets");
const files = familyFiles();
for (const [rel, svg] of Object.entries(files)) {
  const out = resolve(assets, rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, svg);
}
console.log(`Wrote ${Object.keys(files).length} SVGs under ${assets}`);
