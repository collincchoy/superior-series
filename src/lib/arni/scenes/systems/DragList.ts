import Phaser from "phaser";
import { dragTop, isTap, rowAt, wheelTop } from "../../listScroll.js";

export interface DragListOptions {
  /** Centre x and width of the rows (presses outside them are left alone). */
  cx: number;
  width: number;
  /** y of the first row's centre, and the row pitch. */
  listTop: number;
  rowH: number;
  /** How many rows fit. */
  rows: number;
  count: () => number;
  getTop: () => number;
  setTop: (top: number) => void;
  /** A tap (press and release without a drag) on list row `i`. */
  onTap: (i: number) => void;
}

/**
 * A hub board's list scrolled by touch (Best Times, Missing Trophies): drag a
 * finger up or down to scroll, a tap on a row picks it, and the mouse wheel
 * scrolls too. A row starts only on a release that didn't drag, so scrolling
 * never starts a level by accident.
 */
export function wireDragList(scene: Phaser.Scene, o: DragListOptions): void {
  let press: { id: number; x: number; y: number; top: number; dragged: boolean } | null = null;
  const inList = (p: Phaser.Input.Pointer): boolean =>
    Math.abs(p.x - o.cx) <= o.width / 2 && rowAt(p.y, o.listTop, o.rowH, o.getTop(), o.rows, Number.MAX_SAFE_INTEGER) >= 0;

  scene.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
    press = inList(p) ? { id: p.id, x: p.x, y: p.y, top: o.getTop(), dragged: false } : null;
  });
  scene.input.on("pointermove", (p: Phaser.Input.Pointer) => {
    if (!press || p.id !== press.id || !p.isDown) return;
    if (!press.dragged && isTap(p.x - press.x, p.y - press.y)) return;
    press.dragged = true;
    const top = dragTop(press.top, p.y - press.y, o.rowH, o.count(), o.rows);
    if (top !== o.getTop()) o.setTop(top);
  });
  scene.input.on("pointerup", (p: Phaser.Input.Pointer) => {
    const was = press;
    if (!was || p.id !== was.id) return;
    press = null;
    if (was.dragged || !isTap(p.x - was.x, p.y - was.y)) return;
    const i = rowAt(p.y, o.listTop, o.rowH, o.getTop(), o.rows, o.count());
    if (i >= 0 && Math.abs(p.x - o.cx) <= o.width / 2) o.onTap(i);
  });
  scene.input.on("pointerupoutside", () => {
    press = null;
  });
  scene.input.on("wheel", (_p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
    const top = wheelTop(o.getTop(), dy, o.count(), o.rows);
    if (top !== o.getTop()) o.setTop(top);
  });
}
