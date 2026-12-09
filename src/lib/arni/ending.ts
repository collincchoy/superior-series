/**
 * The ending (Arni 2 Milestone 7, preview only): what happens after Sky Rex.
 * The Golden Egg hatches (a scripted hatch), Rocco is saved and becomes the
 * buddy, party title cards play, then the credits scroll, then Arni is back
 * in the hub with confetti. The first viewing can't be skipped past the
 * hatch; later ones can be skipped with a tap. All the decisions are here and
 * pure; scenes/EndingScene.ts only draws them.
 * Design: docs/arni-2-plan.md, "Story" (the ending, decided 2026-12-09).
 */
import { BABIES, GOLDEN_BABY, ROCCO_BEAM } from "./babies.js";
import { BABY_LOAD_SIZE, SHELL_SCALE, babyKey } from "./babyAssets.js";
import { FINAL_BOSS, type BossId } from "./bossDef.js";
import { LEVELS } from "./level/levels/index.js";
import { hatchedBabies } from "./nest.js";
import { hasRocco, type SaveData } from "./save.js";
import { SKY_REX_ART } from "./skyRexArt.js";

// ── Credits text ────────────────────────────────────────────────────

/** Who made it. */
export const CREDITS_MADE_BY = "Collin & Claude";

/**
 * The kids who gave ideas and tested the game, in the order they roll.
 * Placeholders for now: replace them with the real names here, and only here.
 */
export const CREDITS_TESTERS: readonly string[] = ["Kid 1", "Kid 2"];

// ── When it plays, and what it saves ────────────────────────────────

/** The bit of a level the ending cares about (a LevelDef has these). */
export interface EndingLevel {
  goal: "boss" | "nest";
  boss?: BossId;
}

/**
 * Does beating this level play the ending? Only beating the final boss in a
 * real level (never a dev sandbox, which has no level def) and only in the
 * preview. `first`: it hasn't played before, so it can't be skipped past the hatch.
 */
export function endingPlays(def: EndingLevel | undefined, save: SaveData, preview: boolean): { first: boolean } | null {
  if (!preview || !def || def.goal !== "boss" || def.boss !== FINAL_BOSS) return null;
  return { first: !save.hardUnlocked };
}

/**
 * Is the ending still owed? The final boss's level is beaten but the ending
 * was never seen to the end (the app was closed on the victory card, in the
 * hatch, the party cards or the credits; Rocco may already be home). The hub
 * plays it, as a first viewing, when it loads. The level is
 * found through FINAL_BOSS (`levels` is LEVELS in the game).
 */
export function endingOwed(save: SaveData, preview: boolean, levels: readonly (EndingLevel & { id: string })[] = LEVELS): boolean {
  if (!preview || save.hardUnlocked) return false;
  return levels.some((l) => l.goal === "boss" && l.boss === FINAL_BOSS && !!save.levels[l.id]);
}

/**
 * The Golden Egg has popped: Rocco is home, so he is saved now and never lost
 * if the app closes. The first time he becomes the buddy; a replay leaves the
 * buddy as the player chose it. The ending does not count as seen yet.
 */
export function rescueRocco(s: SaveData): SaveData {
  const first = !hasRocco(s);
  return { ...s, roccoHome: true, buddy: first ? GOLDEN_BABY.id : s.buddy };
}

/** The credits finished: the ending has been seen (`hardUnlocked`: the hard door, the ending song, skippable replays). */
export function completeEnding(s: SaveData): SaveData {
  return { ...rescueRocco(s), hardUnlocked: true };
}

// ── The Golden Egg hatch ────────────────────────────────────────────

/** When each beat of the scripted hatch happens (ms from its start): three wobbles, two cracks, a golden flash, the pop, Rocco's name card, his chirp. */
export const GOLDEN_HATCH = {
  wobbleMs: [0, 900, 1800] as readonly number[],
  crackMs: [2700, 3500] as readonly [number, number],
  flashMs: 4400,
  popMs: 4600,
  cardMs: 5500,
  chirpMs: 6000,
  /** The hatch is over: a first viewing can go on from here. */
  doneMs: 7000,
} as const;

export type EndingStage = "hatch" | "cards" | "credits";

/**
 * What a tap does. First viewing: nothing during the hatch, then it moves on
 * card by card, and nothing in the credits (they play out on their own). Later viewings: a tap at
 * any moment skips the whole ending.
 */
export function endingTap(first: boolean, stage: EndingStage, hatchDone: boolean): "none" | "next" | "skipAll" {
  if (!first) return "skipAll";
  if (stage === "hatch") return hatchDone ? "next" : "none";
  return stage === "cards" ? "next" : "none";
}

/**
 * A later viewing plays itself (a tap skips all of it), so it moves from the
 * hatch to the cards, and from card to card, on a timer. The first viewing
 * waits for a tap at every card, so nobody is rushed. `null`: wait for a tap.
 */
export function endingAutoAdvanceMs(first: boolean, stage: EndingStage): number | null {
  if (first) return null;
  return stage === "hatch" ? 1500 : stage === "cards" ? 3500 : null;
}

// ── Art ─────────────────────────────────────────────────────────────

export interface EndingAsset {
  key: string;
  file: string;
  width: number;
  height: number;
}

/** Rocco, the Golden Egg's shell and his roar beam frames (preview only; the area babies load with their worlds). */
export function roccoAssetList(): EndingAsset[] {
  const shell = (name: string): EndingAsset => ({ key: `shell-${name}`, file: `babies/${name}.svg`, width: 44 * SHELL_SCALE, height: 52 * SHELL_SCALE });
  const frame = (name: string): EndingAsset => ({ key: name, file: `babies/${name}.svg`, width: BABY_LOAD_SIZE, height: BABY_LOAD_SIZE });
  return [
    { key: babyKey(GOLDEN_BABY.id), file: `babies/${GOLDEN_BABY.id}.svg`, width: BABY_LOAD_SIZE, height: BABY_LOAD_SIZE },
    shell("egg-golden"),
    shell("egg-golden-top"),
    shell("egg-golden-bottom"),
    ...ROCCO_BEAM.lights.map((_, i) => frame(`rocco-lights-${i + 1}`)),
    frame("rocco-roar"),
    // The beam tile is 32×24 art, loaded at 3× so it shows at its own size.
    { key: "rocco-beam", file: "babies/rocco-beam.svg", width: 32 * SHELL_SCALE, height: 24 * SHELL_SCALE },
  ];
}

// ── The party title cards ───────────────────────────────────────────

export interface EndingCardProp {
  /** A loaded texture key. Drawn feet-down (origin 0.5, 1). */
  texture: string;
  /** Position in the 1280×720 view. */
  x: number;
  y: number;
  scale: number;
  flipX?: boolean;
  /** Bob up and down (a happy bounce). */
  bob?: boolean;
}

export interface EndingCard {
  title: string;
  text: string;
  /** Background tint. */
  sky: number;
  props: readonly EndingCardProp[];
}

/** The player's newest hatches that join the hub party (at most 5), as baby ids. Rocco is already there. */
export function partyBabies(s: SaveData): string[] {
  return hatchedBabies(s)
    .reverse()
    .slice(0, 5)
    .map((b) => b.id);
}

const GROUND = 600;

/** The cards after the hatch. `party`: baby ids on the last card (partyBabies). */
export function endingCards(party: readonly string[]): EndingCard[] {
  const anyBabies = party.length > 0;
  const rocco = babyKey(GOLDEN_BABY.id);
  return [
    {
      title: "Rocco is home!",
      text: "The Golden Egg hatched, and Rocco is Arni's new buddy.",
      sky: 0x2a6f8f,
      props: [
        { texture: "arni-idle", x: 380, y: GROUND, scale: 1.8 },
        { texture: rocco, x: 820, y: GROUND, scale: 1.5, flipX: true, bob: true },
      ],
    },
    {
      title: "Rex is grounded!",
      text: "No more airship, and no more banana peels in the sky.",
      sky: 0x5ec8ff,
      props: [
        { texture: SKY_REX_ART.defeated, x: 860, y: GROUND, scale: 1.4, flipX: true },
        { texture: "arni-idle", x: 380, y: GROUND, scale: 1.8, bob: true },
      ],
    },
    {
      title: "Party at the World Hub!",
      text: anyBabies ? "Every baby came out to celebrate." : "Everyone came out to celebrate!",
      sky: 0x6a3a8f,
      props: [
        { texture: "arni-idle", x: 150, y: GROUND, scale: 1.5, bob: true },
        { texture: rocco, x: 1130, y: GROUND, scale: 1.3, flipX: true, bob: true },
        ...party.map((id, i) => ({ texture: babyKey(id), x: 380 + i * 120 + (5 - party.length) * 60, y: GROUND - (i % 2) * 40, scale: 0.7, flipX: i % 2 === 0, bob: true })),
      ],
    },
  ];
}

// ── The credits ─────────────────────────────────────────────────────

export type CreditsEntry =
  | { kind: "title"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "line"; text: string }
  | { kind: "boss"; boss: BossId }
  /** A row where the babies parade across. */
  | { kind: "parade" }
  | { kind: "gap"; px: number };

/**
 * The credits, top to bottom: who made it, who gave ideas and tested, then the
 * cast: the bosses (the Goat King only once Goat Keep is found, so he isn't a
 * spoiler) and a parade of babies.
 */
export function creditsPlan(s: SaveData): CreditsEntry[] {
  const bosses: BossId[] = ["rex", "bananaSplit", "plantain", FINAL_BOSS];
  if (s.goatKeepFound) bosses.push("goatKing");
  return [
    { kind: "title", text: "Arni 2" },
    { kind: "gap", px: 60 },
    { kind: "heading", text: `Made by ${CREDITS_MADE_BY}` },
    { kind: "gap", px: 60 },
    { kind: "heading", text: "Ideas and testing by" },
    ...CREDITS_TESTERS.map((name): CreditsEntry => ({ kind: "line", text: name })),
    { kind: "gap", px: 80 },
    { kind: "title", text: "Cast" },
    { kind: "gap", px: 30 },
    { kind: "heading", text: "Arni, with Rocco" },
    { kind: "gap", px: 50 },
    { kind: "heading", text: "The bosses" },
    ...bosses.map((boss): CreditsEntry => ({ kind: "boss", boss })),
    { kind: "gap", px: 50 },
    { kind: "heading", text: "And all the babies!" },
    { kind: "parade" },
    { kind: "gap", px: 80 },
    { kind: "line", text: "Thank you for playing!" },
  ];
}

const ENTRY_HEIGHT: Record<Exclude<CreditsEntry["kind"], "gap">, number> = { title: 100, heading: 66, line: 50, boss: 150, parade: 220 };

export interface LaidEntry {
  entry: CreditsEntry;
  /** Top, from the top of the credits (px). */
  y: number;
  height: number;
}

/** Stack the entries top to bottom; `total` is the height of it all. */
export function layoutCredits(plan: readonly CreditsEntry[]): { entries: LaidEntry[]; total: number } {
  const entries: LaidEntry[] = [];
  let y = 0;
  for (const entry of plan) {
    const height = entry.kind === "gap" ? entry.px : ENTRY_HEIGHT[entry.kind];
    entries.push({ entry, y, height });
    y += height;
  }
  return { entries, total: y };
}

/** Credits scroll speed (px per second). */
export const CREDITS_SPEED = 90;
/** The view the credits scroll through. */
const VIEW_H = 720;
/** How long the last line holds, once it is in the middle, before the credits end (ms). */
const CREDITS_HOLD_MS = 2500;

/**
 * How far the credits have scrolled `tMs` after they start (px: they start
 * just below the screen and rise), and whether they are over. The last entry
 * stops in the middle of the screen and holds a moment.
 */
export function creditsScroll(tMs: number, total: number): { offset: number; done: boolean } {
  const stop = VIEW_H / 2 + total - ENTRY_HEIGHT.line;
  const offset = Math.min(stop, (Math.max(0, tMs) * CREDITS_SPEED) / 1000);
  const reached = (stop * 1000) / CREDITS_SPEED;
  return { offset, done: tMs >= reached + CREDITS_HOLD_MS };
}

// ── The parade of babies ────────────────────────────────────────────

/** Fewest and most babies in the parade (old iPads: not too many sprites). */
const PARADE_MIN = 12;
const PARADE_MAX = 20;
/** Space between walkers (px) and how fast they walk (px per second). */
const PARADE_GAP = 140;
const PARADE_SPEED = 120;

/**
 * Who parades: Rocco in front, then the player's own babies, filled out from
 * the roster so the parade is always full, each once.
 */
export function paradeBabies(s: SaveData): string[] {
  const ids: string[] = [GOLDEN_BABY.id];
  const add = (id: string) => {
    if (ids.length < PARADE_MAX && ids.indexOf(id) < 0) ids.push(id);
  };
  for (const b of hatchedBabies(s)) add(b.id);
  for (const b of BABIES) if (ids.length < PARADE_MIN) add(b.id);
  return ids;
}

/** Walker `i` of `count`, `tMs` into the credits: left to right along the row, then round again. */
export function paradeX(i: number, tMs: number, count: number): number {
  const span = count * PARADE_GAP;
  const pos = (((tMs * PARADE_SPEED) / 1000 + i * PARADE_GAP) % span + span) % span;
  return pos - PARADE_GAP;
}
