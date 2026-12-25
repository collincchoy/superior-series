/** What onTap needs of a Phaser game object (typed structurally so tests can pass a fake). */
interface Tappable {
  on(event: string, fn: (pointer: { id: number; wasCanceled?: boolean }) => void): unknown;
}

/**
 * Calls `fn` when a press both starts and ends on `target`. A bare "pointerup"
 * also fires for a finger that was already down when the menu opened: WHIP
 * opens the Buddy Book, and letting go of it pressed Make buddy underneath.
 * Phaser also sends one when the system takes a touch over (a swipe to leave
 * the app), which isn't a tap either.
 */
export function onTap<T extends Tappable>(target: T, fn: () => void): T {
  // The fingers pressing it, by pointer id: one sliding off mustn't undo another's press.
  const down: Record<number, true> = {};
  target.on("pointerdown", (p) => (down[p.id] = true));
  target.on("pointerout", (p) => delete down[p.id]);
  target.on("pointerup", (p) => {
    if (!down[p.id]) return;
    delete down[p.id];
    if (!p.wasCanceled) fn();
  });
  return target;
}
