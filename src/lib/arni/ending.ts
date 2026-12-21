/**
 * The ending (Arni 2 Milestone 7, preview only): what happens after Sky Rex.
 * The Golden Egg hatches (a scripted hatch), Rocco is saved and becomes the
 * buddy, party title cards play, then the credits scroll (credits.ts) and the
 * family photo is taken (familyPhoto.ts), then Arni is back in the hub with confetti. A tap skips the
 * hatch's animation and turns the cards; holding fast-forwards the credits. All the decisions are here and
 * pure; scenes/EndingScene.ts only draws them.
 * Design: docs/arni-2-plan.md, "Story" (the ending, decided 2026-12-09).
 */
import type { HubArrival } from "./hub.js";
import { GOLDEN_BABY, ROCCO_BEAM } from "./babies.js";
import { BABY_LOAD_SIZE, SHELL_SCALE, babyKey } from "./babyAssets.js";
import { FINAL_BOSS, type BossId } from "./bossDef.js";
import { awardFamilyPhoto } from "./familyPhoto.js";
import { LEVELS } from "./level/levels/index.js";
import { hatchedBabies } from "./nest.js";
import { hasRocco, type SaveData } from "./save.js";
import { SKY_REX_ART } from "./skyRexArt.js";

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

/** The credits finished: the ending has been seen (`hardUnlocked`: the hard door, the ending song, replays that play themselves), and the family photo is home. */
export function completeEnding(s: SaveData): SaveData {
  return { ...awardFamilyPhoto(rescueRocco(s)), hardUnlocked: true };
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

/** `finale`: the family photo at the end of the credits. */
export type EndingStage = "hatch" | "cards" | "credits" | "finale";

/**
 * What a tap does. In the hatch it skips just the animation, to Rocco standing
 * there hatched; then it moves on, card by card. A tap never skips more than
 * that: holding fast-forwards the credits (canFastForward).
 */
export function endingTap(stage: EndingStage, hatchDone: boolean): "none" | "next" | "skipHatch" {
  if (stage === "hatch") return hatchDone ? "next" : "skipHatch";
  return stage === "cards" ? "next" : "none";
}

/** Holding fast-forwards here (vcr.ts), for as long as it's held. Nothing is skipped, so nobody misses the photo. */
export function canFastForward(stage: EndingStage): boolean {
  return stage === "credits" || stage === "finale";
}

/** The words in the corner: what a press does now. */
export function endingHint(stage: EndingStage, hatchDone: boolean): string {
  if (canFastForward(stage)) return "Hold to ▶▶";
  return stage === "hatch" && !hatchDone ? "Tap to skip ▶" : "Tap to continue ▶";
}

/**
 * A later viewing plays itself, so it moves from the hatch to the cards, and
 * from card to card, on a timer. The first viewing waits for a tap at every
 * card, so nobody is rushed. `null`: wait for a tap.
 */
export function endingAutoAdvanceMs(first: boolean, stage: EndingStage): number | null {
  if (first) return null;
  return stage === "hatch" ? 3500 : stage === "cards" ? 3500 : null;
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

/** The way out of the credits: the hub's party beside the photo just won, or (watched again from it) back at the photo. */
export function endingReturn(rewatch: boolean): HubArrival {
  return rewatch ? { atPhoto: true } : { party: true, atPhoto: true };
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
