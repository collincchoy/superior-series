import { describe, it, expect } from "vitest";
import { POWER_UP_KINDS } from "../../lib/arni/level/legend.js";
import { KEYBOARD_BINDINGS } from "../../lib/arni/input.js";
import { TOUCH_BUTTONS } from "../../lib/arni/touch.js";
import { SFX, SFX_IDS } from "../../lib/arni/audio/sfx.js";
import { BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";
import {
  POWER,
  TIMED_POWERS,
  badgeFraction,
  grantPower,
  initialPowers,
  loseTimedPowers,
  tickPowers,
  type TimedPower,
} from "../../lib/arni/powerups.js";
import { MEGA } from "../../lib/arni/tuning.js";
import { badgeSlot, BADGE_SLOT_COUNT, emberAt, groundRingAt, powerCue, powerHint, showsRing } from "../../lib/arni/powerHud.js";

const timersWith = (over: Partial<Record<TimedPower, number>>): Record<TimedPower, number> => ({ ...initialPowers().timers, ...over });

describe("ring: the duration actually granted", () => {
  it("remembers the granted length per power", () => {
    const p = grantPower(initialPowers(), "fire", 30000);
    expect(p.grantedMs.fire).toBe(30000);
    expect(badgeFraction(p.timers.fire, p.grantedMs.fire)).toBe(1);
    expect(badgeFraction(15000, p.grantedMs.fire)).toBeCloseTo(0.5);
  });
  it("defaults to today's lengths, and Mega's own", () => {
    expect(grantPower(initialPowers(), "sword").grantedMs.sword).toBe(POWER.durationMs);
    expect(grantPower(initialPowers(), "mega").grantedMs.mega).toBe(MEGA.durationMs);
  });
  it("keeps the granted length while the time runs down, and a regrant replaces it", () => {
    let p = grantPower(initialPowers(), "fire", 30000);
    p = tickPowers(p, 5000);
    expect(p.grantedMs.fire).toBe(30000);
    p = grantPower(p, "fire", 20000);
    expect(p.grantedMs.fire).toBe(20000);
  });
  it("survives losing the timed powers (level-long ones keep their entry)", () => {
    const p = loseTimedPowers(grantPower(initialPowers(), "jetpack"));
    expect(p.timers.jetpack).toBeGreaterThan(0);
  });
  it("a ring with no granted length falls back to 20 s, and never goes NaN", () => {
    expect(badgeFraction(10000, 0)).toBe(0.5);
    expect(badgeFraction(Number.POSITIVE_INFINITY, 0)).toBe(1);
  });
});

describe("powerHint", () => {
  const touchName = (id: string) => TOUCH_BUTTONS.find((b) => b.id === id)?.label ?? "";
  it("has wording for every power kind in both modes", () => {
    for (const kind of POWER_UP_KINDS) {
      expect(powerHint(kind, true).length, kind).toBeGreaterThan(0);
      expect(powerHint(kind, false).length, kind).toBeGreaterThan(0);
    }
  });
  it("touch wording names the on-screen buttons, never keys", () => {
    expect(powerHint("fire", true)).toContain(`Tap ${touchName("special")}`);
    expect(powerHint("jetpack", true)).toContain("Hold JUMP to fly");
    expect(powerHint("jetpack", true)).not.toContain(touchName("special"));
    expect(powerHint("dig", true)).toContain(`Tap ${touchName("special")}`);
    expect(powerHint("iceBreath", true)).toContain(`Tap ${touchName("special")}`);
    expect(powerHint("sword", true)).toContain(touchName("attack"));
    expect(powerHint("pound", true)).toContain("in the air");
    for (const kind of POWER_UP_KINDS) expect(powerHint(kind, true), kind).not.toMatch(/\bPress\b|\bK\b|\bX\b|\bJ\b/);
  });
  it("keyboard wording names keys that really are bound", () => {
    expect(KEYBOARD_BINDINGS.special).toContain("K");
    expect(KEYBOARD_BINDINGS.attack).toContain("J");
    expect(KEYBOARD_BINDINGS.attack).toContain("X");
    expect(powerHint("fire", false)).toContain("K");
    expect(powerHint("jetpack", false)).toContain("Hold JUMP to fly");
    expect(powerHint("sword", false)).toMatch(/J.*X|X.*J/);
    expect(powerHint("pound", false)).toContain("↓");
    for (const kind of POWER_UP_KINDS) expect(powerHint(kind, false), kind).not.toContain("Tap");
  });
  it("names the power on the first line in both modes", () => {
    for (const touch of [true, false]) expect(powerHint("heart", touch).split("\n")[0]).toBe("Extra Heart!");
  });
});

describe("badgeSlot", () => {
  it("is a stable slot inside the row for every power", () => {
    for (const k of TIMED_POWERS) {
      const s = badgeSlot(k);
      expect(Number.isInteger(s), k).toBe(true);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThan(BADGE_SLOT_COUNT);
    }
  });
  it("never gives two powers that can be held together the same slot", () => {
    for (const a of TIMED_POWERS)
      for (const b of TIMED_POWERS) {
        if (a === b) continue;
        let p = grantPower(initialPowers(), a);
        p = grantPower(p, b);
        if (p.timers[a] > 0 && p.timers[b] > 0) expect(badgeSlot(a), `${a} with ${b}`).not.toBe(badgeSlot(b));
      }
  });
});

describe("powerCue", () => {
  const dt = 16;
  it("ticks once as each of the last 3 seconds starts", () => {
    let ticks = 0;
    let t = 6000;
    let prev = timersWith({ fire: t });
    while (t > 0) {
      t -= dt;
      const now = timersWith({ fire: Math.max(0, t) });
      if (powerCue(prev, now, dt) === "tick") ticks++;
      prev = now;
    }
    expect(ticks).toBe(3);
  });
  it("is quiet before the last 3 s", () => {
    expect(powerCue(timersWith({ sword: 5016 }), timersWith({ sword: 5000 }), dt)).toBeNull();
    expect(powerCue(timersWith({ sword: 4016 }), timersWith({ sword: 4000 }), dt)).toBeNull();
  });
  it("ticks when a second boundary is crossed inside the last 3 s", () => {
    expect(powerCue(timersWith({ sword: 3010 }), timersWith({ sword: 2994 }), dt)).toBe("tick");
    expect(powerCue(timersWith({ sword: 2500 }), timersWith({ sword: 2484 }), dt)).toBeNull();
    expect(powerCue(timersWith({ sword: 1010 }), timersWith({ sword: 994 }), dt)).toBe("tick");
  });
  it("fizzles when a timed power runs out", () => {
    expect(powerCue(timersWith({ fire: 10 }), timersWith({ fire: 0 }), dt)).toBe("fizzle");
  });
  it("fizzles ahead of a tick", () => {
    expect(powerCue(timersWith({ fire: 10, sword: 2010 }), timersWith({ fire: 0, sword: 1994 }), dt)).toBe("fizzle");
  });
  it("does not fizzle for a power taken away (hit, game over, new transform)", () => {
    expect(powerCue(timersWith({ fire: 9000 }), timersWith({ fire: 0 }), dt)).toBeNull();
  });
  it("never cues a level-long power or an idle one, nor a Mega fizzle (it has its own sound)", () => {
    expect(powerCue(timersWith({ jetpack: Number.POSITIVE_INFINITY }), timersWith({ jetpack: Number.POSITIVE_INFINITY }), dt)).toBeNull();
    expect(powerCue(initialPowers().timers, initialPowers().timers, dt)).toBeNull();
    expect(powerCue(timersWith({ mega: 10 }), timersWith({ mega: 0 }), dt)).toBeNull();
    expect(powerCue(timersWith({ mega: 2010 }), timersWith({ mega: 1994 }), dt)).toBe("tick");
  });
});

describe("until-hit powers in the HUD", () => {
  const INF = Number.POSITIVE_INFINITY;
  it("show no ring; timed and Mega badges and level-long ones keep theirs", () => {
    expect(showsRing("fire", INF)).toBe(false);
    expect(showsRing("pound", INF)).toBe(false);
    expect(showsRing("sword", INF)).toBe(false);
    expect(showsRing("fire", 12000)).toBe(true);
    expect(showsRing("mega", 5000)).toBe(true);
    expect(showsRing("jetpack", INF)).toBe(true);
  });
  it("never tick or fizzle while held", () => {
    expect(powerCue(timersWith({ fire: INF }), timersWith({ fire: INF }), 16)).toBeNull();
  });
  it("fizzles when a hit takes one away, but not a timed power taken away", () => {
    expect(powerCue(timersWith({ fire: INF }), timersWith({ fire: 0 }), 16)).toBe("fizzle");
    expect(powerCue(timersWith({ fire: 9000 }), timersWith({ fire: 0 }), 16)).toBeNull();
  });
  it("does not fizzle when a level-long SPECIAL replaces a held fire", () => {
    for (const k of ["dig", "iceBreath"] as const)
      expect(powerCue(timersWith({ fire: INF }), timersWith({ fire: 0, [k]: INF }), 16), k).toBeNull();
  });
  it("still fizzles for a held power in another slot taken in the same frame a level-long SPECIAL arrives", () => {
    expect(powerCue(timersWith({ sword: INF }), timersWith({ sword: 0, dig: INF }), 16)).toBe("fizzle");
    expect(powerCue(timersWith({ pound: INF, fire: INF }), timersWith({ pound: 0, dig: INF }), 16)).toBe("fizzle");
  });
  it("still fizzles when a hit takes a held fire while a level-long SPECIAL is already on", () => {
    expect(powerCue(timersWith({ fire: INF, dig: INF }), timersWith({ fire: 0, dig: INF }), 16)).toBe("fizzle");
  });
});

describe("the new sounds", () => {
  it("exist, are short, and have bleats", () => {
    expect(SFX_IDS).toContain("powerTick");
    expect(SFX_IDS).toContain("powerFizzle");
    expect(SFX.powerTick.ms).toBeLessThanOrEqual(120);
    expect(SFX.powerFizzle.ms).toBeGreaterThan(SFX.powerTick.ms);
    expect(BLEAT_VOICE.powerTick).toBeDefined();
    expect(BLEAT_VOICE.powerFizzle).toBeDefined();
  });
});

describe("glow helpers (pooled, no allocation)", () => {
  it("embers rise and fade over their life, staying near Arni", () => {
    const out = { x: 0, y: 0, alpha: 0 };
    emberAt(out, 0, 4, 0);
    const y0 = out.y;
    emberAt(out, 0, 4, 400);
    expect(out.y).toBeLessThan(y0);
    for (let t = 0; t < 3000; t += 97)
      for (let i = 0; i < 4; i++) {
        emberAt(out, i, 4, t);
        expect(Math.abs(out.x)).toBeLessThanOrEqual(40);
        expect(out.alpha).toBeGreaterThanOrEqual(0);
        expect(out.alpha).toBeLessThanOrEqual(1);
      }
  });
  it("embers of a pool are spread out in time", () => {
    const a = { x: 0, y: 0, alpha: 0 };
    const b = { x: 0, y: 0, alpha: 0 };
    emberAt(a, 0, 4, 100);
    emberAt(b, 1, 4, 100);
    expect(a.y).not.toBe(b.y);
  });
  it("the dust ring pulses outward and fades", () => {
    const out = { scale: 0, alpha: 0 };
    groundRingAt(out, 0);
    const s0 = out.scale;
    groundRingAt(out, 500);
    expect(out.scale).toBeGreaterThan(s0);
    for (let t = 0; t < 3000; t += 50) {
      groundRingAt(out, t);
      expect(out.alpha).toBeGreaterThanOrEqual(0);
      expect(out.alpha).toBeLessThanOrEqual(0.5);
    }
  });
});
