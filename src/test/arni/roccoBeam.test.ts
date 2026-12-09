import { describe, expect, it } from "vitest";
import { ROCCO_BEAM } from "../../lib/arni/babies.js";
import {
  BEAM_HALF_HEIGHT,
  ROCCO_BUTTON_FACE,
  ROCCO_TOTAL_MS,
  beamRect,
  canRoar,
  roarAt,
  roarMouth,
  roarStep,
  specialFaceWithRocco,
} from "../../lib/arni/roccoBeam.js";
import { TIMED_POWERS, specialButtonFace, type TimedPower } from "../../lib/arni/powerups.js";

const timersWith = (on: Partial<Record<TimedPower, number>> = {}): Record<TimedPower, number> => {
  const t = {} as Record<TimedPower, number>;
  for (const k of TIMED_POWERS) t[k] = on[k] ?? 0;
  return t;
};

describe("Rocco's roar beam timing (from ROCCO_BEAM)", () => {
  it("lasts the sum of the lights, the flash, the roar and the beam, under 3 seconds", () => {
    expect(ROCCO_TOTAL_MS).toBe(ROCCO_BEAM.lights.length * ROCCO_BEAM.lightBeatMs + ROCCO_BEAM.flashMs + ROCCO_BEAM.roarMs + ROCCO_BEAM.beamMs);
    expect(ROCCO_TOTAL_MS).toBeLessThan(3000);
  });

  it("three tummy lights come on one at a time, then all flash, then he roars, then the beam, then it is over", () => {
    const beat = ROCCO_BEAM.lightBeatMs;
    expect(roarAt(0)).toMatchObject({ phase: "lights", lightsOn: 1 });
    expect(roarAt(beat)).toMatchObject({ phase: "lights", lightsOn: 2 });
    expect(roarAt(2 * beat)).toMatchObject({ phase: "lights", lightsOn: 3 });
    const flash = 3 * beat;
    expect(roarAt(flash)).toMatchObject({ phase: "flash", lightsOn: 3 });
    const roar = flash + ROCCO_BEAM.flashMs;
    expect(roarAt(roar - 1).phase).toBe("flash");
    expect(roarAt(roar).phase).toBe("roar");
    const beam = roar + ROCCO_BEAM.roarMs;
    expect(roarAt(beam - 1).phase).toBe("roar");
    expect(roarAt(beam).phase).toBe("beam");
    expect(roarAt(ROCCO_TOTAL_MS - 1).phase).toBe("beam");
    expect(roarAt(ROCCO_TOTAL_MS).phase).toBe("done");
  });

  it("steps report each moment once: every light's ping, the roar, the beam starting, the end", () => {
    const events: string[] = [];
    let t: number | null = 0;
    // 60 fps, with the very first frame at 0 (a press starts the sequence).
    let prev = -1;
    let guard = 0;
    while (t !== null && guard++ < 1000) {
      const step = roarStep(prev, t);
      for (const e of step.events) events.push(e);
      prev = t;
      t = step.done ? null : t + 16;
    }
    expect(events).toEqual(["light1", "light2", "light3", "flash", "roar", "beam", "done"]);
  });

  it("steps across a big frame gap still report every moment passed, in order", () => {
    const step = roarStep(-1, ROCCO_TOTAL_MS + 500);
    expect(step.events).toEqual(["light1", "light2", "light3", "flash", "roar", "beam", "done"]);
    expect(step.done).toBe(true);
  });

  it("the beam is only live in the beam phase", () => {
    expect(roarAt(0).beam).toBe(false);
    expect(roarAt(3 * ROCCO_BEAM.lightBeatMs + ROCCO_BEAM.flashMs + ROCCO_BEAM.roarMs - 1).beam).toBe(false);
    expect(roarAt(ROCCO_TOTAL_MS - 1).beam).toBe(true);
    expect(roarAt(ROCCO_TOTAL_MS).beam).toBe(false);
  });
});

describe("where the beam is", () => {
  it("starts at Rocco's mouth: the art's mouth spot on his 64px sprite, mirrored when he faces left", () => {
    const sprite = { x: 500, y: 300 }; // feet-centre of the 64px sprite (origin 0.5, 1)
    const right = roarMouth(sprite, 1);
    expect(right.x).toBe(500 - 32 + ROCCO_BEAM.beamFrom[0]);
    expect(right.y).toBe(300 - 64 + ROCCO_BEAM.beamFrom[1]);
    const left = roarMouth(sprite, -1);
    expect(left.x).toBe(500 + 32 - ROCCO_BEAM.beamFrom[0]);
    expect(left.y).toBe(right.y);
  });

  it("in goat mode starts at the goat's muzzle instead, which sits lower and a little further out", () => {
    const sprite = { x: 500, y: 300 };
    const goat = roarMouth(sprite, 1, true);
    expect(goat.x).toBe(500 - 32 + ROCCO_BEAM.beamFromGoat[0]);
    expect(goat.y).toBe(300 - 64 + ROCCO_BEAM.beamFromGoat[1]);
    expect(goat.y).toBeGreaterThan(roarMouth(sprite, 1).y);
    expect(roarMouth(sprite, -1, true).x).toBe(500 + 32 - ROCCO_BEAM.beamFromGoat[0]);
  });

  it("reaches across the screen from the mouth to the view's edge, in the direction he faces", () => {
    const view = { left: 1000, right: 2280 };
    const r = beamRect({ x: 1400, y: 500 }, 1, view);
    expect(r.left).toBe(1400);
    expect(r.right).toBe(2280);
    expect(r.top).toBe(500 - BEAM_HALF_HEIGHT);
    expect(r.bottom).toBe(500 + BEAM_HALF_HEIGHT);
    const l = beamRect({ x: 1400, y: 500 }, -1, view);
    expect(l.left).toBe(1000);
    expect(l.right).toBe(1400);
  });

  it("a mouth at the very edge still has a sliver, never a negative width", () => {
    const r = beamRect({ x: 3000, y: 100 }, 1, { left: 1000, right: 2280 });
    expect(r.right).toBeGreaterThanOrEqual(r.left);
  });

  it("is wide enough to catch a minion standing on the ground that Rocco's mouth is above", () => {
    expect(BEAM_HALF_HEIGHT).toBeGreaterThanOrEqual(32);
  });
});

describe("who can roar, and the SPECIAL button", () => {
  it("only with Rocco's roar perk, not already roaring, and no timed SPECIAL power-up running", () => {
    expect(canRoar("roar", null, false)).toBe(true);
    expect(canRoar("magnet", null, false)).toBe(false);
    expect(canRoar(null, null, false)).toBe(false);
    expect(canRoar("roar", null, true)).toBe(false);
    // A timed power-up that uses SPECIAL takes priority; the beam waits until it runs out.
    expect(canRoar("roar", "fire", false)).toBe(false);
    expect(canRoar("roar", "iceBreath", false)).toBe(false);
  });

  it("the SPECIAL button shows Rocco's icon while the beam is charged (ready), and a power-up's own face takes priority", () => {
    const none = timersWith();
    expect(specialFaceWithRocco(none, true)).toBe(ROCCO_BUTTON_FACE);
    expect(specialFaceWithRocco(none, false)).toBeNull();
    expect(specialFaceWithRocco(undefined, true)).toBe(ROCCO_BUTTON_FACE);
    const fire = timersWith({ fire: 5000 });
    expect(specialFaceWithRocco(fire, true)).toEqual(specialButtonFace(fire));
    expect(ROCCO_BUTTON_FACE.icon).toBe("baby-rocco");
  });

  it("without Rocco the SPECIAL button behaves exactly as before (live equivalence)", () => {
    const timers = timersWith({ fire: 3000 });
    expect(specialFaceWithRocco(timers, false)).toEqual(specialButtonFace(timers));
    expect(specialFaceWithRocco(undefined, false)).toEqual(specialButtonFace(undefined));
  });
});
