import { describe, expect, it } from "vitest";
import { buddyPerk, guardHit, powerDuration, startHealth, startPerks, tryCatch } from "../../lib/arni/buddy.js";
import { damage, heal, initialHealth, respawnHealth } from "../../lib/arni/health.js";
import { POWER } from "../../lib/arni/powerups.js";
import { upgradesOf } from "../../lib/arni/shop.js";
import { emptySave } from "../../lib/arni/save.js";

/** Preview off means no buddy: these golden values were captured BEFORE perks got rarity. */
describe("perks with no buddy (preview off) are unchanged", () => {
  it("no buddy, no perk, nothing blocked or caught", () => {
    expect(buddyPerk(null)).toBeNull();
    const st = startPerks(null);
    expect(st.perk).toBeNull();
    expect(st.fluffLeft).toBe(0);
    expect(st.catchLeft).toBe(0);
    const h = initialHealth();
    expect(guardHit(st, h)).toEqual({ state: st, health: h, blocked: false });
    expect(tryCatch(st)).toEqual({ state: st, caught: false });
  });

  it("power-up length and starting hearts match v1", () => {
    expect(POWER.durationMs).toBe(20000);
    expect(powerDuration(null)).toBe(20000);
    expect(startHealth(null)).toEqual({ hearts: 3, maxHearts: 3, invulnMs: 0 });
    const up = upgradesOf(emptySave("w1-1"));
    expect(powerDuration(null, up)).toBe(20000);
    expect(startHealth(null, up)).toEqual({ hearts: 3, maxHearts: 3, invulnMs: 0 });
  });

  it("hearts: damage, heal, the golden heart and respawn behave as before", () => {
    const h0 = initialHealth();
    const hurt = damage(h0).health;
    expect(hurt.hearts).toBe(2);
    expect(heal(hurt).hearts).toBe(3);
    const gold = heal(h0);
    expect(gold.hearts).toBe(4);
    expect(heal(gold).hearts).toBe(4);
    expect(respawnHealth(gold).hearts).toBe(3);
  });
});
