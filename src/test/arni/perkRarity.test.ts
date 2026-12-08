import { describe, expect, it } from "vitest";
import { BABIES, GOLDEN_BABY, type Baby, type BabySpecies, type Rarity } from "../../lib/arni/babies.js";
import {
  MAGNET,
  PERK_TABLE,
  guardHit,
  magnetPullsAmber,
  magnetRadius,
  magnetStep,
  perkAbility,
  perkAtCheckpoint,
  perkDescription,
  perkTier,
  powerDuration,
  radarTarget,
  startHealth,
  startPerks,
  tryCatch,
} from "../../lib/arni/buddy.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { damage, hasBonusHeart, heal, initialHealth, respawnHealth, tickHealth } from "../../lib/arni/health.js";
import { POWER } from "../../lib/arni/powerups.js";
import { NO_UPGRADES } from "../../lib/arni/shop.js";
import { firstLight } from "../../lib/arni/progress.js";

const TIERS = ["common", "rare", "super"] as const;
const noFlash = (h = initialHealth()) => ({ ...h, invulnMs: 0 });

describe("perk tiers and the one tuning table", () => {
  it("rarity maps to a tier; legendary reads as super", () => {
    expect(perkTier("common")).toBe("common");
    expect(perkTier("rare")).toBe("rare");
    expect(perkTier("super")).toBe("super");
    expect(perkTier("legendary")).toBe("super");
  });

  it("the table holds every number for every tier", () => {
    expect(PERK_TABLE.common.magnetTiles).toBe(3);
    expect(PERK_TABLE.rare.magnetTiles).toBe(5);
    expect(PERK_TABLE.super.magnetTiles).toBe(7);
    expect(PERK_TABLE.common.powerBonus).toBe(0.25);
    expect(PERK_TABLE.rare.powerBonus).toBe(0.4);
    expect(PERK_TABLE.super.powerBonus).toBe(0.6);
  });
});

describe("raptor magnet", () => {
  it("reaches 3 / 5 / 7 tiles", () => {
    expect(magnetRadius("common")).toBe(3 * TILE_SIZE);
    expect(magnetRadius("rare")).toBe(5 * TILE_SIZE);
    expect(magnetRadius("super")).toBe(7 * TILE_SIZE);
    expect(MAGNET.radius).toBe(3 * TILE_SIZE);
  });

  it("a coin 4 tiles away flies in for a rare, not for a common", () => {
    const arni = { x: 0, y: 0 };
    const coin = { x: 4 * TILE_SIZE, y: 0 };
    expect(magnetStep(coin, arni, 100, magnetRadius("common"))).toEqual(coin);
    expect(magnetStep(coin, arni, 100, magnetRadius("rare")).x).toBeLessThan(coin.x);
  });

  it("only the super also pulls amber's power-ups", () => {
    expect(magnetPullsAmber("common")).toBe(false);
    expect(magnetPullsAmber("rare")).toBe(false);
    expect(magnetPullsAmber("super")).toBe(true);
  });
});

describe("bolt-baby radar", () => {
  const view = { left: 0, right: 1000, top: 0, bottom: 600 };
  const from = { x: 500, y: 300 };
  const onScreen = { x: 700, y: 300, id: "0" };
  const farOff = { x: 3000, y: 300, id: "1" };
  const nearOff = { x: 1400, y: 300, id: "2" };

  it("everyone chirps and points at an egg on screen", () => {
    for (const tier of TIERS) expect(radarTarget(tier, [onScreen], view, from)).toEqual({ egg: onScreen, onScreen: true });
  });

  it("a common sees nothing off screen; a rare points to the nearest one", () => {
    expect(radarTarget("common", [farOff, nearOff], view, from)).toBeNull();
    expect(radarTarget("rare", [farOff, nearOff], view, from)).toEqual({ egg: nearOff, onScreen: false });
    expect(radarTarget("super", [farOff], view, from)).toEqual({ egg: farOff, onScreen: false });
  });

  it("an egg on screen wins over a nearer-in-pixels off-screen one", () => {
    const edge = { x: 1010, y: 300, id: "3" };
    expect(radarTarget("rare", [edge, onScreen], view, from)?.egg).toEqual(onScreen);
  });

  it("no eggs left: nothing", () => {
    expect(radarTarget("super", [], view, from)).toBeNull();
  });
});

describe("woolly fluff guard", () => {
  it("blocks 1 / 2 / 1 hits per level", () => {
    expect(startPerks("fluff", "common").fluffLeft).toBe(1);
    expect(startPerks("fluff", "rare").fluffLeft).toBe(2);
    expect(startPerks("fluff", "super").fluffLeft).toBe(1);
  });

  it("a rare blocks two hits, then the third lands", () => {
    let st = startPerks("fluff", "rare");
    let h = initialHealth();
    for (let i = 0; i < 2; i++) {
      const g = guardHit(st, noFlash(h));
      expect(g.blocked).toBe(true);
      st = g.state;
      h = tickHealth(g.health, 10000);
    }
    expect(guardHit(st, h).blocked).toBe(false);
    expect(h.hearts).toBe(3);
  });

  it("a super's guard grows back at a checkpoint, once spent", () => {
    let st = startPerks("fluff", "super");
    st = guardHit(st, initialHealth()).state;
    expect(st.fluffLeft).toBe(0);
    const cp = perkAtCheckpoint(st, initialHealth());
    expect(cp.state.fluffLeft).toBe(1);
  });

  it("a common's and a rare's guard does not grow back", () => {
    for (const r of ["common", "rare"] as const) {
      const st = { ...startPerks("fluff", r), fluffLeft: 0 };
      expect(perkAtCheckpoint(st, initialHealth()).state.fluffLeft).toBe(0);
    }
  });

  it("a super's regrown guard never exceeds its one hit", () => {
    const st = startPerks("fluff", "super");
    expect(perkAtCheckpoint(st, initialHealth()).state.fluffLeft).toBe(1);
  });
});

describe("pterodactyl catch", () => {
  it("catches 1 / 2 / 1 falls per level", () => {
    expect(startPerks("catch", "common").catchLeft).toBe(1);
    expect(startPerks("catch", "rare").catchLeft).toBe(2);
    expect(startPerks("catch", "super").catchLeft).toBe(1);
  });

  it("a rare catches two falls and not a third", () => {
    let st = startPerks("catch", "rare");
    for (let i = 0; i < 2; i++) {
      const c = tryCatch(st);
      expect(c.caught).toBe(true);
      st = c.state;
    }
    expect(tryCatch(st).caught).toBe(false);
  });

  it("a super gets its catch back at every checkpoint", () => {
    let st = startPerks("catch", "super");
    st = tryCatch(st).state;
    expect(tryCatch(st).caught).toBe(false);
    st = perkAtCheckpoint(st, initialHealth()).state;
    expect(tryCatch(st).caught).toBe(true);
  });

  it("a common or rare catch does not come back at a checkpoint", () => {
    const st = { ...startPerks("catch", "rare"), catchLeft: 0 };
    expect(perkAtCheckpoint(st, initialHealth()).state.catchLeft).toBe(0);
  });
});

describe("plesiosaur long powers", () => {
  it("+25% / +40% / +60%", () => {
    expect(powerDuration("longPowers", NO_UPGRADES, "common")).toBeCloseTo(POWER.durationMs * 1.25);
    expect(powerDuration("longPowers", NO_UPGRADES, "rare")).toBeCloseTo(POWER.durationMs * 1.4);
    expect(powerDuration("longPowers", NO_UPGRADES, "super")).toBeCloseTo(POWER.durationMs * 1.6);
  });

  it("stacks with the shop's +20% by multiplying, as before", () => {
    const up = { ...NO_UPGRADES, longerPowers: true };
    expect(powerDuration("longPowers", up, "super")).toBeCloseTo(POWER.durationMs * 1.6 * 1.2);
    expect(powerDuration("longPowers", up)).toBeCloseTo(POWER.durationMs * 1.25 * 1.2);
  });

  it("other perks leave the timer alone whatever the rarity", () => {
    expect(powerDuration("magnet", NO_UPGRADES, "super")).toBe(POWER.durationMs);
  });
});

describe("goat kid head-start", () => {
  it("1 / 1 / 2 golden hearts", () => {
    expect(startHealth("bonusHeart", NO_UPGRADES, "common").hearts).toBe(4);
    expect(startHealth("bonusHeart", NO_UPGRADES, "rare").hearts).toBe(4);
    expect(startHealth("bonusHeart", NO_UPGRADES, "super").hearts).toBe(5);
    expect(hasBonusHeart(startHealth("bonusHeart", NO_UPGRADES, "super"))).toBe(true);
  });

  it("golden hearts sit on top of the shop's 4th heart", () => {
    const up = { ...NO_UPGRADES, extraHeart: true };
    expect(startHealth("bonusHeart", up, "super").hearts).toBe(6);
  });

  it("healing never takes a golden heart away", () => {
    const h = startHealth("bonusHeart", NO_UPGRADES, "super");
    expect(heal(h).hearts).toBe(5);
  });

  it("a rare's golden heart comes back once, at a checkpoint, after it was lost", () => {
    const st = startPerks("bonusHeart", "rare");
    let h = startHealth("bonusHeart", NO_UPGRADES, "rare");
    // Still holding it: a checkpoint doesn't spend the comeback.
    const keep = perkAtCheckpoint(st, h);
    expect(keep.health.hearts).toBe(4);
    expect(keep.state.heartBackLeft).toBe(1);
    // Lose it, then reach a checkpoint.
    h = noFlash(damage(h).health);
    expect(hasBonusHeart(h)).toBe(false);
    const back = perkAtCheckpoint(keep.state, h);
    expect(back.health.hearts).toBe(4);
    expect(hasBonusHeart(back.health)).toBe(true);
    expect(back.state.heartBackLeft).toBe(0);
    // Only once.
    const lost = noFlash(damage(back.health).health);
    expect(perkAtCheckpoint(back.state, lost).health.hearts).toBe(lost.hearts);
  });

  it("the comeback also works after a respawn refilled to normal hearts", () => {
    const st = startPerks("bonusHeart", "rare");
    const h = respawnHealth(startHealth("bonusHeart", NO_UPGRADES, "rare"));
    expect(h.hearts).toBe(3);
    expect(perkAtCheckpoint(st, h).health.hearts).toBe(4);
  });

  it("a hurt Arni gets no free hearts: the comeback waits until he is at full hearts", () => {
    const st = startPerks("bonusHeart", "rare");
    const hurt = { hearts: 1, maxHearts: 3, invulnMs: 0 };
    const r = perkAtCheckpoint(st, hurt);
    expect(r.health).toEqual(hurt);
    expect(r.state.heartBackLeft).toBe(1);
    // Healed back to full later: the next checkpoint returns the golden heart.
    const later = perkAtCheckpoint(r.state, { ...hurt, hearts: 3 });
    expect(later.health.hearts).toBe(4);
    expect(later.state.heartBackLeft).toBe(0);
  });

  it("commons and supers get no comeback", () => {
    for (const r of ["common", "super"] as const) {
      const st = startPerks("bonusHeart", r);
      expect(st.heartBackLeft).toBe(0);
      const h = initialHealth();
      expect(perkAtCheckpoint(st, h).health).toEqual(h);
    }
  });
});

describe("checkpoint hook leaves other perks alone", () => {
  it("magnet, radar, long powers and no perk change nothing", () => {
    for (const p of ["magnet", "radar", "longPowers", "roar", null] as const) {
      const st = startPerks(p, "super");
      const h = initialHealth();
      expect(perkAtCheckpoint(st, h)).toEqual({ state: st, health: h });
    }
  });
});

describe("what this baby's perk says", () => {
  const first = (species: BabySpecies, r: Rarity): Baby => {
    const b = BABIES.find((x) => x.species === species && x.rarity === r);
    if (!b) throw new Error(`no ${r} ${species}`);
    return b;
  };

  it("names the numbers for this rarity", () => {
    expect(perkAbility(first("raptor", "common"))).toMatch(/3 tiles/);
    expect(perkAbility(first("raptor", "rare"))).toMatch(/5 tiles/);
    expect(perkAbility(first("raptor", "super"))).toMatch(/7 tiles/);
    expect(perkAbility(first("raptor", "super"))).toMatch(/amber/i);
    expect(perkAbility(first("woolly", "common"))).toMatch(/blocks 1 hit\b/);
    expect(perkAbility(first("woolly", "rare"))).toMatch(/blocks 2 hits/);
    expect(perkAbility(first("woolly", "super"))).toMatch(/grows back/);
    expect(perkAbility(first("plesio", "rare"))).toMatch(/40%/);
    expect(perkAbility(first("ptero", "rare"))).toMatch(/2 falls/);
    expect(perkAbility(first("ptero", "super"))).toMatch(/checkpoint/);
    expect(perkAbility(first("goat", "super"))).toMatch(/2 golden/);
    expect(perkAbility(first("goat", "rare"))).toMatch(/comes back/);
    expect(perkAbility(first("bolt", "rare"))).toMatch(/off screen/);
    expect(perkAbility(first("bolt", "common"))).not.toMatch(/off screen/);
    expect(perkAbility(first("bolt", "super"))).toMatch(/last banana/);
    expect(perkAbility(first("bolt", "rare"))).not.toMatch(/last banana/);
    expect(perkAbility(first("bolt", "common"))).not.toMatch(/last banana/);
  });

  it("every baby has a non-empty perk line and the description leads with the perk's name", () => {
    for (const b of BABIES) {
      expect(perkAbility(b).length).toBeGreaterThan(5);
      expect(perkDescription(b)).toContain(perkAbility(b));
    }
    expect(perkDescription(first("raptor", "common"))).toMatch(/^Coin magnet/);
  });

  it("Rocco keeps his roar beam", () => {
    const rocco = GOLDEN_BABY;
    expect(perkDescription(rocco)).toMatch(/roar/i);
    expect(perkDescription(rocco)).toMatch(/beam/i);
  });
});

describe("a checkpoint's perk hook runs only the first time it lights", () => {
  it("walking back and forth between two checkpoints doesn't farm regrows", () => {
    const a = { tx: 5, ty: 3 };
    const b = { tx: 20, ty: 3 };
    const one = firstLight([], a);
    expect(one.first).toBe(true);
    const two = firstLight(one.seen, b);
    expect(two.first).toBe(true);
    const back = firstLight(two.seen, a);
    expect(back.first).toBe(false);
    expect(back.seen).toEqual(two.seen);
    expect(firstLight(back.seen, b).first).toBe(false);
  });
});
