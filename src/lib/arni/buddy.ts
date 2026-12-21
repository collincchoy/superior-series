/**
 * Buddies (Arni 2, preview only): one hatched baby follows Arni and its
 * species gives a perk. Any hatched baby can be the buddy, so the first one
 * to hatch can tag along at once. Also the Buddy Book's pages. Pure: scenes keep the run state
 * (`PerkState`) and call these.
 * Design: docs/arni-babies.md, "Buddies are individual babies" and "The Buddy Book".
 */
import { AREA_LABEL, GOLDEN_BABY, SPECIAL_BABIES, SPECIES_PERK as SPECIES_PERK_TEXT, babiesIn, babyById, type Baby, type BabyArea, type BabyHome, type BabySpecies, type Rarity } from "./babies.js";
import { TILE_SIZE } from "./constants.js";
import { initialHealth, isInvulnerable, type DamageResult, type Health } from "./health.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level, TilePos } from "./level/parseLevel.js";
import { areaProgress, setCounter } from "./nest.js";
import type { PerkIconKey } from "./perkArt.js";
import { FREEZE } from "./iceBreath.js";
import { POWER, refillTough, type Powers } from "./powerups.js";
import { applyHurt, type PlayerState } from "./player.js";
import { firstLight } from "./progress.js";
import { hasRocco, type SaveData } from "./save.js";
import { NO_UPGRADES, type Upgrades } from "./shop.js";
import { TUNING } from "./tuning.js";

/** A buddy's size in the game (px): babies are 64, below Arni's 96. */
export const BUDDY_SIZE = 64;

/**
 * How far behind Arni's centre the buddy settles when he stops: past the back
 * of his sprite (tail included, 48px) plus half a baby, so it's never hidden.
 */
export const BUDDY_REST_GAP = 82;

export type Perk = "magnet" | "radar" | "fluff" | "tough" | "catch" | "sureFooted" | "encore" | "roar";

/** What a kind of buddy says it does: its power, or `fun` for the special-edition buddies, which have none. */
type PerkLook = Perk | "fun";

const SPECIES_PERK: Record<BabySpecies, PerkLook> = {
  raptor: "magnet",
  bolt: "radar",
  woolly: "fluff",
  plesio: "tough",
  ptero: "catch",
  goat: "sureFooted",
  parasaur: "encore",
  golden: "roar",
  friend: "fun",
};

/** Common, rare and super-rare babies do their power better and better (Rocco is legendary and counts as super; the special-edition buddies have no power to grow). */
export type PerkTier = "common" | "rare" | "super";

export function perkTier(r: Rarity): PerkTier {
  return r === "common" || r === "special" ? "common" : r === "rare" ? "rare" : "super";
}

/**
 * Every perk number in one place, a row per tier, so Milestone 9 can tune
 * them here. (Rocco's roar beam isn't in it: it has no tiers.)
 */
export interface PerkNumbers {
  /** Raptor: coins within this many tiles fly to Arni. */
  magnetTiles: number;
  /** Raptor: also pulls the power-up bubbles that pop out of amber. */
  magnetAmber: boolean;
  /** Bolt-baby: also points to the nearest egg that's off screen. */
  radarOffscreen: boolean;
  /** Woolly: hits blocked per level. */
  fluffHits: number;
  /** Woolly: the guard grows back at every checkpoint. */
  fluffRegrows: boolean;
  /** Plesiosaur: Mega Arni, timed powers and ice-breath freezes last this much longer (0.25 = +25%). */
  powerBonus: number;
  /** Plesiosaur (Tough powers): hits a classic power survives. */
  toughHits: number;
  /** Plesiosaur: the charge comes back at every checkpoint. */
  toughRegrows: boolean;
  /** Pterodactyl: falls caught per level. */
  catchFalls: number;
  /** Pterodactyl: the catch comes back at every checkpoint. */
  catchRegrows: boolean;
  /** Goat kid (sure-footed): how much of a hit's knockback is left (0 = none). A spike or other hazard still pops him off (hitKnock). */
  sureKnock: number;
  /** Goat kid (sure-footed): how much of wind's sideways push and a Screamer's shove is left (0.5 = half as hard, 0 = none). */
  surePush: number;
  /** Parasaur (Encore): hearts Arni gets back up with when a hit takes his last one. */
  encoreHearts: number;
  /** Parasaur: the encore comes back at every checkpoint. */
  encoreRegrows: boolean;
}

export const PERK_TABLE: Record<PerkTier, PerkNumbers> = {
  common: { magnetTiles: 3, magnetAmber: false, radarOffscreen: false, fluffHits: 1, fluffRegrows: false, powerBonus: 0.25, toughHits: 1, toughRegrows: false, catchFalls: 1, catchRegrows: false, sureKnock: 0, surePush: 0.5, encoreHearts: 1, encoreRegrows: false },
  rare: { magnetTiles: 5, magnetAmber: false, radarOffscreen: true, fluffHits: 2, fluffRegrows: false, powerBonus: 0.4, toughHits: 2, toughRegrows: false, catchFalls: 2, catchRegrows: false, sureKnock: 0, surePush: 0.25, encoreHearts: 2, encoreRegrows: false },
  super: { magnetTiles: 7, magnetAmber: true, radarOffscreen: true, fluffHits: 1, fluffRegrows: true, powerBonus: 0.6, toughHits: 1, toughRegrows: true, catchFalls: 1, catchRegrows: true, sureKnock: 0, surePush: 0, encoreHearts: 1, encoreRegrows: true },
};

const hatchedIds = (s: SaveData): string[] => Object.keys(s.hatched).map((k) => s.hatched[k]);

export function canBeBuddy(s: SaveData, babyId: string): boolean {
  const b = babyById(babyId);
  // Rocco is never in a level egg: he is yours once the ending has played.
  if (b === GOLDEN_BABY) return hasRocco(s);
  // The special-edition ones come from a secret code.
  if (b && b.area === "special") return s.gifts.some((id) => id === b.id);
  return !!b && hatchedIds(s).indexOf(babyId) >= 0;
}

/** The first baby ever hatched becomes the buddy straight away, so the hub tour can show one off. */
export function claimFirstBuddy(s: SaveData, babyId: string): SaveData {
  return s.buddy ? s : setBuddy(s, babyId);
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
  const look = b ? SPECIES_PERK[b.species] : "fun";
  return look === "fun" ? null : look;
}

/** A level run's perk state for this buddy (none for no buddy). */
export function perksFor(b: Baby | null): PerkState {
  return startPerks(buddyPerk(b), b ? b.rarity : "common");
}

// ── Perks in a level ────────────────────────────────────────────────

/** What a perk has left in this level run. */
export interface PerkState {
  perk: Perk | null;
  tier: PerkTier;
  /** Woolly: hits it can still block. */
  fluffLeft: number;
  /** Pterodactyl: falls it can still catch. */
  catchLeft: number;
  /** Parasaur: encores it can still give (0 or 1). */
  encoreLeft: number;
}

/** A level run's perk, built from the buddy's species (`perk`) and rarity. */
export function startPerks(perk: Perk | null, rarity: Rarity = "common"): PerkState {
  const tier = perkTier(rarity);
  const n = PERK_TABLE[tier];
  return {
    perk,
    tier,
    fluffLeft: perk === "fluff" ? n.fluffHits : 0,
    catchLeft: perk === "catch" ? n.catchFalls : 0,
    encoreLeft: perk === "encore" ? 1 : 0,
  };
}

/**
 * A hit is about to land. Woolly blocks the first one(s) of the level: no heart
 * lost, just the usual flash of invulnerability. Hits during a flash are
 * ignored anyway, so the guard isn't spent on them.
 */
export function guardHit(st: PerkState, h: Health): { state: PerkState; health: Health; blocked: boolean } {
  if (st.fluffLeft <= 0 || isInvulnerable(h) || h.hearts <= 0) return { state: st, health: h, blocked: false };
  return { state: { ...st, fluffLeft: st.fluffLeft - 1 }, health: { ...h, invulnMs: TUNING.invulnMs }, blocked: true };
}

/** Arni fell out of the world: the pterodactyl catches the fall while it has catches left. */
export function tryCatch(st: PerkState): { state: PerkState; caught: boolean } {
  if (st.catchLeft <= 0) return { state: st, caught: false };
  return { state: { ...st, catchLeft: st.catchLeft - 1 }, caught: true };
}

/**
 * A hit has just landed (`hit` is what `damage` said). If it took the last
 * heart, the parasaur's encore gets Arni back up on the spot, so it is only a
 * hurt. Anything else comes back as it was. Hits only: a fall or the avalanche
 * has no spot to get back up on.
 */
export function encoreHit(st: PerkState, hit: { health: Health; result: DamageResult }): { state: PerkState; health: Health; result: DamageResult; saved: boolean } {
  if (hit.result !== "dead" || st.encoreLeft <= 0) return { state: st, health: hit.health, result: hit.result, saved: false };
  return {
    state: { ...st, encoreLeft: st.encoreLeft - 1 },
    health: { ...hit.health, hearts: PERK_TABLE[st.tier].encoreHearts },
    result: "hurt",
    saved: true,
  };
}

/**
 * Arni lit a new checkpoint. Super woollies, pterodactyls and parasaurs get
 * their power back.
 */
export function perkAtCheckpoint(st: PerkState, h: Health): { state: PerkState; health: Health } {
  const n = PERK_TABLE[st.tier];
  if (st.perk === "fluff" && n.fluffRegrows && st.fluffLeft < n.fluffHits) return { state: { ...st, fluffLeft: n.fluffHits }, health: h };
  if (st.perk === "catch" && n.catchRegrows && st.catchLeft < n.catchFalls) return { state: { ...st, catchLeft: n.catchFalls }, health: h };
  if (st.perk === "encore" && n.encoreRegrows && st.encoreLeft < 1) return { state: { ...st, encoreLeft: 1 }, health: h };
  return { state: st, health: h };
}

/**
 * LevelScene's checkpoint hook: a checkpoint lit for the first time this run
 * (`lit` holds the ones already lit) regrows the buddy's perk. `cheer` is true
 * when something changed, so the buddy celebrates and the HUD redraws.
 */
export function checkpointPerks(
  lit: readonly string[],
  at: TilePos,
  st: PerkState,
  h: Health,
): { lit: string[]; state: PerkState; health: Health; cheer: boolean } {
  const light = firstLight(lit, at);
  if (!light.first) return { lit: light.seen, state: st, health: h, cheer: false };
  const r = perkAtCheckpoint(st, h);
  return { lit: light.seen, state: r.state, health: r.health, cheer: r.state !== st || r.health !== h };
}

/** How long a timed power-up lasts (Mega Arni's 10 s stretches by the same amount): longer with the plesiosaur. */
export function powerDuration(perk: Perk | null, rarity: Rarity = "common"): number {
  const bonus = perk === "tough" ? 1 + PERK_TABLE[perkTier(rarity)].powerBonus : 1;
  return POWER.durationMs * bonus;
}

/** Tough powers: hits a classic power survives with this buddy (0 for any other perk). */
export function toughHits(perk: Perk | null, rarity: Rarity = "common"): number {
  return perk === "tough" ? PERK_TABLE[perkTier(rarity)].toughHits : 0;
}

/** How long a frozen minion stays frozen: the plesiosaur's stretch (25 / 40 / 60%) on the usual time. */
export function freezeMs(perk: Perk | null, rarity: Rarity = "common"): number {
  return FREEZE.ms * (perk === "tough" ? 1 + PERK_TABLE[perkTier(rarity)].powerBonus : 1);
}

/** A super-rare plesiosaur's tough charge comes back at a checkpoint (while a classic power is held). `p` itself otherwise. */
export function toughAtCheckpoint(p: Powers, perk: Perk | null, rarity: Rarity = "common"): Powers {
  if (perk !== "tough" || !PERK_TABLE[perkTier(rarity)].toughRegrows) return p;
  return refillTough(p, toughHits(perk, rarity));
}

/**
 * Hearts at the start of a level: three, or four with the shop's 4th heart, plus the heart snack's one-run heart on
 * top (`snack`, treats.ts). (The goat kid used to add a golden heart; it is sure-footed now.)
 */
export function startHealth(up: Upgrades = NO_UPGRADES, snack = false): Health {
  const base = initialHealth();
  const h = up.extraHeart ? { ...base, hearts: base.maxHearts + 1, maxHearts: base.maxHearts + 1 } : base;
  return snack ? { ...h, hearts: h.hearts + 1 } : h;
}

/**
 * How much of a hit's knockback this buddy lets through: 0 for the sure-footed
 * goat kid (a hit still costs its heart, but he stays put), 1 for everyone
 * else. A hazard tile (spikes) still pops him off: standing on them would
 * bleed a heart every flash.
 */
export function hitKnock(perk: Perk | null, rarity: Rarity = "common", fromHazard = false): number {
  return perk === "sureFooted" && !fromHazard ? PERK_TABLE[perkTier(rarity)].sureKnock : 1;
}

/**
 * Arni after a hit lands (the heart is already spent): knocked back and stunned
 * by `applyHurt`, except with a sure-footed buddy, where he stays exactly as he
 * was (the same object back). A hazard tile still pops him.
 */
export function knockedBack(p: PlayerState, fromDir: -1 | 0 | 1, knock: number, perk: Perk | null, rarity: Rarity = "common", fromHazard = false): PlayerState {
  const k = knock * hitKnock(perk, rarity, fromHazard);
  return k > 0 ? applyHurt(p, fromDir, k) : p;
}

/** How much of the wind's sideways push and a Screamer's shove this buddy lets through (0.5 / 0.25 / 0 for the goat kid by rarity, 1 for anyone else). */
export function pushScale(perk: Perk | null, rarity: Rarity = "common"): number {
  return perk === "sureFooted" ? PERK_TABLE[perkTier(rarity)].surePush : 1;
}

/**
 * The wind at Arni for a sure-footed buddy: a sideways wind that pushes AGAINST
 * the way he is going (`dir`: -1 left, 1 right; his move key, else the way he
 * faces) or off a ledge he faces is scaled by `scale`. A tailwind is never
 * scaled (levels like Snowy Foothills and Avalanche Pass need its extra reach),
 * and neither is an updraft's lift (one gust must carry him up). Scale 1, no
 * wind, a tailwind or an updraft return `w` itself.
 */
export function scaleWind(w: { x: number; y: number } | undefined, scale: number, dir: -1 | 0 | 1): { x: number; y: number } | undefined {
  if (!w || scale === 1 || w.x === 0 || w.x * dir >= 0) return w;
  return { x: w.x * scale, y: w.y };
}

export const MAGNET = {
  /** Coins this close (px, centre to centre) fly to Arni: a common raptor's reach. */
  radius: PERK_TABLE.common.magnetTiles * TILE_SIZE,
  /** px per second. */
  speed: 620,
} as const;

/** How far (px) a raptor of this rarity pulls. */
export function magnetRadius(rarity: Rarity): number {
  return PERK_TABLE[perkTier(rarity)].magnetTiles * TILE_SIZE;
}

/** Super raptors also pull the power-up bubbles that pop out of amber. */
export function magnetPullsAmber(rarity: Rarity): boolean {
  return PERK_TABLE[perkTier(rarity)].magnetAmber;
}

/** Power-up bubbles from amber drift toward Arni after this long, so they're never stranded out of reach. */
export const BUBBLE_HOME_AFTER_MS = 450;

/**
 * Does a power-up bubble `ageMs` old, `dist` px from Arni, fly to him this
 * frame? Every bubble does after a short wait; a super raptor's magnet pulls
 * one in its reach right away.
 */
export function bubbleHomes(ageMs: number, dist: number, magnet: { on: boolean; amber: boolean; radius: number } | null): boolean {
  if (ageMs > BUBBLE_HOME_AFTER_MS) return true;
  return magnet !== null && magnet.on && magnet.amber && dist <= magnet.radius;
}

/** Raptor coin magnet: one step of a nearby coin flying toward Arni. */
export function magnetStep(coin: { x: number; y: number }, arni: { x: number; y: number }, dtMs: number, radius: number = MAGNET.radius): { x: number; y: number } {
  const dx = arni.x - coin.x;
  const dy = arni.y - coin.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > radius) return coin;
  const step = (MAGNET.speed * dtMs) / 1000;
  if (step >= d) return { x: arni.x, y: arni.y };
  return { x: coin.x + (dx / d) * step, y: coin.y + (dy / d) * step };
}

/** How far (|dx|+|dy|, px) from the buddy an on-screen egg still gets pointed at. */
export const RADAR_RANGE = 640;

export interface RadarEgg {
  x: number;
  y: number;
  id: string;
}

/**
 * Bolt-baby egg radar. Everyone points at the nearest egg on screen (and the
 * scene chirps the first time). Rare and super-rare ones also point to the
 * nearest egg that's off screen. `onScreen` says which kind it found.
 */
export function radarTarget(
  rarity: Rarity,
  eggs: readonly RadarEgg[],
  view: { left: number; right: number; top: number; bottom: number },
  from: { x: number; y: number },
): { egg: RadarEgg; onScreen: boolean } | null {
  let on: RadarEgg | null = null;
  let onD = RADAR_RANGE;
  let off: RadarEgg | null = null;
  let offD = Infinity;
  for (const e of eggs) {
    const d = Math.abs(e.x - from.x) + Math.abs(e.y - from.y);
    const inView = e.x >= view.left && e.x <= view.right && e.y >= view.top && e.y <= view.bottom;
    if (inView && d < onD) {
      on = e;
      onD = d;
    } else if (!inView && d < offD) {
      off = e;
      offD = d;
    }
  }
  if (on) return { egg: on, onScreen: true };
  if (off && PERK_TABLE[perkTier(rarity)].radarOffscreen) return { egg: off, onScreen: false };
  return null;
}

export type RadarKind = "egg" | "minion" | "exit";

export interface RadarGoal {
  kind: RadarKind;
  at: { x: number; y: number };
  /** Is it in the camera's view (an egg only chirps for the first time then)? */
  onScreen: boolean;
  /** The egg's id (kind "egg"). */
  id?: string;
}

/**
 * Bolt-baby radar, Milestone 7.6: it points at whichever of the level's
 * trophies is still missing, in this order: the clutch eggs not found yet
 * (the nearest), then the last minion standing, then the exit. A common one
 * only sees what is on screen; a rare or super one points anywhere. While an
 * egg is missing it never skips ahead to the minion or the exit, even when
 * that egg is off screen for a common one (it just stays quiet).
 */
export function radarGoal(
  rarity: Rarity,
  eggs: readonly RadarEgg[],
  lastMinion: { x: number; y: number } | null,
  exit: { x: number; y: number } | null,
  view: { left: number; right: number; top: number; bottom: number },
  from: { x: number; y: number },
): RadarGoal | null {
  if (eggs.length > 0) {
    const found = radarTarget(rarity, eggs, view, from);
    return found ? { kind: "egg", at: { x: found.egg.x, y: found.egg.y }, onScreen: found.onScreen, id: found.egg.id } : null;
  }
  const anywhere = PERK_TABLE[perkTier(rarity)].radarOffscreen;
  if (lastMinion) return radarPick("minion", lastMinion, view, anywhere);
  return exit ? radarPick("exit", exit, view, anywhere) : null;
}

function radarPick(kind: RadarKind, at: { x: number; y: number }, view: { left: number; right: number; top: number; bottom: number }, anywhere: boolean): RadarGoal | null {
  const onScreen = at.x >= view.left && at.x <= view.right && at.y >= view.top && at.y <= view.bottom;
  return onScreen || anywhere ? { kind, at, onScreen } : null;
}

/** A cell Arni can be put back in after a caught fall: empty, on top of solid ground that won't hurt, crumble, crack or pop. */
export function isSafeGround(level: Level, tx: number, ty: number): boolean {
  if (ty + 1 >= level.height || tx < 0 || tx >= level.width) return false;
  if (level.tiles[ty]?.[tx]) return false;
  const below = level.tiles[ty + 1][tx];
  if (!below || below === "crumble" || below === "thinIce" || below === "balloon") return false;
  const p = TILE_PROPS[below];
  return p.standable && !p.hazard;
}

/**
 * The remembered safe spot, if it is still a fair place to be put back:
 * never behind a chase front (he'd be caught at once) and never outside a
 * closed boss gate. Null means no catch: he goes back to the checkpoint.
 */
export function catchSpot(spot: TilePos | null, ctx: { chaseFront: number | null; closedGateRightX: number | null }): TilePos | null {
  if (!spot) return null;
  const left = spot.tx * TILE_SIZE;
  if (ctx.chaseFront !== null && left <= ctx.chaseFront) return null;
  if (ctx.closedGateRightX !== null && left < ctx.closedGateRightX) return null;
  return spot;
}

/** A fall with a spot to go back to: the catch is spent only if it really puts him back (else `spot` is null and `state` is unchanged). */
export function catchFall(st: PerkState, spot: TilePos | null): { state: PerkState; spot: TilePos | null } {
  if (!spot) return { state: st, spot: null };
  const c = tryCatch(st);
  return { state: c.state, spot: c.caught ? spot : null };
}

// ── What a perk says ────────────────────────────────────────────────

const PERK_NAME: Record<PerkLook, string> = {
  fun: "Just for fun",
  magnet: "Coin magnet",
  radar: "Egg radar",
  fluff: "Fluff guard",
  tough: "Tough powers",
  catch: "Catch",
  sureFooted: "Sure-footed",
  encore: "Encore",
  roar: "Roar beam",
};

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** The perk's name for a species ("Coin magnet"). */
export function speciesPerkName(species: BabySpecies): string {
  return PERK_NAME[SPECIES_PERK[species]];
}

/** What THIS baby's perk does, as a verb phrase ("blocks 2 hits per level"), from its species and rarity. */
export function perkAbility(b: Baby): string {
  const perk = SPECIES_PERK[b.species];
  const n = PERK_TABLE[perkTier(b.rarity)];
  switch (perk) {
    case "fun":
      return "comes along just for fun";
    case "magnet":
      return `pulls coins within ${n.magnetTiles} tiles${n.magnetAmber ? ", and amber power-ups too" : ""}`;
    case "radar":
      return n.radarOffscreen
        ? "points to what you still need, even off screen: eggs first, then the last banana, then the exit"
        : "points to what you still need when it's on screen: eggs first (it chirps at the first), then the last banana, then the exit";
    case "fluff":
      return n.fluffRegrows
        ? `blocks ${plural(n.fluffHits, "hit", "hits")}, and it grows back at every checkpoint`
        : `blocks ${plural(n.fluffHits, "hit", "hits")} per level`;
    case "tough":
      return `lets your fire, sword and pound survive ${plural(n.toughHits, "hit", "hits")}${n.toughRegrows ? " (it grows back at every checkpoint)" : ""}, and makes Mega Arni and ice freezes last ${Math.round(n.powerBonus * 100)}% longer`;
    case "catch":
      return n.catchRegrows ? `catches ${plural(n.catchFalls, "fall", "falls")} at every checkpoint` : `catches ${plural(n.catchFalls, "fall", "falls")} per level`;
    case "sureFooted":
      return `isn't knocked back when you're hit, and headwinds and screams (a Screamer's, the Goat King's) ${n.surePush === 0 ? "don't push you at all" : `push you only ${n.surePush === 0.5 ? "half" : "a quarter"} as hard`}`;
    case "encore":
      return `gets you back up on the spot when a hit takes your last heart, with ${plural(n.encoreHearts, "heart", "hearts")}, ${n.encoreRegrows ? "and again after every checkpoint" : "once per level"}`;
    case "roar":
      return SPECIES_PERK_TEXT.golden.replace(/^[^:]*:\s*/, "");
  }
}

/** "Coin magnet: pulls coins within 3 tiles": for the name card and the Buddy Book card. */
export function perkDescription(b: Baby): string {
  if (SPECIES_PERK[b.species] === "roar") return SPECIES_PERK_TEXT.golden;
  return `${speciesPerkName(b.species)}: ${perkAbility(b)}`;
}

// ── The Buddy Book ───────────────────────────────────────────────────

export interface BookSlot {
  baby: Baby;
  hatched: boolean;
}

export interface BookPage {
  area: BabyHome;
  label: string;
  /** "Raptors 4/15". */
  counter: string;
  slots: BookSlot[];
}

/** One page per area shown (the areas whose world door has opened), babies in roster order, then Rocco's page once he is home and the special-edition buddies whose codes were used. */
export function bookPages(s: SaveData, areas: readonly BabyArea[]): BookPage[] {
  const hatched = hatchedIds(s);
  const pages: BookPage[] = areas.map((area) => {
    const babies = babiesIn(area);
    const prog = areaProgress(s, area);
    return {
      area,
      label: AREA_LABEL[area],
      counter: setCounter(babies[0].species, prog.hatched, prog.total),
      slots: babies.map((baby) => ({ baby, hatched: hatched.indexOf(baby.id) >= 0 })),
    };
  });
  if (hasRocco(s)) pages.push({ area: "finale", label: "The Golden Egg", counter: setCounter(GOLDEN_BABY.species, 1, 1), slots: [{ baby: GOLDEN_BABY, hatched: true }] });
  // Only the ones you have: an empty slot would give away that there are more codes.
  const gifts = SPECIAL_BABIES.filter((b) => s.gifts.indexOf(b.id) >= 0);
  if (gifts.length) pages.push({ area: "special", label: "Special Edition", counter: setCounter("friend", gifts.length, gifts.length), slots: gifts.map((baby) => ({ baby, hatched: true })) });
  return pages;
}

// ── Perks at a glance (the Buddy Book, the hatch card, Nana Tess) ───

const PERK_SUMMARY: Record<PerkLook, string> = {
  fun: "No power, just great company.",
  magnet: "Pulls nearby coins straight to you.",
  radar: "Points the way to eggs, then the last banana, then the exit.",
  fluff: "A fluffy guard blocks hits before they hurt you.",
  tough: "Your powers survive hits, and Mega Arni and ice last longer.",
  catch: "Swoops in and saves you when you fall.",
  encore: "Out of hearts? A trumpet toot gets you back up on the spot.",
  sureFooted: "Hits don't knock you back, and wind can hardly push you.",
  roar: "Press SPECIAL to roar a mega beam that clears the way.",
};

const PERK_ICON: Record<PerkLook, PerkIconKey> = {
  fun: "perk-fun",
  magnet: "perk-magnet",
  radar: "perk-radar",
  fluff: "perk-fluff",
  tough: "perk-tough",
  catch: "perk-catch",
  sureFooted: "perk-sure-footed",
  encore: "perk-encore",
  roar: "perk-roar",
};

/** One plain sentence: what this kind of baby does as a buddy. */
export function perkSummary(species: BabySpecies): string {
  return PERK_SUMMARY[SPECIES_PERK[species]];
}

/** The perk icon's texture key (perkArt.ts). */
export function perkIcon(species: BabySpecies): PerkIconKey {
  return PERK_ICON[SPECIES_PERK[species]];
}

export interface PerkRung {
  tier: PerkTier;
  /** Short: one or two lines of at most 22 characters. */
  text: string;
}

const PERK_TIERS: readonly PerkTier[] = ["common", "rare", "super"];

function rungText(perk: Perk, n: PerkNumbers): string {
  const per = (count: string, regrows: boolean) => `${count} per ${regrows ? "checkpoint" : "level"}`;
  switch (perk) {
    case "magnet":
      return `${n.magnetTiles} tiles${n.magnetAmber ? " + amber" : ""}`;
    case "radar":
      return n.radarOffscreen ? "Even off screen" : "On screen";
    case "fluff":
      return per(plural(n.fluffHits, "hit", "hits"), n.fluffRegrows);
    case "tough":
      return `${per(plural(n.toughHits, "hit", "hits"), n.toughRegrows)}\n+${Math.round(n.powerBonus * 100)}% power time`;
    case "catch":
      return per(plural(n.catchFalls, "fall", "falls"), n.catchRegrows);
    case "sureFooted":
      return `No knockback\n${n.surePush === 0 ? "No" : n.surePush === 0.5 ? "Half" : "Quarter"} wind push`;
    case "encore": {
      const hearts = plural(n.encoreHearts, "heart", "hearts");
      return n.encoreRegrows ? `${hearts}, and again\nevery checkpoint` : `Back up, ${hearts}`;
    }
    case "roar":
      return "";
  }
}

/** How the power grows with rarity, a rung per tier (none for Rocco's roar, or for no power). */
export function perkLadder(species: BabySpecies): PerkRung[] {
  const perk = SPECIES_PERK[species];
  if (perk === "roar" || perk === "fun") return [];
  return PERK_TIERS.map((tier) => ({ tier, text: rungText(perk, PERK_TABLE[tier]) }));
}

/** The hatch card's note about a new baby next to your buddy, or null when there's nothing worth saying. */
export function compareToBuddy(baby: Baby, buddy: Baby | null): string | null {
  if (!buddy || buddy.id === baby.id) return null;
  if (!buddyPerk(buddy)) return `${buddy.name}, your buddy, is just for fun. ${baby.name} has ${speciesPerkName(baby.species)}!`;
  if (baby.species !== buddy.species) return `${buddy.name}, your buddy, has ${speciesPerkName(buddy.species)} instead.`;
  const rank = (b: Baby) => PERK_TIERS.indexOf(perkTier(b.rarity));
  return rank(baby) > rank(buddy) ? `Stronger ${speciesPerkName(baby.species)} than ${buddy.name}!` : null;
}
