import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { buildArniWorker, findBundles, workerOptions } from "../../../scripts/pwa/arniWorker.js";

const reader = (files: Record<string, string>) => (name: string) => files[name] ?? null;

describe("findBundles", () => {
  it("finds the page's scripts, styles and inline imports", () => {
    const html = `<link rel="stylesheet" href="/superior-series/_astro/a.css">
      <script type="module" src="/superior-series/_astro/main.js"></script>
      <script type="module">import"/superior-series/_astro/inline.js";</script>`;
    expect(findBundles(html, reader({ "a.css": "", "main.js": "", "inline.js": "" }))).toEqual([
      "_astro/a.css",
      "_astro/inline.js",
      "_astro/main.js",
    ]);
  });

  it("follows static, re-exported and dynamic imports, and survives a cycle", () => {
    const files = {
      "main.js": 'import"./a.js";import{x as y}from"./b.js";const l=()=>import("./c.js");',
      "a.js": 'export*from"./main.js";',
      "b.js": "",
      "c.js": "import './d.js';",
      "d.js": "",
      "catan.js": "",
    };
    expect(findBundles('<script src="/superior-series/_astro/main.js"></script>', reader(files))).toEqual([
      "_astro/a.js",
      "_astro/b.js",
      "_astro/c.js",
      "_astro/d.js",
      "_astro/main.js",
    ]);
  });

  it("fails when an import has no file, or the page has no bundles", () => {
    const html = '<script src="/superior-series/_astro/main.js"></script>';
    expect(() => findBundles(html, reader({ "main.js": 'import"./gone.js"' }))).toThrow(/gone\.js/);
    expect(() => findBundles("<html></html>", reader({}))).toThrow(/no bundles/i);
  });
});

describe("workerOptions", () => {
  it("only ever opens the saved copy: no network-first page rule, which can go blank offline", () => {
    const options = workerOptions("dist", ["_astro/main.js"]);
    expect(options.runtimeCaching).toBeUndefined();
    expect(options.directoryIndex).toBe("index.html");
  });

  it("lets a new version wait until the game closes, so it can't swap art under a running game", () => {
    expect(workerOptions("dist", ["_astro/main.js"]).skipWaiting).toBeFalsy();
  });
});

describe("buildArniWorker", () => {
  let dist: string;
  const put = (file: string, text: string | Buffer = file) => {
    mkdirSync(dirname(join(dist, file)), { recursive: true });
    writeFileSync(join(dist, file), text);
  };

  beforeEach(() => {
    dist = mkdtempSync(join(tmpdir(), "arni-worker-"));
    put("arni/index.html", '<script type="module" src="/superior-series/_astro/arni.H1.js"></script>');
    put("arni/manifest.webmanifest", "{}");
    put("arni/icons/icon.svg");
    put("arni/assets/arni-idle.svg");
    put("arni/assets/babies/bleat.svg");
    put("arni/launch/sheet.pdf");
    put("_astro/arni.H1.js", 'import"./shared.H2.js";');
    put("_astro/shared.H2.js");
    put("_astro/CatanApp.H3.js");
    put("catan/index.html");
  });
  afterEach(() => rmSync(dist, { recursive: true, force: true }));

  it("saves Arni's page, art and own bundles, and nothing of Catan's", async () => {
    const { urls } = await buildArniWorker(dist);
    expect([...urls].sort()).toEqual([
      "/superior-series/_astro/arni.H1.js",
      "/superior-series/_astro/shared.H2.js",
      "/superior-series/arni/assets/arni-idle.svg",
      "/superior-series/arni/assets/babies/bleat.svg",
      "/superior-series/arni/icons/icon.svg",
      "/superior-series/arni/index.html",
      "/superior-series/arni/manifest.webmanifest",
    ]);
    const sw = readFileSync(join(dist, "arni/sw.js"), "utf8");
    for (const url of urls) expect(sw).toContain(url);
    expect(sw).not.toContain("importScripts(");
  });

  it("gives every file a hash, so a stale copy from the server can't be saved as the new version", async () => {
    const { urls } = await buildArniWorker(dist);
    const sw = readFileSync(join(dist, "arni/sw.js"), "utf8");
    for (const url of urls) {
      const file = readFileSync(join(dist, url.slice("/superior-series/".length)));
      expect(sw, url).toContain(`sha256-${createHash("sha256").update(file).digest("base64")}`);
    }
  });

  it("ignores the .DS_Store files Finder leaves behind", async () => {
    put("arni/assets/.DS_Store");
    put("arni/assets/babies/.DS_Store");
    const { urls } = await buildArniWorker(dist);
    expect(urls.filter((url) => url.includes("DS_Store"))).toEqual([]);
  });

  it("fails the build rather than leave out a file that's too big", async () => {
    put("_astro/shared.H2.js", Buffer.alloc(5 * 1024 * 1024 + 1, "a"));
    await expect(buildArniWorker(dist)).rejects.toThrow(/shared\.H2\.js/);
  });

  it("fails the build when a file the game needs is missing", async () => {
    rmSync(join(dist, "arni/manifest.webmanifest"));
    await expect(buildArniWorker(dist)).rejects.toThrow(/manifest\.webmanifest/);
  });
});
