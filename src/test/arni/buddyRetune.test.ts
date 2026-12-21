import { describe, expect, it } from "vitest";
import { BABIES, babiesIn } from "../../lib/arni/babies.js";
import {
  PERK_TABLE,
  buddyPerk,
  canBeBuddy,
  hitKnock,
  knockedBack,
  perkAbility,
  perkDescription,
  perksFor,
  pushScale,
  radarGoal,
  scaleWind,
  startHealth,
  startPerks,
} from "../../lib/arni/buddy.js";
import { applyHurt, applyShove, initialPlayer } from "../../lib/arni/player.js";
import { NO_UPGRADES } from "../../lib/arni/shop.js";
import { eggKey } from "../../lib/arni/nest.js";
import { SAVE_KEY, emptySave, recordWin, storeSave } from "../../lib/arni/save.js";
import { loadPreviewSave } from "../../lib/arni/saveStore.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { waterSurfaceRows } from "../../lib/arni/water.js";
import {
  ROCCO_BUTTON_FACE,
  ROCCO_COOLDOWN_MS,
  canRoar,
  cooldownSeconds,
  roccoCooldownFace,
  specialFaceWithRocco,
  tickCooldown,
} from "../../lib/arni/roccoBeam.js";
import { TIMED_POWERS, specialButtonFace, type TimedPower } from "../../lib/arni/powerups.js";
import { TUNING } from "../../lib/arni/tuning.js";

const TIERS = ["common", "rare", "super"] as const;

describe("E4: the goat kid is sure-footed", () => {
  const kid = babiesIn("goat")[0];

  it("its perk is no longer the head-start heart", () => {
    expect(buddyPerk(kid)).toBe("sureFooted");
  });

  it("it adds no bonus heart at any rarity, with or without the shop's 4th heart", () => {
    expect(startHealth(NO_UPGRADES)).toEqual({ hearts: 3, maxHearts: 3, invulnMs: 0 });
    expect(startHealth({ ...NO_UPGRADES, extraHeart: true }).hearts).toBe(4);
    for (const b of BABIES.filter((x) => x.species === "goat")) expect(perksFor(b).perk).toBe("sureFooted");
  });

  it("takes no knockback from a hit, at every rarity; every other buddy (and none) is knocked back as before", () => {
    for (const t of TIERS) expect(hitKnock("sureFooted", t, false)).toBe(0);
    expect(hitKnock("fluff", "common", false)).toBe(1);
    expect(hitKnock(null, "common", false)).toBe(1);
  });

  it("still gets popped off a hazard tile (spikes), or he would sit on them and bleed hearts", () => {
    expect(hitKnock("sureFooted", "common", true)).toBe(1);
  });

  it("wind and screams push half as hard, a quarter for a rare and not at all for a super-rare; nobody else's push changes", () => {
    expect(pushScale("sureFooted", "common")).toBe(0.5);
    expect(pushScale("sureFooted", "rare")).toBe(0.25);
    expect(pushScale("sureFooted", "super")).toBe(0);
    for (const p of ["magnet", "radar", "fluff", "tough", "catch", "roar", null] as const) expect(pushScale(p, "common")).toBe(1);
    // A scream's shove at half power is half the speed.
    const p = initialPlayer();
    expect(applyShove(p, 1, 0.5).vx).toBe(TUNING.shoveX * 0.5);
  });

  it("a super-rare goat's Arni ignores a scream completely: no stun, no hop, no stop", () => {
    const p = { ...initialPlayer(), grounded: true, vx: 200 };
    expect(applyShove(p, 1, pushScale("sureFooted", "super"))).toBe(p);
    const crouched = { ...p, pose: "crouch" as const };
    expect(applyShove(crouched, -1, 0)).toBe(crouched);
    // And a headwind is gone, but a tailwind still helps.
    expect(scaleWind({ x: -1, y: 0 }, 0, 1)?.x).toBeCloseTo(0);
    const tail = { x: 1, y: 0 };
    expect(scaleWind(tail, 0, 1)).toBe(tail);
  });

  it("halves a headwind or a shove off the ledge he faces, never a tailwind, and keeps an updraft's lift", () => {
    // Moving or facing right (dir 1): a wind blowing left is against him.
    expect(scaleWind({ x: -1, y: 0 }, 0.5, 1)).toEqual({ x: -0.5, y: 0 });
    expect(scaleWind({ x: 0.8, y: 0 }, 0.5, -1)).toEqual({ x: 0.4, y: 0 });
    // A tailwind is left whole (the reachability model gives levels the extra reach).
    const tail = { x: 1, y: 0 };
    expect(scaleWind(tail, 0.5, 1)).toBe(tail);
    const tailL = { x: -0.7, y: 0 };
    expect(scaleWind(tailL, 0.5, -1)).toBe(tailL);
    // An updraft's lift is left alone, whichever way he faces.
    const up = { x: 0, y: -1 };
    expect(scaleWind(up, 0.5, 1)).toBe(up);
    expect(scaleWind(undefined, 0.5, 1)).toBeUndefined();
    const w = { x: -1, y: 0 };
    expect(scaleWind(w, 1, 1)).toBe(w);
  });

  it("knockedBack: a sure-footed buddy leaves Arni exactly as he was; anyone else flings him as applyHurt does", () => {
    const p = { ...initialPlayer(), grounded: true, vx: 120 };
    expect(knockedBack(p, 1, 1, "sureFooted", "common")).toBe(p);
    expect(knockedBack(p, 1, 2, "sureFooted", "super")).toBe(p);
    expect(knockedBack(p, 1, 1, "fluff", "common")).toEqual(applyHurt(p, 1, 1));
    expect(knockedBack(p, 1, 1, null)).toEqual(applyHurt(p, 1, 1));
    expect(knockedBack(p, 1, 1, "sureFooted", "common", true)).toEqual(applyHurt(p, 1, 1)); // a spike pops him
    expect(knockedBack(p, 1, 1, null).vx).toBe(-TUNING.hurtKnockbackX);
  });

  describe("a saved goat kid buddy keeps its place when the preview save loads", () => {
    class Mem {
      data = new Map<string, string>();
      getItem(k: string) {
        return this.data.get(k) ?? null;
      }
      setItem(k: string, v: string) {
        this.data.set(k, v);
      }
      removeItem(k: string) {
        this.data.delete(k);
      }
    }
    const won = recordWin(emptySave("w1-1"), "w3b-1", { coins: 0, eggs: [false, false, false], trophies: { goal: true, eggs: false, coins: false, foes: false } }, null);

    it("through storeSave and the loader (the current v2 save)", () => {
      const mem = new Mem();
      storeSave(mem, { ...won, hatched: { [eggKey("w3b-1", "goal")]: kid.id }, buddy: kid.id });
      const loaded = loadPreviewSave(mem);
      expect(loaded.buddy).toBe(kid.id);
      expect(canBeBuddy(loaded, kid.id)).toBe(true);
      expect(buddyPerk(babiesIn("goat").filter((b) => b.id === loaded.buddy)[0])).toBe("sureFooted");
    });

    it("from a v2 save written before the accolades (old egg-index key), JSON as it sat in storage", () => {
      const mem = new Mem();
      const raw = JSON.parse(JSON.stringify({ ...won, hatched: { "w3b-1#0": kid.id }, buddy: kid.id })) as Record<string, unknown>;
      mem.setItem(SAVE_KEY, JSON.stringify(raw));
      const loaded = loadPreviewSave(mem);
      expect(loaded.buddy).toBe(kid.id);
      expect(loaded.hatched[eggKey("w3b-1", "goal")]).toBe(kid.id);
    });

    it("a v1 (live) save has no buddy, and the preview save starts empty", () => {
      const mem = new Mem();
      mem.setItem("arni-save", JSON.stringify({ unlocked: ["w1-1"] }));
      expect(loadPreviewSave(mem).buddy).toBeNull();
    });
  });

  it("the perk text says sure-footed, not golden hearts", () => {
    for (const b of BABIES.filter((x) => x.species === "goat")) {
      expect(perkDescription(b)).toMatch(/^Sure-footed:/);
      expect(perkAbility(b)).toMatch(/knock/i);
      expect(perkAbility(b)).toMatch({ common: /half as hard/, rare: /a quarter as hard/, super: /don't push you at all/, legendary: /never/, special: /never/ }[b.rarity]);
      expect(perkAbility(b)).not.toMatch(/golden|heart/i);
    }
  });

  it("the perk table carries the numbers, not just the code", () => {
    for (const t of TIERS) {
      expect(PERK_TABLE[t].sureKnock).toBe(0);
    }
    expect(TIERS.map((t) => PERK_TABLE[t].surePush)).toEqual([0.5, 0.25, 0]);
    expect(startPerks("sureFooted").perk).toBe("sureFooted");
  });
});

describe("E4: the bolt-baby's radar points at what trophy is still missing", () => {
  const view = { left: 0, right: 1000, top: 0, bottom: 600 };
  const from = { x: 500, y: 300 };
  const egg = { x: 700, y: 300, id: "0" };
  const farEgg = { x: 3000, y: 300, id: "1" };
  const minion = { x: 800, y: 300 };
  const farMinion = { x: 3200, y: 300 };
  const exit = { x: 900, y: 300 };
  const farExit = { x: 5000, y: 300 };

  it("eggs first: even when the last minion and the exit are closer", () => {
    const g = radarGoal("rare", [farEgg], minion, exit, view, from);
    expect(g).toMatchObject({ kind: "egg", at: { x: 3000, y: 300 }, onScreen: false });
  });

  it("an egg on screen is pointed at and flagged for the chirp", () => {
    expect(radarGoal("common", [egg], minion, exit, view, from)).toMatchObject({ kind: "egg", onScreen: true, id: "0" });
  });

  it("no eggs left: the last minion; none of that either: the exit", () => {
    expect(radarGoal("rare", [], minion, exit, view, from)).toMatchObject({ kind: "minion", at: minion, onScreen: true });
    expect(radarGoal("rare", [], null, exit, view, from)).toMatchObject({ kind: "exit", at: exit, onScreen: true });
    expect(radarGoal("rare", [], null, null, view, from)).toBeNull();
  });

  it("a common bolt-baby only points at things on screen, a rare or super one at things anywhere", () => {
    expect(radarGoal("common", [farEgg], null, exit, view, from)).toBeNull(); // an egg is still missing: don't jump ahead to the exit
    expect(radarGoal("common", [], farMinion, exit, view, from)).toBeNull();
    expect(radarGoal("common", [], null, farExit, view, from)).toBeNull();
    expect(radarGoal("rare", [], farMinion, exit, view, from)).toMatchObject({ kind: "minion", onScreen: false });
    expect(radarGoal("super", [], null, farExit, view, from)).toMatchObject({ kind: "exit", onScreen: false });
  });

  it("a common sees an on-screen last minion or exit", () => {
    expect(radarGoal("common", [], minion, farExit, view, from)).toMatchObject({ kind: "minion" });
    expect(radarGoal("common", [], null, exit, view, from)).toMatchObject({ kind: "exit" });
  });

  it("the perk text names the order", () => {
    const first = (r: "common" | "rare" | "super") => BABIES.find((b) => b.species === "bolt" && b.rarity === r)!;
    for (const r of ["common", "rare", "super"] as const) {
      const t = perkAbility(first(r));
      expect(t).toMatch(/egg/i);
      expect(t).toMatch(/exit/i);
    }
    expect(perkAbility(first("common"))).not.toMatch(/off screen|anywhere/i);
    expect(perkAbility(first("rare"))).toMatch(/off screen|anywhere/i);
  });
});

describe("E4: Rocco's beam cooldown", () => {
  const timersWith = (on: Partial<Record<TimedPower, number>> = {}): Record<TimedPower, number> => {
    const t = {} as Record<TimedPower, number>;
    for (const k of TIMED_POWERS) t[k] = on[k] ?? 0;
    return t;
  };

  it("is about 1 second", () => {
    expect(ROCCO_COOLDOWN_MS).toBe(1000);
  });

  it("canRoar waits for the cooldown (and no cooldown means as before)", () => {
    expect(canRoar("roar", null, false)).toBe(true);
    expect(canRoar("roar", null, false, 0)).toBe(true);
    expect(canRoar("roar", null, false, 1)).toBe(false);
    expect(canRoar("roar", null, false, ROCCO_COOLDOWN_MS)).toBe(false);
  });

  it("ticks down to zero and stays there", () => {
    expect(tickCooldown(6000, 1000)).toBe(5000);
    expect(tickCooldown(300, 1000)).toBe(0);
    expect(tickCooldown(0, 16)).toBe(0);
  });

  it("shows whole seconds left, rounded up, and nothing at zero", () => {
    expect(cooldownSeconds(6000)).toBe(6);
    expect(cooldownSeconds(5001)).toBe(6);
    expect(cooldownSeconds(1)).toBe(1);
    expect(cooldownSeconds(0)).toBe(0);
  });

  it("the SPECIAL button shows Rocco dimmed with the seconds while he recharges", () => {
    const none = timersWith();
    const face = specialFaceWithRocco(none, false, 4200);
    expect(face).not.toBeNull();
    expect(face).toEqual(roccoCooldownFace(4200));
    expect(face?.icon).toBe("baby-rocco");
    expect(face?.label).toBe("5s");
    expect(face?.color).not.toBe(ROCCO_BUTTON_FACE.color);
    // Charged again: the ready face; nothing cooling and not ready (the beam is running): hidden, as before.
    expect(specialFaceWithRocco(none, true, 0)).toBe(ROCCO_BUTTON_FACE);
    expect(specialFaceWithRocco(none, false, 0)).toBeNull();
  });

  it("a power-up's own face still wins over the cooldown face", () => {
    const fire = timersWith({ fire: 5000 });
    expect(specialFaceWithRocco(fire, false, 3000)).toEqual(specialButtonFace(fire));
  });

  it("no Rocco (cooldown 0, not ready) is exactly the old button (live equivalence)", () => {
    const t = timersWith({ fire: 3000 });
    expect(specialFaceWithRocco(t, false)).toEqual(specialButtonFace(t));
    expect(specialFaceWithRocco(undefined, false)).toEqual(specialButtonFace(undefined));
  });
});

describe.each(TIERS)("E4: levels stay reachable with a %s goat kid's wind rule (a weaker headwind, a tailwind whole)", (tier) => {
  const goat = { ...jumpReach(), headwind: PERK_TABLE[tier].surePush };

  it("the rule only ever adds reach, never takes any away", () => {
    // Everything the normal rules reach, the goat rule reaches: the lint reports nothing new, level by level.
    for (const def of LEVELS) {
      const level = parseLevel(def.rows);
      const rows = def.water ? waterSurfaceRows(def.water).map((r) => Math.ceil(r)) : [undefined];
      for (const row of rows) {
        const normal = unreachableThings(level, jumpReach(), row).map((u) => `${u.what} ${u.tx},${u.ty}`);
        const withGoat = unreachableThings(level, goat, row).map((u) => `${u.what} ${u.tx},${u.ty}`);
        expect(withGoat.filter((k) => normal.indexOf(k) < 0), `${def.id} row ${row}`).toEqual([]);
      }
    }
  });

  it("every level, its preview map included, has everything reachable with the goat rule", () => {
    for (const def of LEVELS) {
      const rows = def.water ? waterSurfaceRows(def.water).map((r) => Math.ceil(r)) : [undefined];
      for (const row of rows) expect(unreachableThings(parseLevel(def.rows), goat, row), `${def.id} row ${row}`).toEqual([]);
      if (def.previewRows) for (const row of rows) expect(unreachableThings(parseLevel(def.previewRows), goat, row), `${def.id} preview row ${row}`).toEqual([]);
    }
  });
});
