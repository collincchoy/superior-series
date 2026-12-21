/** Which left-thumb controls touch screens show (move pad or ◀ ▶ ▼ buttons), remembered in localStorage. */
import type { StorageLike } from "./save.js";
import type { TouchStyle } from "./touch.js";

const KEY = "arni-touch-style";

/** With the Arni 2 preview on, before a choice is saved. Preview off ignores this: see bootTouchStyle. */
export function defaultTouchStyle(): TouchStyle {
  return "pad";
}

/** A stored or registry value as a style. Anything unknown means the live game's buttons, never the preview pad. */
export function touchStyleFrom(value: unknown): TouchStyle {
  return value === "pad" ? "pad" : "buttons";
}

export function otherTouchStyle(s: TouchStyle): TouchStyle {
  return s === "pad" ? "buttons" : "pad";
}

/** The switch's words in Settings and the pause menu. Players know the move pad as the joystick. */
export function controlsLabel(s: TouchStyle): string {
  return `Controls: ${s === "pad" ? "Joystick" : "Buttons"}`;
}

export function loadTouchStyle(storage: StorageLike): TouchStyle {
  try {
    const raw = storage.getItem(KEY);
    return raw === "buttons" || raw === "pad" ? raw : defaultTouchStyle();
  } catch {
    return defaultTouchStyle();
  }
}

/** At boot: the move pad is Arni 2 preview only, so with the preview off it's always the ◀ ▶ ▼ buttons. */
export function bootTouchStyle(storage: StorageLike, preview: boolean): TouchStyle {
  return preview ? loadTouchStyle(storage) : "buttons";
}

/** The pause menu's Controls switch: touch screens with the preview on. */
export function canChooseTouchStyle(preview: boolean, touch: boolean): boolean {
  return preview && touch;
}

export function storeTouchStyle(storage: StorageLike, s: TouchStyle): void {
  try {
    storage.setItem(KEY, s);
  } catch {
    // blocked storage: the choice just won't persist
  }
}
