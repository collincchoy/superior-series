import { describe, it, expect } from "vitest";
import { ASSETS } from "../../lib/arni/assets.js";
import {
  bookPages,
  buddyPerk,
  catchSpot,
  catchFall,
  BUDDY_REST_GAP,
  BUDDY_SIZE,
  canBeBuddy,
  claimFirstBuddy,
  currentBuddy,
  guardHit,
  isSafeGround,
  magnetStep,
  MAGNET,
  powerDuration,
  setBuddy,
  startHealth,
  startPerks,
  tryCatch,
} from "../../lib/arni/buddy.js";
import { babiesIn, babyById } from "../../lib/arni/babies.js";
import { hatchNext, nestCrowd } from "../../lib/arni/nest.js";
import { emptySave, recordWin, type SaveData } from "../../lib/arni/save.js";
import { initialHealth, hasBonusHeart, isInvulnerable } from "../../lib/arni/health.js";
import { POWER } from "../../lib/arni/powerups.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";

const ALL = { eggs: [true, true, true], coins: 0, trophies: { goal: true, eggs: true, coins: false, foes: true } };

/** A save with `n` jungle babies hatched (eggs from w1-1.., in order). */
function withJungle(n: number): SaveData {
  let s = ["w1-1", "w1-2", "w1-3", "w1-4", "w1-5"].reduce((acc, id) => recordWin(acc, id, ALL, null), emptySave("w1-1"));
  for (let i = 0; i < n; i++) s = hatchNext(s, 0.5)!.save;
  return s;
}
const hatchedIds = (s: SaveData) => Object.keys(s.hatched).map((k) => s.hatched[k]);

describe("picking a buddy", () => {
  it("any hatched baby can be the buddy, even the very first", () => {
    const one = withJungle(1);
    const id = hatchedIds(one)[0];
    expect(canBeBuddy(one, id)).toBe(true);
    const notHatched = babiesIn("jungle").filter((b) => hatchedIds(one).indexOf(b.id) < 0)[0].id;
    expect(canBeBuddy(one, notHatched)).toBe(false);
    expect(canBeBuddy(one, "no-such-baby")).toBe(false);
  });

  it("the first baby ever hatched becomes the buddy; later ones don't replace it", () => {
    const one = withJungle(1);
    const first = hatchedIds(one)[0];
    const s = claimFirstBuddy(one, first);
    expect(s.buddy).toBe(first);
    const two = withJungle(2);
    expect(claimFirstBuddy({ ...two, buddy: first }, hatchedIds(two)[1]).buddy).toBe(first);
  });

  it("sets and clears the buddy, refusing one that isn't allowed", () => {
    const s = withJungle(3);
    const id = hatchedIds(s)[1];
    const withBuddy = setBuddy(s, id);
    expect(withBuddy.buddy).toBe(id);
    expect(currentBuddy(withBuddy)!.id).toBe(id);
    expect(setBuddy(withBuddy, null).buddy).toBeNull();
    const notHatched = babiesIn("jungle").filter((b) => hatchedIds(s).indexOf(b.id) < 0)[0].id;
    expect(setBuddy(s, notHatched).buddy).toBeNull();
  });

  it("the buddy follows Arni, so it isn't one of the babies around the nest", () => {
    const s = setBuddy(withJungle(15), hatchedIds(withJungle(15))[14]);
    const crowd = nestCrowd(s, 12, () => 0.5);
    expect(crowd.map((b) => b.id)).not.toContain(s.buddy);
    expect(crowd).toHaveLength(12);
  });

  it("the perk comes from the buddy's species", () => {
    const s = withJungle(3);
    expect(buddyPerk(null)).toBeNull();
    expect(buddyPerk(babyById(hatchedIds(s)[0])!)).toBe("magnet");
    expect(buddyPerk(babiesIn("factory")[0])).toBe("radar");
    expect(buddyPerk(babiesIn("peaks")[0])).toBe("fluff");
    expect(buddyPerk(babiesIn("lagoon")[0])).toBe("longPowers");
    expect(buddyPerk(babiesIn("sky")[0])).toBe("catch");
    expect(buddyPerk(babiesIn("goat")[0])).toBe("bonusHeart");
  });
});

describe("buddy perks", () => {
  it("woolly fluff guard blocks the first hit of the level, and only the first", () => {
    let st = startPerks("fluff");
    const h = initialHealth();
    const first = guardHit(st, h);
    expect(first.blocked).toBe(true);
    expect(first.health.hearts).toBe(h.hearts);
    expect(isInvulnerable(first.health)).toBe(true);
    st = first.state;
    expect(guardHit(st, h).blocked).toBe(false);
    expect(guardHit(startPerks("magnet"), h).blocked).toBe(false);
    // Already flashing from a hit: nothing to block, and the guard is kept.
    const flashing = { ...h, invulnMs: 500 };
    const r = guardHit(startPerks("fluff"), flashing);
    expect(r.blocked).toBe(false);
    expect(r.state.fluffLeft).toBe(1);
  });

  it("pterodactyl catch saves one fall per level", () => {
    const st = startPerks("catch");
    const once = tryCatch(st);
    expect(once.caught).toBe(true);
    expect(tryCatch(once.state).caught).toBe(false);
    expect(tryCatch(startPerks(null)).caught).toBe(false);
  });

  it("plesiosaur power-ups last 25% longer", () => {
    expect(powerDuration(null)).toBe(POWER.durationMs);
    expect(powerDuration("longPowers")).toBe(POWER.durationMs * 1.25);
  });

  it("goat kid starts each level with a golden bonus heart", () => {
    expect(hasBonusHeart(startHealth("bonusHeart"))).toBe(true);
    expect(hasBonusHeart(startHealth("magnet"))).toBe(false);
  });

  it("raptor coin magnet pulls nearby coins toward Arni, and leaves far ones alone", () => {
    const arni = { x: 0, y: 0 };
    const near = { x: MAGNET.radius - 10, y: 0 };
    const moved = magnetStep(near, arni, 100);
    expect(moved.x).toBeLessThan(near.x);
    expect(moved.x).toBeGreaterThanOrEqual(0);
    const far = { x: MAGNET.radius + 10, y: 0 };
    expect(magnetStep(far, arni, 100)).toEqual(far);
    // Never overshoots.
    expect(magnetStep({ x: 5, y: 0 }, arni, 1000)).toEqual({ x: 0, y: 0 });
  });

  it("a fall is caught back onto safe, solid ground (not thorns, crumble or the air)", () => {
    const level = parseLevel([
      "......",
      "..P...",
      "#^%=##",
    ]);
    expect(isSafeGround(level, 0, 1)).toBe(true); // standing on ground
    expect(isSafeGround(level, 1, 1)).toBe(false); // thorns
    expect(isSafeGround(level, 2, 1)).toBe(false); // crumbles away
    expect(isSafeGround(level, 3, 1)).toBe(true); // a branch holds you
    expect(isSafeGround(level, 1, 0)).toBe(false); // mid-air
  });
});

describe("the Nest Book", () => {
  it("has a page per open area, every baby in roster order, hatched or not", () => {
    const s = withJungle(4);
    const pages = bookPages(s, ["jungle", "factory"]);
    expect(pages.map((p) => p.area)).toEqual(["jungle", "factory"]);
    expect(pages[0].slots.map((x) => x.baby.id)).toEqual(babiesIn("jungle").map((b) => b.id));
    expect(pages[0].slots.filter((x) => x.hatched)).toHaveLength(4);
    expect(pages[0].counter).toBe("Raptors 4/15");
    expect(pages[1].counter).toBe("Bolt-babies 0/15");
  });
});

describe("where the buddy rests", () => {
  it("clears Arni's sprite (tail included) instead of hiding behind it", () => {
    const arniHalf = ASSETS["arni-idle"].width / 2;
    const babyHalf = BUDDY_SIZE / 2;
    expect(BUDDY_REST_GAP).toBeGreaterThanOrEqual(arniHalf + babyHalf);
    // …but stays close enough to read as following him.
    expect(BUDDY_REST_GAP).toBeLessThanOrEqual(arniHalf + babyHalf + 24);
  });
});

describe("where the pterodactyl may put Arni back", () => {
  it("never onto a balloon (it pops)", () => {
    const level = parseLevel(["......", "..P...", "#0####"]);
    expect(isSafeGround(level, 0, 1)).toBe(true);
    expect(isSafeGround(level, 1, 1)).toBe(false);
  });

  const spot = { tx: 10, ty: 5 };
  it("uses the spot when nothing is in the way", () => {
    expect(catchSpot(spot, { chaseFront: null, closedGateRightX: null })).toEqual(spot);
  });
  it("has no spot when there was no safe ground yet", () => {
    expect(catchSpot(null, { chaseFront: null, closedGateRightX: null })).toBeNull();
  });
  it("never puts him behind (or at) a chase front", () => {
    expect(catchSpot(spot, { chaseFront: 10 * TILE_SIZE + 5, closedGateRightX: null })).toBeNull();
    expect(catchSpot(spot, { chaseFront: 10 * TILE_SIZE, closedGateRightX: null })).toBeNull();
    expect(catchSpot(spot, { chaseFront: 9 * TILE_SIZE, closedGateRightX: null })).toEqual(spot);
  });
  it("never puts him outside a closed boss gate (left of it)", () => {
    expect(catchSpot(spot, { chaseFront: null, closedGateRightX: 20 * TILE_SIZE })).toBeNull();
    expect(catchSpot(spot, { chaseFront: null, closedGateRightX: 10 * TILE_SIZE })).toEqual(spot);
  });
});

describe("catching a fall only when there is a spot", () => {
  const spot = { tx: 3, ty: 4 };
  const st = (catchLeft: number) => ({ ...startPerks(null, "common"), catchLeft });
  it("spends the catch when it puts him back", () => {
    const r = catchFall(st(1), spot);
    expect(r.spot).toEqual(spot);
    expect(r.state.catchLeft).toBe(0);
  });
  it("keeps the catch when there is no spot", () => {
    const s = st(1);
    const r = catchFall(s, null);
    expect(r.spot).toBeNull();
    expect(r.state).toBe(s);
  });
  it("does nothing without a catch left", () => {
    const s = st(0);
    expect(catchFall(s, spot)).toEqual({ state: s, spot: null });
  });
});
