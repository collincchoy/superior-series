import { describe, it, expect } from "vitest";
import { BANANA_SPLIT, type SplitState } from "../../lib/arni/bananaSplit.js";
import type { BossSense } from "../../lib/arni/bossDef.js";
import type { TuningInput } from "../../lib/arni/bossTuning.js";

/**
 * Round 1 of Banana Split with `hard` false is exactly what shipped before Milestone 7.6 D2
 * (golden values captured from `main` before the change). A scripted fight is run frame by frame;
 * every frame's speed, events, mode and parts (rounded) go into a digest.
 */
const B = BANANA_SPLIT;
const sense = (over: Partial<BossSense> = {}): BossSense => ({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true, ...over });
const ledge = (dx: number) => (dx >= 100 && dx <= 400 ? 256 : 0);

function digest(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16);
}

/** Intro, slide, crash, a hit, the halves hop and wobble (once from a ledge), both knocked down, up to just before the rejoin ends. */
function roundOneTrace(tuning: TuningInput): { digest: string; frames: number; hits: number[]; maxHits: number } {
  let s: SplitState = B.initial(tuning, {});
  const lines: string[] = [];
  let frames = 0;
  const hits: number[] = [];
  const frame = (sn: BossSense) => {
    const out = B.step(s, sn, 16);
    s = out.state;
    frames++;
    lines.push(
      [out.vx.toFixed(2), out.jump, out.events.join("+"), B.mode(s), B.vulnerable(s), B.harmless(s), B.hitsLeft(s), B.facing(s)].join(","),
      ...B.parts(s).map((p) => [p.dx.toFixed(2), p.dy.toFixed(2), p.down, p.vulnerable, p.harmless, p.texture].join(",")),
    );
  };
  for (let i = 0; i < 90; i++) frame(sense()); // intro, then the slide
  for (let i = 0; i < 3; i++) frame(sense({ wallAhead: true })); // crash, dizzy
  for (let i = 0; i < 20; i++) frame(sense({ arniDx: 120 }));
  hits.push(B.hit(s).result === "hit" ? 1 : 0);
  s = B.hit(s).state;
  for (let i = 0; i < 120; i++) frame(sense({ arniDx: 120 }));
  for (let i = 0; i < 60; i++) frame(sense({ arniDx: 250, arniDy: -256, ledgeAt: ledge }));
  for (let i = 0; i < 200 && !B.parts(s).every((p) => p.vulnerable); i++) frame(sense({ arniDx: 0 }));
  hits.push(B.hitPart(s, 0).result === "hit" ? 1 : 0);
  s = B.hitPart(s, 0).state;
  for (let i = 0; i < 10; i++) frame(sense({ arniDx: 0 }));
  s = B.hitPart(s, 1).state;
  lines.push("rejoin," + B.mode(s));
  for (let i = 0; i < 40; i++) frame(sense({ arniDx: 0 })); // the rejoin runs (900 ms is 56 frames)
  return { digest: digest(lines.join("\n")), frames, hits, maxHits: B.maxHits(B.initial(tuning, {})) };
}

describe("Banana Split round 1 is as it was (golden, hard false, today's difficulty)", () => {
  const GOLDEN: [string, TuningInput, string, number][] = [
    ["difficulty 1", 1, "a4d90d53", 6],
    ["difficulty 6 (the level's)", 6, "3bf7f324", 6],
    ["difficulty 10", 10, "e54b59d6", 9],
    ["difficulty 6 as an object with hard false", { difficulty: 6, hard: false }, "3bf7f324", 6],
  ];
  for (const [name, tuning, want, maxHits] of GOLDEN) {
    it(name, () => {
      const t = roundOneTrace(tuning);
      expect({ digest: t.digest, maxHits: t.maxHits, hits: t.hits }).toEqual({ digest: want, maxHits, hits: [1, 1] });
    });
  }
});
