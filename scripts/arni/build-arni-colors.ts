/**
 * Builds Arni's shop colours: a recoloured copy of arni-idle.svg and
 * arni-crouch.svg for each colour in src/lib/arni/cosmetics.ts, into
 * public/arni/assets/cosmetics/. Also the Nest Valley statues made from
 * existing sprites (Rex in stone, golden Arni) into assets/decor/.
 *
 *   node scripts/arni/build-arni-colors.ts
 *
 * Tests (cosmetics.test.ts, decorations.test.ts) fail if the committed
 * files are out of date, so rerun this after changing Arni's or Rex's art.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ARNI_COLORS, colorFile, recolorArni } from "../../src/lib/arni/cosmetics.ts";
import { bananaSplitStatueSvg, goldenArniSvg, plantainStatueSvg, rexStatueSvg, skyRexStatueSvg } from "../../src/lib/arni/statues.ts";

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
mkdirSync(resolve(assets, "decor"), { recursive: true });
writeFileSync(resolve(assets, "decor/rex-statue.svg"), rexStatueSvg(readFileSync(resolve(assets, "rex.svg"), "utf8")));
writeFileSync(resolve(assets, "decor/golden-arni.svg"), goldenArniSvg(readFileSync(resolve(assets, "arni-idle.svg"), "utf8")));
const sprite = (file: string) => readFileSync(resolve(assets, file), "utf8");
writeFileSync(resolve(assets, "decor/banana-split-statue.svg"), bananaSplitStatueSvg(sprite("peaks/banana-split.svg")));
writeFileSync(resolve(assets, "decor/plantain-statue.svg"), plantainStatueSvg(sprite("plantain/idle.svg")));
writeFileSync(resolve(assets, "decor/skyrex-statue.svg"), skyRexStatueSvg(sprite("skyrex/idle.svg")));
console.log(`Wrote ${n} colour sprites and 5 statues.`);
