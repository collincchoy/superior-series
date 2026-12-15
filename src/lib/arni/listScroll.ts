/**
 * The hub boards' scrollable lists (Best Times, Missing Trophies): which rows
 * show, as `top` (the first row shown) with `rows` rows fitting, for keys,
 * finger drags and the mouse wheel. Pure, so the scenes only wire input.
 */

/** Finger travel (px, in game space) under which a press counts as a tap. */
export const TAP_SLOP = 12;

/** `top` kept in range: never before the first row, no blank rows at the end. */
export function clampTop(top: number, count: number, rows: number): number {
  return Math.min(Math.max(0, count - rows), Math.max(0, top));
}

/** Scroll just enough that `selected` is on screen. */
export function followTop(top: number, selected: number, count: number, rows: number): number {
  if (selected < top) return clampTop(selected, count, rows);
  if (selected >= top + rows) return clampTop(selected - rows + 1, count, rows);
  return clampTop(top, count, rows);
}

/** `top` while dragging: `dy` is the finger's travel since the press (up is negative, showing later rows). */
export function dragTop(startTop: number, dy: number, rowH: number, count: number, rows: number): number {
  return clampTop(startTop + Math.round(-dy / rowH), count, rows);
}

/** `top` after one wheel event: a row per notch, by the sign of `deltaY`. */
export function wheelTop(top: number, deltaY: number, count: number, rows: number): number {
  return clampTop(top + Math.sign(deltaY), count, rows);
}

/** True when a press moved so little it is a tap, not a drag. */
export function isTap(dx: number, dy: number, slop = TAP_SLOP): boolean {
  return Math.abs(dx) < slop && Math.abs(dy) < slop;
}

/** The list index of the row under game-space `y` (rows centred from `listTop`, `rowH` apart), or -1. */
export function rowAt(y: number, listTop: number, rowH: number, top: number, rows: number, count: number): number {
  const k = Math.floor((y - (listTop - rowH / 2)) / rowH);
  if (k < 0 || k >= rows) return -1;
  const i = top + k;
  return i < count ? i : -1;
}
