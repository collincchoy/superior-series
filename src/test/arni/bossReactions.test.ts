import { describe, it, expect } from "vitest";
import type { BossId } from "../../lib/arni/bossDef.js";
import { BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { CHEER_LINES, REACT, hasPhaseEvent, REACTION_KINDS, reactAdvance, reactionLine, reactionsFor, reactReset, reactStart, noteArniHurt, noteBossEvent, noteBossHit, noteCannonSpent, noteLine, tryCheer, type ReactState } from "../../lib/arni/bossReactions.js";
import { damage, tickHealth, type Health } from "../../lib/arni/health.js";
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
    expect(said).toEqual(["OUCH! My peel!", "Catch me if you can!"]);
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

  it("holds its cheer during the phase-3 shout", () => {
    const s = reactStart();
    reactAdvance(s, 10000);
    noteLine(s, "phase", 1500);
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

describe("only a real hurt counts", () => {
  it("a smug needs two hurts that landed; frames of overlap in i-frames are not fed in", () => {
    // The adapter only calls noteArniHurt when hurtArni took a heart; one landed hurt is no streak.
    const s = reactStart();
    noteArniHurt(s);
    expect(run(s, 5000)).toBeNull();
  });

  it("a real hurt cancels a miss that is waiting", () => {
    const s = reactStart();
    noteBossEvent(s, "rex", "charge");
    noteBossEvent(s, "rex", "slam");
    run(s, 100);
    noteArniHurt(s);
    expect(run(s, 4000)).toBeNull();
  });

  it("a volley is a miss only if no ball in it hit", () => {
    const s = reactStart();
    noteBossEvent(s, "skyRex", "fire");
    noteArniHurt(s);
    noteCannonSpent(s);
    expect(run(s, 4000)).toBeNull();
    // The next volley starts clean.
    run(s, REACT.cooldownMs + REACT.volleyMs);
    noteBossEvent(s, "skyRex", "fire");
    noteCannonSpent(s);
    expect(run(s, 1000)).toBe("miss");
  });

  it("a queued miss does not swallow a smug, and a smug is not swallowed by a later miss", () => {
    const a = reactStart();
    noteBossEvent(a, "rex", "charge");
    noteBossEvent(a, "rex", "slam");
    noteArniHurt(a);
    noteArniHurt(a);
    expect(run(a, 4000)).toBe("smug");
    const b = reactStart();
    noteArniHurt(b);
    noteArniHurt(b);
    b.lastHurtAt = -1e9;
    b.volleyHit = false;
    noteCannonSpent(b);
    expect(b.pending).toBe("smug");
    expect(run(b, 4000)).toBe("smug");
  });
});

describe("one text at a time over the boss", () => {
  it("a boss line that starts while a reaction floats cuts it; a line after it is over cuts nothing", () => {
    const s = reactStart();
    expect(noteLine(s, "reaction", 1400)).toBe(false);
    reactAdvance(s, 300);
    expect(noteLine(s, "hit", 1200)).toBe(true);
    // the reaction is gone: nothing left to cut
    expect(noteLine(s, "announce", 700)).toBe(false);
    noteLine(s, "reaction", 1400);
    reactAdvance(s, 1500);
    expect(noteLine(s, "announce", 700)).toBe(false);
  });

  it("simulated fights never show a reaction and a boss line at once", () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    let reactions = 0;
    for (let round = 0; round < 40; round++) {
      const s = reactStart();
      let reactionUntil = 0;
      let bossUntil = 0;
      for (let t = 0; t < 60000; t += 16) {
        const k = reactAdvance(s, 16);
        const now = s.clock;
        if (k) {
          // A reaction only starts when no boss line is up.
          expect(now, `reaction at ${now}`).toBeGreaterThanOrEqual(bossUntil);
          noteLine(s, "reaction", 1400);
          reactionUntil = now + 1400;
          reactions++;
        }
        const bossSays = (src: "announce" | "phase" | "hit", ms: number) => {
          // A boss line that starts over a floating reaction takes it down (what the scene does on `cut`).
          if (noteLine(s, src, ms)) reactionUntil = 0;
          else expect(now >= reactionUntil, `${src} over a reaction at ${now}`).toBe(true);
          bossUntil = Math.max(bossUntil, now + ms);
        };
        const r = rnd();
        if (r < 0.01) bossSays("announce", 700);
        else if (r < 0.015) bossSays("hit", 1200);
        else if (r < 0.017) bossSays("phase", 1500);
        else if (r < 0.03) noteArniHurt(s);
        else if (r < 0.04) noteBossHit(s);
        else if (r < 0.045) noteCannonSpent(s);
      }
    }
    expect(reactions).toBeGreaterThan(20);
  });
});

describe("the roof's cheer", () => {
  it("is held only by a phase shout, not by a move callout", () => {
    const s = reactStart();
    reactAdvance(s, 10000);
    noteLine(s, "announce", 700);
    expect(tryCheer(s)).toBe(true);
    reactAdvance(s, 5000);
    noteLine(s, "phase", 1500);
    expect(tryCheer(s)).toBe(false);
  });

  it("phase events are told from move callouts", () => {
    expect(hasPhaseEvent(["phase3"])).toBe(true);
    expect(hasPhaseEvent(["rise", "dizzy"])).toBe(true);
    expect(hasPhaseEvent(["charge", "windup"])).toBe(false);
  });
});

describe("every reaction line is its own", () => {
  it("Banana Split and the Captain have their own sounds, not Rex's taunt", () => {
    expect(reactionLine("bananaSplit", "miss", 0).sound).not.toBe("rexTaunt");
    expect(reactionLine("plantain", "miss", 0).sound).not.toBe("rexTaunt");
  });

  it("no reaction repeats a boss's own immune line, and no two bosses' smug lines share a stem", () => {
    expect(reactionLine("bananaSplit", "miss", 0).text).not.toMatch(/Too slippery/);
    const stems = new Set(BOSSES.map((b) => reactionLine(b, "smug", 0).text.split(" ").slice(-3).join(" ")));
    expect(stems.size).toBe(BOSSES.length);
  });
});

describe("overlap frames in i-frames are one hurt (the scene counts a hurt only when a heart is lost)", () => {
  // A faithful stand-in for LevelScene.hurtArni: the real damage() and tickHealth() decide whether a hit lands.
  const fired: (string | null)[] = [];
  function overlap(frames: number, start: Health, s: ReactState): Health {
    let h = start;
    for (let f = 0; f < frames; f++) {
      const hit = damage(h);
      h = hit.health;
      if (hit.result !== "ignored") noteArniHurt(s);
      const k = reactAdvance(s, 16);
      if (k) fired.push(k);
      h = tickHealth(h, 16);
    }
    return h;
  }
  const fresh: Health = { hearts: 3, maxHearts: 3, invulnMs: 0 };

  it("sitting on Arni for a hundred frames lands one hit: no smug", () => {
    const s = reactStart();
    fired.length = 0;
    const h = overlap(60, fresh, s);
    expect(h.hearts).toBe(2);
    expect(s.bossHits).toBe(1);
    expect(run(s, 5000)).toBeNull();
    expect(fired).toEqual([]);
  });

  it("a second hit after the i-frames end is a real second hit: smug", () => {
    const s = reactStart();
    fired.length = 0;
    const h = overlap(30, fresh, s);
    // Keep overlapping until the i-frames end and a second heart goes.
    const after = overlap(200, h, s);
    expect(after.hearts).toBeLessThan(3);
    expect(fired.concat(run(s, 5000))).toContain("smug");
  });
});
