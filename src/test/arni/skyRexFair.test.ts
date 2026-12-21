/** Sky Rex, fairer after a playtest: a checkpoint at each third, spiked balls for what can't be whipped, a climb that says so. */
import { describe, it, expect } from "vitest";
import { BOSSES, type BossInstance } from "../../lib/arni/bossDef.js";
import { ballDangerous, canReflect, launchBall, leavesDud, spiked, stepBall } from "../../lib/arni/cannon.js";
import { PLANTAIN_ART } from "../../lib/arni/plantainArt.js";
import { SKY_REX_ART } from "../../lib/arni/skyRexArt.js";
import { CLIMB_LEARNED_PX, climbPromptDue } from "../../lib/arni/rigging.js";
import { BOSS_VOICES } from "../../lib/arni/scenes/systems/bossVoices.js";

const sense = { arniDx: -300, arniDy: 0, wallAhead: false, grounded: true, altitude: 0 };

/** Stun him, then land one hit. */
function land(b: BossInstance): string {
  for (let i = 0; i < 1000 && (b.mode() === "hurt" || b.mode() === "intro"); i++) b.step(sense, 16);
  b.hit("reflect");
  return b.hit("whip");
}

describe("Sky Rex's checkpoints", () => {
  it("dying puts him back to 9, 6 or 3 bars: the last third Arni finished", () => {
    const b = BOSSES.skyRex({ difficulty: 8, hard: false }, {});
    const after: number[] = [];
    for (let i = 0; i < 8; i++) {
      land(b);
      const left = b.hitsLeft();
      b.restartStage();
      after.push(b.hitsLeft());
      while (b.hitsLeft() > left) land(b);
    }
    expect(after).toEqual([9, 9, 6, 6, 6, 3, 3, 3]);
  });
  it("comes back closed, in the cannon phase, and not mid-spell", () => {
    const b = BOSSES.skyRex({ difficulty: 8, hard: false }, {});
    for (let i = 0; i < 5; i++) land(b);
    b.restartStage();
    expect(b.vulnerable()).toBe(false);
    const events: string[] = [];
    for (let t = 0; t < 4000; t += 16) events.push(...b.step(sense, 16).events);
    expect(events).toContain("aim");
  });
  it("the other bosses have none: a stage restart is the stage's start", () => {
    const b = BOSSES.plantain({ difficulty: 8, hard: false }, {});
    const full = b.hitsLeft();
    for (let i = 0; i < 400; i++) b.step(sense, 16);
    for (let i = 0; i < 3; i++) land(b);
    b.restartStage();
    expect(b.hitsLeft()).toBe(full);
  });
});

describe("spiked balls", () => {
  const ball = spiked(launchBall({ x: 0, y: 0 }, { x: 300, y: 300 }, 300));
  it("hurt, can't be whipped back and never turn into a dud", () => {
    expect(ballDangerous(ball)).toBe(true);
    expect(canReflect(ball)).toBe(false);
    expect(leavesDud(ball)).toBe(false);
    expect(canReflect(stepBall(ball, 16, false))).toBe(false);
  });
  it("have a picture of their own", () => {
    expect(SKY_REX_ART.spiked).not.toBe(SKY_REX_ART.ball);
    expect(PLANTAIN_ART.spiked).not.toBe(PLANTAIN_ART.cannonball);
  });
});

describe("the climb", () => {
  it("prompts to climb until Arni has made some height", () => {
    expect(climbPromptDue(1000, 1000)).toBe(true);
    expect(climbPromptDue(1000, 1000 - CLIMB_LEARNED_PX + 1)).toBe(true);
    expect(climbPromptDue(1000, 1000 - CLIMB_LEARNED_PX)).toBe(false);
  });
  it("Rex says first that he can't be reached, and warns of spikes or a bomb, never a cannonball", () => {
    const said: string[] = [];
    const v = BOSS_VOICES.skyRex();
    const api = { say: (t: string) => said.push(t), play: () => {}, shake: () => {}, dust: () => {}, wobble: () => {} } as never;
    v.onEvents(["climbTaunt"], api);
    v.onEvents(["climbSpikes"], api);
    v.onEvents(["climbBomb"], api);
    expect(said[0]).toBe("Can't reach me up here!");
    expect(said[1]).toMatch(/spike/i);
    expect(said[2]).toMatch(/bomb/i);
  });
});
