/** Which left-thumb controls touch screens show (move pad or ◀ ▶ ▼ buttons), remembered in localStorage. */
import type { StorageLike } from "./save.js";
import type { TouchStyle } from "./touch.js";

const KEY = "arni-touch-style";

export function defaultTouchStyle(): TouchStyle {
  return "pad";
}

export function otherTouchStyle(s: TouchStyle): TouchStyle {
  return s === "pad" ? "buttons" : "pad";
}

export function loadTouchStyle(storage: StorageLike): TouchStyle {
  try {
    const raw = storage.getItem(KEY);
    return raw === "buttons" || raw === "pad" ? raw : defaultTouchStyle();
  } catch {
    return defaultTouchStyle();
  }
}

export function storeTouchStyle(storage: StorageLike, s: TouchStyle): void {
  try {
    storage.setItem(KEY, s);
  } catch {
    // blocked storage: the choice just won't persist
  }
}
