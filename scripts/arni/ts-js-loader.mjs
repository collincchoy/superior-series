/**
 * Node loader hook: the game's modules import each other as "./x.js" though
 * the files are "./x.ts" (the bundler's way). This maps one to the other so a
 * script can load them with Node's own TypeScript support. See register-ts.mjs.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export async function resolve(specifier, context, nextResolve) {
  if (specifier.endsWith(".js") && specifier.startsWith(".") && context.parentURL) {
    const ts = specifier.replace(/\.js$/, ".ts");
    if (existsSync(fileURLToPath(new URL(ts, context.parentURL)))) return nextResolve(ts, context);
  }
  return nextResolve(specifier, context);
}
