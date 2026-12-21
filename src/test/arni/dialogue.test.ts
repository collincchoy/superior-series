import { describe, it, expect } from "vitest";
import { MEET_BRENT } from "../../lib/arni/brent.js";
import type { DialogueScript } from "../../lib/arni/dialogue.js";
import { TYPE_MS_PER_CHAR, advanceDialogue, currentLine, dialogueDone, lineFinished, skipDialogue, startDialogue, tickDialogue, visibleChars } from "../../lib/arni/dialogue.js";

const script: DialogueScript = [
  { speaker: "brent", text: "Hello" },
  { speaker: "stage", text: "(cheers)", sfx: "fan-scream" },
  { speaker: "arni", picture: "way-home" },
  { speaker: "brent", text: "Bye" },
];

describe("dialogue pager", () => {
  it("starts on the first line with nothing typed", () => {
    const s = startDialogue(script);
    expect(dialogueDone(s)).toBe(false);
    expect(currentLine(s)).toBe(script[0]);
    expect(visibleChars(s)).toBe(0);
    expect(lineFinished(s)).toBe(false);
  });

  it("types characters on over time, to the line's length", () => {
    let s = startDialogue(script);
    s = tickDialogue(s, TYPE_MS_PER_CHAR * 2 + 1);
    expect(visibleChars(s)).toBe(2);
    s = tickDialogue(s, 10000);
    expect(visibleChars(s)).toBe(5);
    expect(lineFinished(s)).toBe(true);
  });

  it("advance finishes a typing line first, then moves on", () => {
    let s = startDialogue(script);
    s = tickDialogue(s, TYPE_MS_PER_CHAR);
    s = advanceDialogue(s);
    expect(visibleChars(s)).toBe(5);
    expect(currentLine(s)).toBe(script[0]);
    s = advanceDialogue(s);
    expect(currentLine(s)).toBe(script[1]);
    expect(visibleChars(s)).toBe(0);
  });

  it("an Arni picture line is finished at once", () => {
    let s = startDialogue(script);
    s = advanceDialogue(advanceDialogue(advanceDialogue(advanceDialogue(s))));
    expect(currentLine(s)).toBe(script[2]);
    expect(lineFinished(s)).toBe(true);
    expect(visibleChars(s)).toBe(0);
  });

  it("advancing past the last line ends it, and stays ended", () => {
    let s = startDialogue(script);
    for (let i = 0; i < 20; i++) s = advanceDialogue(s);
    expect(dialogueDone(s)).toBe(true);
    expect(currentLine(s)).toBeNull();
    expect(advanceDialogue(s)).toBe(s);
    expect(tickDialogue(s, 100)).toBe(s);
  });

  it("skip ends it from anywhere", () => {
    expect(dialogueDone(skipDialogue(startDialogue(script)))).toBe(true);
  });

  it("an empty script is done at once", () => {
    expect(dialogueDone(startDialogue([]))).toBe(true);
  });

  it("walks Brent's whole meeting in as many advances as it has lines", () => {
    let s = startDialogue(MEET_BRENT);
    let presses = 0;
    while (!dialogueDone(s)) {
      s = advanceDialogue(s);
      presses++;
      if (lineFinished(s) && !dialogueDone(s)) continue;
    }
    // Each line takes one press to finish typing (if typing) and one to leave.
    expect(presses).toBeGreaterThanOrEqual(MEET_BRENT.length);
    expect(presses).toBeLessThanOrEqual(MEET_BRENT.length * 2);
  });

  it("never mutates the state it was given", () => {
    const s = startDialogue(script);
    tickDialogue(s, 500);
    advanceDialogue(s);
    expect(s.index).toBe(0);
    expect(s.shownMs).toBe(0);
  });
});
