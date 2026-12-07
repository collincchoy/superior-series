import { describe, it, expect } from "vitest";
import { BOSSES, REX, instantiate, type BossSense } from "../../lib/arni/bossDef.js";
import { bossConfig, initialBoss, stepBoss } from "../../lib/arni/boss.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";

const rex = REX;
const sense: BossSense = { arniDx: -200, arniDy: 0, wallAhead: false, grounded: true };

/** Step until `pred` holds (or give up). */
function runUntil<S>(s: S, step: (s: S) => S, pred: (s: S) => boolean, max = 2000): S {
  for (let i = 0; i < max && !pred(s); i++) s = step(s);
  return s;
}

describe("boss definitions", () => {
  it("every boss level names a known boss", () => {
    for (const l of LEVELS) if (l.goal === "boss") expect(BOSSES[l.boss!]).toBeDefined();
  });

  it("only the final factory level puts Rex on his throne (and the Goat King sits on his own)", () => {
    expect(LEVELS.filter((l) => l.bossOnThrone && l.boss === "rex").map((l) => l.id)).toEqual(["w2-5"]);
    expect(LEVELS.filter((l) => l.bossOnThrone).map((l) => l.id)).toEqual(["w2-5", "w3b-4"]);
  });
});

describe("Rex as a BossDef", () => {
  it("scales hits with difficulty, like bossConfig", () => {
    for (const d of [1, 2, 3, 10]) {
      expect(rex.maxHits(rex.initial(d, {}))).toBe(bossConfig(d).hits);
    }
  });

  it("steps exactly like the Rex state machine", () => {
    let a = rex.initial(5, {});
    let b = initialBoss(bossConfig(5));
    for (let i = 0; i < 400; i++) {
      const sa = rex.step(a, sense, 16);
      const sb = stepBoss(b, sense, 16);
      a = sa.state;
      b = sb.state;
      expect(sa.vx).toBe(sb.vx);
      expect(sa.jump).toBe(sb.jump);
      expect(sa.events).toEqual(sb.events);
    }
    expect(a).toEqual(b);
  });

  it("turns peel throws into lob actions and summons into bunchling summons", () => {
    let s = rex.initial(10, {});
    const actions: string[] = [];
    // Play the fight, hitting Rex whenever he's open, until phase 3's summon happens.
    for (let i = 0; i < 6000 && !actions.includes("summon"); i++) {
      const out = rex.step(s, sense, 16);
      s = out.state;
      for (const act of out.actions) {
        actions.push(act.kind);
        if (act.kind === "summon") expect(act.enemy).toBe("bunchling");
        if (act.kind === "lob") expect(typeof act.dx).toBe("number");
      }
      if (rex.vulnerable(s)) s = rex.hit(s).state;
    }
    expect(actions).toContain("lob");
    expect(actions).toContain("summon");
  });

  it("can only be hurt while dizzy", () => {
    const s = rex.initial(3, {});
    expect(rex.vulnerable(s)).toBe(false);
    expect(rex.hit(s).result).toBe("immune");
    const dizzy = runUntil(s, (x) => rex.step(x, sense, 16).state, (x) => rex.vulnerable(x));
    expect(rex.hit(dizzy).result).toBe("hit");
  });

  it("is harmless while dizzy, hurt, taunting or on the throne", () => {
    expect(rex.harmless(rex.initial(3, {}))).toBe(true); // intro taunt
    expect(rex.harmless(rex.initial(3, { throne: true }))).toBe(true);
    const fighting = runUntil(rex.initial(3, {}), (x) => rex.step(x, sense, 16).state, (x) => x.mode === "barrage");
    expect(rex.harmless(fighting)).toBe(false);
  });

  it("waits on the throne for its guards, then joins the fight", () => {
    const s = rex.initial(10, { throne: true });
    expect(rex.waitingForGuards(s)).toBe(true);
    const freed = rex.guardsBeaten(s);
    expect(rex.waitingForGuards(freed)).toBe(false);
  });

  it("names a texture for each look", () => {
    const s = rex.initial(3, {});
    expect(rex.texture(s)).toBe("rex");
    const dizzy = runUntil(s, (x) => rex.step(x, sense, 16).state, (x) => rex.vulnerable(x));
    expect(rex.texture(dizzy)).toBe("rex-dizzy");
    expect(rex.defeatedTexture).toBe("rex-defeated");
  });
});

describe("a boss instance", () => {
  it("carries its own state through steps and hits", () => {
    const boss = instantiate(REX, 3, {});
    let mirror = REX.initial(3, {});
    for (let i = 0; i < 2000 && !boss.vulnerable(); i++) {
      const out = boss.step(sense, 16);
      const ref = REX.step(mirror, sense, 16);
      mirror = ref.state;
      expect(out.vx).toBe(ref.vx);
    }
    expect(boss.vulnerable()).toBe(true);
    expect(boss.hit()).toBe("hit");
    expect(boss.hitsLeft()).toBe(2);
  });

  it("is made by id with the level's difficulty and throne", () => {
    const boss = BOSSES.rex(10, { throne: true });
    expect(boss.maxHits()).toBe(3);
    expect(boss.waitingForGuards()).toBe(true);
    boss.guardsBeaten();
    expect(boss.waitingForGuards()).toBe(false);
  });
});
