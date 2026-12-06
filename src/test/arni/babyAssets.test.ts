import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { babyAssetList, babyKey, shellKeys } from "../../lib/arni/babyAssets.js";
import { babiesIn } from "../../lib/arni/babies.js";
import { ASSET_DIR } from "../../lib/arni/assets.js";

const PUBLIC = join(__dirname, "../../../public", ASSET_DIR);

describe("baby art to load", () => {
  const list = babyAssetList(["jungle", "factory"]);

  it("has every baby and egg shell of the areas asked for, and nothing else", () => {
    const keys = list.map((a) => a.key);
    for (const b of babiesIn("jungle").concat(babiesIn("factory"))) expect(keys).toContain(babyKey(b.id));
    for (const b of babiesIn("peaks")) expect(keys).not.toContain(babyKey(b.id));
    for (const r of ["common", "rare", "super"] as const) {
      const s = shellKeys("jungle", r);
      for (const k of [s.whole, s.top, s.bottom]) expect(keys).toContain(k);
    }
    expect(keys).toContain("silhouette-raptor");
    expect(keys).toContain("silhouette-bolt");
    expect(keys).not.toContain("silhouette-woolly");
    expect(keys).toContain("shell-egg-crack-1");
    expect(keys).toContain("shell-egg-crack-2");
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("every file exists", () => {
    for (const a of list) expect(existsSync(join(PUBLIC, a.file)), a.file).toBe(true);
  });

  it("rare and super shells are the rare and super art", () => {
    expect(shellKeys("factory", "common").whole).toBe("shell-egg-factory");
    expect(shellKeys("factory", "rare").top).toBe("shell-egg-factory-rare-top");
    expect(shellKeys("factory", "super").bottom).toBe("shell-egg-factory-super-bottom");
  });
});
