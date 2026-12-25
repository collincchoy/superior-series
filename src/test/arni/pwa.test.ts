import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Arni's installable-app files must stay inside /arni/ so they never clash with Catan's PWA. */
const publicDir = resolve(__dirname, "../../../public");
const BASE = "/superior-series/";
const SCOPE = `${BASE}arni/`;

interface Icon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}
const manifest = JSON.parse(readFileSync(resolve(publicDir, "arni/manifest.webmanifest"), "utf8")) as {
  id: string;
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  icons: Icon[];
};

const fileFor = (url: string) => resolve(publicDir, url.slice(BASE.length));

/** Width/height from a PNG's IHDR chunk. */
function pngSize(path: string): [number, number] {
  const buf = readFileSync(path);
  expect(buf.subarray(1, 4).toString("ascii"), path).toBe("PNG");
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

describe("Arni PWA manifest", () => {
  it("is its own app, scoped to /arni/ and separate from Catan", () => {
    expect(manifest.name).toBe("Arni vs. Rex");
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(manifest.scope).toBe(SCOPE);
    expect(manifest.start_url.startsWith(SCOPE)).toBe(true);
    expect(manifest.id).toBe(SCOPE);
    expect(["fullscreen", "standalone"]).toContain(manifest.display);
  });

  it("every icon exists under /arni/ with the size it claims", () => {
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith(`${SCOPE}icons/`), icon.src).toBe(true);
      const file = fileFor(icon.src);
      expect(existsSync(file), icon.src).toBe(true);
      if (icon.type === "image/png") {
        const [w, h] = pngSize(file);
        expect(`${w}x${h}`, icon.src).toBe(icon.sizes);
      }
    }
  });

  it("has the icons installers need: 192 and 512 PNGs, and a maskable one", () => {
    const png = manifest.icons.filter((i) => i.type === "image/png");
    expect(png.map((i) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(manifest.icons.some((i) => i.purpose?.split(" ").includes("maskable"))).toBe(true);
  });

  it("has a 180px Apple touch icon for iPhone/iPad home screens", () => {
    expect(pngSize(resolve(publicDir, "arni/icons/apple-touch-icon.png"))).toEqual([180, 180]);
  });
});

describe("Arni service worker", () => {
  it("is built after the site (scripts/pwa), so no hand-written copy is left to clash with it", () => {
    expect(existsSync(resolve(publicDir, "arni/sw.js"))).toBe(false);
    const pkg = JSON.parse(readFileSync(resolve(publicDir, "../package.json"), "utf8")) as { scripts: { build: string } };
    expect(pkg.scripts.build).toMatch(/^astro build && .*scripts\/pwa\/build-arni-worker\.ts$/);
  });

  it("is registered at the address and scope installed devices already use, and looks for updates at launch", () => {
    const page = readFileSync(resolve(publicDir, "../src/pages/arni.astro"), "utf8");
    expect(page).toContain('.register(`${base}arni/sw.js`, { scope: `${base}arni/`, updateViaCache: "none" })');
    expect(page).toMatch(/\.update\(\)/);
  });

  it("offers new versions with the shared prompt, only on menu screens, and stops the game while it switches", () => {
    const page = readFileSync(resolve(publicDir, "../src/pages/arni.astro"), "utf8");
    expect(page).toMatch(/<update-prompt class="arni-update"/);
    expect(page).toMatch(/import "\.\.\/lib\/pwa\/updatePrompt\.js"/);
    // Players rarely go back to the start menu, but see the level map between levels.
    expect(page).toContain('followScenes(game, ["startMenu", "select"], (shown) => update.classList.toggle("is-shown", shown))');
    expect(page).toMatch(/update\.addEventListener\("update-prompt-start", \(\) => game\.pause\(\)\)/);
  });

  it("Catan's worker leaves Arni's offline cache alone", () => {
    const catanSw = readFileSync(resolve(publicDir, "catan-sw.js"), "utf8");
    expect(catanSw).toMatch(/k\.startsWith\("catan-"\)/);
  });
});
