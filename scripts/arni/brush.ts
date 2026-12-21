/**
 * Brush strokes for the painted (gallery) art: short, thick, round-capped
 * dashes that follow a flow, merged into a few <path>s per colour. No SVG
 * filters, so it draws the same on Safari 12.5.
 */

/** Small seeded random numbers (mulberry32), so every build gives identical files. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rounds to at most one decimal and drops a trailing ".0". */
export function num(v: number): string {
  const r = Math.round(v * 10) / 10;
  return Object.is(r, -0) ? "0" : String(r);
}

/** Picks one entry of a list. */
export function pick<T>(r: () => number, list: readonly T[]): T {
  return list[Math.min(list.length - 1, Math.floor(r() * list.length))];
}

export interface StrokeStyle {
  color: string;
  width: number;
  opacity?: number;
}

/** Collects strokes, merging all with the same style into one path. */
export class Brush {
  private groups = new Map<string, { style: StrokeStyle; d: string }>();
  /** When set, strokes near the left or right edge are repeated across it, so the art tiles sideways. */
  private wrapWidth: number;
  constructor(wrapWidth = 0) {
    this.wrapWidth = wrapWidth;
  }

  /** A stroke from (x1,y1) to (x2,y2), bowed sideways by `bend` px. */
  line(style: StrokeStyle, x1: number, y1: number, x2: number, y2: number, bend = 0): void {
    this.put(style, x1, y1, x2, y2, bend);
    const w = this.wrapWidth;
    if (!w) return;
    const lo = Math.min(x1, x2) - style.width / 2 - Math.abs(bend);
    const hi = Math.max(x1, x2) + style.width / 2 + Math.abs(bend);
    if (lo < 0) this.put(style, x1 + w, y1, x2 + w, y2, bend);
    if (hi > w) this.put(style, x1 - w, y1, x2 - w, y2, bend);
  }

  /** A stroke starting at (x,y), heading `ang` radians for `len` px. */
  dash(style: StrokeStyle, x: number, y: number, ang: number, len: number, bend = 0): void {
    this.line(style, x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len, bend);
  }

  private put(style: StrokeStyle, x1: number, y1: number, x2: number, y2: number, bend: number): void {
    const key = `${style.color}|${style.width}|${style.opacity ?? 1}`;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const cx = Math.round(dx / 2 - (dy / len) * bend);
    const cy = Math.round(dy / 2 + (dx / len) * bend);
    const seg =
      bend === 0
        ? `M${Math.round(x1)} ${Math.round(y1)}l${Math.round(dx)} ${Math.round(dy)}`
        : `M${Math.round(x1)} ${Math.round(y1)}q${cx} ${cy} ${Math.round(dx)} ${Math.round(dy)}`;
    const g = this.groups.get(key);
    if (g) g.d += seg;
    else this.groups.set(key, { style, d: seg });
  }

  /** The strokes as SVG (in the order each style was first used). Empty string if there are none. */
  svg(): string {
    if (this.groups.size === 0) return "";
    const paths = [...this.groups.values()].map(
      ({ style, d }) =>
        `<path d="${d}" stroke="${style.color}" stroke-width="${num(style.width)}"${style.opacity !== undefined && style.opacity !== 1 ? ` opacity="${style.opacity}"` : ""}/>`,
    );
    return `<g fill="none" stroke-linecap="round">${paths.join("")}</g>`;
  }
}

/** A <clipPath> plus a group that draws `inner` only inside the path `d`. */
export function clipped(id: string, d: string, inner: string): string {
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
}
