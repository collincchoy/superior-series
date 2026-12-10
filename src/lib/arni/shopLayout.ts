import type { ShopKind } from "./shop.js";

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

/** The shop's tabs, in order: one per kind of item. */
export const SHOP_TABS: readonly { kind: ShopKind; label: string }[] = [
  { kind: "hat", label: "Hats" },
  { kind: "color", label: "Colours" },
  { kind: "trail", label: "Trails" },
  { kind: "accessory", label: "Buddy" },
  { kind: "furniture", label: "Hub" },
  { kind: "treat", label: "Treats" },
  { kind: "upgrade", label: "Upgrades" },
];

const TAB_MAX_W = 214;
const TAB_GAP = 16;

/** Where the tabs go: one row of `n`, centred on `cx`, 214 px wide while they fit and shrinking evenly once they would spill past the panel. */
export function shopTabLayout(n: number, cx: number): { tabW: number; xs: number[] } {
  const usable = SHOP_PANEL_W - 2 * SIDE_MARGIN;
  const tabW = n <= 0 ? TAB_MAX_W : Math.min(TAB_MAX_W, Math.floor((usable + TAB_GAP) / n) - TAB_GAP);
  const xs: number[] = [];
  for (let i = 0; i < n; i++) xs.push(cx + (i - (n - 1) / 2) * (tabW + TAB_GAP));
  return { tabW, xs };
}
