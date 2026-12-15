import { describe, expect, it } from "vitest";
import { clampTop, dragTop, followTop, isTap, rowAt, wheelTop } from "../../lib/arni/listScroll";

describe("listScroll: the hub boards' scrollable lists (touch, wheel, keys)", () => {
  it("clampTop never starts before the first row or leaves blank rows at the end", () => {
    expect(clampTop(-2, 20, 6)).toBe(0);
    expect(clampTop(99, 20, 6)).toBe(14);
    expect(clampTop(3, 4, 6)).toBe(0);
    expect(clampTop(5, 20, 6)).toBe(5);
  });

  it("followTop scrolls just enough to keep the selection on screen", () => {
    expect(followTop(0, 3, 20, 6)).toBe(0);
    expect(followTop(0, 6, 20, 6)).toBe(1);
    expect(followTop(10, 4, 20, 6)).toBe(4);
    expect(followTop(10, 12, 20, 6)).toBe(10);
    expect(followTop(0, 19, 20, 6)).toBe(14);
  });

  it("dragTop: dragging a finger up shows later rows, a row per row-height", () => {
    expect(dragTop(0, -70, 70, 20, 6)).toBe(1);
    expect(dragTop(0, -150, 70, 20, 6)).toBe(2);
    expect(dragTop(5, 140, 70, 20, 6)).toBe(3);
    expect(dragTop(0, 300, 70, 20, 6)).toBe(0);
    expect(dragTop(0, -9999, 70, 20, 6)).toBe(14);
    expect(dragTop(0, -30, 70, 20, 6)).toBe(0);
  });

  it("wheelTop scrolls a row per notch either way", () => {
    expect(wheelTop(3, 100, 20, 6)).toBe(4);
    expect(wheelTop(3, -100, 20, 6)).toBe(2);
    expect(wheelTop(0, -100, 20, 6)).toBe(0);
    expect(wheelTop(14, 100, 20, 6)).toBe(14);
    expect(wheelTop(3, 0, 20, 6)).toBe(3);
  });

  it("isTap: a press that barely moves is a tap, a drag is not", () => {
    expect(isTap(0, 0)).toBe(true);
    expect(isTap(5, -6)).toBe(true);
    expect(isTap(0, 20)).toBe(false);
    expect(isTap(-20, 0)).toBe(false);
  });

  it("rowAt finds the list row under a point, or -1", () => {
    // Rows centred at 190, 260, …, each 70 tall; showing rows 4.. of 20, 6 at a time.
    expect(rowAt(190, 190, 70, 4, 6, 20)).toBe(4);
    expect(rowAt(156, 190, 70, 4, 6, 20)).toBe(4);
    expect(rowAt(226, 190, 70, 4, 6, 20)).toBe(5);
    expect(rowAt(190 + 5 * 70, 190, 70, 4, 6, 20)).toBe(9);
    expect(rowAt(150, 190, 70, 4, 6, 20)).toBe(-1);
    expect(rowAt(190 + 6 * 70, 190, 70, 4, 6, 20)).toBe(-1);
    // Fewer rows than fit: below the last one is nothing.
    expect(rowAt(190 + 2 * 70, 190, 70, 0, 6, 2)).toBe(-1);
  });
});
