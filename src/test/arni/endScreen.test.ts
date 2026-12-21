import { describe, it, expect } from "vitest";
import { endButtons, endCardLayout, ENDCARD, timeRowLayout } from "../../lib/arni/victory.js";
import { slotNote, type EndSlot } from "../../lib/arni/endHatch.js";

describe("the end screen's buttons", () => {
  it("is Map on the left and the main action on the right; no Play Again", () => {
    expect(endButtons({ next: true, secret: false, toStatue: false })).toEqual([
      { id: "map", label: "Map", main: false },
      { id: "next", label: "Next Level ▶", main: true },
    ]);
  });

  it("follows a secret exit, or leaves the Keep after the Goat King", () => {
    expect(endButtons({ next: true, secret: true, toStatue: false }).map((b) => b.label)).toEqual(["Map", "Follow it ▶"]);
    expect(endButtons({ next: false, secret: false, toStatue: true }).map((b) => b.id)).toEqual(["map", "keepExit"]);
  });

  it("after Sky Rex the ending is the only button, and without the flag nothing changes", () => {
    expect(endButtons({ next: false, secret: false, toStatue: false, ending: true })).toEqual([{ id: "ending", label: "The ending ▶", main: true }]);
    // Through Starry Night's painting frame: into the painting (the concert) is the only way on, even with eggs missing.
    expect(endButtons({ next: false, secret: false, toStatue: false, concert: true, missing: true })).toEqual([{ id: "concert", label: "Into the painting ▶", main: true }]);
    expect(endButtons({ next: true, secret: false, toStatue: false, ending: false })).toEqual(endButtons({ next: true, secret: false, toStatue: false }));
  });

  it("with nowhere to go next, Map is the main (and only) button", () => {
    expect(endButtons({ next: false, secret: false, toStatue: false })).toEqual([{ id: "map", label: "Map", main: true }]);
  });

  it("the main button is always last, and there's exactly one", () => {
    for (const next of [true, false])
      for (const toStatue of [true, false]) {
        const b = endButtons({ next, secret: false, toStatue });
        expect(b.filter((x) => x.main)).toHaveLength(1);
        expect(b[b.length - 1].main).toBe(true);
        expect(b.some((x) => /again/i.test(x.label))).toBe(false);
      }
  });
});

describe("the end card's layout (sized to what's in it)", () => {
  const short = { blurbW: 120, blurbH: 58, leftHalfW: 58, rightHalfW: 55, artH: 116, notes: true };
  const long = { blurbW: 260, blurbH: 116, leftHalfW: 58, rightHalfW: 55, artH: 116, notes: true };
  const tall = { ...long, blurbH: 120 + 40 };

  it("leaves about as much room under the buttons as the buttons' side margin", () => {
    const l = endCardLayout(short);
    const bottomGap = l.height / 2 - (l.buttonY + ENDCARD.buttonH / 2);
    const sideGap = (ENDCARD.width - (2 * ENDCARD.buttonW + ENDCARD.buttonGap)) / 2;
    expect(Math.abs(bottomGap - sideGap)).toBeLessThanOrEqual(8);
  });

  it("is only as tall as its middle row needs: a short blurb makes a shorter card", () => {
    expect(endCardLayout(short).height).toBeLessThan(540);
    expect(endCardLayout(tall).height).toBeGreaterThan(endCardLayout(short).height);
  });

  it("only makes room for the trophy notes when one shows", () => {
    expect(endCardLayout({ ...short, notes: false }).height).toBeLessThan(endCardLayout(short).height);
  });

  it("puts the time just under the pictures and blurb, and just over the trophies", () => {
    for (const m of [short, long, tall]) {
      const l = endCardLayout(m);
      const rowBottom = l.rowY + Math.max(m.artH, m.blurbH) / 2;
      expect(l.timeY - rowBottom).toBeLessThanOrEqual(32);
      expect(l.timeY).toBeLessThan(l.trophyY - 44);
      expect(l.trophyY - 44 - (l.timeY + 12)).toBeLessThanOrEqual(14);
    }
  });

  it("brings Arni and the boss in beside a short blurb, and keeps them clear of a long one", () => {
    const s = endCardLayout(short);
    const l = endCardLayout(long);
    expect(s.rightX).toBeLessThan(l.rightX);
    expect(-s.leftX).toBeLessThan(-l.leftX);
    for (const [m, o] of [[short, s], [long, l]] as const) {
      expect(o.rightX - m.rightHalfW).toBeGreaterThanOrEqual(m.blurbW / 2 + 16);
      expect(-o.leftX - m.leftHalfW).toBeGreaterThanOrEqual(m.blurbW / 2 + 16);
      expect(o.rightX + m.rightHalfW).toBeLessThanOrEqual(ENDCARD.width / 2 - 12);
    }
  });

  it("the blurb wraps narrower than the gap the widest pictures leave", () => {
    expect(ENDCARD.blurbW / 2 + 16 + ENDCARD.artHalfW).toBeLessThanOrEqual(ENDCARD.width / 2 - 12);
  });
});

describe("the note under each end-screen trophy", () => {
  const slot = (state: EndSlot["state"]): EndSlot => ({ accolade: "goal", key: "w1-1#goal", state, hint: "Finish the level", thisRun: true });

  it("says Tap to hatch! for an earned egg not hatched yet (the player hatches it)", () => {
    expect(slotNote(slot("egg"))).toBe("Tap to hatch!");
  });

  it("says nothing otherwise: no baby name, no hint", () => {
    expect(slotNote(slot("baby"))).toBeUndefined();
    expect(slotNote(slot("missing"))).toBeUndefined();
  });
});

describe("the end card's time row (time · best, New best!, stopwatch)", () => {
  it("is just the time, centred, when there's nothing beside it", () => {
    expect(timeRowLayout({ timeW: 120, tagW: 0, badgeW: 0 })).toEqual({ timeX: 0, tagX: null, badgeX: null });
  });

  it("lays the pieces left to right with a gap, the whole row centred", () => {
    const r = timeRowLayout({ timeW: 240, tagW: 90, badgeW: 80 });
    const g = ENDCARD.timeGap;
    expect(r.tagX! - r.timeX).toBe(240 / 2 + g + 90 / 2);
    expect(r.badgeX! - r.tagX!).toBe(90 / 2 + g + 80 / 2);
    const left = r.timeX - 120;
    const right = r.badgeX! + 40;
    expect(left + right).toBeCloseTo(0);
    expect(right - left).toBeLessThanOrEqual(ENDCARD.width - 24);
  });

  it("skips a missing New best! without leaving a hole", () => {
    const r = timeRowLayout({ timeW: 240, tagW: 0, badgeW: 80 });
    expect(r.tagX).toBeNull();
    expect(r.badgeX! - r.timeX).toBe(120 + ENDCARD.timeGap + 40);
  });

  it("the stopwatch medal fits the time row's height", () => {
    expect(2 * ENDCARD.stopwatchR).toBeLessThanOrEqual(ENDCARD.timeH + ENDCARD.timeToMedals);
  });
});
