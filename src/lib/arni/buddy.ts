/**
 * Buddies (Arni 2, preview only): one hatched baby follows Arni and its
 * species gives a perk. A species unlocks after BUDDY_UNLOCK of its babies
 * hatch. Also the Nest Book's pages. Pure: scenes keep the run state
 * (`PerkState`) and call these.
 * Design: docs/arni-babies.md, "Buddies are individual babies" and "The Nest Book".
 */
import { AREA_LABEL, babiesIn, babyById, type Baby, type BabyArea, type BabySpecies } from "./babies.js";
import { initialHealth, isInvulnerable, type Health } from "./health.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";
import { areaProgress, setCounter } from "./nest.js";
import { POWER } from "./powerups.js";
import type { SaveData } from "./save.js";
import { NO_UPGRADES, type Upgrades } from "./shop.js";
import { TUNING } from "./tuning.js";

export const BUDDY_UNLOCK = 3;

export type Perk = "magnet" | "radar" | "fluff" | "longPowers" | "catch" | "bonusHeart" | "roar";

const SPECIES_PERK: Record<BabySpecies, Perk> = {
  raptor: "magnet",
  bolt: "radar",
  woolly: "fluff",
  plesio: "longPowers",
  ptero: "catch",
  goat: "bonusHeart",
  golden: "roar",
};

const hatchedIds = (s: SaveData): string[] => Object.keys(s.hatched).map((k) => s.hatched[k]);

/** Species with at least BUDDY_UNLOCK babies hatched. */
export function unlockedSpecies(s: SaveData): BabySpecies[] {
  const counts: Partial<Record<BabySpecies, number>> = {};
  const order: BabySpecies[] = [];
  for (const id of hatchedIds(s)) {
    const b = babyById(id);
    if (!b) continue;
    if (!counts[b.species]) order.push(b.species);
    counts[b.species] = (counts[b.species] ?? 0) + 1;
  }
  return order.filter((sp) => (counts[sp] ?? 0) >= BUDDY_UNLOCK);
}

/** How many more of this species to hatch before it can be a buddy (0 = unlocked). */
export function toUnlock(s: SaveData, species: BabySpecies): number {
  const n = hatchedIds(s).filter((id) => babyById(id)?.species === species).length;
  return Math.max(0, BUDDY_UNLOCK - n);
}

export function canBeBuddy(s: SaveData, babyId: string): boolean {
  const b = babyById(babyId);
  return !!b && hatchedIds(s).indexOf(babyId) >= 0 && unlockedSpecies(s).indexOf(b.species) >= 0;
}

/** Make this baby the buddy (or none with null). A baby that isn't allowed leaves the save as it was. */
export function setBuddy(s: SaveData, babyId: string | null): SaveData {
  if (babyId === null) return { ...s, buddy: null };
  return canBeBuddy(s, babyId) ? { ...s, buddy: babyId } : s;
}

export function currentBuddy(s: SaveData): Baby | null {
  return s.buddy ? (babyById(s.buddy) ?? null) : null;
}

export function buddyPerk(b: Baby | null): Perk | null {
  return b ? SPECIES_PERK[b.species] : null;
}

// ── Perks in a level ────────────────────────────────────────────────

/** What a perk has left in this level run. */
export interface PerkState {
  perk: Perk | null;
  /** Woolly: hits it can still block. */
  fluffLeft: number;
  /** Pterodactyl: falls it can still catch. */
  catchLeft: number;
}

export function startPerks(perk: Perk | null): PerkState {
  return { perk, fluffLeft: perk === "fluff" ? 1 : 0, catchLeft: perk === "catch" ? 1 : 0 };
}

/**
 * A hit is about to land. Woolly blocks the first one of the level: no heart
 * lost, just the usual flash of invulnerability. Hits during a flash are
 * ignored anyway, so the guard isn't spent on them.
 */
export function guardHit(st: PerkState, h: Health): { state: PerkState; health: Health; blocked: boolean } {
  if (st.fluffLeft <= 0 || isInvulnerable(h) || h.hearts <= 0) return { state: st, health: h, blocked: false };
  return { state: { ...st, fluffLeft: st.fluffLeft - 1 }, health: { ...h, invulnMs: TUNING.invulnMs }, blocked: true };
}

/** Arni fell out of the world: the pterodactyl catches the first fall. */
export function tryCatch(st: PerkState): { state: PerkState; caught: boolean } {
  if (st.catchLeft <= 0) return { state: st, caught: false };
  return { state: { ...st, catchLeft: st.catchLeft - 1 }, caught: true };
}

/** How long a power-up lasts: the plesiosaur and the shop's upgrade stack. */
export function powerDuration(perk: Perk | null, up: Upgrades = NO_UPGRADES): number {
  return POWER.durationMs * (perk === "longPowers" ? 1.25 : 1) * (up.longerPowers ? 1.2 : 1);
}

/** Hearts at the start of a level: the shop's 4th heart, then the goat kid's golden bonus heart on top. */
export function startHealth(perk: Perk | null, up: Upgrades = NO_UPGRADES): Health {
  const base = initialHealth();
  const h = up.extraHeart ? { ...base, hearts: base.maxHearts + 1, maxHearts: base.maxHearts + 1 } : base;
  return perk === "bonusHeart" ? { ...h, hearts: h.maxHearts + 1 } : h;
}

export const MAGNET = {
  /** Coins this close (px, centre to centre) fly to Arni. */
  radius: 220,
  /** px per second. */
  speed: 620,
} as const;

/** Raptor coin magnet: one step of a nearby coin flying toward Arni. */
export function magnetStep(coin: { x: number; y: number }, arni: { x: number; y: number }, dtMs: number): { x: number; y: number } {
  const dx = arni.x - coin.x;
  const dy = arni.y - coin.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > MAGNET.radius) return coin;
  const step = (MAGNET.speed * dtMs) / 1000;
  if (step >= d) return { x: arni.x, y: arni.y };
  return { x: coin.x + (dx / d) * step, y: coin.y + (dy / d) * step };
}

/** A cell Arni can be put back in after a caught fall: empty, on top of solid ground that won't hurt or crumble. */
export function isSafeGround(level: Level, tx: number, ty: number): boolean {
  if (ty + 1 >= level.height || tx < 0 || tx >= level.width) return false;
  if (level.tiles[ty]?.[tx]) return false;
  const below = level.tiles[ty + 1][tx];
  if (!below || below === "crumble") return false;
  const p = TILE_PROPS[below];
  return p.standable && !p.hazard;
}

// ── The Nest Book ───────────────────────────────────────────────────

export interface BookSlot {
  baby: Baby;
  hatched: boolean;
}

export interface BookPage {
  area: BabyArea;
  label: string;
  /** "Raptors 4/15". */
  counter: string;
  slots: BookSlot[];
}

/** One page per area shown (the areas whose world door has opened), babies in roster order. */
export function bookPages(s: SaveData, areas: readonly BabyArea[]): BookPage[] {
  const hatched = hatchedIds(s);
  return areas.map((area) => {
    const babies = babiesIn(area);
    const prog = areaProgress(s, area);
    return {
      area,
      label: AREA_LABEL[area],
      counter: setCounter(babies[0].species, prog.hatched, prog.total),
      slots: babies.map((baby) => ({ baby, hatched: hatched.indexOf(baby.id) >= 0 })),
    };
  });
}
