import { describe, expect, it } from "vitest";
import { BABIES } from "../../lib/arni/babies.js";
import { BOSS_INFO } from "../../lib/arni/bossInfo.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../../lib/arni/constants.js";
import {
  CREDITS_MADE_BY,
  CREDITS_TESTERS,
  HELPER_SCALE,
  actorPose,
  creditsPlan,
  creditsScroll,
  layoutCredits,
  paintedShare,
  paradeBabies,
  paradeX,
  rowAgeMs,
  type CreditsActor,
  type CreditsEntry,
} from "../../lib/arni/credits.js";
import { emptySave, type SaveData } from "../../lib/arni/save.js";
import { loadedTextures } from "./loadedTextures.js";

const fresh = (): SaveData => emptySave("w1-1");
const keepFound = (): SaveData => ({ ...fresh(), goatKeepFound: true });
const textOf = (e: CreditsEntry) => (e.kind === "boss" ? e.boss : "text" in e ? e.text : "");
const texts = (s: SaveData) => creditsPlan(s).filter((e) => e.kind !== "gap").map(textOf);
const actorsOf = (e: CreditsEntry): readonly CreditsActor[] => ("actors" in e && e.actors ? e.actors : []);
const row = (text: string) => creditsPlan(fresh()).filter((e) => textOf(e) === text)[0];
const framesOf = (a: CreditsActor) => a.acts.flatMap((x) => [...x.frames]);

describe("the credits' words", () => {
  it("opens with the game's name", () => {
    expect(texts(fresh())[0]).toBe("Arni vs. Rex");
  });

  it("says who made it, then the quality assurance team, then the cast", () => {
    const t = texts(fresh());
    expect(CREDITS_MADE_BY).toBe("Collin");
    const made = t.indexOf("Made by Collin");
    const qa = t.indexOf("Quality Assurance");
    expect(made).toBeGreaterThan(0);
    expect(qa).toBeGreaterThan(made);
    expect(t.slice(qa + 1, qa + 1 + CREDITS_TESTERS.length)).toEqual([...CREDITS_TESTERS]);
    expect(t.indexOf("Cast")).toBeGreaterThan(qa + CREDITS_TESTERS.length);
  });

  it("names the three girls, with no placeholders left", () => {
    expect(CREDITS_TESTERS).toEqual(["Makayla Maas", "Ella Maas", "Madi Maas"]);
  });

  it("never names Claude: the little helper at the sides is the only nod", () => {
    expect(texts(keepFound()).join(" ")).not.toMatch(/claude/i);
    const helper = creditsPlan(fresh()).filter((e) => actorsOf(e).some((a) => framesOf(a).some((f) => f.indexOf("family-helper-") === 0)));
    expect(helper.length).toBeGreaterThanOrEqual(3);
  });

  it("the helper is little: about a third of its art's size, wherever it turns up", () => {
    expect(HELPER_SCALE).toBe(0.35);
    for (const e of creditsPlan(keepFound())) for (const a of actorsOf(e)) if (framesOf(a).some((f) => f.indexOf("family-helper-") === 0)) expect(a.scale ?? 1).toBeLessThanOrEqual(HELPER_SCALE);
  });

  it("lets the bosses and the minions introduce themselves, with no heading over them", () => {
    expect(texts(keepFound())).not.toContain("The troublemakers");
    expect(texts(keepFound())).not.toContain("The bosses");
  });

  it("the cast lists the bosses, Sky Rex last of the main ones, and the Goat King only once the Keep is found", () => {
    const boss = (s: SaveData) => creditsPlan(s).flatMap((e) => (e.kind === "boss" ? [e.boss] : []));
    expect(boss(fresh())).toEqual(["rex", "bananaSplit", "plantain", "skyRex"]);
    expect(boss(keepFound())).toEqual(["rex", "bananaSplit", "plantain", "skyRex", "goatKing"]);
    for (const b of boss(keepFound())) expect(BOSS_INFO[b].name.length).toBeGreaterThan(0);
  });

  it("ends with a thank you, and has a parade of babies in it", () => {
    const plan = creditsPlan(fresh());
    expect(textOf(plan[plan.length - 1])).toMatch(/thank/i);
    expect(plan.some((e) => e.kind === "parade")).toBe(true);
  });
});

describe("who acts at the sides", () => {
  it("each girl plays her scene beside her own name", () => {
    const keys = (name: string) => actorsOf(row(name)).flatMap(framesOf);
    expect(keys("Makayla Maas")).toContain("family-makayla-claws-1");
    expect(keys("Madi Maas")).toContain("family-madi-goat-1");
    expect(keys("Ella Maas")).toContain("family-ella-star");
    expect(keys("Ella Maas")).toContain("family-brent-sing");
  });

  it("the bosses come in from different directions, and no two in a row on the same side", () => {
    const rows = creditsPlan(keepFound()).filter((e) => e.kind === "boss");
    const styles = rows.map((e) => actorsOf(e)[0].enter.style);
    expect(new Set(styles).size).toBe(rows.length);
    const sides = rows.map((e) => actorsOf(e)[0].x < VIEW_WIDTH / 2);
    for (let i = 1; i < sides.length; i++) expect(sides[i]).not.toBe(sides[i - 1]);
  });

  it("every frame is a texture the game loads", () => {
    const loaded = loadedTextures();
    for (const e of creditsPlan(keepFound())) for (const a of actorsOf(e)) for (const f of framesOf(a)) expect(loaded.has(f), f).toBe(true);
  });

  it("nobody stands on the words: a resting actor keeps clear of the middle of a named row", () => {
    for (const e of creditsPlan(keepFound())) {
      if (e.kind !== "star") continue;
      for (const a of actorsOf(e)) expect(Math.abs(a.x - VIEW_WIDTH / 2), textOf(e)).toBeGreaterThanOrEqual(230);
    }
  });
});

describe("an actor's pose", () => {
  const walker: CreditsActor = {
    x: 200,
    y: 300,
    enter: { style: "walk", from: "left", atMs: 1000, ms: 2000 },
    acts: [
      { atMs: 0, frames: ["a", "b"], ms: 200 },
      { atMs: 3000, frames: ["c"], ms: 200 },
    ],
  };

  it("waits out of sight, walks in, then stays put", () => {
    expect(actorPose(walker, 0).visible).toBe(false);
    const mid = actorPose(walker, 2000);
    expect(mid.visible).toBe(true);
    expect(mid.x).toBeLessThan(200);
    expect(actorPose(walker, 3000)).toMatchObject({ x: 200, y: 300, frame: "c" });
  });

  it("starts off the side it comes from", () => {
    expect(actorPose(walker, 1000).x).toBeLessThan(0);
    expect(actorPose({ ...walker, enter: { ...walker.enter, from: "right" } }, 1000).x).toBeGreaterThan(VIEW_WIDTH);
  });

  it("swaps frames as it walks", () => {
    expect(actorPose(walker, 1000).frame).not.toBe(actorPose(walker, 1200).frame);
  });

  it("leaves again when it has an exit", () => {
    const a: CreditsActor = { ...walker, exit: { atMs: 4000, ms: 1000, to: "left" } };
    expect(actorPose(a, 4000).x).toBe(200);
    expect(actorPose(a, 4900).x).toBeLessThan(0);
    expect(actorPose(a, 5000).visible).toBe(false);
  });

  it("every actor settles exactly on its spot, upright, whatever its entrance", () => {
    for (const e of creditsPlan(keepFound())) {
      for (const a of actorsOf(e)) {
        const p = actorPose({ ...a, exit: undefined, hop: undefined }, 60000);
        expect(p.x).toBeCloseTo(a.x, 0);
        expect(p.y).toBeCloseTo(a.y, 0);
        expect(p.angle).toBeCloseTo(0, 0);
      }
    }
  });

  it("every named actor has arrived while its row is still on screen", () => {
    for (const l of layoutCredits(creditsPlan(keepFound())).entries) {
      if (l.entry.kind !== "star" && l.entry.kind !== "boss") continue;
      const leaves = rowAgeMs(l.y + VIEW_HEIGHT, l.y);
      for (const a of actorsOf(l.entry)) expect(a.enter.atMs + a.enter.ms, textOf(l.entry)).toBeLessThan(leaves - 1500);
    }
  });
});

describe("the scroll", () => {
  it("lays entries out top to bottom without overlapping", () => {
    const laid = layoutCredits(creditsPlan(fresh()));
    expect(laid.entries.length).toBe(creditsPlan(fresh()).length);
    for (let i = 1; i < laid.entries.length; i++) expect(laid.entries[i].y).toBeGreaterThanOrEqual(laid.entries[i - 1].y + laid.entries[i - 1].height);
  });

  it("rises until the last line has left the top, so the finale has the screen to itself", () => {
    const { total } = layoutCredits(creditsPlan(fresh()));
    expect(creditsScroll(0, total)).toEqual({ offset: 0, done: false });
    expect(creditsScroll(2000, total).offset).toBeGreaterThan(creditsScroll(1000, total).offset);
    const end = creditsScroll(1e9, total);
    expect(end.done).toBe(true);
    expect(end.offset).toBe(total + VIEW_HEIGHT);
  });

  it("is over in under a minute and a quarter (the first viewing can't be skipped)", () => {
    const { total } = layoutCredits(creditsPlan(keepFound()));
    expect(creditsScroll(75000, total).done).toBe(true);
  });

  it("the painted title fills in from nothing to all of it", () => {
    expect(paintedShare(0)).toBe(0);
    expect(paintedShare(4000)).toBeGreaterThan(0);
    expect(paintedShare(20000)).toBe(1);
  });
});

describe("the parade of babies", () => {
  it("the player's own first (Rocco in front), filled out from the roster, no repeats", () => {
    const mine = BABIES.slice(10, 12).map((b) => b.id);
    const hatched: Record<string, string> = {};
    mine.forEach((id, i) => (hatched[`w1-${i}#goal`] = id));
    const ids = paradeBabies({ ...fresh(), hatched });
    expect(ids[0]).toBe("rocco");
    expect(ids.slice(1, 3).sort()).toEqual([...mine].sort());
    expect(ids.length).toBeGreaterThanOrEqual(12);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("walkers cross the screen left to right and wrap round", () => {
    expect(paradeX(0, 1000, 12)).toBeGreaterThan(paradeX(0, 0, 12));
    expect(paradeX(0, 0, 12)).not.toBe(paradeX(1, 0, 12));
    let wrapped = false;
    let prev = paradeX(0, 0, 12);
    for (let t = 100; t < 120000; t += 100) {
      const x = paradeX(0, t, 12);
      if (x < prev) wrapped = true;
      prev = x;
    }
    expect(wrapped).toBe(true);
  });
});
