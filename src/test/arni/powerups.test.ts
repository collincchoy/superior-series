import { describe, it, expect } from "vitest";
import {
  POWER,
  grantPower,
  hasPower,
  initialPowers,
  powerTimeLeft,
  tickPowers,
  tryFire,
  POWER_INFO,
  TIMED_POWERS,
  specialPower,
  specialPowerFromTimers,
} from "../../lib/arni/powerups.js";

describe("the SPECIAL slot", () => {
  it("every timed power says how it's used", () => {
    for (const k of TIMED_POWERS) expect(["special", "contextual", "transform"]).toContain(POWER_INFO[k].slot);
  });

  it("every SPECIAL power has a short button label and a color", () => {
    for (const k of TIMED_POWERS) {
      const info = POWER_INFO[k];
      if (info.slot !== "special") continue;
      expect(info.button!.label.length).toBeGreaterThan(0);
      expect(info.button!.label.length).toBeLessThanOrEqual(6);
      expect(typeof info.button!.color).toBe("number");
    }
  });

  it("fire roar uses SPECIAL; pound and sword don't", () => {
    expect(POWER_INFO.fire.slot).toBe("special");
    expect(POWER_INFO.pound.slot).toBe("contextual");
    expect(POWER_INFO.sword.slot).toBe("contextual");
  });

  it("is empty until a SPECIAL power is picked up", () => {
    expect(specialPower(initialPowers())).toBeNull();
    expect(specialPower(grantPower(initialPowers(), "sword"))).toBeNull();
    expect(specialPower(grantPower(initialPowers(), "fire"))).toBe("fire");
  });

  it("empties again when the power runs out", () => {
    const p = tickPowers(grantPower(initialPowers(), "fire"), POWER.durationMs);
    expect(specialPower(p)).toBeNull();
  });

  it("works from the HUD's copy of the timers too", () => {
    expect(specialPowerFromTimers({ fire: 100, pound: 0, sword: 0 })).toBe("fire");
    expect(specialPowerFromTimers({ fire: 0, pound: 100, sword: 0 })).toBeNull();
    expect(specialPowerFromTimers(undefined)).toBeNull();
  });
});

describe("timed power-ups", () => {
  it("start with nothing", () => {
    const p = initialPowers();
    for (const k of ["fire", "pound", "sword"] as const) expect(hasPower(p, k)).toBe(false);
  });

  it("granting one lasts for its duration, then wears off", () => {
    let p = grantPower(initialPowers(), "sword");
    expect(hasPower(p, "sword")).toBe(true);
    expect(powerTimeLeft(p, "sword")).toBe(POWER.durationMs);
    p = tickPowers(p, POWER.durationMs - 1);
    expect(hasPower(p, "sword")).toBe(true);
    p = tickPowers(p, 2);
    expect(hasPower(p, "sword")).toBe(false);
  });

  it("several can be active at once, each with its own timer", () => {
    let p = grantPower(initialPowers(), "fire");
    p = tickPowers(p, 5000);
    p = grantPower(p, "pound");
    expect(powerTimeLeft(p, "fire")).toBe(POWER.durationMs - 5000);
    expect(powerTimeLeft(p, "pound")).toBe(POWER.durationMs);
  });

  it("picking up the same one again refreshes it", () => {
    let p = tickPowers(grantPower(initialPowers(), "fire"), 15000);
    p = grantPower(p, "fire");
    expect(powerTimeLeft(p, "fire")).toBe(POWER.durationMs);
  });

  it("hearts aren't timed powers", () => {
    expect(grantPower(initialPowers(), "heart")).toEqual(initialPowers());
  });
});

describe("fire roar", () => {
  it("can't fire without the power", () => {
    expect(tryFire(initialPowers()).fired).toBe(false);
  });

  it("fires, then has a short cooldown", () => {
    const p = grantPower(initialPowers(), "fire");
    const first = tryFire(p);
    expect(first.fired).toBe(true);
    expect(tryFire(first.powers).fired).toBe(false);
    const later = tickPowers(first.powers, POWER.fireCooldownMs);
    expect(tryFire(later).fired).toBe(true);
  });

  it("a power can be granted for longer (the plesiosaur buddy)", () => {
    expect(grantPower(initialPowers(), "fire", 25000).timers.fire).toBe(25000);
    expect(grantPower(initialPowers(), "fire").timers.fire).toBe(POWER.durationMs);
  });
});
