/**
 * World Hub's decorations (Arni 2, preview only). They unlock by
 * themselves: `hubDecorations` works them out from the save, so nothing
 * extra is stored. Where each one stands is fixed here; the hub scene just
 * draws the unlocked ones (and plays the jukebox).
 * Design: docs/arni-2-plan.md, "Hub decorations", and docs/arni-babies.md,
 * "Set complete". Not built yet, because their worlds aren't: the other
 * bosses' statues, the goat statues, the woolly/plesiosaur/pterodactyl/goat
 * set rewards, and the night sky after hard mode.
 */
import { DEV_DECOR_KEY } from "./devTools.js";
import { BABIES, type BabyArea } from "./babies.js";
import { songForLevel, type SongId } from "./audio/music.js";
import type { BossId } from "./bossDef.js";
import { goatKingBeaten } from "./goatRewards.js";
import { KEEP_ART } from "./keepArt.js";
import { LEVELS } from "./level/levels/index.js";
import { areaProgress, hatchedBabies } from "./nest.js";
import type { SaveData } from "./save.js";

export type DecorId = "rexStatue" | "rexThrone" | "fountain" | "jukebox" | "treehouse" | "goldenArni" | "goatStatue" | "raptorSwing" | "boltConveyor";

export interface Decoration {
  id: DecorId;
  /** Texture key (preview-only art under assets/decor/). */
  asset: string;
  /** Centre x (px) in the hub, and the art's size. */
  x: number;
  width: number;
  height: number;
  /** The row Arni stands on there (its feet sit on top of row groundTy + 1). */
  groundTy: number;
  /** Hangs from the branch above (the swing): not standing on the ground. */
  hang?: boolean;
  /** Lies flat on the ground and can be walked over (the conveyor). */
  floor?: boolean;
  /** The art it changes into once `when` is true (the goat statue goes golden). */
  upgrade?: { asset: string; when(s: SaveData): boolean };
  /** What unlocks it: on its "Someday…" sign while locked, then as the achievement it marks. */
  hint: string;
  /** A secret: no "Someday…" sign while locked (it would give the secret away). */
  secret?: boolean;
  unlocked(s: SaveData): boolean;
}

const T = 64;
const GROUND = 11;
const beat = (s: SaveData, levelId: string) => !!s.levels[levelId];
const babies = (s: SaveData) => hatchedBabies(s).length;
const setDone = (s: SaveData, area: BabyArea) => {
  const p = areaProgress(s, area);
  return p.hatched >= p.total;
};

export const DECORATIONS: readonly Decoration[] = [
  { id: "raptorSwing", asset: "decor-raptor-swing", x: 5.5 * T, width: 96, height: 232, groundTy: GROUND, hang: true, hint: "Hatch every raptor", unlocked: (s) => setDone(s, "jungle") },
  { id: "boltConveyor", asset: "decor-bolt-conveyor", x: 10.5 * T, width: 160, height: 40, groundTy: GROUND, floor: true, hint: "Hatch every bolt-baby", unlocked: (s) => setDone(s, "factory") },
  { id: "rexStatue", asset: "decor-rex-statue", x: 16.5 * T, width: 128, height: 196, groundTy: GROUND, hint: "Beat Rex at Volcano Peak", unlocked: (s) => beat(s, "w1-5") },
  { id: "rexThrone", asset: "decor-rex-throne", x: 33 * T, width: 128, height: 168, groundTy: GROUND, hint: "Beat Rex on his throne", unlocked: (s) => beat(s, "w2-5") },
  { id: "fountain", asset: "decor-fountain", x: 80 * T, width: 192, height: 160, groundTy: GROUND, hint: "Rescue 25 babies", unlocked: (s) => babies(s) >= 25 },
  { id: "jukebox", asset: "decor-jukebox", x: 59.5 * T, width: 96, height: 144, groundTy: GROUND, hint: "Rescue 50 babies", unlocked: (s) => babies(s) >= 50 },
  { id: "treehouse", asset: "decor-treehouse", x: 69 * T, width: 224, height: 320, groundTy: GROUND, hint: "Rescue 75 babies", unlocked: (s) => babies(s) >= 75 },
  { id: "goatStatue", asset: KEEP_ART.goatStatue, x: 51 * T, width: 128, height: 176, groundTy: GROUND, hint: "Find Goat Keep (golden after the Goat King)", secret: true, upgrade: { asset: KEEP_ART.goldenGoat, when: goatKingBeaten }, unlocked: (s) => s.goatKeepFound || goatKingBeaten(s) },
  { id: "goldenArni", asset: "decor-golden-arni", x: 73.5 * T, width: 128, height: 144, groundTy: GROUND, hint: `Rescue all ${BABIES.length} babies`, unlocked: (s) => babies(s) >= BABIES.length },
];

/** The decorations this save has unlocked. */
export function hubDecorations(s: SaveData): DecorId[] {
  return DECORATIONS.filter((d) => d.unlocked(s)).map((d) => d.id);
}

/**
 * What a decoration's spot shows, so players can tell they're achievements:
 * `unlocked` (the decoration, with "★ <achievement>" when Arni walks by),
 * `someday` (a sign saying what will unlock it) or `hidden` (a secret one,
 * not found yet: nothing at all).
 */
export type DecorShowState = "unlocked" | "someday" | "hidden";

export interface DecorShow {
  id: DecorId;
  state: DecorShowState;
  /** The caption shown while Arni is near ("" when hidden). */
  text: string;
}

/** Every decoration spot, in DECORATIONS order. `showAll`: the dev switch (everything unlocked). */
export function decorShowcase(s: SaveData, showAll: boolean): DecorShow[] {
  return DECORATIONS.map((d) => {
    if (showAll || d.unlocked(s)) return { id: d.id, state: "unlocked", text: `★ ${d.hint}` };
    if (d.secret) return { id: d.id, state: "hidden", text: "" };
    return { id: d.id, state: "someday", text: `Someday…\n${d.hint}` };
  });
}

/** The texture a decoration is drawn with for this save. */
export function decorAsset(d: Decoration, s: SaveData): string {
  return d.upgrade && d.upgrade.when(s) ? d.upgrade.asset : d.asset;
}

export interface DecorAsset {
  key: string;
  file: string;
  width: number;
  height: number;
}

/** The decorations' own art (preview only). The Keep's statues load with the Keep art (keepArt.ts). */
export function decorAssetList(): DecorAsset[] {
  return DECORATIONS.filter((d) => d.asset.indexOf("decor-") === 0).map((d) => ({ key: d.asset, file: `decor/${d.asset.slice("decor-".length)}.svg`, width: d.width, height: d.height }));
}

// ── The jukebox ─────────────────────────────────────────────────────

/**
 * Each boss's fight tune. Rex's is "boss"; a new boss must add its own here
 * (the Record type makes leaving one out a type error).
 */
export const BOSS_SONGS: Record<BossId, SongId> = {
  rex: "boss",
  bananaSplit: "bananaSplit",
  goatKing: "goatKing",
  // No tune of his own (the plan has none): the ship arena plays Rex's.
  plantain: "boss",
  // Plays Rex's tune until PR E's final-boss tune is merged; then Milestone 7's levels PR points him at it.
  skyRex: "boss",
};

/** Sky Rex's fight tune (Rex's theme remixed): his level and boss definition pick this. */
export const FINAL_BOSS_SONG: SongId = "finalBoss";
/** The ending's tune, for the Golden Egg and the credits. */
export const ENDING_SONG: SongId = "ending";
/** Sky Rex's level: beating it is the ending, so the jukebox has heard both new tunes. */
const SKY_REX_LEVEL = "w5-5";

/**
 * Songs you've heard: a world's tune once you've beaten one of its levels,
 * then Rex's boss tune (you've always heard it by then: every v1 level ends
 * with him), then each other boss's tune once its level is beaten.
 */
export function heardSongs(s: SaveData): SongId[] {
  const out: SongId[] = [];
  const add = (song: SongId) => {
    if (out.indexOf(song) < 0) out.push(song);
  };
  const beaten = LEVELS.filter((def) => beat(s, def.id));
  for (const def of beaten) add(songForLevel(def.theme));
  if (out.length) add(BOSS_SONGS.rex);
  for (const def of beaten) if (def.goal === "boss" && def.boss) add(BOSS_SONGS[def.boss]);
  if (beat(s, SKY_REX_LEVEL)) {
    add(FINAL_BOSS_SONG);
    add(ENDING_SONG);
  }
  return out;
}

/** The song after `current` (the first after none), round and round. */
export function nextSong(songs: readonly SongId[], current: SongId | null): SongId | null {
  if (!songs.length) return null;
  const i = current ? songs.indexOf(current) : -1;
  return songs[(i + 1) % songs.length];
}

/**
 * The hub shows every decoration and the jukebox every song, to look at them
 * (preview only; the save isn't touched). Switched in the dev panel for this
 * visit (`session`), or `?dev=decor`.
 */
export function showsAllDecor(search: string, session: { getItem(key: string): string | null }): boolean {
  if (/[?&]dev=decor(?:&|$)/.test(search)) return true;
  try {
    return session.getItem(DEV_DECOR_KEY) === "on";
  } catch {
    return false;
  }
}
