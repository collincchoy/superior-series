/**
 * Asset manifest — the ONE place that maps texture keys to files.
 *
 * To swap in new art (e.g. hand-drawn PNGs), drop the file in
 * `public/arni/assets/` and change `file` here. Keep `width`/`height`
 * the same (or update them) and keep the origin at the character's feet
 * so physics and placement don't change.
 *
 * origin is 0..1 within the image: (0.5, 1) = bottom-center (feet),
 * (0.5, 0.5) = center (tiles).
 */
import { PEAKS_TERRAIN, type PeaksTerrainKey } from "./peaksTerrainArt.js";
import { OLD_TERRAIN, type OldPieceKey } from "./oldPiecesArt.js";
import type { TileVariant } from "./level/parseLevel.js";
import type { PowerUpKind, SpawnKind, TileKind } from "./level/legend.js";
import { MECH_ART, type MechArtKey } from "./mechanismArt.js";
import { POUND_ART, type PoundArtKey } from "./poundArt.js";
import { PEAKS_ART, type PeaksArtKey } from "./peaksArt.js";
import { GOAT_SKINS, goatAssetList, type GoatAsset } from "./goatArt.js";
import { KEEP_ART, type KeepArtKey } from "./keepArt.js";
import { BABY_ART } from "./babyArni.js";
import { LAGOON_ART, LAGOON_TERRAIN, type LagoonArtKey } from "./lagoonArt.js";
import { SKY_MINION_ART } from "./skyMinionArt.js";
import { PLANTAIN_TERRAIN, type PlantainArtKey } from "./plantainArt.js";
import { SKY_REX_TERRAIN, type SkyRexArtKey } from "./skyRexArt.js";
import { KEEP_EXTRA_ART, type KeepExtraArtKey } from "./keepExtraArt.js";
import { SKY_ART, SKY_TERRAIN, type SkyArtKey } from "./skyArt.js";
import { GALLERY_ART, galleryTileKey, type GalleryArtKey, type GalleryPalette, type GalleryTile, type GalleryTileKey } from "./galleryArt.js";
import { TILE_SIZE } from "./constants.js";
import { BRENT_ART } from "./brent.js";

export interface AssetDef {
  file: string;
  width: number;
  height: number;
  originX: number;
  originY: number;
}

/** Relative to the site's public/ dir (and BASE_URL at runtime). */
export const ASSET_DIR = "arni/assets";

const tile = (file: string): AssetDef => ({
  file,
  width: TILE_SIZE,
  height: TILE_SIZE,
  originX: 0.5,
  originY: 0.5,
});

const feet = (file: string, width: number, height: number): AssetDef => ({
  file,
  width,
  height,
  originX: 0.5,
  originY: 1,
});

export const ASSETS = {
  // Characters
  "arni-idle": feet("arni-idle.svg", 96, 96),
  "banana-bunchling": feet("banana-bunchling.svg", 56, 72),
  "banana-peelback": feet("banana-peelback.svg", 56, 72),
  "banana-bruiser": feet("banana-bruiser.svg", 72, 80),
  "banana-spotter": feet("banana-spotter.svg", 56, 72),
  "banana-mush": feet("banana-mush.svg", 64, 56),

  "arni-crouch": feet("arni-crouch.svg", 96, 96),

  // Terrain — volcanic basalt with glowing cracks
  "ground-top": tile("ground-top.svg"),
  "ground-top-left": tile("ground-top-left.svg"),
  "ground-top-right": tile("ground-top-right.svg"),
  "ground-top-solo": tile("ground-top-solo.svg"),
  "ground-fill": tile("ground-fill.svg"),
  "ground-crystal": tile("ground-crystal.svg"),
  "ground-crack": tile("ground-crack.svg"),
  // One-way tree branches
  "branch-mid": tile("branch-mid.svg"),
  "branch-left": tile("branch-left.svg"),
  "branch-right": tile("branch-right.svg"),
  "branch-solo": tile("branch-solo.svg"),
  // Blocks & hazards
  boulder: tile("boulder.svg"),
  crate: tile("crate.svg"),
  amber: tile("amber.svg"),
  spent: tile("amber-spent.svg"),
  thorns: tile("thorns.svg"),
  lava: tile("lava.svg"),
  bounce: tile("bounce.svg"),
  crumble: tile("crumble.svg"),

  // Pickups & markers
  coin: { file: "coin.svg", width: 36, height: 36, originX: 0.5, originY: 0.5 },
  egg: feet("egg.svg", 44, 52),
  checkpoint: feet("checkpoint.svg", 48, 112),
  "checkpoint-on": feet("checkpoint-on.svg", 48, 112),
  "goal-nest": feet("goal-nest.svg", 128, 104),
  // World Hub: a world door (the scene writes the world number on its sign)
  "hub-door": feet("hub-door.svg", 112, 160),
  // The babies' nest in the World Hub (wide and low, so babies can play on and around it)
  "hub-nest": feet("hub-nest.svg", 256, 96),
  "hub-shop": feet("hub-shop.svg", 224, 208),

  // HUD
  "heart-full": { file: "heart-full.svg", width: 44, height: 40, originX: 0, originY: 0 },
  "heart-empty": { file: "heart-empty.svg", width: 44, height: 40, originX: 0, originY: 0 },
  "heart-bonus": { file: "heart-bonus.svg", width: 44, height: 40, originX: 0, originY: 0 },

  // Power-ups (pickup orbs; also used as HUD timer icons)
  "powerup-heart": { file: "powerup-heart.svg", width: 48, height: 48, originX: 0.5, originY: 0.5 },
  "powerup-fire": { file: "powerup-fire.svg", width: 48, height: 48, originX: 0.5, originY: 0.5 },
  "powerup-pound": { file: "powerup-pound.svg", width: 48, height: 48, originX: 0.5, originY: 0.5 },
  "powerup-sword": { file: "powerup-sword.svg", width: 48, height: 48, originX: 0.5, originY: 0.5 },
  fireball: { file: "fireball.svg", width: 44, height: 28, originX: 0.5, originY: 0.5 },
  sword: { file: "sword.svg", width: 96, height: 24, originX: 0, originY: 0.5 },

  // Boss
  rex: feet("rex.svg", 128, 160),
  "rex-dizzy": feet("rex-dizzy.svg", 128, 160),
  "rex-defeated": feet("rex-defeated.svg", 128, 160),
  gate: tile("gate.svg"),
  throne: feet("throne.svg", 180, 220),
  "hud-coin": { file: "coin.svg", width: 32, height: 32, originX: 0, originY: 0 },
  "hud-egg": { file: "egg.svg", width: 30, height: 36, originX: 0, originY: 0 },
  "hud-egg-empty": { file: "egg-empty.svg", width: 30, height: 36, originX: 0, originY: 0 },
  "pause-button": { file: "pause-button.svg", width: 56, height: 56, originX: 1, originY: 0 },

  // Gadgets & effects
  platform: { file: "platform.svg", width: 128, height: 28, originX: 0, originY: 0 },
  peel: { file: "peel.svg", width: 36, height: 28, originX: 0.5, originY: 0.5 },
  goo: feet("goo.svg", 56, 14),
  "banana-minimush": feet("banana-mush.svg", 40, 35),
  crownie: { file: "crownie.svg", width: 80, height: 56, originX: 0.5, originY: 1 },
  "enemy-fire": { file: "enemy-fire.svg", width: 32, height: 32, originX: 0.5, originY: 0.5 },

  // Backgrounds
  "bg-sky": { file: "bg-sky.svg", width: 1280, height: 720, originX: 0, originY: 0 },
  "bg-jungle": { file: "bg-jungle.svg", width: 1280, height: 420, originX: 0, originY: 1 },

  // Rex's Banana Factory (levels 6–10) — swapped in by themed()
  "f-ground-top": tile("f-ground-top.svg"),
  "f-ground-top-left": tile("f-ground-top-left.svg"),
  "f-ground-top-right": tile("f-ground-top-right.svg"),
  "f-ground-top-solo": tile("f-ground-top-solo.svg"),
  "f-ground-fill": tile("f-ground-fill.svg"),
  "f-ground-accent": tile("f-ground-accent.svg"),
  "f-ground-vent": tile("f-ground-vent.svg"),
  "f-girder-mid": tile("f-girder-mid.svg"),
  "f-girder-left": tile("f-girder-left.svg"),
  "f-girder-right": tile("f-girder-right.svg"),
  "f-girder-solo": tile("f-girder-solo.svg"),
  "f-goo": tile("f-goo.svg"),
  "f-shredder": tile("f-shredder.svg"),
  "f-spring": tile("f-spring.svg"),
  "f-grate": tile("f-grate.svg"),
  "f-platform": { file: "f-platform.svg", width: 128, height: 28, originX: 0, originY: 0 },
  "bg-factory-wall": { file: "bg-factory-wall.svg", width: 1280, height: 720, originX: 0, originY: 0 },
  "bg-factory": { file: "bg-factory.svg", width: 1280, height: 420, originX: 0, originY: 1 },
} satisfies Record<string, AssetDef>;

export type AssetKey = keyof typeof ASSETS;
export const ASSET_KEYS = Object.keys(ASSETS) as AssetKey[];

const GROUND_TEXTURES: Record<TileVariant, AssetKey> = {
  top: "ground-top",
  topLeft: "ground-top-left",
  topRight: "ground-top-right",
  topSolo: "ground-top-solo",
  fill: "ground-fill",
  fillAccent: "ground-crystal",
  fillCrack: "ground-crack",
  single: "ground-top-solo",
};

const BRANCH_TEXTURES: Record<TileVariant, AssetKey> = {
  top: "branch-mid",
  topLeft: "branch-left",
  topRight: "branch-right",
  topSolo: "branch-solo",
  fill: "branch-mid",
  fillAccent: "branch-mid",
  fillCrack: "branch-mid",
  single: "branch-solo",
};

const ICE_TEXTURES: Record<TileVariant, PeaksArtKey> = {
  top: PEAKS_ART.iceTop,
  topLeft: PEAKS_ART.iceTopLeft,
  topRight: PEAKS_ART.iceTopRight,
  topSolo: PEAKS_ART.iceTopSolo,
  fill: PEAKS_ART.iceFill,
  fillAccent: PEAKS_ART.iceFill,
  fillCrack: PEAKS_ART.iceFill,
  single: PEAKS_ART.ice,
};

/** World 5's clouds, with end caps like a branch's. */
const CLOUD_TEXTURES: Record<TileVariant, SkyArtKey> = {
  top: SKY_TERRAIN.cloudMid,
  topLeft: SKY_TERRAIN.cloudLeft,
  topRight: SKY_TERRAIN.cloudRight,
  topSolo: SKY_TERRAIN.cloudSolo,
  fill: SKY_TERRAIN.cloudMid,
  fillAccent: SKY_TERRAIN.cloudMid,
  fillCrack: SKY_TERRAIN.cloudMid,
  single: SKY_TERRAIN.cloudSolo,
};

const THIN_ICE_TEXTURES = {
  intact: PEAKS_ART.thinIce,
  cracked: PEAKS_ART.thinIceCracked,
  breaking: PEAKS_ART.thinIceBreaking,
} as const;

/** Thin ice as Arni stands on it: whole, cracked, then about to break. */
export function thinIceTexture(stage: keyof typeof THIN_ICE_TEXTURES): PeaksArtKey {
  return THIN_ICE_TEXTURES[stage];
}

/**
 * v1's tiles are in ASSETS. Arni 2's load from preview-only lists:
 * mechanisms.mechanismAssetList and peaksArt.peaksAssetList.
 */
export function tileTextureKey(kind: TileKind, variant: TileVariant): AssetKey | MechArtKey | PoundArtKey | PeaksArtKey | LagoonArtKey | SkyArtKey | typeof BABY_ART.mouseHole {
  switch (kind) {
    case "ground":
      return GROUND_TEXTURES[variant];
    case "branch":
      return BRANCH_TEXTURES[variant];
    case "boulder":
    case "crate":
    case "amber":
    case "spent":
    case "thorns":
    case "lava":
    case "bounce":
    case "crumble":
      return kind;
    case "lockedDoor":
    case "switchGate":
    case "switchGateOpen":
    case "snow":
    case "sand":
      return MECH_ART[kind];
    case "ice":
      return ICE_TEXTURES[variant];
    case "thinIce":
      return THIN_ICE_TEXTURES.intact;
    case "jelly":
      return LAGOON_TERRAIN.jelly;
    case "mouseHole":
      return BABY_ART.mouseHole;
    case "cloud":
      return CLOUD_TEXTURES[variant];
    case "balloon":
      return SKY_TERRAIN.balloon;
    case "poundSwitch":
      return POUND_ART.switchUp;
    case "windRight":
    case "windLeft":
    case "windUp":
    case "currentRight":
    case "currentLeft":
    case "currentUp":
    case "currentDown":
      return PEAKS_ART.windGust; // not drawn as a tile: the Wind system draws streaks over each zone
  }
}

const SPAWN_TEXTURES = {
  coin: "coin",
  egg: "egg",
  checkpoint: "checkpoint",
  platformH: "platform",
  platformV: "platform",
  rex: "rex",
  gate: "gate",
  nest: "goal-nest",
  secretExit: KEEP_EXTRA_ART.caveMouth,
  door: "hub-door",
  babyNest: "hub-nest",
  shop: "hub-shop",
  bunchling: "banana-bunchling",
  peelback: "banana-peelback",
  bruiser: "banana-bruiser",
  spotter: "banana-spotter",
  mush: "banana-mush",
  crownie: "crownie",
  key: MECH_ART.key,
  switch: MECH_ART.switchOff,
  icicle: PEAKS_ART.icicle,
  frostling: PEAKS_ART.frostling,
  snowpeel: PEAKS_ART.snowpeel,
  billyRam: KEEP_ART.billyRam,
  screamer: KEEP_ART.screamer,
  fainter: KEEP_ART.fainter,
  kid: KEEP_ART.kid,
  cutie: KEEP_ART.cutie,
  mainDoor: KEEP_ART.door,
  peelShark: LAGOON_ART.peelShark,
  puffnana: LAGOON_ART.puffnana,
  island: SKY_ART.island,
  bananacopter: SKY_MINION_ART.bananacopter,
  balloonBunch: SKY_MINION_ART.balloonBunch,
  brent: BRENT_ART.idle,
  sunflower: GALLERY_ART.sunflowerUpright,
} as const satisfies Record<SpawnKind, string>;

export function spawnTextureKey<K extends SpawnKind>(kind: K): (typeof SPAWN_TEXTURES)[K] {
  return SPAWN_TEXTURES[kind];
}

/** v1's are in ASSETS; Arni 2's movement powers load from powerups.powerAssetList (preview only). */
export function powerUpTextureKey<K extends PowerUpKind>(kind: K): `powerup-${K}` {
  return `powerup-${kind}`;
}

/** `sunflowers` / `starry`: Starry Encore's two painted levels (world 4-B). `peaks`: World 3, Frozen Peaks; `keep`: Goat Keep; `lagoon`: World 4; `ship`: Captain Plantain's ship (Arni 2 preview only). */
export type Theme = "volcano" | "factory" | "peaks" | "keep" | "lagoon" | "ship" | "sky" | "airship" | "sunflowers" | "starry";

/** Factory replacements for volcano art (same size and anchor, so physics is unchanged). */
const FACTORY: Partial<Record<AssetKey, AssetKey>> = {
  "ground-top": "f-ground-top",
  "ground-top-left": "f-ground-top-left",
  "ground-top-right": "f-ground-top-right",
  "ground-top-solo": "f-ground-top-solo",
  "ground-fill": "f-ground-fill",
  "ground-crystal": "f-ground-accent",
  "ground-crack": "f-ground-vent",
  "branch-mid": "f-girder-mid",
  "branch-left": "f-girder-left",
  "branch-right": "f-girder-right",
  "branch-solo": "f-girder-solo",
  boulder: "crate",
  lava: "f-goo",
  thorns: "f-shredder",
  bounce: "f-spring",
  crumble: "f-grate",
  platform: "f-platform",
  "bg-sky": "bg-factory-wall",
  "bg-jungle": "bg-factory",
};

/**
 * Goat Keep: brick for ground, wooden scaffold for one-way ledges (keepArt.ts)
 * and brambles for `^` (keepExtraArt.ts), all the same size and anchor as what
 * they replace. Everything else keeps its own art.
 */
const KEEP: Partial<Record<AssetKey, KeepArtKey | KeepExtraArtKey>> = {
  thorns: KEEP_EXTRA_ART.bramble,
  "ground-top": KEEP_ART.brickTop,
  "ground-top-left": KEEP_ART.brickTopLeft,
  "ground-top-right": KEEP_ART.brickTopRight,
  "ground-top-solo": KEEP_ART.brickTopSolo,
  "ground-fill": KEEP_ART.brickFill,
  "ground-crystal": KEEP_ART.brickFill,
  "ground-crack": KEEP_ART.brickFill,
  "branch-mid": KEEP_ART.ledgeMid,
  "branch-left": KEEP_ART.ledgeLeft,
  "branch-right": KEEP_ART.ledgeRight,
  "branch-solo": KEEP_ART.ledgeSolo,
};

/** The Lagoon: sand for ground, coral shelves, a barnacled rock, urchins, and loose sand (lagoonArt.ts). */
const LAGOON: Partial<Record<string, LagoonArtKey | OldPieceKey>> = {
  "ground-top": LAGOON_TERRAIN.groundTop,
  "ground-top-left": LAGOON_TERRAIN.groundTopLeft,
  "ground-top-right": LAGOON_TERRAIN.groundTopRight,
  "ground-top-solo": LAGOON_TERRAIN.groundTopSolo,
  "ground-fill": LAGOON_TERRAIN.groundFill,
  "ground-crystal": LAGOON_TERRAIN.groundFill,
  "ground-crack": LAGOON_TERRAIN.groundFill,
  "branch-mid": LAGOON_TERRAIN.ledgeMid,
  "branch-left": LAGOON_TERRAIN.ledgeLeft,
  "branch-right": LAGOON_TERRAIN.ledgeRight,
  "branch-solo": LAGOON_TERRAIN.ledgeSolo,
  boulder: LAGOON_TERRAIN.rock,
  thorns: LAGOON_TERRAIN.spikes,
  [MECH_ART.sand]: LAGOON_TERRAIN.sand,
  [BABY_ART.mouseHole]: LAGOON_TERRAIN.mouseHole,
  // Old pieces (oldPiecesArt.ts): driftwood crumble, a sea-anemone bounce pad, a driftwood raft.
  crumble: OLD_TERRAIN.lagoon.crumble,
  bounce: OLD_TERRAIN.lagoon.bounce,
  platform: OLD_TERRAIN.lagoon.platform,
};

/** The Sky: a floating rock under a cloud cap for ground (skyArt.ts). Everything else keeps its own art. */
const SKY: Partial<Record<string, SkyArtKey | OldPieceKey>> = {
  "ground-top": SKY_TERRAIN.groundTop,
  "ground-top-left": SKY_TERRAIN.groundTopLeft,
  "ground-top-right": SKY_TERRAIN.groundTopRight,
  "ground-top-solo": SKY_TERRAIN.groundTopSolo,
  "ground-fill": SKY_TERRAIN.groundFill,
  "ground-crystal": SKY_TERRAIN.groundFill,
  "ground-crack": SKY_TERRAIN.groundFill,
  // Storm spikes for the hazard (`^`)
  thorns: SKY_TERRAIN.spikes,
  // Old pieces (oldPiecesArt.ts): a thinning puff of cloud, a cloud-spring pad, a cloud raft.
  crumble: OLD_TERRAIN.sky.crumble,
  bounce: OLD_TERRAIN.sky.bounce,
  platform: OLD_TERRAIN.sky.platform,
};

/** Captain Plantain's ship: deck planks for ground, rigging planks for one-way ledges (plantainArt.ts). */
const SHIP: Partial<Record<string, PlantainArtKey>> = {
  "ground-top": PLANTAIN_TERRAIN.deckTop,
  "ground-top-left": PLANTAIN_TERRAIN.deckTopLeft,
  "ground-top-right": PLANTAIN_TERRAIN.deckTopRight,
  "ground-top-solo": PLANTAIN_TERRAIN.deckTopSolo,
  "ground-fill": PLANTAIN_TERRAIN.deckFill,
  "ground-crystal": PLANTAIN_TERRAIN.deckFill,
  "ground-crack": PLANTAIN_TERRAIN.deckFill,
  "branch-mid": PLANTAIN_TERRAIN.plankMid,
  "branch-left": PLANTAIN_TERRAIN.plankLeft,
  "branch-right": PLANTAIN_TERRAIN.plankRight,
  "branch-solo": PLANTAIN_TERRAIN.plankSolo,
};

/** Sky Rex's airship deck (`airship`): steel hull and brass-railed deck for ground, gantry planks for one-way ledges (skyRexArt.ts). */
const AIRSHIP: Partial<Record<string, SkyRexArtKey>> = {
  "ground-top": SKY_REX_TERRAIN.deckTop,
  "ground-top-left": SKY_REX_TERRAIN.deckTopLeft,
  "ground-top-right": SKY_REX_TERRAIN.deckTopRight,
  "ground-top-solo": SKY_REX_TERRAIN.deckTopSolo,
  "ground-fill": SKY_REX_TERRAIN.deckFill,
  "ground-crystal": SKY_REX_TERRAIN.deckFill,
  "ground-crack": SKY_REX_TERRAIN.deckFill,
  "branch-mid": SKY_REX_TERRAIN.plankMid,
  "branch-left": SKY_REX_TERRAIN.plankLeft,
  "branch-right": SKY_REX_TERRAIN.plankRight,
  "branch-solo": SKY_REX_TERRAIN.plankSolo,
};

/** Starry Encore (galleryArt.ts): painted ground and branches, warm for Sunflowers and night blues for Starry Night. */
function galleryTiles(palette: GalleryPalette): Partial<Record<string, GalleryTileKey | GalleryArtKey>> {
  const t = (tile: GalleryTile) => galleryTileKey(palette, tile);
  return {
    "ground-top": t("ground-top"),
    "ground-top-left": t("ground-top-left"),
    "ground-top-right": t("ground-top-right"),
    "ground-top-solo": t("ground-top-solo"),
    "ground-fill": t("ground-fill"),
    "ground-crystal": t("ground-fill"),
    "ground-crack": t("ground-fill"),
    "branch-mid": t("branch-mid"),
    "branch-left": t("branch-left"),
    "branch-right": t("branch-right"),
    "branch-solo": t("branch-solo"),
    platform: t("platform"),
    // Painted checkpoints and minions: the same canvas and feet as the originals, so physics is unchanged.
    checkpoint: GALLERY_ART.checkpoint,
    "checkpoint-on": GALLERY_ART.checkpointOn,
    "banana-bunchling": GALLERY_ART.bananaBunchling,
    "banana-peelback": GALLERY_ART.bananaPeelback,
    "banana-spotter": GALLERY_ART.bananaSpotter,
  };
}
const SUNFLOWERS = galleryTiles("sun");
const STARRY = galleryTiles("night");
/** Starry Night's cypress: solid ground above the street is drawn as the tree. */
const CYPRESS = galleryTiles("tree");

/**
 * The theme a ground tile is drawn in: a level may switch to the airship's deck art from a column on
 * (`LevelDef.deckFromCol`: The Airship Chase's safe deck), so the deck reads as the ship.
 */
export function groundTheme(theme: Theme, deckFromCol: number | undefined, tx: number): Theme {
  return deckFromCol !== undefined && tx >= deckFromCol ? "airship" : theme;
}

/** The texture for a piece of solid ground in row `ty`: themed, but Starry Night's ground above the street is its cypress. */
export function terrainTexture(key: Parameters<typeof themed>[0], theme: Theme, level: { height: number }, ty: number): ReturnType<typeof themed> {
  if (theme === "starry" && ty < level.height - 2) return CYPRESS[key] ?? key;
  return themed(key, theme);
}

/** The columns Starry Night's cypress trunk stands on: the solid ground right on top of the street. */
export function cypressTrunk(level: { height: number; tiles: readonly (readonly (TileKind | null)[])[] }): { from: number; to: number } | null {
  const row = level.tiles[level.height - 3];
  const from = row.indexOf("ground");
  if (from < 0) return null;
  let to = from;
  while (row[to + 1] === "ground") to++;
  return { from, to };
}

/** The texture to draw for `key` in a level of the given theme. */
export function themed<K extends AssetKey | MechArtKey | PoundArtKey | PeaksArtKey | LagoonArtKey | SkyArtKey | typeof BABY_ART.mouseHole>(key: K, theme: Theme): K | AssetKey | PeaksTerrainKey | KeepArtKey | KeepExtraArtKey | LagoonArtKey | PlantainArtKey | SkyArtKey | SkyRexArtKey | OldPieceKey | GalleryTileKey | GalleryArtKey {
  if (theme === "factory") return FACTORY[key as AssetKey] ?? key;
  if (theme === "peaks") return (PEAKS_TERRAIN as Partial<Record<string, PeaksTerrainKey>>)[key] ?? key;
  if (theme === "keep") return KEEP[key as AssetKey] ?? key;
  if (theme === "lagoon") return LAGOON[key] ?? key;
  if (theme === "ship") return SHIP[key] ?? key;
  if (theme === "sky") return SKY[key] ?? key;
  if (theme === "airship") return AIRSHIP[key] ?? key;
  if (theme === "sunflowers") return SUNFLOWERS[key] ?? key;
  if (theme === "starry") return STARRY[key] ?? key;
  return key;
}

/**
 * Goat mode (Arni 2 preview): the goat to draw instead of `key`, or `key`
 * when goat mode is off or the texture has no goat (tiles, pickups, hats).
 */
export function goatified(key: string, goatMode: boolean): string {
  return (goatMode && GOAT_SKINS[key]) || key;
}

let goatFiles: Record<string, GoatAsset> | null = null;

/**
 * What the loader loads under `a.key`. In goat mode a texture with a goat
 * loads the goat's file under its own key, at its own size (every goat is the
 * same size as what it replaces), so no scene, hitbox or anchor changes.
 */
export function goatSkinned<A extends { key: string; file: string; width: number; height: number }>(a: A, goatMode: boolean): A {
  const goat = goatified(a.key, goatMode);
  if (goat === a.key) return a;
  if (!goatFiles) {
    goatFiles = {};
    for (const g of goatAssetList()) goatFiles[g.key] = g;
  }
  const g = goatFiles[goat];
  return g ? { ...a, file: g.file } : a;
}
