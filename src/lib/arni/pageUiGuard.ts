/**
 * Keeps presses on the page's own UI (the install guide, the update prompt, the
 * dev panel, the "turn sideways" screen) away from the game behind it.
 *
 * Phaser also listens on `window`, for presses that miss its canvas, and checks
 * them against its buttons by position alone. So a finger scrolling the install
 * guide pressed whatever menu button was behind it. This stops those events at
 * `document`, after the page UI has had them and before `window`.
 *
 * Anything outside `stage` counts as page UI, so new dialogs are covered too.
 * The bars around the picture (the stage's own ancestors) still belong to the game.
 */
export function createPageUiGuard(stage: Node) {
  const onPageUi = (event: Event): boolean => {
    const target = event.target as Node | null;
    return !!target && !stage.contains(target) && !target.contains(stage);
  };
  let mouseDownOnPageUi = false;
  return {
    /** For the capture phase: sees every mouse press, even one the page UI stops itself. */
    capture(event: Event): void {
      if (event.type === "mousedown") mouseDownOnPageUi = onPageUi(event);
    },
    bubble(event: Event): void {
      if (!onPageUi(event)) return;
      // A mouse press can start on the game and end over a dialog: the game must see that end, or the
      // button stays held. A touch always ends on the element it started on.
      if (event.type === "mouseup" && !mouseDownOnPageUi) return;
      event.stopPropagation();
    },
  };
}

export function installPageUiGuard(stage: Node): void {
  const guard = createPageUiGuard(stage);
  document.addEventListener("mousedown", guard.capture, true);
  for (const type of ["touchstart", "touchend", "touchcancel", "mousedown", "mouseup"]) {
    document.addEventListener(type, guard.bubble, { passive: true });
  }
}
