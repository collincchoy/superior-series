import { roccoAssetList } from "../../lib/arni/ending.js";
import { describe, it, expect } from "vitest";
import { ASSETS, goatified, goatSkinned } from "../../lib/arni/assets.js";
import { BABY_AREAS } from "../../lib/arni/babies.js";
import { babyArniAssetList } from "../../lib/arni/babyArni.js";
import { megaArniAssetList } from "../../lib/arni/megaArni.js";
import { babyAssetList } from "../../lib/arni/babyAssets.js";
import { ARNI_COLORS, colorFile, cosmeticAssetList } from "../../lib/arni/cosmetics.js";
import { GOAT_ART, GOAT_SKINS, goatAssetList, goatLook, needsReskin, plainArniAssetList, plainArniKey } from "../../lib/arni/goatArt.js";
import { devAction, withoutDevAction } from "../../lib/arni/hub.js";
import { lagoonAssetList } from "../../lib/arni/lagoonArt.js";
import { skyMinionAssetList } from "../../lib/arni/skyMinionArt.js";
import { oldPiecesAssetList } from "../../lib/arni/oldPiecesArt.js";
import { plantainAssetList } from "../../lib/arni/plantainArt.js";
import { skyRexAssetList } from "../../lib/arni/skyRexArt.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { peaksExtraAssetList } from "../../lib/arni/peaksExtraArt.js";
import { emptySave, setGoatMode } from "../../lib/arni/save.js";
import { bleatFor, BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";
import { SFX, SFX_IDS } from "../../lib/arni/audio/sfx.js";
import { renderSfx } from "../../lib/arni/audio/synth.js";

describe("goatified", () => {
  it("is the goat when goat mode is on and the key has one", () => {
    expect(goatified("arni-idle", true)).toBe(GOAT_ART.arniIdle);
    expect(goatified("rex", true)).toBe(GOAT_ART.rex);
    expect(goatified("banana-minimush", true)).toBe(GOAT_ART.miniMush);
    expect(goatified("peaks-banana-split", true)).toBe(GOAT_ART.bananaSplit);
  });

  it("leaves everything alone with goat mode off", () => {
    for (const key of Object.keys(GOAT_SKINS)) expect(goatified(key, false)).toBe(key);
  });

  it("leaves keys without a goat alone (tiles, coins, hats, trails)", () => {
    for (const key of ["ground-top", "coin", "hat-crown", "trail-sparkles", "bg-sky"]) expect(goatified(key, true)).toBe(key);
  });

  it("turns every Arni colour into the one goat Arni", () => {
    const colours = cosmeticAssetList().filter((a) => /^arni-.+-(idle|crouch)$/.test(a.key));
    expect(colours.length).toBeGreaterThan(0);
    for (const a of colours) expect(goatified(a.key, true)).toBe(a.key.endsWith("-idle") ? GOAT_ART.arniIdle : GOAT_ART.arniCrouch);
  });
});

describe("goatSkinned (what the loader loads under each key)", () => {
  const live = Object.keys(ASSETS).map((key) => {
    const a = ASSETS[key as keyof typeof ASSETS];
    return { key, file: a.file, width: a.width, height: a.height };
  });
  const preview = [...cosmeticAssetList(), ...babyAssetList(BABY_AREAS), ...babyArniAssetList(), ...megaArniAssetList(), ...peaksAssetList(), ...peaksExtraAssetList(), ...lagoonAssetList(), ...skyMinionAssetList(), ...oldPiecesAssetList(), ...plantainAssetList(), ...skyRexAssetList(), ...roccoAssetList()];

  it("is the asset itself with goat mode off", () => {
    for (const a of live.concat(preview)) expect(goatSkinned(a, false)).toEqual(a);
  });

  it("keeps the key and size but loads the goat's file with goat mode on", () => {
    const files = new Map(goatAssetList().map((g) => [g.key, g.file]));
    let swapped = 0;
    for (const a of live.concat(preview)) {
      const s = goatSkinned(a, true);
      expect(s.key).toBe(a.key);
      expect({ width: s.width, height: s.height }, a.key).toEqual({ width: a.width, height: a.height });
      const goat = GOAT_SKINS[a.key];
      if (goat) {
        expect(s.file, a.key).toBe(files.get(goat));
        swapped++;
      } else expect(s.file).toBe(a.file);
    }
    // Arni (2 poses), 7 minions, Rex (3), Banana Split (3), the colours and the babies.
    expect(swapped).toBeGreaterThan(20);
  });

  it("covers every goat skin in some load list (no goat goes unused)", () => {
    const keys = new Set(live.concat(preview).map((a) => a.key));
    for (const key of Object.keys(GOAT_SKINS)) expect(keys.has(key), key).toBe(true);
  });
});

describe("goatLook (Goat Arni's outfit)", () => {
  it("keeps the hat and drops the colour and the trail", () => {
    expect(goatLook({ color: "blue", hat: "crown", trail: "sparkles" })).toEqual({ color: null, hat: "crown", trail: null });
    expect(goatLook({ color: null, hat: null, trail: null })).toEqual({ color: null, hat: null, trail: null });
  });
});

describe("setGoatMode", () => {
  it("switches goat mode on and off without touching anything else", () => {
    const s = emptySave("w1-1");
    const on = setGoatMode(s, true);
    expect(on.goatModeOn).toBe(true);
    expect(s.goatModeOn).toBe(false);
    expect({ ...on, goatModeOn: false }).toEqual(s);
    expect(setGoatMode(on, false).goatModeOn).toBe(false);
  });
});

describe("dev shortcuts ?dev=goat / ?dev=nogoat", () => {
  it("are recognised", () => {
    expect(devAction("?preview=on&dev=goat")).toBe("goat");
    expect(devAction("?dev=nogoat&level=1")).toBe("nogoat");
    expect(devAction("?dev=goats")).toBeNull();
    expect(devAction("?preview=on&dev=beat10")).toBe("beat10");
  });

  it("are dropped from the URL after use", () => {
    expect(withoutDevAction("?preview=on&dev=goat&level=1")).toBe("?preview=on&level=1");
    expect(withoutDevAction("?dev=nogoat")).toBe("");
  });
});

describe("bleats (goat mode sound effects)", () => {
  const SR = 22050;
  const pitch = (id: (typeof SFX_IDS)[number]) => bleatFor(id).freq;

  it("every sound effect has a bleat that renders, about as long as the sound it replaces", () => {
    for (const id of SFX_IDS) {
      const b = bleatFor(id);
      expect(b.wave, id).not.toBe("noise");
      expect(b.vibrato, id).toBeDefined();
      const samples = renderSfx(b, SR);
      expect(samples.length, id).toBeGreaterThan(0);
      expect(samples.some((v) => Math.abs(v) > 0.01), id).toBe(true);
      expect(b.ms, id).toBeLessThanOrEqual(Math.max(SFX[id].ms, 200) * 1.5);
    }
  });

  it("names a voice for every sound effect there is today", () => {
    for (const id of SFX_IDS) expect(BLEAT_VOICE[id], id).toBeDefined();
  });

  it("jump is a short high meh", () => {
    const b = bleatFor("jump");
    expect(b.ms).toBeLessThanOrEqual(180);
    expect(b.freq).toBeGreaterThanOrEqual(700);
  });

  it("hurt is a loud indignant MEHH", () => {
    const hurt = bleatFor("hurt");
    expect(hurt.volume ?? 0.5).toBeGreaterThanOrEqual(bleatFor("jump").volume ?? 0.5);
    expect(hurt.ms).toBeGreaterThanOrEqual(250);
  });

  it("boss sounds are a deep bellow, well below Arni's bleats", () => {
    for (const id of ["rexTaunt", "rexCharge", "rexSlam", "rexHit", "rexDefeat"] as const) {
      expect(pitch(id), id).toBeLessThan(200);
      expect(pitch(id), id).toBeLessThan(pitch("jump") / 3);
    }
  });

  it("happy sounds are a rising run of bleats", () => {
    for (const id of ["egg", "powerUp", "victory", "coin"] as const) {
      const arp = bleatFor(id).arp ?? [];
      expect(arp.length, id).toBeGreaterThan(1);
      expect(arp[arp.length - 1], id).toBeGreaterThan(arp[0]);
    }
  });

  it("is deterministic (the SoundBank caches it)", () => {
    expect(bleatFor("coin")).toEqual(bleatFor("coin"));
  });
});

describe("needsReskin (the running skin must match the save)", () => {
  it("reskins when goat mode in the save differs from what's loaded, preview only", () => {
    expect(needsReskin(true, { goatModeOn: false }, true)).toBe(true);
    expect(needsReskin(false, { goatModeOn: true }, true)).toBe(true);
    expect(needsReskin(true, { goatModeOn: true }, true)).toBe(false);
    expect(needsReskin(false, { goatModeOn: false }, true)).toBe(false);
  });

  it("a reset preview save is out of goat mode", () => {
    expect(needsReskin(true, emptySave("w1-1"), true)).toBe(true);
  });

  it("never with the preview off (the live game has no goat mode)", () => {
    expect(needsReskin(false, { goatModeOn: true }, false)).toBe(false);
  });
});

describe("plain Arni colours (the shop's colour cards in goat mode)", () => {
  it("loads each colour's own dino art under a key goat mode doesn't touch", () => {
    const list = plainArniAssetList();
    expect(list.length).toBe(ARNI_COLORS.length);
    for (const c of ARNI_COLORS) {
      const a = list.filter((x) => x.key === plainArniKey(c.id))[0];
      expect(a, c.id).toBeDefined();
      expect(a.file).toBe(colorFile(c.id, "idle"));
      expect({ width: a.width, height: a.height }).toEqual({ width: 96, height: 96 });
      expect(GOAT_SKINS[a.key]).toBeUndefined();
      expect(goatSkinned(a, true)).toEqual(a);
    }
  });
});
