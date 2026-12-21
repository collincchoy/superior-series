/**
 * What goat mode has to cover (Arni 2 Milestone 7.6, F1; preview only): every
 * minion, boss and projectile sprite, keyed by KIND rather than by theme skin,
 * so a new minion kind, boss or projectile can't ship without a goat look. The
 * test (goatCoverage.test.ts) checks each texture here has an entry in
 * GOAT_SKINS or an entry in GOAT_EXCEPTIONS with a reason.
 *
 * `MINION_SPRITES` is a Record over MinionKind and `BOSS_SPRITES` over BossId:
 * adding a kind or a boss without listing its sprites is a type error.
 */
import { BABIES } from "./babies.js";
import type { MinionKind } from "./enemyAi.js";
import type { BossId } from "./bossDef.js";
import { KEEP_ART } from "./keepArt.js";
import { PEAKS_ART } from "./peaksArt.js";
import { LAGOON_ART } from "./lagoonArt.js";
import { OLD_PIECE_THEMES, oldPieceArt } from "./oldPiecesArt.js";
import { SKY_MINION_ART } from "./skyMinionArt.js";
import { PLANTAIN_ART } from "./plantainArt.js";
import { SKY_REX_ART } from "./skyRexArt.js";

/** A minion's Peaks, Lagoon and Sky skins (oldPiecesArt.ts). */
const skins = (piece: "spotter" | "bruiser" | "mush" | "miniMush" | "crownie"): string[] => OLD_PIECE_THEMES.map((t) => oldPieceArt(t, piece));

const K = KEEP_ART;
const P = PEAKS_ART;
const L = LAGOON_ART;

/** Every texture a minion of this kind can be drawn with. */
export const MINION_SPRITES: Record<MinionKind, readonly string[]> = {
  bunchling: ["banana-bunchling"],
  peelback: ["banana-peelback"],
  bruiser: ["banana-bruiser", ...skins("bruiser")],
  spotter: ["banana-spotter", ...skins("spotter")],
  mush: ["banana-mush", ...skins("mush")],
  miniMush: ["banana-minimush", ...skins("miniMush")],
  crownie: ["crownie", ...skins("crownie")],
  frostling: [P.frostling],
  snowpeel: [P.snowpeel],
  billyRam: [K.billyRam, K.billyRamPaw, K.billyRamCharge, K.billyRamStunned],
  screamer: [K.screamer, K.screamerScream],
  fainter: [K.fainter, K.fainterStiff],
  kid: [K.kid, K.kidHop],
  peelShark: [L.peelShark, L.peelSharkAlert, L.peelSharkFlop],
  puffnana: [L.puffnana, L.puffnanaPuffed],
  bananacopter: [SKY_MINION_ART.bananacopter, SKY_MINION_ART.bananacopterSpin],
  balloonBunch: [SKY_MINION_ART.balloonBunch, SKY_MINION_ART.balloonBunchOne],
  pirate: [PLANTAIN_ART.pirate, PLANTAIN_ART.pirateSlash, PLANTAIN_ART.pirateSwing],
};

/** Every texture a boss is drawn with (its poses and halves; not its arena scenery). */
export const BOSS_SPRITES: Record<BossId, readonly string[]> = {
  rex: ["rex", "rex-dizzy", "rex-defeated"],
  bananaSplit: [P.bananaSplit, P.bananaSplitLeft, P.bananaSplitRight],
  goatKing: [K.goatKing, K.goatKingCharge, K.goatKingDizzy, K.goatKingSeated],
  plantain: [
    PLANTAIN_ART.idle,
    PLANTAIN_ART.fire,
    PLANTAIN_ART.stunned,
    PLANTAIN_ART.hurt,
    PLANTAIN_ART.nest,
    PLANTAIN_ART.defeated,
    PLANTAIN_ART.depthBanana,
  ],
  skyRex: [SKY_REX_ART.idle, SKY_REX_ART.dash, SKY_REX_ART.fire, SKY_REX_ART.dizzy, SKY_REX_ART.hurt, SKY_REX_ART.defeated],
};

const ALREADY_GOAT = "already a goat: the Goat Keep's own art";

/** Sprites that deliberately have no goat look, each with its reason. Keep it short. */
export const GOAT_EXCEPTIONS: Record<string, string> = {
  [K.billyRam]: ALREADY_GOAT,
  [K.billyRamPaw]: ALREADY_GOAT,
  [K.billyRamCharge]: ALREADY_GOAT,
  [K.billyRamStunned]: ALREADY_GOAT,
  [K.screamer]: ALREADY_GOAT,
  [K.screamerScream]: ALREADY_GOAT,
  [K.fainter]: ALREADY_GOAT,
  [K.fainterStiff]: ALREADY_GOAT,
  [K.kid]: ALREADY_GOAT,
  [K.kidHop]: ALREADY_GOAT,
  [K.goatKing]: ALREADY_GOAT,
  [K.goatKingCharge]: ALREADY_GOAT,
  [K.goatKingDizzy]: ALREADY_GOAT,
  [K.goatKingSeated]: ALREADY_GOAT,
  [K.shockwave]: "the Screamer's scream rings: a goat's sound made visible, already goat themed",
};

/**
 * Whole families of art that are not creatures or projectiles (terrain, backdrops,
 * HUD, decor, hats, pickups, mechanisms...), matched by key. A new family has to be
 * added here on purpose; a new creature or projectile in a mixed family falls
 * through to the explicit keys below, then fails the coverage test.
 */
const NON_CREATURE_FAMILIES: readonly RegExp[] = [
  /^(peaks|lagoon|sky|plantain|skyrex)-t-/, // themed terrain tiles
  /^skyrex-d-/, // the airship deck's scenery: hull, rail, masts, rigging, balloon, clouds
  /^skyrex-r-/, // the balloon roof's scenery: the dome, its fabric, the scraps that fly when it pops
  /^old-(peaks|lagoon|sky)-(crumble|bounce|platform)$/, // old pieces' themed crumble blocks, bounce pads and moving platforms
  /^(ground|branch|f)-/, // live terrain and the factory tiles
  /(^|-)bg-/, // backdrops
  /^(heart|hud)-/, // HUD
  /^(powerup|decor|hat|trail|exit|mech|pound|tile|silhouette|shell-egg|shop|buddyacc)-/, // pickups, decor (incl. shop furniture), cosmetics, shop treat icons, buddy accessories, mechanisms, portals
  /^keep-(brick|ledge)/, // Keep terrain
  /^peaks-(ice(-|$)|thin-ice|frozen-block|wind-|avalanche-(front|body))/, // ice terrain and wind
  /^family-/, // the credits' pixel people, the family portrait and its frame
  /^arni-(wings|claws|jetpack|fins|shovel)$/, // Arni's gear
];

/** Single non-creature textures in mixed families (each is one line, so a new sibling is noticed). */
const NON_CREATURE_KEYS: readonly string[] = [
  "boulder", "crate", "amber", "spent", "thorns", "lava", "bounce", "crumble", "coin", "egg", "checkpoint", "checkpoint-on",
  "goal-nest", "hub-door", "hub-nest", "hub-shop", "sword", "gate", "throne", "pause-button", "platform",
  "keep-door", "keep-door-open", "keep-door-passage", "keep-banner", "keep-torch", "keep-torch-2", "keep-heart", "keep-goat-throne", "keep-goat-statue",
  "keep-golden-goat", "keep-hat-goat-horns", "keep-cutie", "keep-cutie-walk", "keep-guard", "keep-guard-melted",
  "keep-bramble", "keep-cave-mouth", "keep-hub-door", "keeper-idle", "keeper-talk", "rocker-idle", "rocker-sing",
  "lagoon-t-mousehole", "lagoon-seaweed", "lagoon-coral", "lagoon-current-streak", "lagoon-bubble",
  "sky-island", "peaks-powerup-ice-breath", "peaks-x-arni-icebreath", "peaks-x-hud-icebreath",
  "baby-t-mousehole", "rocco-beam",
  "skyrex-pod", "skyrex-pod-prop", "skyrex-ball", "skyrex-spiked", "skyrex-bomb", "skyrex-bomb-lit", "skyrex-shard", "skyrex-puff",
];

/** Goat-kid babies are goats already, so they need no goat look (goatArt.babyNeedsGoat). */
const GOAT_BABY_KEYS: readonly string[] = BABIES.filter((b) => b.species === "goat").map((b) => `baby-${b.id}`);

export function nonCreatureKeys(): readonly string[] {
  return NON_CREATURE_KEYS.concat(GOAT_BABY_KEYS);
}

export function isNonCreature(key: string): boolean {
  return nonCreatureKeys().indexOf(key) >= 0 || NON_CREATURE_FAMILIES.some((re) => re.test(key));
}
