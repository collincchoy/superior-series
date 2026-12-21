/**
 * Builds the painted Van Gogh "gallery" art (tiles, backdrops, sunflower
 * platform frames, swirl marker, painting-frame goal, painted minions), the
 * concert stage, crowd and Arni-in-the-crowd, and Brent's perform frames and
 * portrait, into public/arni/assets/gallery/, concert/ and rocker/.
 *
 *   node scripts/arni/build-gallery.ts
 *
 * (Node 22.18+ runs TypeScript directly.) The drawing lives in gallery-draw.ts,
 * concert-draw.ts and brent-draw.ts. A test (src/test/arni/galleryArt.test.ts)
 * fails if the committed files are out of date, so rerun this after any change.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { concertFiles } from "./concert-draw.ts";
import { galleryFiles } from "./gallery-draw.ts";

const assets = resolve(dirname(fileURLToPath(import.meta.url)), "../../public/arni/assets");
const files = { ...galleryFiles(), ...concertFiles() };
for (const [rel, svg] of Object.entries(files)) {
  const out = resolve(assets, rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, svg);
}
console.log(`Wrote ${Object.keys(files).length} SVGs under ${assets}`);
