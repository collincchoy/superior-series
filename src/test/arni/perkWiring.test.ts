import { describe, expect, it } from "vitest";
import { BUBBLE_HOME_AFTER_MS, bubbleHomes, checkpointPerks, magnetPullsAmber, magnetRadius, startHealth, startPerks } from "../../lib/arni/buddy.js";
import { damage, heartSlots, initialHealth } from "../../lib/arni/health.js";
import { NO_UPGRADES } from "../../lib/arni/shop.js";

// The pure halves of the perk wiring the scenes call: LevelScene's checkpoint
// hook, Pickups' amber-bubble pull and HudScene's heart row.

const A = { tx: 4, ty: 7 };
const B = { tx: 30, ty: 7 };
const noFlash = <T extends { invulnMs: number }>(h: T): T => ({ ...h, invulnMs: 0 });

describe("checkpointPerks (LevelScene's checkpoint hook)", () => {
  it("regrows a super woolly's fluff on the first light only", () => {
    const used = { ...startPerks("fluff", "super"), fluffLeft: 0 };
    const h = initialHealth();
    const first = checkpointPerks([], A, used, h);
    expect(first.lit).toEqual(["4,7"]);
    expect(first.state.fluffLeft).toBe(1);
    expect(first.cheer).toBe(true);
    expect(first.health).toBe(h);
    // Spent again, then the same checkpoint relit: no farming.
    const again = checkpointPerks(first.lit, A, { ...first.state, fluffLeft: 0 }, h);
    expect(again.state.fluffLeft).toBe(0);
    expect(again.cheer).toBe(false);
    expect(again.lit).toEqual(["4,7"]);
    // A new checkpoint regrows it.
    expect(checkpointPerks(again.lit, B, again.state, h).state.fluffLeft).toBe(1);
  });

  it("gives a rare goat kid's golden heart back once, at full hearts, and the HUD needs an update", () => {
    const st = startPerks("bonusHeart", "rare");
    const lost = noFlash(damage(startHealth("bonusHeart", NO_UPGRADES, "rare")).health);
    expect(lost.hearts).toBe(3);
    const r = checkpointPerks([], A, st, lost);
    expect(r.health.hearts).toBe(4);
    expect(r.cheer).toBe(true);
    expect(r.health).not.toBe(lost);
    // Lost again: the next checkpoint doesn't bring it back.
    const lostAgain = noFlash(damage(r.health).health);
    const next = checkpointPerks(r.lit, B, r.state, lostAgain);
    expect(next.health).toBe(lostAgain);
    expect(next.cheer).toBe(false);
  });

  it("does nothing (and doesn't cheer) when no perk has anything to regrow", () => {
    const st = startPerks(null);
    const h = initialHealth();
    const r = checkpointPerks([], A, st, h);
    expect(r.state).toBe(st);
    expect(r.health).toBe(h);
    expect(r.cheer).toBe(false);
    expect(r.lit).toEqual(["4,7"]);
  });
});

describe("bubbleHomes (Pickups' power-up bubbles)", () => {
  const superMagnet = { on: true, amber: magnetPullsAmber("super"), radius: magnetRadius("super") };
  const rareMagnet = { on: true, amber: magnetPullsAmber("rare"), radius: magnetRadius("rare") };

  it("every bubble drifts home after a short wait, magnet or not", () => {
    expect(bubbleHomes(BUBBLE_HOME_AFTER_MS - 1, 10_000, null)).toBe(false);
    expect(bubbleHomes(BUBBLE_HOME_AFTER_MS + 1, 10_000, null)).toBe(true);
  });

  it("a super raptor pulls a fresh bubble in its reach right away", () => {
    expect(superMagnet.amber).toBe(true);
    expect(bubbleHomes(0, superMagnet.radius, superMagnet)).toBe(true);
    expect(bubbleHomes(0, superMagnet.radius + 1, superMagnet)).toBe(false);
  });

  it("a rare raptor doesn't pull amber bubbles, and neither does a switched-off magnet", () => {
    expect(bubbleHomes(0, 10, rareMagnet)).toBe(false);
    expect(bubbleHomes(0, 10, { ...superMagnet, on: false })).toBe(false);
  });
});

describe("heartSlots (HudScene's heart row)", () => {
  const show = (max: number, cur: number) => heartSlots(max, cur).map((s) => (s.visible ? s.texture : "-"));

  it("has room for two golden hearts, hidden until earned", () => {
    expect(show(3, 3)).toEqual(["heart-full", "heart-full", "heart-full", "-", "-"]);
    expect(show(3, 2)).toEqual(["heart-full", "heart-full", "heart-empty", "-", "-"]);
  });

  it("shows one golden heart, then a super goat kid's second", () => {
    expect(show(3, 4)).toEqual(["heart-full", "heart-full", "heart-full", "heart-bonus", "-"]);
    expect(show(3, 5)).toEqual(["heart-full", "heart-full", "heart-full", "heart-bonus", "heart-bonus"]);
  });

  it("works on top of the shop's 4th heart", () => {
    expect(show(4, 6)).toEqual(["heart-full", "heart-full", "heart-full", "heart-full", "heart-bonus", "heart-bonus"]);
  });
});
