import { describe, it, expect } from "vitest";
import { createPageUiGuard } from "../../lib/arni/pageUiGuard.js";

/** A stand-in DOM node: `contains` walks up the parents, as the real one does. */
class FakeNode {
  constructor(readonly parent: FakeNode | null = null) {}
  contains(other: FakeNode | null): boolean {
    for (let n = other; n; n = n.parent) if (n === this) return true;
    return false;
  }
}

function page() {
  const body = new FakeNode();
  const app = new FakeNode(body);
  const stage = new FakeNode(app);
  const canvas = new FakeNode(stage);
  const dialog = new FakeNode(app);
  const step = new FakeNode(dialog);
  const guard = createPageUiGuard(stage as unknown as Node);
  /** Sends an event the way the page does (capture, then bubble); true when the game's window listeners would see it. */
  const reachesGame = (type: string, target: FakeNode): boolean => {
    let stopped = false;
    const event = { type, target, stopPropagation: () => (stopped = true) } as unknown as Event;
    guard.capture(event);
    guard.bubble(event);
    return !stopped;
  };
  return { body, app, canvas, dialog, step, reachesGame };
}

describe("createPageUiGuard (presses on page dialogs don't reach the game behind them)", () => {
  it("keeps a touch that starts on a dialog from the game, start to end", () => {
    const { step, reachesGame } = page();
    for (const type of ["touchstart", "touchend", "touchcancel"]) expect(reachesGame(type, step)).toBe(false);
  });

  it("keeps a mouse press on a dialog or its backdrop from the game", () => {
    const { dialog, reachesGame } = page();
    expect(reachesGame("mousedown", dialog)).toBe(false);
    expect(reachesGame("mouseup", dialog)).toBe(false);
  });

  it("leaves presses on the game and on the bars around it alone", () => {
    const { body, app, canvas, reachesGame } = page();
    for (const target of [canvas, app, body])
      for (const type of ["touchstart", "touchend", "mousedown", "mouseup"]) expect(reachesGame(type, target)).toBe(true);
  });

  it("lets the game see a mouse press end that began on it, even over a dialog", () => {
    const { canvas, dialog, reachesGame } = page();
    reachesGame("mousedown", canvas);
    expect(reachesGame("mouseup", dialog)).toBe(true);
  });
});
