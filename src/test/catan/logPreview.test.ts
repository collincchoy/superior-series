import { describe, it, expect } from "vitest";
import {
  isImportantFor,
  shouldPopPreview,
  unreadLevel,
  previewLineIndices,
} from "../../lib/catan/logPreview.js";
import type { LogMeta } from "../../lib/catan/types.js";

const routine = (actor?: string, about?: string[]): LogMeta => ({ level: "routine", actor, about });
const notable = (actor?: string): LogMeta => ({ level: "notable", actor });
const alert = (actor?: string, about?: string[]): LogMeta => ({ level: "alert", actor, about });

describe("isImportantFor", () => {
  it("ignores routine lines", () => {
    expect(isImportantFor(routine("p2"), "p1")).toBe(false);
  });
  it("ignores your own notable lines", () => {
    expect(isImportantFor(notable("p1"), "p1")).toBe(false);
  });
  it("shows other players' notable lines and system notable lines", () => {
    expect(isImportantFor(notable("p2"), "p1")).toBe(true);
    expect(isImportantFor(notable(), "p1")).toBe(true);
  });
  it("shows routine lines that are about you", () => {
    expect(isImportantFor(routine("p2", ["p1"]), "p1")).toBe(true);
  });
  it("always shows alerts, even your own", () => {
    expect(isImportantFor(alert("p1"), "p1")).toBe(true);
  });
  it("treats missing meta as routine", () => {
    expect(isImportantFor(undefined, "p1")).toBe(false);
  });
});

describe("shouldPopPreview", () => {
  it("pops for an important unseen line", () => {
    expect(shouldPopPreview([routine("p2"), notable("p3")], "p1", false)).toBe(true);
  });
  it("does not pop for routine noise", () => {
    expect(shouldPopPreview([routine("p2"), routine("p1")], "p1", false)).toBe(false);
  });
  it("waits while the player is targeting the board, even for alerts", () => {
    expect(shouldPopPreview([alert()], "p1", true)).toBe(false);
  });
});

describe("unreadLevel", () => {
  it("is null with nothing important", () => {
    expect(unreadLevel([routine("p2")], "p1")).toBeNull();
  });
  it("reports the most severe important level", () => {
    expect(unreadLevel([notable("p2"), routine("p2")], "p1")).toBe("notable");
    expect(unreadLevel([notable("p2"), alert()], "p1")).toBe("alert");
  });
  it("counts a line about you as notable", () => {
    expect(unreadLevel([routine("p2", ["p1"])], "p1")).toBe("notable");
  });
});

describe("previewLineIndices", () => {
  it("shows the last three important unseen lines", () => {
    const meta = [notable("p2"), routine("p2"), notable("p2"), notable("p3"), routine("p2"), alert()];
    expect(previewLineIndices(meta, 6, 0, "p1")).toEqual([2, 3, 5]);
  });
  it("only looks at unseen lines", () => {
    const meta = [notable("p2"), routine("p2"), notable("p3")];
    expect(previewLineIndices(meta, 3, 1, "p1")).toEqual([2]);
  });
  it("falls back to the last three lines when nothing unseen is important", () => {
    const meta = [routine("p2"), routine("p2"), routine("p2"), routine("p2")];
    expect(previewLineIndices(meta, 4, 4, "p1")).toEqual([1, 2, 3]);
  });
  it("handles meta shorter than the log", () => {
    expect(previewLineIndices([], 2, 0, "p1")).toEqual([0, 1]);
  });
});
