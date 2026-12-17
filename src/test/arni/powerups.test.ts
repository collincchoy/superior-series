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
  specialButtonFace,
  CLASSIC_POWERS,
  NEW_POWERS,
  NEW_TIMED_POWERS,
  powerAssetList,
  burnJetFuel,
  canThrust,
  tryDig,
  loseTimedPowers,
  lastsWholeLevel,
  badgeFraction,
  holdsLevelLongSpecial,
  isUntilHit,
  holdsUntilHit,
  loseHitPowers,
} from "../../lib/arni/powerups.js";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { POWER_UP_KINDS } from "../../lib/arni/level/legend.js";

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
    const none = initialPowers().timers;
    expect(specialPowerFromTimers({ ...none, fire: 100 })).toBe("fire");
    expect(specialPowerFromTimers({ ...none, pound: 100 })).toBeNull();
    expect(specialPowerFromTimers(undefined)).toBeNull();
  });

  it("holds only one power: a new SPECIAL power replaces the old one", () => {
    let p = grantPower(initialPowers(), "fire");
    p = grantPower(p, "dig");
    expect(hasPower(p, "fire")).toBe(false);
    expect(specialPower(p)).toBe("dig");
    p = grantPower(p, "iceBreath");
    expect(hasPower(p, "dig")).toBe(false);
    expect(specialPower(p)).toBe("iceBreath");
  });

  it("contextual powers stack with each other and with the SPECIAL power", () => {
    let p = grantPower(initialPowers(), "fire");
    for (const k of ["pound", "sword", "wings", "claws", "jetpack"] as const) p = grantPower(p, k);
    for (const k of ["fire", "pound", "sword", "wings", "claws", "jetpack"] as const) expect(hasPower(p, k), k).toBe(true);
    p = grantPower(p, "dig");
    for (const k of ["pound", "sword", "wings", "claws", "jetpack"] as const) expect(hasPower(p, k), k).toBe(true);
  });

  it("the button shows the current power's icon, short label and colour", () => {
    expect(specialButtonFace(undefined)).toBeNull();
    expect(specialButtonFace(initialPowers().timers)).toBeNull();
    const face = specialButtonFace(grantPower(initialPowers(), "dig").timers);
    expect(face).toEqual({ power: "dig", icon: "powerup-dig", label: POWER_INFO.dig.button!.label, color: POWER_INFO.dig.button!.color });
    // The jet pack flies on JUMP: no SPECIAL button for it.
    expect(specialButtonFace(grantPower(initialPowers(), "jetpack").timers)).toBeNull();
    expect(specialButtonFace(grantPower(initialPowers(), "fire").timers)!.label).toBe("FIRE");
  });
});

describe("Arni 2 movement powers", () => {
  it("wings, claws and the jet pack ride the buttons Arni has; dig uses SPECIAL", () => {
    expect(POWER_INFO.wings.slot).toBe("contextual");
    expect(POWER_INFO.claws.slot).toBe("contextual");
    expect(POWER_INFO.jetpack.slot).toBe("contextual");
    expect(POWER_INFO.jetpack.button).toBeUndefined();
    expect(POWER_INFO.dig.slot).toBe("special");
  });

  it("v1's three powers stay the classics; the new ones are separate", () => {
    expect([...CLASSIC_POWERS]).toEqual(["fire", "pound", "sword"]);
    expect([...TIMED_POWERS].sort()).toEqual([...CLASSIC_POWERS, ...NEW_POWERS, ...NEW_TIMED_POWERS].sort());
    for (const k of TIMED_POWERS) expect(POWER_UP_KINDS as readonly string[]).toContain(k);
  });

  it("every power has a pickup icon: v1's in the live manifest, the new ones only in the preview list", () => {
    for (const k of CLASSIC_POWERS) expect(ASSETS[`powerup-${k}`], k).toBeDefined();
    const list = powerAssetList();
    for (const k of NEW_POWERS) expect(list.map((a) => a.key), k).toContain(`powerup-${k}`);
    // Arni's gear for the powers that show on him
    for (const k of ["arni-wings", "arni-claws", "arni-jetpack"]) expect(list.map((a) => a.key)).toContain(k);
    for (const a of list) {
      expect(a.key in ASSETS, a.key).toBe(false);
      expect(existsSync(join(__dirname, "../../../public/arni/assets", a.file)), a.file).toBe(true);
    }
  });
});

describe("timed power-ups", () => {
  it("start with nothing", () => {
    const p = initialPowers();
    for (const k of TIMED_POWERS) expect(hasPower(p, k)).toBe(false);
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

describe("jet pack fuel", () => {
  it("starts full, burns while thrusting, refills on the ground", () => {
    let p = grantPower(initialPowers(), "jetpack");
    expect(p.jetFuelMs).toBe(POWER.jetFuelMs);
    p = burnJetFuel(p, true, false, 500);
    expect(p.jetFuelMs).toBe(POWER.jetFuelMs - 500);
    p = burnJetFuel(p, false, false, 500);
    expect(p.jetFuelMs).toBe(POWER.jetFuelMs - 500); // no refill in the air
    p = burnJetFuel(p, false, true, 10000);
    expect(p.jetFuelMs).toBe(POWER.jetFuelMs);
  });

  it("can only thrust with the jet pack and fuel left", () => {
    expect(canThrust(initialPowers())).toBe(false);
    const p = grantPower(initialPowers(), "jetpack");
    expect(canThrust(p)).toBe(true);
    expect(canThrust(burnJetFuel(p, true, false, POWER.jetFuelMs))).toBe(false);
  });

  it("refills more slowly than it burns, so flights are hops, not hovering forever", () => {
    expect(POWER.jetRefillPerMs).toBeLessThanOrEqual(2);
    expect(POWER.jetRefillPerMs).toBeGreaterThan(0);
  });
});

describe("dig claws", () => {
  it("dig, then a short wait before the next", () => {
    expect(tryDig(initialPowers()).dug).toBe(false);
    const first = tryDig(grantPower(initialPowers(), "dig"));
    expect(first.dug).toBe(true);
    expect(tryDig(first.powers).dug).toBe(false);
    expect(tryDig(tickPowers(first.powers, POWER.digCooldownMs)).dug).toBe(true);
  });
});

describe("movement powers last the whole level", () => {
  const TEN_MINUTES = 10 * 60 * 1000;

  it("wings, claws, jet pack and dig never wear off; v1's three still do", () => {
    for (const k of NEW_POWERS) {
      expect(lastsWholeLevel(k), k).toBe(true);
      expect(hasPower(tickPowers(grantPower(initialPowers(), k), TEN_MINUTES), k), k).toBe(true);
    }
    for (const k of CLASSIC_POWERS) {
      expect(lastsWholeLevel(k), k).toBe(false);
      expect(hasPower(tickPowers(grantPower(initialPowers(), k), POWER.durationMs), k), k).toBe(false);
    }
  });

  it("a longer-powers perk or upgrade doesn't put a timer on them", () => {
    const p = tickPowers(grantPower(initialPowers(), "claws", 5000), TEN_MINUTES);
    expect(hasPower(p, "claws")).toBe(true);
  });

  it("running out of hearts loses the timed powers but keeps the level's own", () => {
    let p = grantPower(initialPowers(), "wings");
    p = grantPower(p, "jetpack");
    p = grantPower(p, "sword");
    p = { ...p, jetFuelMs: 0 };
    const after = loseTimedPowers(p);
    expect(hasPower(after, "wings")).toBe(true);
    expect(hasPower(after, "jetpack")).toBe(true);
    expect(hasPower(after, "sword")).toBe(false);
    expect(after.jetFuelMs).toBe(POWER.jetFuelMs); // back on the ground with a full tank
  });

  it("a timed SPECIAL (a fire roar from lucky amber) sits on top of a level-long one, then hands it back", () => {
    let p = grantPower(initialPowers(), "dig");
    p = grantPower(p, "fire");
    expect(specialPower(p)).toBe("fire");
    expect(hasPower(p, "dig")).toBe(true);
    p = tickPowers(p, POWER.durationMs);
    expect(specialPower(p)).toBe("dig");
  });

  it("a fire roar and the jet pack go together: SPECIAL roars and JUMP still flies", () => {
    const p = grantPower(grantPower(initialPowers(), "jetpack"), "fire");
    expect(specialPower(p)).toBe("fire");
    expect(canThrust(p)).toBe(true);
  });

  it("a new level-long SPECIAL still replaces the old one (and any fire roar), never the jet pack", () => {
    let p = grantPower(grantPower(grantPower(initialPowers(), "dig"), "jetpack"), "fire");
    p = grantPower(p, "iceBreath");
    expect(specialPower(p)).toBe("iceBreath");
    expect(hasPower(p, "dig")).toBe(false);
    expect(hasPower(p, "fire")).toBe(false);
    expect(hasPower(p, "jetpack")).toBe(true);
  });

  it("the HUD badge's ring is full for a level-long power and drains for a timed one", () => {
    expect(badgeFraction(grantPower(initialPowers(), "claws").timers.claws)).toBe(1);
    expect(badgeFraction(POWER.durationMs / 2)).toBeCloseTo(0.5);
    expect(badgeFraction(POWER.durationMs * 2)).toBe(1);
    expect(badgeFraction(0)).toBe(0);
  });
});


describe("level-long SPECIAL stacking (Milestone 7.5 B3)", () => {
  it("holdsLevelLongSpecial: dig claws and ice breath only", () => {
    expect(holdsLevelLongSpecial(initialPowers())).toBe(false);
    for (const k of ["dig", "iceBreath"] as const) expect(holdsLevelLongSpecial(grantPower(initialPowers(), k))).toBe(true);
    for (const k of ["fire", "pound", "sword", "jetpack"] as const) expect(holdsLevelLongSpecial(grantPower(initialPowers(), k))).toBe(false);
  });

  it("documents today's stacking: a fire amber after dig claws takes SPECIAL until it wears off", () => {
    const both = grantPower(grantPower(initialPowers(), "dig"), "fire");
    expect(specialPower(both)).toBe("fire");
    expect(specialPower(tickPowers(both, POWER.durationMs + 1))).toBe("dig");
  });
});

describe("until-hit classic powers (preview)", () => {
  const INF = Number.POSITIVE_INFINITY;

  it("golden, preview off: a classic power is granted for the time given and wears off", () => {
    for (const k of CLASSIC_POWERS) {
      const p = grantPower(initialPowers(), k);
      expect(p.timers[k]).toBe(20000);
      expect(p.grantedMs[k]).toBe(20000);
      expect(grantPower(initialPowers(), k, 24000).timers[k]).toBe(24000);
      expect(hasPower(tickPowers(p, 20000), k)).toBe(false);
      expect(isUntilHit(p, k)).toBe(false);
    }
    expect(grantPower(initialPowers(), "mega").timers.mega).toBe(10000);
  });

  it("granted until-hit, a classic power never runs out by itself", () => {
    for (const k of CLASSIC_POWERS) {
      let p = grantPower(initialPowers(), k, 20000, true);
      expect(hasPower(p, k)).toBe(true);
      expect(isUntilHit(p, k)).toBe(true);
      for (let i = 0; i < 3000; i++) p = tickPowers(p, 100); // 5 minutes
      expect(hasPower(p, k)).toBe(true);
      expect(isUntilHit(p, k)).toBe(true);
    }
  });

  it("Mega and the movement powers ignore the flag", () => {
    expect(grantPower(initialPowers(), "mega", 10000, true).timers.mega).toBe(10000);
    expect(isUntilHit(grantPower(initialPowers(), "mega", 10000, true), "mega")).toBe(false);
    expect(grantPower(initialPowers(), "baby", 20000, true).timers.baby).toBe(INF);
    // Level-long powers are not "until hit": a hit leaves them alone.
    const jet = grantPower(initialPowers(), "jetpack", 20000, true);
    expect(isUntilHit(jet, "jetpack")).toBe(false);
    expect(loseHitPowers(jet)).toBe(jet);
  });

  it("a hit takes the until-hit powers and nothing else", () => {
    let p = grantPower(initialPowers(), "fire", 20000, true);
    p = grantPower(p, "sword", 20000, true);
    p = grantPower(p, "wings");
    p = grantPower(p, "mega");
    const hit = loseHitPowers(p);
    expect(hasPower(hit, "fire")).toBe(false);
    expect(hasPower(hit, "sword")).toBe(false);
    expect(hasPower(hit, "wings")).toBe(true);
    expect(hasPower(hit, "mega")).toBe(true);
    expect(holdsUntilHit(p)).toBe(true);
    expect(holdsUntilHit(hit)).toBe(false);
  });

  it("a hit does not touch timed (preview-off style) powers, and returns the same object when nothing is held", () => {
    const timed = grantPower(initialPowers(), "fire");
    expect(loseHitPowers(timed)).toBe(timed);
    const none = initialPowers();
    expect(loseHitPowers(none)).toBe(none);
  });

  it("losing the last heart still clears them", () => {
    const p = grantPower(grantPower(initialPowers(), "pound", 20000, true), "jetpack");
    const lost = loseTimedPowers(p);
    expect(hasPower(lost, "pound")).toBe(false);
    expect(hasPower(lost, "jetpack")).toBe(true);
  });

  it("a new until-hit fire still sits under a level-long special rule like a timed fire", () => {
    const dig = grantPower(initialPowers(), "dig");
    const p = grantPower(dig, "fire", 20000, true);
    expect(specialPower(p)).toBe("fire");
    expect(hasPower(loseHitPowers(p), "dig")).toBe(true);
    expect(specialPower(loseHitPowers(p))).toBe("dig");
  });
});

describe("grantsUntilHit: a fire picked up over a level-long SPECIAL stays timed", () => {
  it("is until-hit in preview, except fire while dig claws or ice breath is held", async () => {
    const { grantsUntilHit, grantPower, initialPowers } = await import("../../lib/arni/powerups.js");
    const none = initialPowers();
    expect(grantsUntilHit(none, "fire", true)).toBe(true);
    expect(grantsUntilHit(none, "sword", true)).toBe(true);
    expect(grantsUntilHit(none, "fire", false)).toBe(false);
    const dig = grantPower(none, "dig", Infinity);
    expect(grantsUntilHit(dig, "fire", true)).toBe(false);
    expect(grantsUntilHit(dig, "sword", true)).toBe(true);
    // The jet pack isn't a SPECIAL power any more: fire over it lasts until a hit.
    expect(grantsUntilHit(grantPower(none, "jetpack", Infinity), "fire", true)).toBe(true);
  });
});
