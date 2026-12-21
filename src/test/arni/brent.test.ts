import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BRENT_ART, BRENT_HUB_PROMPT, BRENT_NAME, MEET_BRENT, brentAssetList, brentWhere, meetBrent } from "../../lib/arni/brent.js";
import { findEncore } from "../../lib/arni/hub.js";
import { emptySave, loadSave } from "../../lib/arni/save.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";
import { SPAWN_CHARS, SPAWN_KINDS } from "../../lib/arni/level/legend.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { LEVEL_W4_5 } from "../../lib/arni/level/levels/w4-5.js";
import { spawnTextureKey } from "../../lib/arni/assets.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";
import { applyDevAction, devAction, hubDoors, hubStartDoor, withoutDevAction } from "../../lib/arni/hub.js";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel.js";
import { brentCue, brentHubBubble, brentHubSpot, brentHubTalk, brentReach, brentShowsOnShip } from "../../lib/arni/brent.js";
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

const box = (cx: number, bottom: number, w = 40, h = 60) => ({ left: cx - w / 2, right: cx + w / 2, top: bottom - h, bottom });

describe("Brent on the ship", () => {
  it("is the & in a level map, and draws with his idle pose", () => {
    expect(SPAWN_CHARS["&"]).toBe("brent");
    expect(SPAWN_KINDS).toContain("brent");
    expect(spawnTextureKey("brent")).toBe(BRENT_ART.idle);
  });

  it("stands once in w4-5, on a branch of his own off the path", () => {
    const level = parseLevel(LEVEL_W4_5);
    const at = level.spawns.filter((s) => s.kind === "brent");
    expect(at).toEqual([{ kind: "brent", tx: 22, ty: 3 }]);
    for (const tx of [20, 21, 22, 23, 24]) expect(level.tiles[4][tx], `col ${tx}`).toBe("branch");
  });

  it("is there only until he is met, and only in the preview", () => {
    expect(brentShowsOnShip(fresh(), true)).toBe(true);
    expect(brentShowsOnShip(fresh(), false)).toBe(false);
    expect(brentShowsOnShip(meetBrent(fresh()), true)).toBe(false);
  });

  it("shows a ! when Arni is near, and WHIP to talk within reach", () => {
    const foot = { x: 1000, y: 300 };
    expect(brentCue(box(1000 - 600, 300), foot)).toBe("far");
    expect(brentCue(box(1000 - 280, 300), foot)).toBe("notice");
    expect(brentCue(box(1000 - 60, 300), foot)).toBe("talk");
    expect(brentCue(box(1000 + 60, 300), foot)).toBe("talk");
    // Well below his branch is not in reach, only noticed
    expect(brentCue(box(1000, 300 + 200), foot)).toBe("notice");
    const r = brentReach(foot);
    expect(r.bottom).toBe(300);
    expect(r.right - r.left).toBeGreaterThan(128);
  });
});

describe("Brent in the hub", () => {
  it("stands on a small branch of his own between the World 4 and World 5 doors, up off Main Street", () => {
    const hub = parseLevel(HUB_LEVEL);
    const doors = hubDoors(hub);
    const w4 = doors.filter((d) => d.world === "4")[0];
    const w5 = doors.filter((d) => d.world === "5")[0];
    const { tx, ty } = brentHubSpot();
    expect(tx).toBeGreaterThan(w4.tx);
    expect(tx).toBeLessThan(w5.tx);
    // Up off the street (the ground under the doors is free), on a one-way branch...
    expect(ty).toBeLessThan(w4.ty);
    expect(hub.tiles[ty + 1][tx]).toBe("branch");
    expect(hub.tiles[ty + 1][tx + 1]).toBe("branch");
    // ...that is his alone: a short branch with open air above it.
    let left = tx;
    while (hub.tiles[ty + 1][left - 1] === "branch") left--;
    let right = tx;
    while (hub.tiles[ty + 1][right + 1] === "branch") right++;
    expect(right - left + 1).toBeLessThanOrEqual(5);
    for (let y = ty - 2; y <= ty; y++) for (let x = left; x <= right; x++) expect(hub.tiles[y][x]).toBeNull();
    // Low enough to jump up to from the street (no higher than the hub's other branches).
    expect(w4.ty - ty).toBeLessThanOrEqual(4);
  });

  it("asks if Arni is ready to rock, then let's go; walking away starts over", () => {
    const met = meetBrent(fresh());
    expect(brentHubBubble("none", met)).toBeNull();
    expect(brentHubBubble("prompt", met)).toBe(BRENT_HUB_PROMPT);
    expect(brentHubBubble("prompt", findEncore(met))).toBe("Back for an encore?");
    expect(brentHubBubble("go", met)).toBe("Let's rock!");
    expect(brentHubTalk("none", true)).toBe("prompt");
    expect(brentHubTalk("prompt", true)).toBe("go");
    expect(brentHubTalk("go", true)).toBe("go");
    expect(brentHubTalk("go", false)).toBe("none");
    expect(brentHubTalk("prompt", false)).toBe("none");
  });

  it("the hub can start beside him", () => {
    expect(hubStartDoor({ hub: { atBrent: true }, last: "4", save: fresh() })).toBeUndefined();
  });
});

describe("dev shortcuts", () => {
  it("?dev=brent finds him and ?dev=nobrent loses him again", () => {
    expect(devAction("?preview=on&dev=brent")).toBe("brent");
    expect(devAction("?dev=nobrent")).toBe("nobrent");
    expect(withoutDevAction("?preview=on&dev=brent")).toBe("?preview=on");
    expect(applyDevAction(fresh(), "brent").brentFound).toBe(true);
    expect(applyDevAction({ ...fresh(), brentFound: true }, "nobrent").brentFound).toBe(false);
  });
});

describe("the fan scream", () => {
  it("is a sound, a bleat in goat mode, and a quiet one", () => {
    expect(SFX["fan-scream"]).toBeDefined();
    expect(BLEAT_VOICE["fan-scream"]).toBeDefined();
    expect(SFX["fan-scream"].ms).toBeGreaterThanOrEqual(600);
    expect(SFX["fan-scream"].ms).toBeLessThanOrEqual(1000);
    expect(SFX["fan-scream"].volume ?? 0.5).toBeLessThanOrEqual(0.2);
  });
});
