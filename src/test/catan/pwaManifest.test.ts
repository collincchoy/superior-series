import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/** What Android Chrome needs before it offers to install Catan (and so before <install-guide> shows an Install button). */
const publicDir = resolve(__dirname, "../../../public");
const BASE = "/superior-series/";
const SCOPE = `${BASE}catan/`;

interface Icon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}
const manifest = JSON.parse(readFileSync(resolve(publicDir, "catan-manifest.json"), "utf8")) as {
  id?: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  icons: Icon[];
};

function pngSize(path: string): string {
  const buf = readFileSync(path);
  expect(buf.subarray(1, 4).toString("ascii"), path).toBe("PNG");
  return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
}

describe("Catan PWA manifest", () => {
  it("is its own app, scoped to /catan/ with a stable id", () => {
    expect(manifest.id).toBe(SCOPE);
    expect(manifest.scope).toBe(SCOPE);
    expect(manifest.start_url.startsWith(SCOPE)).toBe(true);
    expect(manifest.display).toBe("standalone");
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
  });

  it("every icon exists with the size it claims", () => {
    for (const icon of manifest.icons) {
      const file = resolve(publicDir, icon.src.slice(BASE.length));
      expect(existsSync(file), icon.src).toBe(true);
      if (icon.type === "image/png") expect(pngSize(file), icon.src).toBe(icon.sizes);
    }
  });

  it("has 192 and 512 PNGs and a PNG maskable icon (Android ignores SVG ones)", () => {
    const png = manifest.icons.filter((i) => i.type === "image/png");
    expect(png.map((i) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    const maskable = manifest.icons.filter((i) => (i.purpose || "").split(" ").includes("maskable"));
    expect(maskable.length).toBeGreaterThan(0);
    for (const icon of maskable) expect(icon.type).toBe("image/png");
  });
});

describe("Catan service worker", () => {
  const sw = readFileSync(resolve(publicDir, "catan-sw.js"), "utf8");

  it("precaches every manifest icon", () => {
    for (const icon of manifest.icons) expect(sw, icon.src).toContain(`"${icon.src}"`);
  });

  it("fetches the manifest network-first, so installed users get manifest changes", () => {
    expect(sw).toMatch(/catan-manifest\.json"\)/);
    expect(sw).toMatch(/isManifest/);
  });
});
