import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets";
import { HUB_DOOR_ART, HUB_DOOR_SIZE, hubDoorAssetList, hubDoorKey } from "../../lib/arni/hubDoorArt";
import { WORLDS, isSecretWorld } from "../../lib/arni/level/levels/index";
import { safariProblems, xmlProblem } from "./svgLint";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = hubDoorAssetList();

describe("hub doors in their world's look", () => {
  it("every numbered world has its own door; secret worlds keep theirs", () => {
    for (const w of WORLDS) expect(!!HUB_DOOR_ART[w.id], w.id).toBe(!isSecretWorld(w.id));
  });

  it("falls back to the plain door when a texture isn't loaded", () => {
    expect(hubDoorKey("1", () => true)).toBe("hubdoor-1");
    expect(hubDoorKey("1", () => false)).toBe("hub-door");
    expect(hubDoorKey("3b", () => true)).toBe("hub-door");
  });

  it("lists each key once, namespaced, outside the live manifest", () => {
    expect(new Set(list.map((a) => a.key)).size).toBe(list.length);
    for (const a of list) {
      expect(a.key.startsWith("hubdoor-"), a.key).toBe(true);
      expect(ASSETS[a.key as keyof typeof ASSETS]).toBeUndefined();
      expect(existsSync(join(assetDir, a.file)), a.file).toBe(true);
    }
  });

  it("the five doors all look different from each other and from the plain door", () => {
    const srcs = list.map((a) => readFileSync(join(assetDir, a.file), "utf8"));
    srcs.push(readFileSync(join(assetDir, "hub-door.svg"), "utf8"));
    expect(new Set(srcs).size).toBe(srcs.length);
  });

  describe.each(list)("$file", (a) => {
    const src = existsSync(join(assetDir, a.file)) ? readFileSync(join(assetDir, a.file), "utf8") : "";
    it("is well-formed at the plain door's size, with the sign plate where Doors writes the number", () => {
      expect(xmlProblem(src)).toBeNull();
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      expect(root).toContain(`width="${HUB_DOOR_SIZE.width}"`);
      expect(root).toContain(`height="${HUB_DOOR_SIZE.height}"`);
      expect(root).toContain(`viewBox="0 0 ${HUB_DOOR_SIZE.width} ${HUB_DOOR_SIZE.height}"`);
      expect(src).toContain('<rect x="34" y="48" width="44" height="34"');
    });
    it("avoids features Safari 12 can't draw", () => {
      expect(safariProblems(src)).toEqual([]);
    });
  });
});
