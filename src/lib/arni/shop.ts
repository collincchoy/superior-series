/**
 * The World Hub shop (Arni 2, preview only): spend the coin wallet on
 * cosmetics (hats, colours, trails) and upgrades (each bought once). Pure:
 * the ShopScene shows it, LevelScene applies what's owned.
 * Design: docs/arni-2-plan.md, "Coins and the shop". Prices get tuned in
 * Milestone 9 against the kids' real wallets.
 */
import type { AmberReward } from "./blocks.js";
import { AREA_EGG_COUNT, babiesIn, type BabyArea } from "./babies.js";
import { ACCESSORIES, accessoryKey } from "./buddyAccessories.js";
import { ARNI_COLORS, HATS, TRAILS, hatKey, trailKey } from "./cosmetics.js";
import { goatKingBeaten } from "./goatRewards.js";
import { FURNITURE, GOLDEN_NEST } from "./hubFurniture.js";
import { CLASSIC_POWERS, grantPower, holdsLevelLongSpecial, holdsUntilHit, type ClassicPower, type Powers } from "./powerups.js";
import type { Equipped, SaveData, Treats } from "./save.js";

export type ShopKind = "hat" | "color" | "trail" | "upgrade" | "accessory" | "furniture" | "treat";
export type UpgradeId = "up-heart" | "up-powers" | "up-lucky" | "up-start-power";

export interface ShopItem {
  id: string;
  kind: ShopKind;
  name: string;
  price: number;
  /** One line for the shop card. */
  blurb: string;
  /** Texture keys that show it (none for upgrades). */
  art: readonly string[];
  /** Only on sale once this is true of the save (the goat-horn hat: after the Goat King). */
  needs?: (s: SaveData) => boolean;
  /**
   * A prize: never sold, and free once this is true of the save (a species' whole set hatched). A save that
   * bought it before it became a prize keeps it. Only the hatched babies matter, so cleanShop can ask it early.
   */
  prize?: (s: Pick<SaveData, "hatched">) => boolean;
}

/** Hats are priced by tier (placeholders, tuned in Milestone 9), not by their place in the list. */
export const TIER_PRICE = { 1: 20, 2: 40, 3: 80 } as const;
const HAT_TIER: Record<string, keyof typeof TIER_PRICE> = { party: 1, shades: 1, propeller: 2, viking: 2, crown: 3, "goat-horns": 3 };

/** The set-complete prizes: a hat each, for hatching every baby of the species. */
const HAT_PRIZE: Record<string, BabyArea> = { "leaf-crown": "jungle", earmuffs: "peaks", snorkel: "lagoon" };

/** Every baby of an area has hatched (the same count as nest.ts areaProgress; this file can't import nest.ts: it would loop back through the save). */
function setComplete(s: Pick<SaveData, "hatched">, area: BabyArea): boolean {
  const ids = babiesIn(area).map((b) => b.id);
  return Object.keys(s.hatched).filter((k) => ids.indexOf(s.hatched[k]) >= 0).length >= AREA_EGG_COUNT[area];
}

/** A quarter off for today's special (shopSpecial.ts). */
export const SPECIAL_PERCENT = 25;

export function specialPrice(price: number): number {
  return Math.max(1, Math.ceil((price * (100 - SPECIAL_PERCENT)) / 100));
}

/** What an item costs today: `specialId` is today's special, if any. */
export function priceOf(item: ShopItem, specialId: string | null = null): number {
  return item.id === specialId ? specialPrice(item.price) : item.price;
}

const UPGRADES: readonly ShopItem[] = [
  { id: "up-heart", kind: "upgrade", name: "Fourth Heart", price: 150, blurb: "Start every level with 4 hearts.", art: [] },
  { id: "up-powers", kind: "upgrade", name: "Sticky Powers", price: 120, blurb: "Keep your fire, sword or pound even after a game over.", art: [] },
  { id: "up-lucky", kind: "upgrade", name: "Lucky Amber", price: 100, blurb: "Amber, and beaten minions, sometimes give a power-up.", art: [] },
  { id: "up-start-power", kind: "upgrade", name: "Power Pack", price: 200, blurb: "Start each level with the power-up you pick.", art: [] },
];

const PRIZE_BLURB: Record<string, string> = {
  "leaf-crown": "A prize for hatching every raptor.",
  earmuffs: "A prize for hatching every woolly.",
  snorkel: "A prize for hatching every plesiosaur.",
};

/** One-run treats: bought, held, and spent on the next level entered (treats.ts). */
const TREATS: readonly ShopItem[] = [
  { id: "treat-feather", kind: "treat", name: "Magic Feather", price: 30, blurb: "Catches one fall, on your next level only.", art: ["shop-treat-feather"] },
  { id: "treat-heart", kind: "treat", name: "Heart Snack", price: 40, blurb: "One extra heart, on your next level only.", art: ["shop-treat-heart"] },
];

export const SHOP_ITEMS: readonly ShopItem[] = [
  ...HATS.map((h): ShopItem => {
    const area = HAT_PRIZE[h.id];
    const tier = HAT_TIER[h.id];
    return {
      id: `hat-${h.id}`,
      kind: "hat",
      name: h.name,
      price: area ? 0 : TIER_PRICE[tier],
      blurb: area ? PRIZE_BLURB[h.id] : h.id === "goat-horns" ? "Big golden curly horns, for beating the Goat King." : "A hat for Arni.",
      art: [hatKey(h.id)],
      ...(h.id === "goat-horns" ? { needs: goatKingBeaten } : {}),
      ...(area ? { prize: (s: Pick<SaveData, "hatched">) => setComplete(s, area) } : {}),
    };
  }),
  ...ARNI_COLORS.map((c, i): ShopItem => ({
    id: `color-${c.id}`,
    kind: "color",
    name: c.name,
    price: 30 + i * 5,
    blurb: "Paint Arni a new colour.",
    art: [`arni-${c.id}-idle`, `arni-${c.id}-crouch`],
  })),
  ...TRAILS.map((t, i): ShopItem => ({ id: `trail-${t.id}`, kind: "trail", name: t.name, price: 40 + i * 10, blurb: "Leave a trail as you run.", art: [trailKey(t.id)] })),
  ...ACCESSORIES.map((a): ShopItem => ({ id: a.id, kind: "accessory", name: a.name, price: a.price, blurb: "Your buddy wears it, in levels and in the hub.", art: [accessoryKey(a.id)] })),
  ...FURNITURE.map((f): ShopItem => ({ id: f.id, kind: "furniture", name: f.name, price: f.price, blurb: "Stands in the World Hub.", art: [f.asset] })),
  { id: GOLDEN_NEST.id, kind: "furniture", name: GOLDEN_NEST.name, price: GOLDEN_NEST.price, blurb: "The nest in the hub turns to gold.", art: [GOLDEN_NEST.asset] },
  ...TREATS,
  ...UPGRADES,
];

/** What the shop has on its shelves for this save: everything, once its requirement (if any) is met; a prize only once it's yours. */
export function shopStock(s: SaveData): ShopItem[] {
  return SHOP_ITEMS.filter((i) => (!i.needs || i.needs(s)) && (!i.prize || owns(s, i.id)));
}

/** Which held treat an item is. */
const TREAT_OF: Record<string, keyof Treats> = { "treat-feather": "feather", "treat-heart": "heart" };

export function itemById(id: string): ShopItem | undefined {
  return SHOP_ITEMS.filter((i) => i.id === id)[0];
}

/** Yours: bought, or a prize you've earned. A treat is "owned" while you hold it (until the next level spends it). */
export function owns(s: SaveData, id: string): boolean {
  const treat = TREAT_OF[id];
  if (treat) return s.treats[treat];
  if (s.purchases.indexOf(id) >= 0) return true;
  const item = itemById(id);
  return !!item && !!item.prize && item.prize(s);
}

export function canAfford(s: SaveData, id: string, specialId: string | null = null): boolean {
  const item = itemById(id);
  return !!item && s.wallet >= priceOf(item, specialId);
}

export type BuyResult = { ok: true; save: SaveData } | { ok: false; save: SaveData; reason: "unknown" | "owned" | "coins" | "locked" };

/** The slot an item is worn in (a hat, a colour, a trail, the buddy's accessory), or null for the rest: those are just owned, placed or held. */
export function wornSlot(item: ShopItem): "hat" | "color" | "trail" | "accessory" | null {
  const k = item.kind;
  return k === "hat" || k === "color" || k === "trail" || k === "accessory" ? k : null;
}

/**
 * Buy an item: coins come out of the wallet, and it works straight away: a
 * cosmetic goes on, and the Power Pack starts with the first power-up picked.
 */
export function buy(s: SaveData, id: string, specialId: string | null = null): BuyResult {
  const item = itemById(id);
  if (!item) return { ok: false, save: s, reason: "unknown" };
  if (owns(s, id)) return { ok: false, save: s, reason: "owned" };
  if ((item.needs && !item.needs(s)) || item.prize) return { ok: false, save: s, reason: "locked" };
  const price = priceOf(item, specialId);
  if (s.wallet < price) return { ok: false, save: s, reason: "coins" };
  const paid: SaveData = { ...s, wallet: s.wallet - price };
  const treat = TREAT_OF[id];
  // A treat is held, not kept: it never joins the purchases.
  if (treat) return { ok: true, save: { ...paid, treats: { ...paid.treats, [treat]: true } } };
  const bought: SaveData = { ...paid, purchases: s.purchases.concat([id]) };
  if (id === "up-start-power") return { ok: true, save: equip(bought, "power", CLASSIC_POWERS[0]) };
  const slot = wornSlot(item);
  return { ok: true, save: slot ? equip(bought, slot, id) : bought };
}

export type Slot = keyof Equipped;

/**
 * Wear an owned item in its slot (or take it off with null). For "power",
 * the value is the timed power-up to start levels with, once the Power Pack
 * is owned. Anything not allowed leaves the save as it was.
 */
export function equip(s: SaveData, slot: Slot, id: string | null): SaveData {
  if (id === null) return { ...s, equipped: { ...s.equipped, [slot]: null } };
  if (slot === "power") {
    if (!owns(s, "up-start-power") || !isClassicPower(id)) return s;
    return { ...s, equipped: { ...s.equipped, power: id } };
  }
  const item = itemById(id);
  if (!item || item.kind !== slot || !owns(s, id)) return s;
  return { ...s, equipped: { ...s.equipped, [slot]: id } };
}

/** The Power Pack and Lucky Amber only hand out v1's powers; the movement powers belong to their levels. */
function isClassicPower(id: string): id is ClassicPower {
  return (CLASSIC_POWERS as readonly string[]).indexOf(id) >= 0;
}

/** The item worn in a cosmetic slot. */
export function equippedItem(s: SaveData, slot: "hat" | "color" | "trail" | "accessory"): ShopItem | null {
  const id = s.equipped[slot];
  return id ? (itemById(id) ?? null) : null;
}

/** The cosmetic's own id ("hat-crown" → "crown"), for cosmetics.ts lookups. */
export function cosmeticId(item: ShopItem | null): string | null {
  return item ? item.id.slice(item.id.indexOf("-") + 1) : null;
}

/**
 * Keep only real, owned items in the right slots (used when loading the save). Treats are held, not bought: they
 * never sit in the purchases. `hatched`: the save's hatches, for the prizes you've earned (worn ones stay on).
 */
export function cleanShop(purchases: readonly string[], eq: Partial<Record<Slot, string | null>>, hatched: Record<string, string> = {}): { purchases: string[]; equipped: Equipped } {
  const owned: string[] = [];
  for (const p of purchases) {
    const item = itemById(p);
    if (item && item.kind !== "treat" && owned.indexOf(p) < 0) owned.push(p);
  }
  const wear = (slot: "hat" | "color" | "trail" | "accessory"): string | null => {
    const id = eq[slot];
    const item = id ? itemById(id) : undefined;
    if (!item || item.kind !== slot) return null;
    return owned.indexOf(item.id) >= 0 || (!!item.prize && item.prize({ hatched })) ? item.id : null;
  };
  const power = eq.power;
  return {
    purchases: owned,
    equipped: {
      hat: wear("hat"),
      color: wear("color"),
      trail: wear("trail"),
      accessory: wear("accessory"),
      power: owned.indexOf("up-start-power") >= 0 && typeof power === "string" && isClassicPower(power) ? power : null,
    },
  };
}

// ── Upgrades ────────────────────────────────────────────────────────

export interface Upgrades {
  extraHeart: boolean;
  /** Sticky Powers (the old Longer Powers purchase, `up-powers`): a classic power survives a game over. */
  sticky: boolean;
  lucky: boolean;
  /** The power-up to start levels with, if the Power Pack is owned and one is picked. */
  startPower: ClassicPower | null;
}

export const NO_UPGRADES: Upgrades = { extraHeart: false, sticky: false, lucky: false, startPower: null };

/** What the owned upgrades do. Hard mode stays hard: no 4th heart, no head-start power. */
export function upgradesOf(s: SaveData, hard = false): Upgrades {
  const power = s.equipped.power;
  return {
    extraHeart: !hard && owns(s, "up-heart"),
    sticky: owns(s, "up-powers"),
    lucky: owns(s, "up-lucky"),
    startPower: !hard && owns(s, "up-start-power") && power ? power : null,
  };
}

/**
 * The Power Pack's starting power, given again after a game over (same rule as level start). `p` itself when there is none.
 * Sticky Powers keeps a classic power through the game over: then the Pack gives nothing (it only fills an empty slot).
 */
export function grantPackPower(p: Powers, up: Upgrades, durationMs: number, untilHit = false): Powers {
  return up.startPower && !holdsUntilHit(p) ? grantStartPower(p, up.startPower, durationMs, untilHit) : p;
}

/** Lucky amber: the chance that a coin amber holds a power-up instead. */
export const LUCKY_CHANCE = 0.15;

/** Lucky Amber: the chance that a beaten minion drops a power bubble (preview). */
export const MINION_DROP_CHANCE = 0.1;

/**
 * Lucky Amber: the classic power a beaten minion drops, or null. `rand` is 0..1. Same B3 rule as the amber roll:
 * no fire while a level-long SPECIAL is held.
 */
export function minionDrop(lucky: boolean, rand: number, holdsSpecial: boolean): ClassicPower | null {
  if (!lucky || rand >= MINION_DROP_CHANCE) return null;
  const pool: readonly ClassicPower[] = holdsSpecial ? CLASSIC_POWERS.filter((k) => k !== "fire") : CLASSIC_POWERS;
  return pool[Math.min(pool.length - 1, Math.floor((rand / MINION_DROP_CHANCE) * pool.length))];
}

/** A coin amber may turn into a power-up when Lucky Amber is owned. `rand` is 0..1. */
export function luckyReward(reward: AmberReward, lucky: boolean, rand: number, holdsSpecial: boolean = false): AmberReward {
  if (!lucky || "powerUp" in reward || rand >= LUCKY_CHANCE) return reward;
  // While a level-long SPECIAL is held, fire would take SPECIAL from it: roll pound or sword instead.
  const pool: readonly ClassicPower[] = holdsSpecial ? CLASSIC_POWERS.filter((k) => k !== "fire") : CLASSIC_POWERS;
  const i = Math.min(pool.length - 1, Math.floor((rand / LUCKY_CHANCE) * pool.length));
  return { powerUp: pool[i] };
}

/** The Power Pack's starting power. A fire roar is skipped (granted nothing) while a level-long SPECIAL is held. */
export function grantStartPower(p: Powers, kind: ClassicPower, durationMs: number, untilHit = false): Powers {
  if (kind === "fire" && holdsLevelLongSpecial(p)) return p;
  return grantPower(p, kind, durationMs, untilHit);
}
