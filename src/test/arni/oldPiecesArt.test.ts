import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS, goatified, themed, tileTextureKey, spawnTextureKey, type Theme } from "../../lib/arni/assets.js";
import { PEAKS_TERRAIN, peaksTerrainAssetList } from "../../lib/arni/peaksTerrainArt.js";
import {
  MINION_PIECES,
  OLD_PIECE_THEMES,
  TERRAIN_PIECES,
  minionSkin,
  oldPieceArt,
  oldPiecesAssetList,
  type OldPiece,
} from "../../lib/arni/oldPiecesArt.js";
import { DEV_SANDBOXES, PREVIEW_SANDBOXES } from "../../lib/arni/devTools.js";
import { OLD_PIECES_TEST_LEVEL } from "../../lib/arni/level/levels/oldPiecesTestLevel.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { safariProblems, xmlProblem } from "./svgLint.js";
import { CLASSIC_POWERS } from "../../lib/arni/powerups.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = oldPiecesAssetList();
const PIECES: readonly OldPiece[] = [...TERRAIN_PIECES, ...MINION_PIECES];

/** Where each piece's live (volcano) art lives, for its size. */
const LIVE_KEY = { crumble: "crumble", bounce: "bounce", platform: "platform", spotter: "banana-spotter", bruiser: "banana-bruiser", mush: "banana-mush", miniMush: "banana-minimush", crownie: "crownie" } as const;

describe("old pieces in new worlds: every theme has art for every piece", () => {
  it("covers peaks, lagoon and sky, and the three terrain pieces and five minion looks", () => {
    expect([...OLD_PIECE_THEMES]).toEqual(["peaks", "lagoon", "sky"]);
    expect([...TERRAIN_PIECES]).toEqual(["crumble", "bounce", "platform"]);
    expect([...MINION_PIECES]).toEqual(["spotter", "bruiser", "mush", "miniMush", "crownie"]);
  });

  describe.each([...OLD_PIECE_THEMES])("%s", (theme) => {
    it.each(PIECES)("has art for %s, none of it the live texture", (piece) => {
      const key = oldPieceArt(theme, piece);
      expect(typeof key).toBe("string");
      expect(key).not.toBe(LIVE_KEY[piece]);
      expect(key in ASSETS, key).toBe(false);
    });

    it("gives each piece its own texture", () => {
      const keys = PIECES.map((p) => oldPieceArt(theme, p));
      expect(new Set(keys).size).toBe(keys.length);
    });
  });

  it("peaks keeps the existing Frozen Peaks terrain art (loaded by its own list)", () => {
    expect(oldPieceArt("peaks", "crumble")).toBe(PEAKS_TERRAIN.crumble);
    expect(oldPieceArt("peaks", "bounce")).toBe(PEAKS_TERRAIN.bounce);
    expect(oldPieceArt("peaks", "platform")).toBe(PEAKS_TERRAIN.platform);
    const peaksKeys = peaksTerrainAssetList().map((a) => a.key);
    for (const p of TERRAIN_PIECES) expect(peaksKeys).toContain(oldPieceArt("peaks", p));
  });
});

describe("the asset list", () => {
  it("lists every new texture once with an old-<theme>- key outside the live manifest", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of OLD_PIECE_THEMES) {
      for (const p of PIECES) {
        const key = oldPieceArt(t, p);
        if (t === "peaks" && (TERRAIN_PIECES as readonly string[]).indexOf(p) >= 0) continue; // already in the Peaks terrain list
        expect(keys, `${t} ${p}`).toContain(key);
      }
    }
    for (const k of keys) {
      expect(k.startsWith("old-"), k).toBe(true);
      expect(k in ASSETS, k).toBe(false);
    }
  });

  it("has a Safari-safe SVG on disk at the live original's size for each", () => {
    for (const a of list) {
      const path = join(assetDir, a.file);
      expect(a.file, a.key).toMatch(/^old-pieces\/[a-z0-9-]+\.svg$/);
      expect(existsSync(path), a.file).toBe(true);
      const src = readFileSync(path, "utf8");
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      const live = PIECES.filter((p) => OLD_PIECE_THEMES.some((t) => oldPieceArt(t, p) === a.key))[0];
      const { width, height } = ASSETS[LIVE_KEY[live]];
      expect([a.width, a.height], a.key).toEqual([width, height]);
      // The file is drawn at its own natural size; the loader rasterizes at the listed size (the mini Mush is the Mush scaled down).
      expect(root, a.file).toMatch(/viewBox="0 0 \d+ \d+"/);
      expect(xmlProblem(src), a.file).toBeNull();
      expect(safariProblems(src), a.file).toEqual([]);
    }
  });
});

describe("the tileset and the minions pick by theme", () => {
  it("themed() gives crumble blocks, bounce pads and moving platforms the theme's art", () => {
    for (const t of OLD_PIECE_THEMES) {
      expect(themed("crumble", t), t).toBe(oldPieceArt(t, "crumble"));
      expect(themed("bounce", t), t).toBe(oldPieceArt(t, "bounce"));
      expect(themed("platform", t), t).toBe(oldPieceArt(t, "platform"));
      // The tile kinds the level reader makes resolve to them too.
      expect(themed(tileTextureKey("crumble", "single"), t)).toBe(oldPieceArt(t, "crumble"));
      expect(themed(tileTextureKey("bounce", "single"), t)).toBe(oldPieceArt(t, "bounce"));
    }
  });

  it("minionSkin() gives the Spotter, Bruiser, Mush, mini Mush and Crownie their look in each theme", () => {
    for (const t of OLD_PIECE_THEMES) {
      for (const kind of ["spotter", "bruiser", "mush", "miniMush", "crownie"] as const) expect(minionSkin(kind, t), `${t} ${kind}`).toBe(oldPieceArt(t, kind));
    }
  });

  it("other minions have no theme skin", () => {
    for (const kind of ["bunchling", "peelback", "frostling", "snowpeel", "peelShark", "bananacopter"] as const) expect(minionSkin(kind, "peaks")).toBeNull();
  });

  it("the live look is untouched in every other theme", () => {
    for (const t of ["volcano", "factory", "keep", "ship", "airship"] as const satisfies readonly Theme[]) {
      expect(minionSkin("spotter", t), t).toBeNull();
      expect(minionSkin("crownie", t), t).toBeNull();
    }
    for (const t of ["volcano"] as const) {
      expect(themed("crumble", t)).toBe("crumble");
      expect(themed("bounce", t)).toBe("bounce");
      expect(themed("platform", t)).toBe("platform");
    }
    expect(themed("crumble", "factory")).toBe("f-grate");
    expect(themed("bounce", "factory")).toBe("f-spring");
    expect(themed("platform", "factory")).toBe("f-platform");
    expect(spawnTextureKey("spotter")).toBe("banana-spotter");
    expect(spawnTextureKey("crownie")).toBe("crownie");
  });

  it("flag off: the live manifest has none of it", () => {
    for (const k of Object.keys(ASSETS)) expect(k.startsWith("old-"), k).toBe(false);
    expect([...CLASSIC_POWERS]).toEqual(["fire", "pound", "sword"]);
  });
});

describe("goat mode still turns them into goats", () => {
  const GOAT_OF = { spotter: "banana-spotter", bruiser: "banana-bruiser", mush: "banana-mush", miniMush: "banana-minimush", crownie: "crownie" } as const;
  it.each([...MINION_PIECES])("%s skins in every theme are goats", (piece) => {
    const goat = goatified(GOAT_OF[piece], true);
    expect(goat).not.toBe(GOAT_OF[piece]);
    for (const t of OLD_PIECE_THEMES) expect(goatified(oldPieceArt(t, piece), true), `${t} ${piece}`).toBe(goat);
  });

  it("the terrain pieces have no goat: goat mode leaves tiles as they are", () => {
    for (const t of OLD_PIECE_THEMES) for (const p of TERRAIN_PIECES) expect(goatified(oldPieceArt(t, p), true)).toBe(oldPieceArt(t, p));
  });

  it("off, nothing is a goat", () => {
    for (const t of OLD_PIECE_THEMES) for (const p of PIECES) expect(goatified(oldPieceArt(t, p), false)).toBe(oldPieceArt(t, p));
  });
});

describe("the old pieces sandboxes", () => {
  const level = parseLevel(OLD_PIECES_TEST_LEVEL);

  it("has one preview-only sandbox per theme", () => {
    for (const s of ["oldPeaks", "oldLagoon", "oldSky"] as const) {
      expect(DEV_SANDBOXES).toContain(s);
      expect(PREVIEW_SANDBOXES).toContain(s);
    }
  });

  it("shows every piece: crumble, bounce, both moving platforms, and each minion", () => {
    const kinds = new Set(level.tiles.flat());
    expect(kinds.has("crumble")).toBe(true);
    expect(kinds.has("bounce")).toBe(true);
    const spawns = new Set(level.spawns.map((s) => s.kind));
    for (const k of ["platformH", "platformV", "spotter", "bruiser", "mush", "crownie", "nest"] as const) expect(spawns.has(k), k).toBe(true);
  });

  it("is reachable with no power", () => {
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });
});
