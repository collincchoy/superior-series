import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BRENT_ART, BRENT_HUB_PROMPT, BRENT_NAME, MEET_BRENT, brentAssetList, brentWhere, meetBrent } from "../../lib/arni/brent.js";
import { emptySave, loadSave } from "../../lib/arni/save.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

const load = (raw: string | null) => loadSave({ getItem: () => raw, setItem: () => undefined }, LEVEL_IDS);
const fresh = () => emptySave(LEVEL_IDS[0]);
const assetDir = join(__dirname, "../../../public/arni/assets");

describe("Brent", () => {
  it("has one name, in one constant", () => {
    expect(BRENT_NAME).toBe("Brent Smith");
  });

  it("waits on the ship until he's met, then in the hub", () => {
    const s = fresh();
    expect(brentWhere(s)).toBe("ship");
    expect(brentWhere(meetBrent(s))).toBe("hub");
  });

  it("meeting him twice changes nothing more", () => {
    const once = meetBrent(fresh());
    expect(meetBrent(once)).toBe(once);
  });

  it("asks if Arni is ready to rock in the hub", () => {
    expect(BRENT_HUB_PROMPT).toBe("Okay, ready to rock?");
  });

  it("is saved as met, and an old save hasn't met him", () => {
    expect(fresh().brentFound).toBe(false);
    const old: Record<string, unknown> = { ...fresh() };
    delete old.brentFound;
    expect(load(JSON.stringify(old)).brentFound).toBe(false);
    expect(load(JSON.stringify(meetBrent(fresh()))).brentFound).toBe(true);
  });

  describe("the meeting on the ship", () => {
    it("Brent opens and closes it", () => {
      expect(MEET_BRENT[0].speaker).toBe("brent");
      expect(MEET_BRENT[MEET_BRENT.length - 1].speaker).toBe("brent");
    });

    it("fans scream once, as a stage line with its sound", () => {
      const stage = MEET_BRENT.filter((l) => l.speaker === "stage");
      expect(stage).toHaveLength(1);
      expect(stage[0]).toMatchObject({ sfx: "fan-scream" });
    });

    it("Arni never speaks: he answers with a picture", () => {
      const arni = MEET_BRENT.filter((l) => l.speaker === "arni");
      expect(arni).toHaveLength(1);
      expect(arni[0]).toEqual({ speaker: "arni", picture: "way-home" });
    });

    it("calls Arni Shinedown Nation, and sends him to the World Hub", () => {
      const last = MEET_BRENT[MEET_BRENT.length - 1];
      expect(last.speaker === "brent" && last.text).toContain("Shinedown Nation");
      expect(last.speaker === "brent" && last.text).toContain("World Hub");
    });

    it("keeps every line short enough for one dialogue box", () => {
      for (const l of MEET_BRENT) if (l.speaker !== "arni") expect(l.text.length).toBeLessThanOrEqual(140);
    });
  });

  describe("art", () => {
    const list = brentAssetList();

    it("has an idle and a singing pose on one 128x160 canvas", () => {
      expect(list.map((a) => a.key)).toEqual([BRENT_ART.idle, BRENT_ART.sing]);
      for (const a of list) expect([a.width, a.height]).toEqual([128, 160]);
    });

    it("every file exists, parses, and is Safari-12 safe", () => {
      for (const a of list) {
        const path = join(assetDir, a.file);
        expect(existsSync(path), a.file).toBe(true);
        const svg = readFileSync(path, "utf8");
        expect(xmlProblem(svg), a.file).toBeNull();
        expect(safariProblems(svg), a.file).toEqual([]);
      }
    });
  });
});
