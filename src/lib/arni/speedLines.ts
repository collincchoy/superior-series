/**
 * The speed lines behind a dashing boss (Sky Rex's split dash). They used to be
 * white, which vanished against the pale sky; now a dark indigo bar with a white
 * edge, so they read on pale and dark backdrops alike.
 */
export const SPEED_LINE = {
  /** Fill: the game's dark indigo (the text outline colour). */
  color: 0x3a2f66,
  alpha: 0.9,
  /** Bar thickness (px). */
  thickness: 10,
  /** A white edge keeps the bar visible over dark scenery too. */
  edgeColor: 0xffffff,
  edgeWidth: 2,
} as const;

/** The palest sky behind a dash (Sky Rex's backdrop), for contrast checks. */
export const PALE_SKY = 0xdff0ff;

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(rgb: number): number {
  return 0.2126 * channel((rgb >> 16) & 255) + 0.7152 * channel((rgb >> 8) & 255) + 0.0722 * channel(rgb & 255);
}

/** WCAG contrast ratio between two 0xRRGGBB colours. */
export function contrastRatio(a: number, b: number): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
