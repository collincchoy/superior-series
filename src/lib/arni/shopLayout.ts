/** The shop panel's width and the widest a card cell gets. */
export const SHOP_PANEL_W = 1040;
export const SHOP_CARD_MAX_W = 184;
/** Air kept between the outermost card and the panel's edge. */
const SIDE_MARGIN = 24;

/**
 * Where the shop's cards go: one row of `n` cells, centred on `cx`. Cells are
 * 184 px wide while they fit and shrink evenly once they would spill past the panel.
 */
export function shopCardLayout(n: number, cx: number): { cellW: number; xs: number[] } {
  const usable = SHOP_PANEL_W - 2 * SIDE_MARGIN;
  // The card itself is cellW - 16 wide, so the row's footprint is n * cellW - 16.
  const cellW = n <= 0 ? SHOP_CARD_MAX_W : Math.min(SHOP_CARD_MAX_W, Math.floor((usable + 16) / n));
  const xs: number[] = [];
  for (let i = 0; i < n; i++) xs.push(cx + (i - (n - 1) / 2) * cellW);
  return { cellW, xs };
}
