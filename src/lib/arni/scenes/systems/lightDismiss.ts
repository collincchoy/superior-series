import { isTap } from "../../listScroll.js";
import { onTap } from "./tap.js";

/** The parts of a Phaser pointer, object and scene this needs (typed structurally so tests can pass fakes). */
interface Press {
  id: number;
  wasTouch: boolean;
  downTime: number;
  upTime: number;
  wasCanceled: boolean;
  x: number;
  y: number;
  downX: number;
  downY: number;
}
interface Pressable {
  setInteractive(): unknown;
  on(event: string, fn: (pointer: Press) => void): unknown;
}
interface Host {
  input: { on(event: string, fn: (pointer: Press) => void): unknown };
}

/** A mouse press this soon after a touch is the browser repeating that touch. */
const GHOST_MS = 1000;
/** Finger travel (px, in game space) allowed in a tap on the bars. Looser than a list's: nothing there scrolls. */
const BAR_SLOP = 24;

/**
 * Tap outside to close: a press that starts and ends on `backdrop`, or on the
 * bars around the picture. `panels` are made to take presses, so blank space
 * inside the dialog doesn't count as outside. Call it once per scene: with
 * layers, `close` picks the top one.
 */
export function lightDismiss(scene: Host, backdrop: Pressable, panels: readonly Pressable[], close: () => void): void {
  backdrop.setInteractive();
  panels.forEach((p) => p.setInteractive());
  onTap(backdrop, close);

  // The bars are off the canvas, where Phaser hits no objects and only tells the scene.
  // Safari follows a touch there with a mouse press, which would close the next layer too.
  let lastTouch = -Infinity;
  const bars = {
    on(event: string, fn: (pointer: { id: number; wasCanceled?: boolean }) => void) {
      scene.input.on(`${event}outside`, (p) => {
        if (p.wasTouch) lastTouch = Math.max(p.downTime, p.upTime);
        else if (p.downTime - lastTouch < GHOST_MS) return;
        // A touch belongs to where it started, so a swipe from the bars into the game ends "outside" too: only its travel tells.
        fn({ id: p.id, wasCanceled: p.wasCanceled || !isTap(p.x - p.downX, p.y - p.downY, BAR_SLOP) });
      });
    },
  };
  onTap(bars, close);
}
