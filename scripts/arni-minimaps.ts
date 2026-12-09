/**
 * Writes one SVG map per level (the preview's maps) into a folder, for design
 * review: solid ground, one-way platforms, hazards, water, wind and currents,
 * amber, doors, minions, eggs, the nest, the boss, the start and the checkpoints.
 *
 *   pnpm arni:minimaps <outDir> [levelId ...]
 *
 * With no level ids it draws every level (the secret Goat Keep's included).
 * Needs Node 22.18+ (it runs the TypeScript directly: see scripts/arni/register-ts.mjs).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { LEVELS, levelRows } from "../src/lib/arni/level/levels/index.ts";
import { levelMinimapSvg } from "../src/lib/arni/level/minimap.ts";

const [outArg, ...ids] = process.argv.slice(2);
if (!outArg) {
  console.error("Usage: pnpm arni:minimaps <outDir> [levelId ...]");
  process.exit(1);
}
const outDir = resolve(outArg);
const levels = ids.length > 0 ? LEVELS.filter((l) => ids.indexOf(l.id) >= 0) : LEVELS;
const unknown = ids.filter((id) => !LEVELS.some((l) => l.id === id));
if (unknown.length > 0) {
  console.error(`Unknown level id(s): ${unknown.join(", ")}`);
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
for (const def of levels) {
  writeFileSync(resolve(outDir, `${def.id}.svg`), levelMinimapSvg(def, levelRows(def, true)));
  console.log(`${def.id} ${def.name}`);
}
console.log(`Wrote ${levels.length} map(s) to ${outDir}`);
