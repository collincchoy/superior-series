/**
 * Builds Arni's shop colours: a recoloured copy of arni-idle.svg and
 * arni-crouch.svg for each colour in src/lib/arni/cosmetics.ts, into
 * public/arni/assets/cosmetics/.
 *
 *   node scripts/arni/build-arni-colors.ts
 *
 * A test (src/test/arni/cosmetics.test.ts) fails if the committed files are
 * out of date, so rerun this after changing Arni's art or the colours.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ARNI_COLORS, colorFile, recolorArni } from "../../src/lib/arni/cosmetics.ts";

const assets = resolve(dirname(fileURLToPath(import.meta.url)), "../../public/arni/assets");
mkdirSync(resolve(assets, "cosmetics"), { recursive: true });
let n = 0;
for (const pose of ["idle", "crouch"] as const) {
  const base = readFileSync(resolve(assets, `arni-${pose}.svg`), "utf8");
  for (const c of ARNI_COLORS) {
    writeFileSync(resolve(assets, colorFile(c.id, pose)), recolorArni(base, c));
    n++;
  }
}
console.log(`Wrote ${n} colour sprites.`);
