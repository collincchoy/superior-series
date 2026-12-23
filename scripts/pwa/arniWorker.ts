/**
 * Builds Arni's service worker from the finished site (issue #123).
 *
 * The worker saves the whole game when it installs, and always opens that
 * saved copy: page, code and sprites come from one version, online or not. A
 * new version downloads in the background and opens on the next launch.
 *
 * Don't add a network-first rule for the page. It saves the new page before
 * the new bundle, so an interrupted update leaves a blank screen offline.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { generateSW, type GenerateSWOptions } from "workbox-build";

const BASE = "/superior-series/";
const PAGE = "arni/index.html";
/** Workbox's own limit is 2 MB, which leaves the game's bundle out. */
const MAX_FILE_BYTES = 5 * 1024 * 1024;

/**
 * The `_astro/` files a page needs: the ones it names, and everything those
 * import. `read` gives a file's text by name, or null when it doesn't exist.
 */
export function findBundles(html: string, read: (name: string) => string | null): string[] {
  const queue = Array.from(html.matchAll(/\/_astro\/([^"'`\s)]+)/g), (m) => m[1]!);
  if (queue.length === 0) throw new Error("Arni's page has no bundles");
  const found = new Set<string>();
  for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
    if (found.has(name)) continue;
    const code = read(name);
    if (code === null) throw new Error(`Arni's page needs _astro/${name}, which wasn't built`);
    found.add(name);
    if (!name.endsWith(".js")) continue;
    for (const m of code.matchAll(/\b(?:from|import)\s*\(?\s*["'`]\.\/([^"'`]+)["'`]/g)) queue.push(m[1]!);
  }
  return Array.from(found, (name) => `_astro/${name}`).sort();
}

export function workerOptions(dist: string, bundles: string[]): GenerateSWOptions {
  return {
    globDirectory: dist,
    globPatterns: [PAGE, "arni/manifest.webmanifest", "arni/icons/**", "arni/assets/**", ...bundles],
    // Installed devices are registered at this address: never move it.
    swDest: join(dist, "arni/sw.js"),
    modifyURLPrefix: { "": BASE },
    // "/arni/" and "/arni/?preview=on" both open the saved page.
    directoryIndex: "index.html",
    ignoreURLParametersMatching: [/./],
    dontCacheBustURLsMatching: /\/_astro\//,
    maximumFileSizeToCacheInBytes: MAX_FILE_BYTES,
    cacheId: "arni",
    cleanupOutdatedCaches: true,
    skipWaiting: true,
    clientsClaim: true,
    babelPresetEnvTargets: ["safari >= 12"],
    inlineWorkboxRuntime: true,
    sourcemap: false,
  };
}

/** Writes `arni/sw.js` into the built site. Throws if the game wouldn't be complete offline. */
export async function buildArniWorker(dist: string): Promise<{ urls: string[]; bytes: number }> {
  const read = (name: string) => {
    const file = join(dist, "_astro", name);
    return existsSync(file) ? readFileSync(file, "utf8") : null;
  };
  const bundles = findBundles(readFileSync(join(dist, PAGE), "utf8"), read);

  let urls: string[] = [];
  const { size, warnings } = await generateSW({
    ...workerOptions(dist, bundles),
    manifestTransforms: [
      (manifest) => {
        urls = manifest.map((entry) => entry.url);
        return { manifest };
      },
    ],
  });
  // Workbox only warns when it skips a file.
  if (warnings.length > 0) throw new Error(`Arni's worker is incomplete:\n${warnings.join("\n")}`);

  const art = readdirSync(join(dist, "arni/assets"), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(join(dist, "/").length));
  const saved = new Set(urls);
  const missing = [PAGE, "arni/manifest.webmanifest", ...bundles, ...art].filter((file) => !saved.has(BASE + file));
  if (missing.length > 0) throw new Error(`Arni's worker doesn't save: ${missing.join(", ")}`);
  return { urls, bytes: size };
}
