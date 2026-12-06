import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  AREA_EGG_COUNT,
  AREA_SPECIES,
  BABIES,
  BABY_AREAS,
  GOLDEN_BABY,
  ROCCO_BEAM,
  SPECIES_PERK,
  babiesIn,
  babyById,
  pickHatch,
  type Baby,
} from "../../lib/arni/babies.js";

const babyDir = resolve(__dirname, "../../../public/arni/assets/babies");
const everyone: Baby[] = [...BABIES, GOLDEN_BABY];

describe("baby roster", () => {
  it("has 84 babies with unique ids and names", () => {
    expect(BABIES).toHaveLength(84);
    expect(new Set(everyone.map((b) => b.id)).size).toBe(everyone.length);
    expect(new Set(everyone.map((b) => b.name.toLowerCase())).size).toBe(everyone.length);
  });

  it("ids are lowercase kebab-case (they become file names and save keys)", () => {
    for (const b of everyone) expect(b.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it("has the planned count per area: 15 per world, 9 in Goat Keep", () => {
    expect(AREA_EGG_COUNT).toEqual({ jungle: 15, factory: 15, peaks: 15, lagoon: 15, sky: 15, goat: 9 });
    for (const a of BABY_AREAS) expect(babiesIn(a), a).toHaveLength(AREA_EGG_COUNT[a]);
  });

  it("every baby is its area's species", () => {
    for (const b of BABIES) {
      expect(b.area, b.id).not.toBe("finale");
      if (b.area !== "finale") expect(b.species, b.id).toBe(AREA_SPECIES[b.area]);
    }
  });

  it("each area has exactly one super-rare and a few rares; the golden baby is the only legendary", () => {
    for (const a of BABY_AREAS) {
      const pool = babiesIn(a);
      expect(pool.filter((b) => b.rarity === "super"), a).toHaveLength(1);
      expect(pool.filter((b) => b.rarity === "rare").length, a).toBe(a === "goat" ? 2 : 4);
      expect(pool.filter((b) => b.rarity === "legendary"), a).toHaveLength(0);
    }
    expect(GOLDEN_BABY.rarity).toBe("legendary");
  });

  it("the Golden Egg hatches Rocco, the plush blue T. rex", () => {
    expect(GOLDEN_BABY.name).toBe("Rocco");
    expect(GOLDEN_BABY.area).toBe("finale");
    // Kids can beat Rex with eggs still out there, so he isn't "the last egg home".
    expect(GOLDEN_BABY.personality).not.toMatch(/last egg/i);
    expect(GOLDEN_BABY.art.eyes).toBe("bead");
    expect(GOLDEN_BABY.art.mouth).toBe("teeth");
    expect(GOLDEN_BABY.art.wear).toContain("sparkles");
  });

  it("Rocco's buddy perk is the roar beam: three lights, a roar, then the beam", () => {
    expect(SPECIES_PERK.golden).toMatch(/roar/i);
    expect(SPECIES_PERK.golden).toMatch(/beam/i);
    expect(ROCCO_BEAM.lights).toHaveLength(3);
    // Decided: no limit on how often the beam can be used.
    expect(ROCCO_BEAM).not.toHaveProperty("usesPerLevel");
    // Decided: Rocco follows behind Arni, so the beam passes through Arni and never hurts Arni.
    expect(ROCCO_BEAM.hurtsArni).toBe(false);
    expect(SPECIES_PERK.golden).not.toMatch(/once per level/i);
    // Short enough that a kid mid-jump doesn't wait around.
    const total = ROCCO_BEAM.lights.length * ROCCO_BEAM.lightBeatMs + ROCCO_BEAM.flashMs + ROCCO_BEAM.roarMs + ROCCO_BEAM.beamMs;
    expect(total).toBeLessThanOrEqual(3000);
  });

  it("every baby has a look, personality and quirk", () => {
    for (const b of everyone) {
      expect(b.look.length, b.id).toBeGreaterThan(10);
      expect(b.personality.length, b.id).toBeGreaterThan(5);
      expect(b.quirk.length, b.id).toBeGreaterThan(10);
    }
  });

  it("no two babies share the same look (palette + pattern + face + wear)", () => {
    const key = (b: Baby) =>
      [b.species, b.art.body, b.art.pattern, b.art.eyes, b.art.mouth, (b.art.wear ?? []).join("+"), b.art.feature].join("|");
    expect(new Set(BABIES.map(key)).size).toBe(BABIES.length);
    expect(new Set(BABIES.map((b) => `${b.species}|${b.art.body}`)).size).toBe(BABIES.length);
  });

  it("babyById finds roster babies and the golden baby", () => {
    expect(babyById("pip")?.name).toBe("Pip");
    expect(babyById("rocco")).toBe(GOLDEN_BABY);
    expect(babyById("glimmer")).toBeUndefined();
    expect(babyById("bella")?.name).toBe("Bella");
    expect(babyById("peep")).toBeUndefined();
    expect(babyById("nope")).toBeUndefined();
  });
});

describe("baby art", () => {
  it("every baby, species base, silhouette and egg shell has an SVG", () => {
    const species = Object.values(AREA_SPECIES);
    const files = [
      ...everyone.map((b) => `${b.id}.svg`),
      ...species.map((s) => `silhouette-${s}.svg`),
      ...species.map((s) => `base-${s}.svg`),
      ...BABY_AREAS.flatMap((a) =>
        ["", "-rare", "-super"].flatMap((v) => [`egg-${a}${v}.svg`, `egg-${a}${v}-top.svg`, `egg-${a}${v}-bottom.svg`]),
      ),
      "egg-golden.svg",
      "egg-golden-top.svg",
      "egg-golden-bottom.svg",
      "egg-crack-1.svg",
      "egg-crack-2.svg",
      ...ROCCO_BEAM.lights.map((_, i) => `rocco-lights-${i + 1}.svg`),
      "rocco-roar.svg",
      "rocco-beam.svg",
    ];
    for (const f of files) expect(existsSync(resolve(babyDir, f)), f).toBe(true);
  });

  it("every SVG in the babies folder is well-formed (no repeated attributes, tags balanced)", () => {
    for (const f of readdirSync(babyDir).filter((x) => x.endsWith(".svg"))) {
      const svg = readFileSync(resolve(babyDir, f), "utf8").replace(/<!--[\s\S]*?-->/g, "");
      for (const tag of svg.match(/<[a-zA-Z][^>]*>/g) ?? []) {
        const names = [...tag.matchAll(/\s([a-zA-Z:-]+)="/g)].map((m) => m[1]);
        expect(new Set(names).size, `${f}: ${tag.slice(0, 80)}`).toBe(names.length);
      }
      const opens = (svg.match(/<(g|svg|defs|clipPath|linearGradient)[\s>]/g) ?? []).length;
      const closes = (svg.match(/<\/(g|svg|defs|clipPath|linearGradient)>/g) ?? []).length;
      expect(closes, f).toBe(opens);
    }
  });

  it("baby sprites are small 64×64 SVGs without features old Safari chokes on", () => {
    const frames = [...ROCCO_BEAM.lights.map((_, i) => `rocco-lights-${i + 1}`), "rocco-roar"];
    for (const id of [...everyone.map((b) => b.id), ...frames]) {
      const svg = readFileSync(resolve(babyDir, `${id}.svg`), "utf8");
      expect(svg, id).toMatch(/width="64" height="64" viewBox="0 0 64 64"/);
      expect(svg, id).not.toMatch(/<filter|var\(--|<style|mix-blend|<foreignObject/);
      expect(svg.length, id).toBeLessThan(8000);
    }
  });

  it("Rocco's beam is a small, old-Safari-safe strip that tiles sideways", () => {
    const svg = readFileSync(resolve(babyDir, "rocco-beam.svg"), "utf8");
    expect(svg).toMatch(/width="32" height="24" viewBox="0 0 32 24"/);
    expect(svg).not.toMatch(/<filter|var\(--|<style|mix-blend|<foreignObject|<mask/);
    expect(svg.length).toBeLessThan(3000);
  });
});

describe("Baby Lab", () => {
  const lab = resolve(__dirname, "../../../public/arni/baby-lab.html");

  it("ships with the site, next to the art it shows", () => {
    expect(existsSync(lab)).toBe(true);
  });

  it("only points at files that exist, relative to public/arni/", () => {
    const html = readFileSync(lab, "utf8");
    expect(html).not.toMatch(/\.\.\/public\//);
    const refs = [...html.matchAll(/(?:src="|url\()(assets\/[^")]+\.svg)/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(existsSync(resolve(lab, "..", r)), r).toBe(true);
  });
});

describe("pickHatch", () => {
  it("draws from the area's babies that haven't hatched yet", () => {
    expect(pickHatch("jungle", [], 0)?.area).toBe("jungle");
    const goats = babiesIn("goat");
    const hatched = goats.slice(0, 8).map((x) => x.id);
    expect(pickHatch("goat", hatched, 0.5)?.id).toBe(goats[8].id);
  });

  it("never repeats, and hatching every egg completes the set", () => {
    for (const a of BABY_AREAS) {
      const hatched: string[] = [];
      for (let i = 0; i < AREA_EGG_COUNT[a]; i++) {
        const b = pickHatch(a, hatched, (i * 0.37) % 1);
        expect(b, `${a} #${i}`).toBeDefined();
        expect(hatched).not.toContain(b!.id);
        hatched.push(b!.id);
      }
      expect(pickHatch(a, hatched, 0.5)).toBeUndefined();
      expect(new Set(hatched)).toEqual(new Set(babiesIn(a).map((b) => b.id)));
    }
  });

  it("weights by rarity: in a fresh world the super-rare gets 1 share in 73", () => {
    // 10 commons × 6 + 4 rares × 3 + 1 super × 1 = 73
    const superRare = babiesIn("sky").find((b) => b.rarity === "super")!;
    let hits = 0;
    for (let i = 0; i < 730; i++) if (pickHatch("sky", [], (i + 0.5) / 730)?.id === superRare.id) hits++;
    expect(hits).toBe(10);
  });

  it("clamps out-of-range rand", () => {
    expect(pickHatch("sky", [], 1)).toBeDefined();
    expect(pickHatch("sky", [], -1)).toBeDefined();
  });
});
