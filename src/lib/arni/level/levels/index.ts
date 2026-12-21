/**
 * Worlds and levels, in play order. Difficulty also sets how tough Rex is
 * (bossConfig). World 1 (levels 1–5): the volcanic jungle. World 2 (6–10):
 * Rex's Banana Factory. A level's id ("w2-3") is what saves are keyed by, so
 * it must never change once shipped. Goat Keep (world 3-B) is a secret world:
 * out of the normal play order, reached by Avalanche Pass's secret exit.
 */
import { LEVEL_01, LEVEL_01_PREVIEW } from "./level01.js";
import { LEVEL_02, LEVEL_02_PREVIEW } from "./level02.js";
import { LEVEL_03 } from "./level03.js";
import { LEVEL_04, LEVEL_04_PREVIEW } from "./level04.js";
import { LEVEL_05 } from "./level05.js";
import { LEVEL_06 } from "./level06.js";
import { LEVEL_07 } from "./level07.js";
import { LEVEL_08, LEVEL_08_PREVIEW } from "./level08.js";
import { LEVEL_09, LEVEL_09_PREVIEW } from "./level09.js";
import { LEVEL_10, LEVEL_10_PREVIEW } from "./level10.js";

export type { Theme } from "../../assets.js";
import type { Theme } from "../../assets.js";
import type { GoalArt } from "../../exit.js";
import type { BossId } from "../../bossDef.js";
import { FINALE_STAGES, type StageDef } from "../../bossStages.js";
import type { ChaseDef } from "../../chase.js";
import type { ScoutDef } from "../../cutieScout.js";
import type { GuideDef } from "../../cutieGuide.js";
import type { BackdropId } from "../../backdrop.js";
import { LEVEL_W3_1 } from "./w3-1.js";
import { LEVEL_W3_2 } from "./w3-2.js";
import { LEVEL_W3_3 } from "./w3-3.js";
import { LEVEL_W3_4 } from "./w3-4.js";
import { LEVEL_W3_5 } from "./w3-5.js";
import { LEVEL_W3B_1 } from "./w3b-1.js";
import { LEVEL_W3B_2 } from "./w3b-2.js";
import { LEVEL_W3B_3 } from "./w3b-3.js";
import { LEVEL_W3B_4 } from "./w3b-4.js";
import { LEVEL_W4_1, W4_1_WATER } from "./w4-1.js";
import { LEVEL_W4_2, W4_2_WATER } from "./w4-2.js";
import { LEVEL_W4_3, W4_3_WATER } from "./w4-3.js";
import { LEVEL_W4_4, W4_4_WATER } from "./w4-4.js";
import { LEVEL_W4_5, W4_5_WATER } from "./w4-5.js";
import { LEVEL_W5_1 } from "./w5-1.js";
import { LEVEL_W5_2 } from "./w5-2.js";
import { LEVEL_W5_3 } from "./w5-3.js";
import { LEVEL_W5_4, LEVEL_W5_4_PREVIEW } from "./w5-4.js";
import { LEVEL_W5_5 } from "./w5-5.js";
import { LEVEL_W4B_1 } from "./w4b-1.js";
import { LEVEL_W4B_2 } from "./w4b-2.js";
import type { WaterDef } from "../../water.js";

/** The numbered worlds, in play order. */
const NUMBERED_WORLDS = ["1", "2", "3", "4", "5"] as const;

/** A world's id: a numbered world, or a bonus world such as Goat Keep ("3b", world 3-B). */
export type WorldId = (typeof NUMBERED_WORLDS)[number] | "3b" | "4b";

/** The numbered world a level (by play number, 5 to a world) belongs to. */
function numberedWorld(number: number): WorldId {
  const world = NUMBERED_WORLDS[Math.ceil(number / 5) - 1];
  if (!world) throw new Error(`Level ${number} is past the last numbered world`);
  return world;
}

export interface WorldDef {
  id: WorldId;
  name: string;
  /** How the world is numbered on screen when its id isn't its number ("3-B"). */
  label?: string;
  theme: Theme;
  /** Found, not reached by play order: hidden (its hub door too) until found. */
  secret?: boolean;
}

/**
 * Goat Keep, the secret goat dungeon (Arni 2 preview only): world 3-B, a bonus
 * world off Frozen Peaks. Not a numbered world, so a real world 6 can come later.
 */
export const KEEP_WORLD = "3b";

/**
 * Starry Encore, the Van Gogh bonus world (docs/arni-encore-spec.md): world 4-B.
 * It has no hub door: Brent Smith, met on Captain Plantain's ship, is the way in.
 */
export const ENCORE_WORLD = "4b";

/** The worlds in play order; Goat Keep (a secret world) sits among them but isn't reached by play order. */
export const WORLDS: readonly WorldDef[] = [
  { id: "1", name: "Volcanic Jungle", theme: "volcano" },
  { id: "2", name: "Banana Factory", theme: "factory" },
  { id: "3", name: "Frozen Peaks", theme: "peaks" },
  { id: "4", name: "Lagoon", theme: "lagoon" },
  { id: "5", name: "Sky", theme: "sky" },
  { id: KEEP_WORLD, name: "Goat Keep", label: "3-B", theme: "keep", secret: true },
  { id: ENCORE_WORLD, name: "Starry Encore", label: "4-B", theme: "starry", secret: true },
];

/** A world's number as shown to the player: "1", "2", "3", … or "3-B" for Goat Keep. */
export function worldLabel(world: WorldId): string {
  return WORLDS.find((w) => w.id === world)?.label ?? String(world);
}

export function isSecretWorld(world: WorldId): boolean {
  return WORLDS.some((w) => w.id === world && !!w.secret);
}

export interface LevelDef {
  /** Stable save key: "w<world>-<place in world>". */
  id: string;
  world: WorldId;
  /** Play order across the whole game, 1-based (shown on the level map). */
  number: number;
  name: string;
  theme: Theme;
  /** How the level ends: a boss arena, or the goal nest (`N`). Must match the level text. */
  goal: "boss" | "nest";
  /** How the goal is drawn: the stone gate (default) or a painting frame (Starry Encore's finale). */
  goalArt?: GoalArt;
  /** Who waits in the arena at the end (boss levels only). */
  boss?: BossId;
  /** The boss starts on a throne, guarded by the minions in the arena (Rex's Throne). */
  bossOnThrone: boolean;
  /** 1–10 today (up to 15 is supported); scales the boss. */
  difficulty: number;
  /** A staged boss fight (Arni 2 preview): an arena per stage, see bossStages.ts. Without it the boss fights in one arena as ever. */
  stages?: readonly StageDef[];
  /** Hard-mode boss tuning (Milestone 8 sets it; nothing does yet). Default false. */
  hard?: boolean;
  /** Its own backdrop instead of its theme's (a climb's cliff, a cave). */
  backdrop?: BackdropId;
  /** From this column on, ground tiles are drawn as the airship's deck (The Airship Chase's safe deck). */
  deckFromCol?: number;
  /** A scrolling chase (Avalanche Pass, Sky's airship): see chase.ts. */
  chase?: ChaseDef;
  /** A second way out (`@`, a cave mouth): beats the level, and leads on to this level instead. */
  secretExit?: { to: string };
  /** Cutie the scout (Arni 2 preview): waits, calls, and hops the ledges to the secret exit. See cutieScout.ts. */
  cutieScout?: ScoutDef;
  /** Cutie the guide (Arni 2 preview): sits in a dead end and, if Arni looks stuck there, leads him back to the way on. See cutieGuide.ts. */
  cutieGuide?: GuideDef;
  /** Water (Arni 2 preview, the Lagoon): a fixed surface, a tide, or a stepped flood. See water.ts. */
  water?: WaterDef;
  rows: readonly string[];
  /**
   * A redesigned map for the Arni 2 preview (Worlds 1–2 are shared with the live game, so their
   * redesigns ship as preview rows). Used when the preview is on; the live game keeps `rows`.
   * Same id, egg spots and save keys: see `levelRows`.
   */
  previewRows?: readonly string[];
}

const def = (number: number, name: string, theme: Theme, rows: readonly string[]): LevelDef => ({
  id: `w${numberedWorld(number)}-${((number - 1) % 5) + 1}`,
  world: numberedWorld(number),
  number,
  name,
  theme,
  difficulty: number,
  rows,
  goal: "boss",
  boss: "rex",
  bossOnThrone: number === 10,
});

/** Arni 2's levels: worlds 3–5 end at a goal nest until their boss. */
const nestLevel = (number: number, name: string, theme: Theme, rows: readonly string[], extra: Partial<LevelDef> = {}): LevelDef => ({
  ...def(number, name, theme, rows),
  goal: "nest",
  boss: undefined,
  bossOnThrone: false,
  ...extra,
});

/**
 * A secret world's level: its id is explicit ("w3b-1"), since `def` would
 * derive it from the play number. Numbers follow on from the last world's.
 */
const secretLevel = (world: WorldId, id: string, number: number, name: string, theme: Theme, rows: readonly string[], extra: Partial<LevelDef> = {}): LevelDef => ({
  // `nestLevel` only knows the numbered worlds' play numbers: the rest is set here.
  ...nestLevel(NUMBERED_WORLDS.length * 5, name, theme, rows),
  number,
  difficulty: number,
  id,
  world,
  ...extra,
});

/**
 * In play order. The first LIVE_LEVEL_COUNT are v1's; the rest are Arni 2's
 * (preview only): everything the live game shows goes through levelsInPlay.
 * Secret worlds come last, so the levels in play are always a prefix.
 */
export const LEVELS: readonly LevelDef[] = [
  { ...def(1, "Sunny Start", "volcano", LEVEL_01), previewRows: LEVEL_01_PREVIEW },
  { ...def(2, "Branch Hop", "volcano", LEVEL_02), previewRows: LEVEL_02_PREVIEW },
  def(3, "Thorny Trail", "volcano", LEVEL_03),
  { ...def(4, "Lava Lake", "volcano", LEVEL_04), previewRows: LEVEL_04_PREVIEW },
  def(5, "Volcano Peak", "volcano", LEVEL_05),
  def(6, "Factory Gates", "factory", LEVEL_06),
  def(7, "Crate Canyon", "factory", LEVEL_07),
  { ...def(8, "Peel Plant", "factory", LEVEL_08), previewRows: LEVEL_08_PREVIEW },
  { ...def(9, "Rotten Row", "factory", LEVEL_09), previewRows: LEVEL_09_PREVIEW },
  { ...def(10, "Rex's Throne", "factory", LEVEL_10), previewRows: LEVEL_10_PREVIEW },
  nestLevel(11, "Snowy Foothills", "peaks", LEVEL_W3_1),
  nestLevel(12, "The Big Climb", "peaks", LEVEL_W3_2, { backdrop: "climb" }),
  nestLevel(13, "Icicle Caverns", "peaks", LEVEL_W3_3, { backdrop: "cave" }),
  // The snow is a little over half Arni's run speed (340): keep moving and it never catches up.
  nestLevel(14, "Avalanche Pass", "peaks", LEVEL_W3_4, {
    // The chimney's updraft never lets up (no waiting for a gust with the snow behind you).
    chase: { speed: 190, startDelayMs: 2000, startGapPx: 420, maxGapPx: 760, stopCol: 172, steadyUpdrafts: true },
    // Past the nest, up hidden ledges onto the shelf and a scaffold climb to the summit: the cave to Goat Keep.
    secretExit: { to: "w3b-1" },
    // Cutie waits at 173, the first safe column, and hops the whole climb to the cave, waiting for Arni at each stop.
    cutieScout: {
      at: { tx: 173, ty: 17 },
      ledges: [
        { tx: 173, ty: 16, w: 2 },
        { tx: 176, ty: 14, w: 2 },
        { tx: 180, ty: 12, w: 2 },
        { tx: 186, ty: 10, w: 2 },
        { tx: 189, ty: 8, w: 2 },
        { tx: 192, ty: 6, w: 2 },
        { tx: 198, ty: 4, w: 2 },
      ],
    },
  }),
  // difficulty (1–10) scales the boss: 6 keeps Banana Split's first slide slower than Arni runs.
  { ...def(15, "Banana Split's Lake", "peaks", LEVEL_W3_5), boss: "bananaSplit", difficulty: 6 },
  // World 4, the Lagoon: every level has water (a fixed line, a tide or the ship's flood).
  nestLevel(16, "Banana Beach", "lagoon", LEVEL_W4_1, { water: W4_1_WATER }),
  nestLevel(17, "Coral Drop", "lagoon", LEVEL_W4_2, { water: W4_2_WATER }),
  nestLevel(18, "Sunken Ship", "lagoon", LEVEL_W4_3, { water: W4_3_WATER }),
  nestLevel(19, "Tide Pools", "lagoon", LEVEL_W4_4, { water: W4_4_WATER }),
  // Difficulty 7 scales Captain Plantain; the flood goes in three steps.
  { ...def(20, "Captain Plantain's Ship", "ship", LEVEL_W4_5), boss: "plantain", difficulty: 7, water: W4_5_WATER },
  // World 5, the Sky (Milestone 7): clouds, balloons and islands; the last is the airship, where Sky Rex waits.
  nestLevel(21, "Cloud Steps", "sky", LEVEL_W5_1),
  nestLevel(22, "Skyfall", "sky", LEVEL_W5_2, { backdrop: "skyTall" }),
  nestLevel(23, "Storm Tower", "sky", LEVEL_W5_3, { backdrop: "skyTall" }),
  // The storm is a little over half Arni's run speed (340): keep moving and it never catches up. It stops on the airship's deck.
  // The preview map climbs the airship's rigging mid-chase: the storm stops where the deck starts (col 170), and its updrafts blow steady.
  nestLevel(24, "The Airship Chase", "sky", LEVEL_W5_4, {
    chase: { speed: 190, startDelayMs: 2000, startGapPx: 420, maxGapPx: 760, stopCol: 170, steadyUpdrafts: true },
    deckFromCol: 170,
    backdrop: "skyTall",
    previewRows: LEVEL_W5_4_PREVIEW,
  }),
  // Sky Rex, the final boss: difficulty 8 scales him (hard mode will pass a higher one in Milestone 8). The deck's run-up plays the Sky tune.
  { ...def(25, "Rex's Airship", "airship", LEVEL_W5_5), boss: "skyRex", difficulty: 8, stages: FINALE_STAGES },
  // Goat Keep (secret): the levels in docs/arni-keep-levels.md (placeholders where not built yet).
  secretLevel(KEEP_WORLD, "w3b-1", 26, "The Goat Trail", "keep", LEVEL_W3B_1),
  secretLevel(KEEP_WORLD, "w3b-2", 27, "The Ram Halls", "keep", LEVEL_W3B_2, {
    // The upper hall's dead end (x 119–129, past the goat step, shelf included): Cutie sits in its
    // corner, and if Arni hangs about there (once he has the shelf's key) she leads him back west and
    // dives down the chute.
    cutieGuide: {
      at: { tx: 129, ty: 9 },
      zone: { tx0: 119, ty0: 2, tx1: 129, ty1: 9 },
      // Not while the shelf's key is still there: she guides, she doesn't hurry him off.
      waitForKey: { tx: 122, ty: 4 },
      stops: [
        { tx: 122, ty: 9 },
        { tx: 114, ty: 9 },
        { tx: 106, ty: 9 },
        { tx: 100, ty: 9 },
        // The last ledge is 100: from there she shouts, then dives down the chute to the lower hall's floor.
        { tx: 96, ty: 27 },
      ],
    },
  }),
  secretLevel(KEEP_WORLD, "w3b-3", 28, "The Screaming Tower", "keep", LEVEL_W3B_3),
  // The Goat King starts seated on his throne and stands up when the gate shuts (no guards).
  secretLevel(KEEP_WORLD, "w3b-4", 29, "The Goat King's Throne", "keep", LEVEL_W3B_4, { goal: "boss", boss: "goatKing", bossOnThrone: true, difficulty: 8 }),
  // Starry Encore (secret, through Brent in the hub): placeholders until the painted levels are built.
  secretLevel(ENCORE_WORLD, "w4b-1", 30, "Sunflowers", "sunflowers", LEVEL_W4B_1),
  secretLevel(ENCORE_WORLD, "w4b-2", 31, "Starry Night", "starry", LEVEL_W4B_2, { goalArt: "frame" }),
];

/** The map a level plays on: its `previewRows` when the preview is on and it has some, else its `rows`. */
export function levelRows(def: LevelDef, preview: boolean): readonly string[] {
  return preview && def.previewRows ? def.previewRows : def.rows;
}

/** v1's ten levels: the live game (preview off) knows only these. */
export const LIVE_LEVEL_COUNT = 10;

/** Whether a secret world has been found, given which are: Goat Keep's flag and Starry Encore's. */
export function secretWorldFound(world: WorldId, keepFound: boolean, encoreFound: boolean): boolean {
  return world === KEEP_WORLD ? keepFound : world === ENCORE_WORLD ? encoreFound : false;
}

/**
 * The levels the game can show and play: v1's ten, or all of them in the
 * Arni 2 preview (a secret world's only once it's been found).
 */
export function levelsInPlay(preview: boolean, keepFound = false, encoreFound = false): readonly LevelDef[] {
  if (!preview) return LEVELS.slice(0, LIVE_LEVEL_COUNT);
  return LEVELS.filter((l) => !isSecretWorld(l.world) || secretWorldFound(l.world, keepFound, encoreFound));
}

/** Eggs hidden in a level: 3, but none on a secret world's boss level (the Goat King's throne). */
export function eggsExpected(def: LevelDef): number {
  return def.goal === "boss" && isSecretWorld(def.world) ? 0 : 3;
}

export const LEVEL_IDS: readonly string[] = LEVELS.map((l) => l.id);

export function levelById(id: string): LevelDef | undefined {
  for (const l of LEVELS) if (l.id === id) return l;
  return undefined;
}

/**
 * The level after this one in play order, or null after the last. Play never
 * walks into a secret world (only its secret exit leads there), nor out of one.
 */
export function nextLevelId(id: string): string | null {
  const i = LEVEL_IDS.indexOf(id);
  if (i < 0 || i >= LEVELS.length - 1) return null;
  const here = LEVELS[i], next = LEVELS[i + 1];
  if (isSecretWorld(next.world) && next.world !== here.world) return null;
  return next.id;
}

/** The last level of its world (secret worlds too): the World Hub comes next, not another level. */
export function endsWorld(index: number): boolean {
  if (index < 0 || index >= LEVELS.length) return false;
  return !LEVELS.some((l, i) => i > index && l.world === LEVELS[index].world);
}

/**
 * Next Level from this index into LEVELS: the next level in play order, if the game shows it; else null.
 * Preview, before moving into the World Hub (`movedIn` false): only v1's ten levels are drawable, so the
 * walk stops at the last of them (the end card then sends Arni back to the map, where Move-in shows).
 */
export function nextLevelIndex(index: number, preview: boolean, movedIn: boolean): number | null {
  if (index < 0 || index >= LEVELS.length) return null;
  const id = nextLevelId(LEVELS[index].id);
  const j = id ? LEVEL_IDS.indexOf(id) : -1;
  const reach = preview && movedIn;
  return j >= 0 && (reach || j < LIVE_LEVEL_COUNT) ? j : null;
}

/**
 * The indexes into LEVELS the old level map (the start screen before moving in) lists: v1's ten only, since
 * its two rows can't draw any more. Once moved in (preview) the whole of what's in play, as the world lists draw it.
 */
export function oldMapLevels(preview: boolean, movedIn: boolean, keepFound: boolean, encoreFound = false): number[] {
  const count = preview && movedIn ? levelsInPlay(preview, keepFound, encoreFound).length : LIVE_LEVEL_COUNT;
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(i);
  return out;
}
