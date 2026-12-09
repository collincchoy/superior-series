// Use with: node --import ./scripts/arni/register-ts.mjs script.ts (Node 22.18+ strips the types itself).
import { register } from "node:module";

register("./ts-js-loader.mjs", import.meta.url);
