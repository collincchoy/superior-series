import { describe, it, expect } from "vitest";
import { BOSS_SONGS, DECORATIONS, decorAssetList, decorShowcase, heardSongs, hubDecorations, nextSong, showsAllDecor, type DecorId } from "../../lib/arni/decorations.js";
import { GOLD, STONE, bananaSplitStatueSvg, goldenArniSvg, mapColors, plantainStatueSvg, rexStatueSvg, skyRexStatueSvg } from "../../lib/arni/statues.js";
import { BABIES, babiesIn } from "../../lib/arni/babies.js";
import { emptySave, recordWin, type SaveData } from "../../lib/arni/save.js";
import { hatchNext } from "../../lib/arni/nest.js";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { hubDoors, markV1Beaten } from "../../lib/arni/hub.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { ASSETS } from "../../lib/arni/assets.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { existsSync, readFileSync } from "node:fs";
import { safariProblems, xmlProblem } from "./svgLint.js";
import { join } from "node:path";

const win = (s: SaveData, id: string): SaveData => recordWin(s, id, { coins: 0, eggs: [false, false, false], trophies: { goal: true, eggs: false, coins: false, foes: false } }, null);

/** A save where these babies have hatched (eggs faked into level records, any key works for counting). */
function withHatched(s: SaveData, ids: readonly string[]): SaveData {
  const hatched: Record<string, string> = {};
  ids.forEach((id, i) => (hatched[`w1-1#${i}`] = id));
  return { ...s, hatched };
}

const has = (s: SaveData, id: DecorId) => hubDecorations(s).indexOf(id) >= 0;

describe("hub decorations, worked out from the save", () => {
  it("a new save has none", () => {
    expect(hubDecorations(emptySave("w1-1"))).toEqual([]);
  });

  it("Rex's statue after World 1's boss, his empty throne after World 2", () => {
    let s = emptySave("w1-1");
    s = win(s, "w1-4");
    expect(has(s, "rexStatue")).toBe(false);
    s = win(s, "w1-5");
    expect(has(s, "rexStatue")).toBe(true);
    expect(has(s, "rexThrone")).toBe(false);
    s = win(s, "w2-5");
    expect(has(s, "rexThrone")).toBe(true);
  });

  it("a fountain at 25 babies, a jukebox at 50, a treehouse at 75, golden Arni at all 84", () => {
    const s = emptySave("w1-1");
    const n = (k: number) => withHatched(s, BABIES.slice(0, k).map((b) => b.id));
    expect(has(n(24), "fountain")).toBe(false);
    expect(has(n(25), "fountain")).toBe(true);
    expect(has(n(49), "jukebox")).toBe(false);
    expect(has(n(50), "jukebox")).toBe(true);
    expect(has(n(75), "treehouse")).toBe(true);
    expect(has(n(83), "goldenArni")).toBe(false);
    expect(has(n(BABIES.length), "goldenArni")).toBe(true);
  });

  it("a set's reward once every baby of that area has hatched", () => {
    const s = emptySave("w1-1");
    const jungle = babiesIn("jungle").map((b) => b.id);
    expect(has(withHatched(s, jungle.slice(1)), "raptorSwing")).toBe(false);
    expect(has(withHatched(s, jungle), "raptorSwing")).toBe(true);
    expect(has(withHatched(s, jungle), "boltConveyor")).toBe(false);
    expect(has(withHatched(s, babiesIn("factory").map((b) => b.id)), "boltConveyor")).toBe(true);
  });

  it("every accolade in World 1 (goal, clutch, enemies) hatches the whole raptor set", () => {
    const every = { coins: 0, eggs: [true, true, true], trophies: { goal: true, eggs: true, coins: false, foes: true } };
    let s = ["w1-1", "w1-2", "w1-3", "w1-4"].reduce((acc, id) => recordWin(acc, id, every, null), emptySave("w1-1"));
    s = recordWin(s, "w1-5", { ...every, trophies: { ...every.trophies, foes: false } }, null);
    const hatchAll = (save: SaveData) => {
      for (let out = hatchNext(save, 0.3); out; out = hatchNext(save, 0.3)) save = out.save;
      return save;
    };
    s = hatchAll(s);
    expect(has(s, "raptorSwing")).toBe(false); // 14 of 15: Volcano Peak's enemies egg is still out there
    s = hatchAll(recordWin(s, "w1-5", every, null));
    expect(has(s, "raptorSwing")).toBe(true);
  });

  it("every decoration has a unique id, art, and a hint for what unlocks it", () => {
    const ids = DECORATIONS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of DECORATIONS) expect(d.hint.length, d.id).toBeGreaterThan(0);
    for (const a of decorAssetList()) {
      expect(existsSync(join(__dirname, "../../../public/arni/assets", a.file)), a.file).toBe(true);
      expect(ASSETS[a.key as keyof typeof ASSETS], `${a.key} stays out of the live manifest`).toBeUndefined();
    }
    expect(decorAssetList().map((a) => a.key).sort()).toEqual(DECORATIONS.filter((d) => d.asset.indexOf("decor-") === 0).map((d) => d.asset).sort());
  });
});

describe("statues made from sprites", () => {
  const read = (f: string) => readFileSync(join(__dirname, "../../../public/arni/assets", f), "utf8");
  it("are up to date (run: node scripts/arni/build-arni-colors.ts)", () => {
    expect(read("decor/rex-statue.svg")).toBe(rexStatueSvg(read("rex.svg")));
    expect(read("decor/golden-arni.svg")).toBe(goldenArniSvg(read("arni-idle.svg")));
    expect(read("decor/banana-split-statue.svg")).toBe(bananaSplitStatueSvg(read("peaks/banana-split.svg")));
    expect(read("decor/plantain-statue.svg")).toBe(plantainStatueSvg(read("plantain/idle.svg")));
    expect(read("decor/skyrex-statue.svg")).toBe(skyRexStatueSvg(read("skyrex/idle.svg")));
  });

  it("stone has no colour left in it, gold is gold", () => {
    const stone = mapColors("#ff0000 #00ff00 #fff", STONE).split(" ");
    for (const c of stone) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      expect(Math.max(r, g, b) - Math.min(r, g, b), c).toBeLessThan(20);
    }
    const [r, , b] = [1, 3, 5].map((i) => parseInt(GOLD(255, 255, 255).slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(b);
  });
});

describe("where decorations stand in the World Hub", () => {
  const level = parseLevel(HUB_LEVEL);
  const span = (x: number, w: number, ty: number) => ({ left: x - w / 2, right: x + w / 2, ty });
  const TILE = 64;

  it("inside the valley, on solid ground", () => {
    for (const d of DECORATIONS) {
      const tx = Math.floor(d.x / TILE);
      expect(tx, d.id).toBeGreaterThan(1);
      expect(tx, d.id).toBeLessThan(level.width - 2);
      if (d.hang) continue; // the swing hangs from a branch
      const ty = d.groundTy;
      expect(level.tiles[ty][tx], `${d.id} stands in open air`).toBeNull();
      expect(TILE_PROPS[level.tiles[ty + 1][tx] ?? "ground"].standable, `${d.id} needs ground under it`).toBe(true);
    }
  });

  it("never in front of a door, the nest or the shop, nor on top of each other", () => {
    const fixed = [
      ...hubDoors(level).map((d) => span((d.tx + 0.5) * TILE, 112, d.ty)),
      ...level.spawns.filter((s) => s.kind === "babyNest").map((s) => span((s.tx + 0.5) * TILE, 256, s.ty)),
      ...level.spawns.filter((s) => s.kind === "shop").map((s) => span((s.tx + 0.5) * TILE, 224, s.ty)),
    ];
    const boxes = DECORATIONS.filter((d) => !d.hang && !d.floor).map((d) => ({ id: d.id, ...span(d.x, d.width, d.groundTy) }));
    for (const b of boxes) {
      for (const f of fixed) expect(b.ty !== f.ty || b.right <= f.left || b.left >= f.right, `${b.id} overlaps a door, the nest or the shop`).toBe(true);
      for (const o of boxes) if (o !== b) expect(b.ty !== o.ty || b.right <= o.left || b.left >= o.right, `${b.id} overlaps ${o.id}`).toBe(true);
    }
  });
});

describe("Milestone 7 hub: boss statues and the hard mode door", () => {
  it("a statue for Banana Split, Captain Plantain and Sky Rex, each for beating their boss level", () => {
    let s = emptySave("w1-1");
    for (const id of ["bananaSplitStatue", "plantainStatue", "skyRexStatue"] as const) expect(has(s, id), id).toBe(false);
    s = win(s, "w3-5");
    expect(has(s, "bananaSplitStatue")).toBe(true);
    expect(has(s, "plantainStatue")).toBe(false);
    s = win(s, "w4-5");
    expect(has(s, "plantainStatue")).toBe(true);
    expect(has(s, "skyRexStatue")).toBe(false);
    s = win(s, "w5-5");
    expect(has(s, "skyRexStatue")).toBe(true);
  });

  it("the Sky Rex statue is there once the ending has played, even before w5-5 is in the level list", () => {
    expect(has({ ...emptySave("w1-1"), hardUnlocked: true }, "skyRexStatue")).toBe(true);
  });

  it("locked statues get an outline saying who to beat, like the others", () => {
    const fresh = emptySave("w1-1");
    for (const [id, who] of [["bananaSplitStatue", "Banana Split"], ["plantainStatue", "Captain Plantain"], ["skyRexStatue", "Sky Rex"]] as const) {
      const show = decorShowcase(fresh, false).filter((d) => d.id === id)[0];
      expect(show.state, id).toBe("outline");
      expect(show.text, id).toContain(who);
    }
  });

  it("the hard mode door shows up only after the ending, with no sign before (a surprise), and says 'coming soon'", () => {
    const fresh = emptySave("w1-1");
    expect(has(fresh, "hardDoor")).toBe(false);
    expect(decorShowcase(fresh, false).filter((d) => d.id === "hardDoor")[0].state).toBe("hidden");
    const done = { ...fresh, hardUnlocked: true };
    expect(has(done, "hardDoor")).toBe(true);
    const show = decorShowcase(done, false).filter((d) => d.id === "hardDoor")[0];
    expect(show.state).toBe("unlocked");
    expect(show.text.toLowerCase()).toContain("coming soon");
  });

  it("the new art is well-formed and old-Safari safe", () => {
    for (const f of ["banana-split-statue", "plantain-statue", "skyrex-statue", "hard-door"]) {
      const svg = readFileSync(join(__dirname, "../../../public/arni/assets/decor", `${f}.svg`), "utf8");
      expect(xmlProblem(svg), f).toBeNull();
      expect(safariProblems(svg), f).toEqual([]);
    }
  });

  it("the new art exists and stays out of the live manifest", () => {
    for (const key of ["decor-banana-split-statue", "decor-plantain-statue", "decor-skyrex-statue", "decor-hard-door"]) {
      expect(decorAssetList().map((a) => a.key)).toContain(key);
    }
  });
});

describe("the jukebox", () => {
  it("plays the songs you've heard: a world's tune once you've beaten one of its levels, the boss tune with them", () => {
    let s = emptySave("w1-1");
    expect(heardSongs(s)).toEqual([]);
    s = win(s, "w1-1");
    expect(heardSongs(s)).toEqual(["volcano", "boss"]);
    s = win(s, "w2-1");
    expect(heardSongs(s)).toEqual(["volcano", "factory", "boss"]);
  });

  it("World 3 adds the Peaks tune, and Banana Split's once you've beaten it", () => {
    let s = win(emptySave("w1-1"), "w3-1");
    expect(heardSongs(s)).toEqual(["peaks", "boss"]);
    s = win(s, "w3-5");
    expect(heardSongs(s)).toEqual(["peaks", "boss", "bananaSplit"]);
  });

  it("every boss has its own tune (Rex's is the boss tune), heard once its level is beaten", () => {
    expect(BOSS_SONGS.rex).toBe("boss");
    expect(BOSS_SONGS.bananaSplit).toBe("bananaSplit");
    for (const def of LEVELS) {
      if (def.goal !== "boss") continue;
      expect(heardSongs(win(emptySave("w1-1"), def.id)), def.id).toContain(BOSS_SONGS[def.boss!]);
    }
  });

  it("each press plays the next one, round and round", () => {
    const songs = ["volcano", "factory", "boss"] as const;
    expect(nextSong(songs, null)).toBe("volcano");
    expect(nextSong(songs, "volcano")).toBe("factory");
    expect(nextSong(songs, "boss")).toBe("volcano");
    expect(nextSong([], null)).toBeNull();
  });
});

describe("dev preview ?dev=decor", () => {
  it("shows every decoration (and every song in the jukebox) without touching the save", () => {
    const none = { getItem: () => null };
    expect(showsAllDecor("?preview=on&dev=decor", none)).toBe(true);
    expect(showsAllDecor("?dev=decor&preview=on", none)).toBe(true);
    expect(showsAllDecor("?preview=on", none)).toBe(false);
    expect(showsAllDecor("?dev=decorations", none)).toBe(false);
  });
});

describe("what each decoration spot shows (so players can tell they're achievements)", () => {
  const fresh = emptySave("w1-1");

  it("a locked one is a 'Someday…' sign saying what unlocks it", () => {
    const fountain = decorShowcase(fresh, false).filter((d) => d.id === "fountain")[0];
    expect(fountain.state).toBe("outline");
    expect(fountain.text).toBe("Someday…\nRescue 25 babies");
  });

  it("an unlocked one names the achievement that earned it", () => {
    const rex = decorShowcase(markV1Beaten(fresh), false).filter((d) => d.id === "rexStatue")[0];
    expect(rex.state).toBe("unlocked");
    expect(rex.text).toBe("★ Beat Rex at Volcano Peak");
  });

  it("keeps a secret: no sign for the goat statue until Goat Keep is found", () => {
    expect(decorShowcase(fresh, false).filter((d) => d.id === "goatStatue")[0].state).toBe("hidden");
    expect(decorShowcase({ ...fresh, goatKeepFound: true }, false).filter((d) => d.id === "goatStatue")[0].state).toBe("unlocked");
  });

  it("covers every decoration, all unlocked when the dev switch shows them all", () => {
    expect(decorShowcase(fresh, true).map((d) => d.id)).toEqual(DECORATIONS.map((d) => d.id));
    expect(decorShowcase(fresh, true).every((d) => d.state === "unlocked")).toBe(true);
  });
});
