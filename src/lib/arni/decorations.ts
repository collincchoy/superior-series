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
import { FINAL_BOSS, type BossId } from "./bossDef.js";
import { goatKingBeaten } from "./goatRewards.js";
import { LOWER_TY, UPPER_TY } from "./hubFloors.js";
import { KEEP_ART } from "./keepArt.js";
import { LEVELS } from "./level/levels/index.js";
import { areaProgress, hatchedBabies } from "./nest.js";
import type { SaveData } from "./save.js";

/** The Wish Book's pages (wishBook.ts). */
export type WishGroup = "trophies" | "babies" | "secrets";

export type DecorId = "rexStatue" | "rexThrone" | "fountain" | "jukebox" | "treehouse" | "goldenArni" | "goatStatue" | "raptorSwing" | "boltConveyor" | "bananaSplitStatue" | "plantainStatue" | "skyRexStatue" | "hardDoor" | "familyPhoto";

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
  /** Its name on the Wish Book's card. */
  name: string;
  /** Its Wish Book page. */
  group: WishGroup;
  /** What unlocks it: on its "Someday…" outline while locked, then as the achievement it marks. */
  hint: string;
  /** How far along you are (baby milestones and set rewards), for the Wish Book's counter. */
  progress?(s: SaveData): { have: number; need: number };
  /** A secret: no outline while locked, and a "???" card in the Wish Book (it would give the secret away). */
  secret?: boolean;
  /** A secret's Wish Book nudge while it's still hidden (it mustn't name it). */
  secretHint?: string;
  /** What it says once unlocked, instead of "★ <hint>" (the hard mode door). */
  unlockedText?: string;
  unlocked(s: SaveData): boolean;
}

const T = 64;
const beat = (s: SaveData, levelId: string) => !!s.levels[levelId];
const babies = (s: SaveData) => hatchedBabies(s).length;
const setDone = (s: SaveData, area: BabyArea) => {
  const p = areaProgress(s, area);
  return p.hatched >= p.total;
};
const setProgress = (area: BabyArea) => (s: SaveData) => {
  const p = areaProgress(s, area);
  return { have: p.hatched, need: p.total };
};
const babyProgress = (need: number) => (s: SaveData) => ({ have: babies(s), need });

export const DECORATIONS: readonly Decoration[] = [
  { id: "raptorSwing", name: "Raptor Swing", group: "babies", progress: setProgress("jungle"), asset: "decor-raptor-swing", x: 19.5 * T, width: 96, height: 232, groundTy: LOWER_TY, hang: true, hint: "Hatch every raptor", unlocked: (s) => setDone(s, "jungle") },
  { id: "boltConveyor", name: "Bolt Conveyor", group: "babies", progress: setProgress("factory"), asset: "decor-bolt-conveyor", x: 44.75 * T, width: 160, height: 40, groundTy: LOWER_TY, floor: true, hint: "Hatch every bolt-baby", unlocked: (s) => setDone(s, "factory") },
  { id: "rexStatue", name: "Rex Statue", group: "trophies", asset: "decor-rex-statue", x: 8.5 * T, width: 128, height: 196, groundTy: UPPER_TY, hint: "Beat Rex at Volcano Peak", unlocked: (s) => beat(s, "w1-5") },
  { id: "rexThrone", name: "Rex's Empty Throne", group: "trophies", asset: "decor-rex-throne", x: 14.5 * T, width: 128, height: 168, groundTy: UPPER_TY, hint: "Beat Rex on his throne", unlocked: (s) => beat(s, "w2-5") },
  { id: "fountain", name: "Fountain", group: "babies", progress: babyProgress(25), asset: "decor-fountain", x: 41 * T, width: 192, height: 160, groundTy: LOWER_TY, hint: "Rescue 25 babies", unlocked: (s) => babies(s) >= 25 },
  { id: "jukebox", name: "Jukebox", group: "babies", progress: babyProgress(50), asset: "decor-jukebox", x: 37.75 * T, width: 96, height: 144, groundTy: LOWER_TY, hint: "Rescue 50 babies", unlocked: (s) => babies(s) >= 50 },
  { id: "treehouse", name: "Treehouse", group: "babies", progress: babyProgress(75), asset: "decor-treehouse", x: 48.75 * T, width: 224, height: 320, groundTy: LOWER_TY, hint: "Rescue 75 babies", unlocked: (s) => babies(s) >= 75 },
  { id: "goatStatue", name: "Goat Statue", group: "secrets", secretHint: "A secret! Keep exploring the worlds…", asset: KEEP_ART.goatStatue, x: 4 * T, width: 128, height: 176, groundTy: LOWER_TY, hint: "Find Goat Keep (golden after the Goat King)", secret: true, upgrade: { asset: KEEP_ART.goldenGoat, when: goatKingBeaten }, unlocked: (s) => s.goatKeepFound || goatKingBeaten(s) },
  { id: "bananaSplitStatue", name: "Banana Split Statue", group: "trophies", asset: "decor-banana-split-statue", x: 22 * T, width: 176, height: 228, groundTy: UPPER_TY, hint: "Beat Banana Split at his lake", unlocked: (s) => beat(s, "w3-5") },
  { id: "plantainStatue", name: "Captain Plantain Statue", group: "trophies", asset: "decor-plantain-statue", x: 33.5 * T, width: 128, height: 196, groundTy: UPPER_TY, hint: "Beat Captain Plantain on his ship", unlocked: (s) => beat(s, "w4-5") },
  // Once the ending has played (hardUnlocked) too, so the dev ending shows him before w5-5 is in the level list.
  { id: "skyRexStatue", name: "Sky Rex Statue", group: "trophies", asset: "decor-skyrex-statue", x: 42.5 * T, width: 128, height: 196, groundTy: UPPER_TY, hint: "Beat Sky Rex on his airship", unlocked: (s) => beat(s, "w5-5") || s.hardUnlocked },
  // A surprise: no sign until the ending has played, then a chained door that says it is coming soon (hard mode is Milestone 8).
  { id: "hardDoor", name: "Hard Mode Door", group: "secrets", secretHint: "A secret! Finish the story…", asset: "decor-hard-door", x: 45.25 * T, width: 96, height: 160, groundTy: UPPER_TY, hint: "Hard mode: coming soon", unlockedText: "Hard mode\ncoming soon!", secret: true, unlocked: (s) => s.hardUnlocked },
  // The end of the credits (familyPhoto.ts): WHIP opens it big.
  { id: "familyPhoto", name: "Family Photo", group: "secrets", secretHint: "A secret! Watch the story to the very end…", asset: "decor-family-photo", x: 7 * T, width: 128, height: 176, groundTy: LOWER_TY, hint: "Watch the credits to the very end", secret: true, unlocked: (s) => s.familyPhoto },
  { id: "goldenArni", name: "Golden Arni", group: "babies", progress: babyProgress(BABIES.length), asset: "decor-golden-arni", x: 52.5 * T, width: 128, height: 144, groundTy: LOWER_TY, hint: `Rescue all ${BABIES.length} babies`, unlocked: (s) => babies(s) >= BABIES.length },
];

/** The decorations this save has unlocked. */
export function hubDecorations(s: SaveData): DecorId[] {
  return DECORATIONS.filter((d) => d.unlocked(s)).map((d) => d.id);
}

/**
 * What a decoration's spot shows, so players can tell they're achievements:
 * `unlocked` (the decoration, with "★ <achievement>" when Arni walks by),
 * `outline` (a faint outline of it, saying what will unlock it when Arni is
 * near) or `hidden` (a secret one, not found yet: nothing at all).
 */
export type DecorShowState = "unlocked" | "outline" | "hidden";

export interface DecorShow {
  id: DecorId;
  state: DecorShowState;
  /** The caption shown while Arni is near ("" when hidden). */
  text: string;
}

/** Every decoration spot, in DECORATIONS order. `showAll`: the dev switch (everything unlocked). */
export function decorShowcase(s: SaveData, showAll: boolean): DecorShow[] {
  return DECORATIONS.map((d) => {
    if (showAll || d.unlocked(s)) return { id: d.id, state: "unlocked", text: d.unlockedText ?? `★ ${d.hint}` };
    if (d.secret) return { id: d.id, state: "hidden", text: "" };
    return { id: d.id, state: "outline", text: `Someday…\n${d.hint}` };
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

/** Sky Rex's fight tune (Rex's theme remixed). */
export const FINAL_BOSS_SONG: SongId = "finalBoss";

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
  // Rex's theme remixed (Milestone 7): his level, his voice and the jukebox all use it.
  skyRex: FINAL_BOSS_SONG,
};

/** The ending's tune, for the Golden Egg and the credits. */
export const ENDING_SONG: SongId = "ending";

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
  // The ending has played (hardUnlocked): he has been fought and the credits have rolled.
  if (s.hardUnlocked) {
    add(BOSS_SONGS[FINAL_BOSS]);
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
