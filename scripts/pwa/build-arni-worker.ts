/** Run by `pnpm build`, after `astro build`: writes dist/arni/sw.js, or fails the build. */
import { fileURLToPath } from "node:url";
import { buildArniWorker } from "./arniWorker.ts";

const { urls, bytes } = await buildArniWorker(fileURLToPath(new URL("../../dist", import.meta.url)));
console.log(`Arni's worker saves ${urls.length} files (${(bytes / 1e6).toFixed(1)} MB) for offline play`);
