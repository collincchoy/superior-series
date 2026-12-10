import { describe, it, expect } from "vitest";
import type { BossId } from "../../lib/arni/bossDef.js";
import { BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { CHEER_LINES, REACT, REACTION_KINDS, reactAdvance, reactionLine, reactionsFor, reactReset, reactStart, noteArniHurt, noteBossEvent, noteBossHit, noteCannonSpent, noteLine, tryCheer, type ReactState } from "../../lib/arni/bossReactions.js";
import { BOSS_VOICES } from "../../lib/arni/scenes/systems/bossVoices.js";

const BOSSES: BossId[] = ["rex", "bananaSplit", "plantain", "skyRex", "goatKing"];

/** Run the clock `ms` forward in frames, returning the first reaction that fired (if any). */
function run(s: ReactState, ms: number) {
  let got: ReturnType<typeof reactAdvance> = null;
  for (let t = 0; t < ms; t += 16) {
    const k = reactAdvance(s, 16);
    if (k && !got) got = k;
  }
  return got;
}

describe("reaction taunts are preview only", () => {
  it("the live game has no reaction state at all", () => {
    expect(reactionsFor(false)).toBeNull();
    expect(reactionsFor(true)).not.toBeNull();
  });

  it("the boss voices themselves are untouched: same lines live as before", () => {
    // Pinned from before this change: a voice never says reaction lines on its own.
    const said: string[] = [];
    const api = { say: (t: string) => void said.push(t), play: () => {}, shake: () => {}, dust: () => {}, wobble: () => {} };
    BOSS_VOICES.rex().onHit(2, api);
    BOSS_VOICES.skyRex().onEvents(["phase3"], api);
    expect(said).toEqual(["OUCH! My peel!", "Now I'm REALLY mad!"]);
  });
});

describe("a miss", () => {
  it("a charge that ends at the wall without touching Arni is a miss", () => {
    const s = reactStart();
    noteBossEvent(s, "rex", "charge");
    noteBossEvent(s, "rex", "slam");
    expect(run(s, 1000)).toBe("miss");
  });

  it("a charge that hurts Arni is not a miss", () => {
    const s = reactStart();
    noteBossEvent(s, "rex", "charge");
    noteArniHurt(s);
    noteBossEvent(s, "rex", "slam");
    expect(run(s, 3000)).toBeNull();
  });

  it("each runner has its own start and end: Banana Split's slide, the Goat King's charge, Sky Rex's dash", () => {
    const cases: [BossId, string, string][] = [
      ["bananaSplit", "slide", "crash"],
      ["goatKing", "charge", "crash"],
      ["skyRex", "dash", "crash"],
      ["skyRex", "charge", "slam"],
      ["rex", "charge", "dizzy"],
    ];
    for (const [boss, start, end] of cases) {
      const s = reactStart();
      noteBossEvent(s, boss, start);
      noteBossEvent(s, boss, end);
      expect(run(s, 1000), `${boss} ${start}->${end}`).toBe("miss");
    }
  });

  it("an end with no run before it (Rex's dizzy after a volley) is nothing", () => {
    const s = reactStart();
    noteBossEvent(s, "rex", "dizzy");
    noteBossEvent(s, "goatKing", "crash");
    expect(run(s, 3000)).toBeNull();
  });

  it("a run Arni stops with a hit is not a miss", () => {
    const s = reactStart();
    noteBossEvent(s, "goatKing", "charge");
    noteBossHit(s);
    noteBossEvent(s, "goatKing", "dizzy");
    expect(run(s, 3000)).toBeNull();
  });

  it("a cannonball that is spent without reaching Arni is a miss (the Captain, Sky Rex)", () => {
    const s = reactStart();
    noteCannonSpent(s);
    expect(run(s, 1000)).toBe("miss");
  });

  it("the Captain has no run to end, so only his cannon can miss", () => {
    const s = reactStart();
    noteBossEvent(s, "plantain", "fire");
    noteBossEvent(s, "plantain", "recover");
    expect(run(s, 3000)).toBeNull();
  });
});

describe("two hits in a row", () => {
  it("Arni hits the boss twice with no hurt between: the boss grumbles, after his own hit line", () => {
    const s = reactStart();
    noteBossHit(s);
    noteLine(s, "hit", 1200);
    reactAdvance(s, 400);
    noteBossHit(s);
    noteLine(s, "hit", 1200);
    // Not while the hit line is still up.
    expect(run(s, 1200 + REACT.lineGapMs - 50)).toBeNull();
    expect(run(s, 3000)).toBe("streak");
  });

  it("a hurt in between breaks Arni's streak", () => {
    const s = reactStart();
    noteBossHit(s);
    noteArniHurt(s);
    noteBossHit(s);
    expect(run(s, 4000)).toBeNull();
  });

  it("the boss hurts Arni twice with no hit between: the boss gloats", () => {
    const s = reactStart();
    noteArniHurt(s);
    noteArniHurt(s);
    expect(run(s, 4000)).toBe("smug");
  });

  it("a hit in between breaks the boss's streak", () => {
    const s = reactStart();
    noteArniHurt(s);
    noteBossHit(s);
    noteArniHurt(s);
    expect(run(s, 4000)).toBeNull();
  });

  it("a streak counts once (the third hit starts a fresh count)", () => {
    const s = reactStart();
    noteBossHit(s);
    noteBossHit(s);
    expect(run(s, 4000)).toBe("streak");
    s.lastReactionAt = -1e9;
    noteBossHit(s);
    expect(run(s, 4000)).toBeNull();
  });
});

describe("no spam, no overlap", () => {
  it("a reaction can't fire again for a few seconds", () => {
    const s = reactStart();
    noteCannonSpent(s);
    expect(run(s, 1000)).toBe("miss");
    // Another miss right away is held back, and dropped if the cooldown outlasts its wait.
    noteCannonSpent(s);
    expect(run(s, 2000)).toBeNull();
    expect(run(s, REACT.waitMs)).toBeNull();
    expect(s.pending).toBeNull();
    // Once the cooldown is over a miss is heard again.
    run(s, REACT.cooldownMs);
    noteCannonSpent(s);
    expect(run(s, 1000)).toBe("miss");
  });

  it("the cooldown is at least 4 seconds", () => {
    expect(REACT.cooldownMs).toBeGreaterThanOrEqual(4000);
  });

  it("never while a phase announcement is up: it waits, then goes", () => {
    const s = reactStart();
    reactAdvance(s, 20000);
    noteLine(s, "announce", 1500);
    noteCannonSpent(s);
    expect(run(s, 1500 + REACT.lineGapMs - 100)).toBeNull();
    expect(run(s, 1000)).toBe("miss");
  });

  it("an announcement that comes the same frame still holds it back (announce after queue)", () => {
    const s = reactStart();
    reactAdvance(s, 20000);
    noteCannonSpent(s);
    noteLine(s, "announce", 1500);
    expect(run(s, 500)).toBeNull();
  });

  it("a reaction that has waited too long is dropped, not blurted out late", () => {
    const s = reactStart();
    reactAdvance(s, 20000);
    noteCannonSpent(s);
    for (let t = 0; t < REACT.waitMs + 1500; t += 16) {
      noteLine(s, "announce", 1500); // a chatty boss keeps announcing
      reactAdvance(s, 16);
    }
    expect(s.pending).toBeNull();
    expect(run(s, 5000)).toBeNull();
  });

  it("a restarted stage forgets everything pending", () => {
    const s = reactStart();
    noteBossHit(s);
    noteBossHit(s);
    noteBossEvent(s, "rex", "charge");
    reactReset(s);
    expect(run(s, 5000)).toBeNull();
  });
});

describe("the cheer on the roof", () => {
  it("cheers on a hit, then rests for a few seconds", () => {
    const s = reactStart();
    reactAdvance(s, 10000);
    expect(tryCheer(s)).toBe(true);
    reactAdvance(s, REACT.cheerCooldownMs - 100);
    expect(tryCheer(s)).toBe(false);
    reactAdvance(s, 200);
    expect(tryCheer(s)).toBe(true);
  });

  it("holds its cheer while the boss is announcing (the phase-3 shout)", () => {
    const s = reactStart();
    reactAdvance(s, 10000);
    noteLine(s, "announce", 1500);
    expect(tryCheer(s)).toBe(false);
    reactAdvance(s, 1500 + REACT.lineGapMs);
    expect(tryCheer(s)).toBe(true);
  });

  it("the hit line itself doesn't stop the cheer", () => {
    const s = reactStart();
    reactAdvance(s, 10000);
    noteLine(s, "hit", 1200);
    expect(tryCheer(s)).toBe(true);
  });

  it("the crew's cheers are short and kid-friendly", () => {
    for (const w of [...CHEER_LINES.babies, ...CHEER_LINES.egg]) {
      expect(w.length).toBeGreaterThan(0);
      expect(w.length).toBeLessThanOrEqual(16);
    }
  });
});

describe("the lines", () => {
  it("every boss has at least two lines for every kind of reaction, short enough for an iPad", () => {
    for (const boss of BOSSES) {
      for (const kind of REACTION_KINDS) {
        const seen = new Set<string>();
        for (let n = 0; n < 4; n++) seen.add(reactionLine(boss, kind, n).text);
        expect(seen.size, `${boss} ${kind}`).toBeGreaterThanOrEqual(2);
        for (const t of seen) {
          expect(t.length, t).toBeGreaterThan(3);
          expect(t.length, t).toBeLessThanOrEqual(24);
          expect(t, t).not.toMatch(/damn|hell|stupid|dumb|kill|die\b/i);
        }
      }
    }
  });

  it("no line is repeated within a boss, and the same call gives the same line", () => {
    for (const boss of BOSSES) {
      const all: string[] = [];
      for (const kind of REACTION_KINDS) for (let n = 0; n < 2; n++) all.push(reactionLine(boss, kind, n).text);
      expect(new Set(all).size, boss).toBe(all.length);
      expect(reactionLine(boss, "miss", 3)).toEqual(reactionLine(boss, "miss", 3));
    }
  });

  it("every line plays a sound, and every sound has a bleat (goat mode bleats every new line)", () => {
    for (const boss of BOSSES) {
      for (const kind of REACTION_KINDS) {
        const id = reactionLine(boss, kind, 0).sound;
        expect(SFX[id], `${boss} ${kind}`).toBeDefined();
        expect(BLEAT_VOICE[id], id).toBeDefined();
      }
    }
  });
});
