import { keepAssetList } from "../../lib/arni/keepArt.js";
import { babyArniAssetList } from "../../lib/arni/babyArni.js";
import { lagoonAssetList } from "../../lib/arni/lagoonArt.js";
import { skyAssetList } from "../../lib/arni/skyArt.js";
import { keepExtraAssetList } from "../../lib/arni/keepExtraArt.js";
import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  ASSETS,
  ASSET_DIR,
  powerUpTextureKey,
  groundTheme,
  themed,
  tileTextureKey,
  spawnTextureKey,
  thinIceTexture,
} from "../../lib/arni/assets.js";
import { skyMinionAssetList } from "../../lib/arni/skyMinionArt.js";
import { brentAssetList } from "../../lib/arni/brent.js";
import { galleryAssetList } from "../../lib/arni/galleryArt.js";
import { POWER_UP_KINDS, TILE_KINDS, SPAWN_KINDS } from "../../lib/arni/level/legend.js";
import { mechanismAssetList } from "../../lib/arni/mechanisms.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { poundAssetList } from "../../lib/arni/poundArt.js";
import { TILE_VARIANTS } from "../../lib/arni/level/parseLevel.js";

const publicDir = resolve(__dirname, "../../../public");

describe("asset manifest", () => {
  it("every asset file exists under public/", () => {
    for (const [key, asset] of Object.entries(ASSETS)) {
      const file = resolve(publicDir, ASSET_DIR, asset.file);
      expect(existsSync(file), `${key} → ${asset.file}`).toBe(true);
    }
  });

  it("every asset has a positive size and an origin within 0..1", () => {
    for (const [key, a] of Object.entries(ASSETS)) {
      expect(a.width, key).toBeGreaterThan(0);
      expect(a.height, key).toBeGreaterThan(0);
      for (const o of [a.originX, a.originY]) {
        expect(o, key).toBeGreaterThanOrEqual(0);
        expect(o, key).toBeLessThanOrEqual(1);
      }
    }
  });

  it("every tile kind × variant has a texture (Arni 2's tiles load from their preview lists)", () => {
    const preview: string[] = [...mechanismAssetList(), ...peaksAssetList(), ...keepAssetList(), ...keepExtraAssetList(), ...lagoonAssetList(), ...babyArniAssetList()].map((a) => a.key);
    preview.push(...skyAssetList().map((a) => a.key), ...poundAssetList().map((a) => a.key));
    for (const kind of TILE_KINDS) {
      for (const v of TILE_VARIANTS) {
        const k = tileTextureKey(kind, v);
        expect(k in ASSETS || preview.indexOf(k) >= 0, `${kind}/${v}`).toBe(true);
      }
    }
  });

  it("thin ice shows its cracks as it gives way (Frozen Peaks art)", () => {
    const peaks: string[] = peaksAssetList().map((a) => a.key);
    const looks = (["intact", "cracked", "breaking"] as const).map((s) => thinIceTexture(s));
    expect(new Set(looks).size).toBe(3);
    for (const k of looks) expect(peaks).toContain(k);
    expect(tileTextureKey("thinIce", "single")).toBe(thinIceTexture("intact"));
  });

  it("ground and branches have distinct end-cap textures", () => {
    for (const kind of ["ground", "branch"] as const) {
      const keys = new Set(
        (["top", "topLeft", "topRight", "topSolo"] as const).map((v) => tileTextureKey(kind, v)),
      );
      expect(keys.size, kind).toBe(4);
    }
    expect(tileTextureKey("ground", "fill")).not.toBe(tileTextureKey("ground", "fillAccent"));
  });

  it("factory levels have their own look for terrain, gadgets and backdrop", () => {
    const swapped = [
      ...(["top", "topLeft", "topRight", "topSolo", "fill", "fillAccent", "fillCrack"] as const).map((v) =>
        tileTextureKey("ground", v),
      ),
      ...(["top", "topLeft", "topRight", "topSolo"] as const).map((v) => tileTextureKey("branch", v)),
      tileTextureKey("lava", "single"),
      tileTextureKey("thorns", "single"),
      tileTextureKey("bounce", "single"),
      tileTextureKey("crumble", "single"),
      "platform",
      "bg-sky",
      "bg-jungle",
    ] as const;
    for (const key of swapped) {
      const f = themed(key, "factory");
      expect(f, key).not.toBe(key);
      expect(f in ASSETS, `${key} → ${f}`).toBe(true);
    }
  });

  it("volcano levels use the original art, and unthemed things look the same everywhere", () => {
    expect(themed("ground-top", "volcano")).toBe("ground-top");
    expect(themed("coin", "factory")).toBe("coin");
    expect(themed("arni-idle", "factory")).toBe("arni-idle");
  });

  it("every v1 power-up has a pickup texture (the Arni 2 ones load from powerAssetList)", () => {
    for (const k of ["heart", "fire", "pound", "sword"] as const) expect(ASSETS[powerUpTextureKey(k) as keyof typeof ASSETS], k).toBeDefined();
    expect(POWER_UP_KINDS.length).toBeGreaterThan(4);
  });

  it("Arni has a texture for every pose, all the same frame size", () => {
    const poses = ["arni-idle", "arni-crouch"] as const;
    for (const p of poses) {
      expect(ASSETS[p], p).toBeDefined();
      expect(ASSETS[p].width).toBe(ASSETS["arni-idle"].width);
      expect(ASSETS[p].height).toBe(ASSETS["arni-idle"].height);
    }
  });

  it("every spawn kind has a texture", () => {
    const preview: string[] = [...mechanismAssetList(), ...peaksAssetList(), ...keepAssetList(), ...keepExtraAssetList(), ...lagoonAssetList(), ...skyMinionAssetList(), ...babyArniAssetList(), ...brentAssetList(), ...galleryAssetList()].map((a) => a.key);
    preview.push(...skyAssetList().map((a) => a.key));
    for (const kind of SPAWN_KINDS) {
      const k = spawnTextureKey(kind);
      expect(k in ASSETS || preview.indexOf(k) >= 0, kind).toBe(true);
    }
  });

  it("has a texture for Arni", () => {
    expect(ASSETS["arni-idle"]).toBeDefined();
  });
});

describe("groundTheme (The Airship Chase's deck)", () => {
  it("switches to the airship deck art from the given column on, and only then", () => {
    expect(groundTheme("sky", 144, 143)).toBe("sky");
    expect(groundTheme("sky", 144, 144)).toBe("airship");
    expect(groundTheme("sky", 144, 200)).toBe("airship");
    expect(groundTheme("sky", undefined, 200)).toBe("sky");
    expect(themed("ground-top", groundTheme("sky", 144, 150))).not.toBe(themed("ground-top", "sky"));
  });
});
