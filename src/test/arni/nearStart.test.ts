import { describe, it, expect } from "vitest";
import { LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { chargersNearSpots, walkersNearStart } from "../../lib/arni/level/skyLint.js";

/**
 * Live `rows` (v1's ten, unchanged) that still hold a walker that reaches the start, or a charger with a line onto the
 * start or a checkpoint. Filled in from the first run of this test; the preview maps must be clean.
 */
const WALK = "live map (unchanged): a bunchling on the start floor that reaches Arni if he idles";
const KNOWN_START: Record<string, string> = Object.fromEntries(["w1-5", "w2-1", "w2-2", "w2-3", "w2-5"].map((id) => [id, WALK]));
const CHARGE = "live map (unchanged): a peelback with a charge line onto a checkpoint within its sight range";
const KNOWN_CHARGE: Record<string, string> = Object.fromEntries(["w1-1", "w1-2", "w1-4", "w2-1", "w2-5"].map((id) => [id, CHARGE]));
/** A preview map that keeps one on purpose (keepK2.test.ts pins it): the Ram Halls' ram pen, whose Billy Ram paws for 0.7 s before it charges. */
const KNOWN_PREVIEW_CHARGE: Record<string, string> = { "w3b-2": "the ram pen is the design: the Billy Ram paws 0.7 s first, 3 tiles from the checkpoint" };

const played = () => LEVELS.flatMap((d, i) => [
  ...(d.previewRows ? [{ id: d.id, which: "previewRows", rows: d.previewRows, live: false }] : []),
  ...(i < LIVE_LEVEL_COUNT || !d.previewRows ? [{ id: d.id, which: "rows", rows: d.rows, live: i < LIVE_LEVEL_COUNT }] : []),
]);

describe("walkers and chargers near where Arni waits", () => {
  it("a Peelback with a clear line to the start or a checkpoint is flagged, a Bruiser is not", () => {
    expect(chargersNearSpots(parseLevel(["P.y.....", "########"])).length).toBe(1);
    expect(chargersNearSpots(parseLevel(["P.b.....", "########"])).length).toBe(0);
    expect(chargersNearSpots(parseLevel(["P.......y.", "##########"])).length).toBe(0); // beyond its 7 tiles
    expect(chargersNearSpots(parseLevel(["P.....C..y...", "#############"])).map((c) => c.at)).toContain("checkpoint 6,0");
    expect(chargersNearSpots(parseLevel(["P..#.y..", "########"])).length).toBe(0); // a wall between
  });

  it("no level (live or preview) has a walker that reaches the start while Arni idles, apart from the KNOWN live ones", () => {
    const bad: string[] = [];
    for (const l of played()) {
      const n = walkersNearStart(parseLevel(l.rows));
      if (l.live && KNOWN_START[l.id]) continue;
      for (const w of n) bad.push(`${l.id} ${l.which}: ${w.kind} at ${w.tx},${w.ty}`);
    }
    expect(bad).toEqual([]);
  });

  it("no level has a charger with a line onto the start or a checkpoint, apart from the KNOWN live ones", () => {
    const bad: string[] = [];
    for (const l of played()) {
      const n = chargersNearSpots(parseLevel(l.rows));
      if ((l.live && KNOWN_CHARGE[l.id]) || (!l.live && KNOWN_PREVIEW_CHARGE[l.id])) continue;
      for (const w of n) bad.push(`${l.id} ${l.which}: ${w.kind} at ${w.tx},${w.ty} onto ${w.at}`);
    }
    expect(bad).toEqual([]);
  });

  it("the KNOWN lists name only live levels, and each entry still has a problem", () => {
    const live = LEVELS.slice(0, LIVE_LEVEL_COUNT);
    for (const id of Object.keys(KNOWN_START)) expect(walkersNearStart(parseLevel(live.find((l) => l.id === id)!.rows)).length, id).toBeGreaterThan(0);
    for (const id of Object.keys(KNOWN_PREVIEW_CHARGE)) expect(chargersNearSpots(parseLevel(LEVELS.find((l) => l.id === id)!.rows)).length, id).toBeGreaterThan(0);
    for (const id of Object.keys(KNOWN_CHARGE)) expect(chargersNearSpots(parseLevel(live.find((l) => l.id === id)!.rows)).length, id).toBeGreaterThan(0);
  });
});
