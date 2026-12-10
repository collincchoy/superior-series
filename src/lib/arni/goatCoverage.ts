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
import type { MinionKind } from "./enemyAi.js";
import type { BossId } from "./bossDef.js";
import { KEEP_ART } from "./keepArt.js";
import { PEAKS_ART } from "./peaksArt.js";
import { PEAKS_EXTRA_ART } from "./peaksExtraArt.js";
import { LAGOON_ART } from "./lagoonArt.js";
import { SKY_MINION_ART } from "./skyMinionArt.js";
import { PLANTAIN_ART } from "./plantainArt.js";
import { SKY_REX_ART } from "./skyRexArt.js";

const K = KEEP_ART;
const P = PEAKS_ART;
const L = LAGOON_ART;

/** Every texture a minion of this kind can be drawn with. */
export const MINION_SPRITES: Record<MinionKind, readonly string[]> = {
  bunchling: ["banana-bunchling"],
  peelback: ["banana-peelback"],
  bruiser: ["banana-bruiser"],
  spotter: ["banana-spotter"],
  mush: ["banana-mush"],
  miniMush: ["banana-minimush"],
  crownie: ["crownie"],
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

/** Everything that flies, falls, rolls or is thrown at Arni (or by him), as a sprite. */
export const PROJECTILE_SPRITES: readonly string[] = [
  P.snowball,
  P.icicle,
  P.icicleShard,
  PLANTAIN_ART.cannonball,
  PEAKS_EXTRA_ART.icebreathPuff,
  K.shockwave,
  "peel",
  "goo",
  "fireball",
  "enemy-fire",
];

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
  peel: "Arni's thrown banana peel gadget, not one of the four projectiles the plan names; candidate follow-up",
  goo: "the squashed-banana puddle (an effect on the floor, not a projectile in flight); candidate follow-up",
  fireball: "Arni's fire power: his own fire, not a banana-world projectile; candidate follow-up",
  "enemy-fire": "the Crownie's fire shot: an elemental effect, not one of the four projectiles the plan names; candidate follow-up",
};
