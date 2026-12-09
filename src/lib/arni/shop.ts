/**
 * The World Hub shop (Arni 2, preview only): spend the coin wallet on
 * cosmetics (hats, colours, trails) and upgrades (each bought once). Pure:
 * the ShopScene shows it, LevelScene applies what's owned.
 * Design: docs/arni-2-plan.md, "Coins and the shop". Prices get tuned in
 * Milestone 9 against the kids' real wallets.
 */
import type { AmberReward } from "./blocks.js";
import { ARNI_COLORS, HATS, TRAILS, hatKey, trailKey } from "./cosmetics.js";
import { goatKingBeaten } from "./goatRewards.js";
import { CLASSIC_POWERS, grantPower, holdsLevelLongSpecial, holdsUntilHit, type ClassicPower, type Powers } from "./powerups.js";
import type { Equipped, SaveData } from "./save.js";

export type ShopKind = "hat" | "color" | "trail" | "upgrade";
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
}

const UPGRADES: readonly ShopItem[] = [
  { id: "up-heart", kind: "upgrade", name: "Fourth Heart", price: 150, blurb: "Start every level with 4 hearts.", art: [] },
  { id: "up-powers", kind: "upgrade", name: "Sticky Powers", price: 120, blurb: "Keep your fire, sword or pound even after a game over.", art: [] },
  { id: "up-lucky", kind: "upgrade", name: "Lucky Amber", price: 100, blurb: "Amber, and beaten minions, sometimes give a power-up.", art: [] },
  { id: "up-start-power", kind: "upgrade", name: "Power Pack", price: 200, blurb: "Start each level with the power-up you pick.", art: [] },
];

export const SHOP_ITEMS: readonly ShopItem[] = [
  ...HATS.map(
    (h, i): ShopItem => ({
      id: `hat-${h.id}`,
      kind: "hat",
      name: h.name,
      price: 20 + i * 10,
      blurb: h.id === "goat-horns" ? "Big golden curly horns, for beating the Goat King." : "A hat for Arni.",
      art: [hatKey(h.id)],
      ...(h.id === "goat-horns" ? { needs: goatKingBeaten } : {}),
    }),
  ),
  ...ARNI_COLORS.map((c, i): ShopItem => ({
    id: `color-${c.id}`,
    kind: "color",
    name: c.name,
    price: 30 + i * 5,
    blurb: "Paint Arni a new colour.",
    art: [`arni-${c.id}-idle`, `arni-${c.id}-crouch`],
  })),
  ...TRAILS.map((t, i): ShopItem => ({ id: `trail-${t.id}`, kind: "trail", name: t.name, price: 40 + i * 10, blurb: "Leave a trail as you run.", art: [trailKey(t.id)] })),
  ...UPGRADES,
];

/** What the shop has on its shelves for this save: everything, once its requirement (if any) is met. */
export function shopStock(s: SaveData): ShopItem[] {
  return SHOP_ITEMS.filter((i) => !i.needs || i.needs(s));
}

export function itemById(id: string): ShopItem | undefined {
  return SHOP_ITEMS.filter((i) => i.id === id)[0];
}

export function owns(s: SaveData, id: string): boolean {
  return s.purchases.indexOf(id) >= 0;
}

export function canAfford(s: SaveData, id: string): boolean {
  const item = itemById(id);
  return !!item && s.wallet >= item.price;
}

export type BuyResult = { ok: true; save: SaveData } | { ok: false; save: SaveData; reason: "unknown" | "owned" | "coins" | "locked" };

/**
 * Buy an item: coins come out of the wallet, and it works straight away: a
 * cosmetic goes on, and the Power Pack starts with the first power-up picked.
 */
export function buy(s: SaveData, id: string): BuyResult {
  const item = itemById(id);
  if (!item) return { ok: false, save: s, reason: "unknown" };
  if (owns(s, id)) return { ok: false, save: s, reason: "owned" };
  if (item.needs && !item.needs(s)) return { ok: false, save: s, reason: "locked" };
  if (s.wallet < item.price) return { ok: false, save: s, reason: "coins" };
  const bought: SaveData = { ...s, wallet: s.wallet - item.price, purchases: s.purchases.concat([id]) };
  if (id === "up-start-power") return { ok: true, save: equip(bought, "power", CLASSIC_POWERS[0]) };
  return { ok: true, save: item.kind === "upgrade" ? bought : equip(bought, item.kind, id) };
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
export function equippedItem(s: SaveData, slot: "hat" | "color" | "trail"): ShopItem | null {
  const id = s.equipped[slot];
  return id ? (itemById(id) ?? null) : null;
}

/** The cosmetic's own id ("hat-crown" → "crown"), for cosmetics.ts lookups. */
export function cosmeticId(item: ShopItem | null): string | null {
  return item ? item.id.slice(item.id.indexOf("-") + 1) : null;
}

/** Keep only real, owned items in the right slots (used when loading the save). */
export function cleanShop(purchases: readonly string[], eq: Partial<Record<Slot, string | null>>): { purchases: string[]; equipped: Equipped } {
  const owned: string[] = [];
  for (const p of purchases) if (itemById(p) && owned.indexOf(p) < 0) owned.push(p);
  const wear = (slot: "hat" | "color" | "trail"): string | null => {
    const id = eq[slot];
    const item = id ? itemById(id) : undefined;
    return item && item.kind === slot && owned.indexOf(item.id) >= 0 ? item.id : null;
  };
  const power = eq.power;
  return {
    purchases: owned,
    equipped: {
      hat: wear("hat"),
      color: wear("color"),
      trail: wear("trail"),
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
