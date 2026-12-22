import Phaser from "phaser";
import { goatSkinLoaded } from "./BootScene.js";
import { ASSETS, cypressTrunk, themed, type Theme } from "../assets.js";
import { GALLERY_ART } from "../galleryArt.js";
import { withBoss } from "../accolades.js";
import { newAccolades } from "../endHatch.js";
import { overlaps, whipHitbox, type Rect } from "../combat.js";
import { TILE_SIZE, VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { damage, heal, initialHealth, isInvulnerable, respawnHealth, tickHealth, type Health } from "../health.js";
import { ACTIONS, emptyInput, freshPress, inputFromPressed, KEYBOARD_BINDINGS, type PlayerInput } from "../input.js";
import { logicDeltaMs } from "../frameTiming.js";
import { BABY_ART, HOLE_HINT, holeHintDue, popBaby, pushOutOfTight } from "../babyArni.js";
import { MEGA_ART, babyPickupSpot, megaDuration, megaShrinkTo, megaStep } from "../megaArni.js";
import { neckAnchor } from "../cosmetics.js";
import { fitBodyX } from "../level/bodyFit.js";
import { climbableWall, rectHitsSolid, worldEdges } from "../level/collision.js";
import type { PowerUpKind } from "../level/legend.js";
import {
  grantPower,
  holdsLevelLongSpecial,
  hasPower,
  initialPowers,
  TIMED_POWERS,
  POWER,
  tickPowers,
  tryFire,
  tryDig,
  tryBreathe,
  loseTimedPowers,
  takeHit,
  refillTough,
  CLASSIC_POWERS,
  burnJetFuel,
  canThrust,
  specialPower,
  type Powers,
  type TimedPower,
  WINGS_KEY,
  CLAWS_KEY,
  JETPACK_KEY,
  SHOVEL_KEY,
  FINS_KEY,
  grantsUntilHit,
  holdsUntilHit,
} from "../powerups.js";
import { ENCORE_WORLD, LEVELS, WORLDS, levelRows, type WorldId } from "../level/levels/index.js";
import { TEST_LEVEL } from "../level/levels/testLevel.js";
import { NEST_TEST_LEVEL } from "../level/levels/nestTestLevel.js";
import { POWERS_TEST_LEVEL } from "../level/levels/powersTestLevel.js";
import { TALL_TEST_LEVEL } from "../level/levels/tallTestLevel.js";
import { KEYS_TEST_LEVEL } from "../level/levels/keysTestLevel.js";
import { POUND_TEST_LEVEL } from "../level/levels/poundTestLevel.js";
import { SPECIAL_TEST_LEVEL } from "../level/levels/specialTestLevel.js";
import { ICE_TEST_LEVEL } from "../level/levels/iceTestLevel.js";
import { WIND_TEST_LEVEL } from "../level/levels/windTestLevel.js";
import { ICE_BREATH_TEST_LEVEL } from "../level/levels/iceBreathTestLevel.js";
import { FROST_TEST_LEVEL } from "../level/levels/frostTestLevel.js";
import { GOATS_TEST_LEVEL } from "../level/levels/goatsTestLevel.js";
import { CHASE_TEST_DEF, CHASE_TEST_LEVEL } from "../level/levels/chaseTestLevel.js";
import { Chase } from "./systems/Chase.js";
import { Water } from "./systems/Water.js";
import { Currents } from "./systems/Currents.js";
import { Lagoon } from "./systems/Lagoon.js";
import { LAGOON_TEST_DEF, LAGOON_TEST_LEVEL } from "../level/levels/lagoonTestLevel.js";
import { SKY_MINIONS_TEST_LEVEL } from "../level/levels/skyMinionsTestLevel.js";
import { OLD_PIECES_TEST_LEVEL } from "../level/levels/oldPiecesTestLevel.js";
import { MEGA_TEST_LEVEL } from "../level/levels/megaTestLevel.js";
import { LEVEL_W4_5, W4_5_WATER } from "../level/levels/w4-5.js";
import { SKYREX_TEST_LEVEL } from "../level/levels/skyRexTestLevel.js";
import { STAGES_TEST_LEVEL, STAGES_TEST_STAGES } from "../level/levels/stagesTestLevel.js";
import { DECK_ONLY_STAGES, type StageDef } from "../bossStages.js";
import type { BossId } from "../bossDef.js";
import { NO_WATER, levelWater, type WaterContact, type WaterDef } from "../water.js";
import { TIDES_TEST_DEF, TIDES_TEST_LEVEL } from "../level/levels/tidesTestLevel.js";
import { ridePosition } from "../sky.js";
import { SKY_TEST_LEVEL } from "../level/levels/skyTestLevel.js";
import { WATER_TEST_DEF, WATER_TEST_LEVEL } from "../level/levels/waterTestLevel.js";
import { bossName } from "../bossDef.js";
import { CHASE_INTRO, chaseIntroFrame, chaseIntroLines, chaseIntroStep, newChaseIntro, type ChaseDef, type ChaseIntroState } from "../chase.js";
import { PEAKS_EXTRA_ART } from "../peaksExtraArt.js";
import { onSlipperyGround, thinIceRegrowMs } from "../ice.js";
import { backdropFor } from "../backdrop.js";
import { CAMERA, farLayer, followOffsetY, isTallLevel } from "../camera.js";
import { HUB_LEVEL } from "../level/levels/hubLevel.js";
import { LAST_DOOR_KEY, choseSpot, findEncore, findGoatKeep, hubInteract, levelListFor, hubStartDoor, totalEggs, type HubArrival } from "../hub.js";
import { INTRO_IDS, REVEAL, introArrow, introDue, introSpot, markIntro, markRevealed, revealDue, revealFocus, revealSteps, type IntroId } from "../hubIntros.js";
import { IntroGuide } from "./systems/IntroGuide.js";
import { keeperTalkDue, keeperWalkStep, markKeeperTalk, newKeeperWalk, type KeeperWalk } from "../keeperWalk.js";
import { keeperSpot } from "../nestKeeper.js";
import { eggsLeftToHatch, finishTour, settleTour, tourStep } from "../tour.js";
import type { HatchStartData } from "./HatchScene.js";
import type { BookStartData } from "./BookScene.js";
import { HINT_DELAY_MS, TourGuide } from "./systems/TourGuide.js";
import { UPPER_TY } from "../hubFloors.js";
import { eggsRescued } from "../save.js";
import { loadPreviewSave, saveWin, updatePreviewSave } from "../saveStore.js";
import { isPreview } from "../preview.js";
import { markSlamHintSeen, slamHintDue, slamHintText } from "../slamHint.js";
import { SLAM_MIN_AIR_PX, airBelowFeet, canSlam, slamShockwave, slamTouchesIceAndSwitches } from "../slam.js";
import { gameStorage, sessionStore } from "../storage.js";
import { parseLevel, spawnPoint, type Level, type TilePos } from "../level/parseLevel.js";
import { addCoins, collectEgg, initialScore, type Score } from "../pickups.js";
import {
  applyBounce,
  applyHurt,
  applyShove,
  applySpring,
  bodyFor,
  initialPlayer,
  isWhipping,
  stepPlayer,
  type PlayerEnv,
  type PlayerEvent,
  type PlayerState,
  type Pose,
} from "../player.js";
import { activateCheckpoint, initialProgress, respawnTile, type Progress } from "../progress.js";
import { COIN_TROPHY, trophies } from "../victory.js";
import type { VictoryData } from "./VictoryScene.js";
import { songForLevel } from "../audio/music.js";
import { mergeInputs, padSwimsUp } from "../touch.js";
import { BABY, MEGA, TUNING } from "../tuning.js";
import { bodyRectInto, centerX, type LevelContext } from "./context.js";
import { HUD_EVENTS, HUD_KEYS, isTouchMode, touchStyle } from "./HudScene.js";
import { emberAt, groundRingAt, powerCue, powerHint, type EmberOut, type RingOut } from "../powerHud.js";
import { sound } from "./sound.js";
import { Blocks } from "./systems/Blocks.js";
import { Boss } from "./systems/Boss.js";
import { ExitGate } from "./systems/ExitGate.js";
import { goalArtOf } from "../exit.js";
import { Doors } from "./systems/Doors.js";
import { BabyNest } from "./systems/BabyNest.js";
import { BrentHub } from "./systems/BrentHub.js";
import { BrentShip } from "./systems/BrentShip.js";
import { DialogueBox } from "./systems/DialogueBox.js";
import { MEET_BRENT, brentShowsOnShip, brentWhere, meetBrent as saveMetBrent } from "../brent.js";
import type { DialogueScript } from "../dialogue.js";
import { Outfit, lookOf } from "./systems/Outfit.js";
import { ShopStall } from "./systems/ShopStall.js";
import { TrophyBoard } from "./systems/TrophyBoard.js";
import { TimeBoard } from "./systems/TimeBoard.js";
import { Furniture } from "./systems/Furniture.js";
import { HubBabies } from "./systems/HubBabies.js";
import { Decorations, hubSong } from "./systems/Decorations.js";
import { showsAllDecor } from "../decorations.js";
import type { DevSandbox } from "../devTools.js";
import { NO_RUN_TREATS, catchWithTreat, enterLevel, type RunTreats } from "../treats.js";
import { NO_UPGRADES, grantPackPower, grantStartPower, minionDrop, upgradesOf, type Upgrades } from "../shop.js";
import { Buddy } from "./systems/Buddy.js";
import { arrivalTile, standingTile, type Tile } from "../hubArrival.js";
import { hubSpringFires, shouldPet } from "../hubLayout.js";
import { WishStand } from "./systems/WishStand.js";
import { RoccoBeam } from "./systems/RoccoBeam.js";
import { canRoar, cooldownSeconds } from "../roccoBeam.js";
import { endingOwed, endingPlays } from "../ending.js";
import { ENDING_SONG } from "../decorations.js";
import { FoesLeft } from "./systems/FoesLeft.js";
import { TROPHY_LABEL } from "../trophyRow.js";
import { endTimes, isPerfect, targetCaption, markStopwatchIntro, medalRowXs, startMedals, type StartMedals } from "../levelTimes.js";
import { TARGET_TIMES } from "../targetTimes.js";
import { stopwatchMedal, trophyMedal } from "./systems/TrophyMedal.js";
import type { Rarity } from "../babies.js";
import { checkpointPerks, currentBuddy, encoreHit, freezeMs, guardHit, hitKnock, knockedBack, pushScale, scaleWind, toughAtCheckpoint, toughHits, catchSpot, isSafeGround, magnetPullsAmber, magnetRadius, perksFor, powerDuration, startHealth, type PerkState } from "../buddy.js";
import type { SelectStartData } from "./LevelSelectScene.js";
import { findNest, findSecretExit, levelGoal, type Goal } from "../goal.js";
import { Enemies } from "./systems/Enemies.js";
import { Pickups } from "./systems/Pickups.js";
import { Platforms } from "./systems/Platforms.js";
import { Sunflowers } from "./systems/Sunflowers.js";
import { Icicles } from "./systems/Icicles.js";
import { Wind } from "./systems/Wind.js";
import { Swirls } from "./systems/Swirls.js";
import { Mechanisms } from "./systems/Mechanisms.js";
import { Cutie } from "./systems/Cutie.js";
import { CutieScout } from "./systems/CutieScout.js";
import { KeepDoor } from "./systems/KeepDoor.js";
import { findCutie, mainDoor } from "../cutie.js";
import { CUTIE_TEST_LEVEL } from "../level/levels/cutieTestLevel.js";

const LOOKAHEAD_X = 110;
const CHARGE_TINT = 0xfff27a;
const HURT_TINT = 0xff4f7b;
const RESPAWN_DELAY_MS = 900;
const EMBER_COUNT = 4;

/**
 * Dig claws' shovel swoop. Angles are for facing right (0 = blade hanging down,
 * -90 = blade pointing ahead); facing left mirrors them.
 */
const SHOVEL_SWOOP = {
  swingMs: 200,
  /** When the blade reaches the first block, and the gap before each next one. */
  impactMs: 110,
  staggerMs: 40,
  /** Underhand scoop: from low behind him, through the wall ahead, up and out. */
  aheadAngles: [40, -130],
  /** Plunge: from pointing ahead, down into the ground under his feet. */
  downAngles: [-75, 20],
} as const;

/** Shown when a power-up is picked up — names it and teaches the button. */
const POWER_UP_LABELS: Record<PowerUpKind, string> = {
  heart: "Extra Heart!",
  fire: "Fire Roar!\nPress K to roar",
  pound: "Ground Pound!\nPress ↓ in the air",
  sword: "Sword!\nX swings it",
  wings: "Wings!\nHold JUMP to glide",
  claws: "Claws!\nPush into a wall to climb",
  jetpack: "Jet Pack!\nHold JUMP to fly",
  dig: "Dig Claws!\nPress K to dig",
  iceBreath: "Ice Breath!\nPress K to freeze a minion",
  fins: "Swim Fins!\nUse the arrows to swim fast",
  baby: "Baby Arni!\nTiny and floaty: fits mouse holes",
  mega: "Mega Arni!\nRun into things to smash them",
};

interface CheckpointEntity {
  pos: TilePos;
  img: Phaser.GameObjects.Image;
  rect: Rect;
}

/**
 * Coordinates one play-through of a level. Rules live in pure modules
 * (player, health, combat, enemyAi, blocks, …); world pieces live in
 * systems (Blocks, Pickups, Platforms, Enemies) that share a LevelContext.
 *
 * Arni is two objects: an invisible physics Body (size changes with pose)
 * and a view Image that follows it — so squash/stretch never disturbs collisions.
 */
/** Passed to scene.start("level", …). */
export interface LevelStartData {
  /** Index into LEVELS; -1 = a dev sandbox level. */
  levelIndex?: number;
  /** Which dev sandbox when levelIndex is -1: "test" (boss arena, the default) or "nest". */
  devLevel?: DevLevel;
  /**
   * World Hub, the Arni 2 hub (preview only), instead of a level.
   */
  hub?: HubArrival;
}

export type DevLevel = DevSandbox;
const DEV_LEVELS: Record<DevLevel, readonly string[]> = {
  test: TEST_LEVEL,
  nest: NEST_TEST_LEVEL,
  powers: POWERS_TEST_LEVEL,
  tall: TALL_TEST_LEVEL,
  keys: KEYS_TEST_LEVEL,
  special: SPECIAL_TEST_LEVEL,
  ice: ICE_TEST_LEVEL,
  wind: WIND_TEST_LEVEL,
  breath: ICE_BREATH_TEST_LEVEL,
  frost: FROST_TEST_LEVEL,
  chase: CHASE_TEST_LEVEL,
  goats: GOATS_TEST_LEVEL,
  cutie: CUTIE_TEST_LEVEL,
  water: WATER_TEST_LEVEL,
  lagoon: LAGOON_TEST_LEVEL,
  tides: TIDES_TEST_LEVEL,
  plantain: LEVEL_W4_5,
  sky: SKY_TEST_LEVEL,
  skyMinions: SKY_MINIONS_TEST_LEVEL,
  skyrex: SKYREX_TEST_LEVEL,
  stages: STAGES_TEST_LEVEL,
  mega: MEGA_TEST_LEVEL,
  pound: POUND_TEST_LEVEL,
  oldPeaks: OLD_PIECES_TEST_LEVEL,
  oldLagoon: OLD_PIECES_TEST_LEVEL,
  oldSky: OLD_PIECES_TEST_LEVEL,
};

/** Sandboxes with a scrolling chase. */
const DEV_CHASES: Partial<Record<DevLevel, ChaseDef>> = { chase: CHASE_TEST_DEF };
/** Sandboxes with water. */
const DEV_WATER: Partial<Record<DevLevel, WaterDef>> = { water: WATER_TEST_DEF, lagoon: LAGOON_TEST_DEF, tides: TIDES_TEST_DEF, plantain: W4_5_WATER };
/** Sandboxes with a world's look. */
const DEV_THEME: Partial<Record<DevLevel, Theme>> = { lagoon: "lagoon", tides: "lagoon", plantain: "ship", skyrex: "airship", stages: "airship", sky: "sky", oldPeaks: "peaks", oldLagoon: "lagoon", oldSky: "sky" };
/** Sandboxes with a boss other than Rex (and how tough: 1–10). */
const DEV_BOSS: Partial<Record<DevLevel, { boss: BossId; difficulty: number }>> = { plantain: { boss: "plantain", difficulty: 5 }, skyrex: { boss: "skyRex", difficulty: 5 }, stages: { boss: "skyRex", difficulty: 5 } };
/** Sandboxes with a staged boss fight (bossStages.ts). */
const DEV_STAGES: Partial<Record<DevLevel, readonly StageDef[]>> = { skyrex: DECK_ONLY_STAGES, stages: STAGES_TEST_STAGES };

interface HubReveal {
  ms: number;
  fromX: number;
  statueX: number;
  pop: () => void;
  door: { x: number; unlock: () => void } | null;
  doorWorld: WorldId | null;
  /** A button was down last frame. */
  held: boolean;
}

/** What each hub introduction opens when Arni gets there. */
const INTRO_OVERLAY = { shop: "shop", wishBook: "wishBook", trophies: "board" } as const;

/** One hub introduction per trip home. Outlives the scene: the hub restarts after the shop and the board. */
let hadHubIntro = false;
/** A moment to take in the hub before someone calls. */
const INTRO_DELAY_MS = 700;

export class LevelScene extends Phaser.Scene implements LevelContext {
  level!: Level;
  theme: Theme = "volcano";
  deckFromCol?: number;
  private levelIndex = 0;
  private devLevel: DevLevel = "test";
  /** null in the World Hub, which has no goal. */
  private goal: Goal | null = "boss";
  private hub = false;
  private doors: Doors | null = null;
  private babyNest: BabyNest | null = null;
  private shopStall: ShopStall | null = null;
  private trophyBoard: TrophyBoard | null = null;
  private timeBoard: TimeBoard | null = null;
  private wishStand: WishStand | null = null;
  private tourGuide: TourGuide | null = null;
  private decorations: Decorations | null = null;
  /** Arni 2 preview: what Arni wears and the shop upgrades he owns. */
  private outfit: Outfit | null = null;
  private upgrades: Upgrades = NO_UPGRADES;
  /** The buddy baby following Arni (Arni 2 preview), and what its perk has left this run. */
  private buddy: Buddy | null = null;
  /** Hub: WHIP was held last frame, and when the buddy was last petted. */
  private petHeld = true;
  private lastPetAt = -9999;
  /** Rocco's roar beam (Arni 2 preview): only with Rocco as the buddy, in a level. */
  private roccoBeam: RoccoBeam | null = null;
  private lastRoccoReady: boolean | null = null;
  /** The cooldown seconds last shown on the HUD (so the registry is only written when they change). */
  private lastRoccoSecs = -1;
  /** Where the goal nest stands (the bolt-baby's radar points there once eggs and minions are done), or null on a boss level. */
  private exitSpot: { x: number; y: number } | null = null;
  /** The enemies-left flashes and the last-standing pointer (Arni 2 preview, levels with a goal). */
  private foesLeft: FoesLeft | null = null;
  private perks: PerkState = perksFor(null);
  private buddyRarity: Rarity = "common";
  /** What this run has from its one-run treats (treats.ts): a feather to catch a fall, a heart snack's heart (already in `health`). */
  private treats: RunTreats = NO_RUN_TREATS;
  /** Where Arni last stood on safe ground (a caught fall puts him back here). */
  private lastSafe: TilePos | null = null;
  private magnetCheerAt = 0;
  player: PlayerState = initialPlayer();
  private body!: Phaser.Physics.Arcade.Body;
  private view!: Phaser.GameObjects.Image;
  private bg!: Phaser.GameObjects.TileSprite;
  private dustFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private health: Health = initialHealth();
  private powers: Powers = initialPowers();
  /** Shared with the HUD (read every frame), so it's mutated in place. */
  private hudPowers: Record<TimedPower, number> = initialPowers().timers;
  private specialHeld = false;
  private touchInput: PlayerInput = emptyInput();
  private swordView!: Phaser.GameObjects.Image;
  /** Arni 2 preview: wings behind Arni while the wings power is on. */
  private wingsView: Phaser.GameObjects.Image | null = null;
  /** Claws gripping the wall while Arni clings, and the jet pack on his back. */
  private clawsView: Phaser.GameObjects.Image | null = null;
  private jetpackView: Phaser.GameObjects.Image | null = null;
  /** Swim fins on his feet, and the droplets he splashes up. */
  private finsView: Phaser.GameObjects.Image | null = null;
  private splashFx: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private bubbleAt = 0;
  /** Power HUD (preview): last frame's timers for the tick/fizzle cue, the granted lengths for the ring, and the glow's pooled pieces. */
  private prevPowerTimers: Record<TimedPower, number> = initialPowers().timers;
  private hudGranted: Record<TimedPower, number> = initialPowers().grantedMs;
  private embers: Phaser.GameObjects.Arc[] = [];
  private groundRing: Phaser.GameObjects.Ellipse | null = null;
  private readonly emberOut: EmberOut = { x: 0, y: 0, alpha: 0 };
  private readonly ringOut: RingOut = { scale: 1, alpha: 0 };
  private scarfView: Phaser.GameObjects.Image | null = null;
  private clawDustAt = 0;
  /** Arni 2 preview: the jet pack's fuel gauge over Arni's head. */
  private fuelGauge: Phaser.GameObjects.Graphics | null = null;
  private jetFlameAt = 0;
  private progress: Progress = initialProgress();
  private score!: Score;
  private checkpoints: CheckpointEntity[] = [];
  /** Checkpoints already lit this run (perks regrow only on a first light). */
  private lit: string[] = [];
  private blocks!: Blocks;
  private pickups!: Pickups;
  private mechanisms!: Mechanisms;
  private platforms!: Platforms;
  private sunflowers!: Sunflowers;
  private enemies!: Enemies;
  private icicles!: Icicles;
  private wind!: Wind;
  /** A scrolling chase (Avalanche Pass); null in other levels. */
  private chase: Chase | null = null;
  /** Arni 2 preview: the level's water (the Lagoon); null without any. */
  private water: Water | null = null;
  /** Arni 2 preview: water currents and the Lagoon's decoration. */
  private currents!: Currents;
  /** Starry Encore: swirl currents (swirl.ts). */
  private swirls!: Swirls;
  private lagoon: Lagoon | null = null;
  private boss!: Boss;
  /** A dev sandbox's own boss, if it has one. */
  private sceneBossId: BossId | undefined;
  private nest!: ExitGate;
  /** A secret exit (`@`, Avalanche Pass's cave to Goat Keep), if the level has one. */
  private secretExit: ExitGate | null = null;
  /** Going through the exit gate: the level is frozen while the eggs fly home. */
  private exiting = false;
  /** Goat Keep (Arni 2 preview): Cutie, the main door's guard, and the melt moment holding the level still. */
  private cutie: Cutie | null = null;
  /** Cutie the scout (Avalanche Pass: the way to the secret trail) or guide (The Ram Halls: out of the dead end). */
  private cutieScout: CutieScout | null = null;
  /** The guide waits until this key (its tile) is picked up, if her level gives her one. */
  private guideKey: { tx: number; ty: number } | null = null;
  private keepDoor: KeepDoor | null = null;
  private holeHintAt = -Infinity;
  private melting = false;
  /** A scripted talk is open (the dialogue box): the level holds still and Arni can't act. */
  private dialogueHold = false;
  private dialogueBox: DialogueBox | null = null;
  private brentShip: BrentShip | null = null;
  private brentHub: BrentHub | null = null;
  /** After a talk closes: JUMP/WHIP are ignored until let go, so the press that closed it doesn't act. */
  private eatPress = false;
  /** The camera is between a staged boss fight's stages. */
  private stageHold = false;
  /** A chase level's opening: the wall shows itself before Arni can move (null once it's over, or in other levels). */
  private chaseIntro: ChaseIntroState | null = null;
  private chaseIntroText: Phaser.GameObjects.Text[] = [];
  /** Where the camera's left edge was when the intro took it over (null until the first intro frame). */
  private chaseIntroScroll: number | null = null;
  private won = false;
  private startedAt = 0;
  private dying = false;
  /** The first visit to the hub: Arni is walking over to Nana Tess by himself (keeperWalk.ts). */
  private keeperWalk: KeeperWalk | null = null;
  /** The hub is showing off a beaten boss's trophy and the door it opened (hubIntros.ts). */
  private reveal: HubReveal | null = null;
  /** Someone in the hub is calling Arni over to something new. */
  private introGuide: IntroGuide | null = null;
  /** The queued respawn after a death spin; the pause menu's "Back to Checkpoint" cancels it. */
  private respawnTimer: Phaser.Time.TimerEvent | null = null;
  /** Out of hearts and not respawned yet: the Power Pack's power comes back with him. */
  private gameOver = false;
  /** Mega Arni's body is on (he has the power AND there was room to grow). */
  private megaForm = false;
  private hurtFlashUntil = 0;
  private lastBottom = 0;
  private lastSetVy = 0;
  private keys = new Map<string, Phaser.Input.Keyboard.Key>();
  private lookahead = 0;
  /** Vertical follow offset; only moves in tall levels. */
  private lookY: number = CAMERA.baseOffsetY;
  private tall = false;
  /** The far layer tiles vertically instead of sliding (tall sky levels). */
  private bgTileY = false;

  constructor() {
    super("level");
  }

  // ── LevelContext ──────────────────────────────────────────────────

  get host(): Phaser.Scene {
    return this;
  }

  get arniBody(): Phaser.Physics.Arcade.Body {
    return this.body;
  }

  /** The one box `arniRect()` hands out, refilled on each call (it is asked for ~10 times a frame). */
  private readonly arniBox: Rect = { left: 0, top: 0, right: 0, bottom: 0 };

  arniRect(): Rect {
    return bodyRectInto(this.arniBox, this.body);
  }

  waterAt(r: Rect): WaterContact {
    return this.water ? this.water.at(r) : NO_WATER;
  }

  jumpHeld(): boolean {
    return this.readInput().jump;
  }

  isBaby(): boolean {
    return hasPower(this.powers, "baby");
  }

  isMega(): boolean {
    return this.megaForm && hasPower(this.powers, "mega");
  }

  /** His collision box for a pose, in the form he's in (normal, Baby or Mega). */
  private formBody(pose: Pose): { width: number; height: number } {
    return bodyFor(pose, this.isBaby(), this.isMega());
  }

  /** How big his gear (wings, jet pack, fins…) is drawn: smaller on Baby Arni, bigger on Mega Arni. */
  private gearScale(): number {
    return this.isMega() ? MEGA.gearScale : this.isBaby() ? BABY.gearScale : 1;
  }

  sparks(x: number, y: number, n: number): void {
    this.sparkFx.emitParticleAt(x, y, n);
  }

  splash(x: number, y: number, n: number): void {
    this.splashFx?.emitParticleAt(x, y, n);
  }

  dust(x: number, y: number, n: number): void {
    this.dustFx.emitParticleAt(x, y, n);
  }

  addCoins(n: number, at: { x: number; y: number }): void {
    sound(this).play("coin");
    this.score = addCoins(this.score, n);
    this.registry.set(HUD_KEYS.coins, this.score.coins);
    for (let i = 0; i < Math.min(n, 5); i++) {
      const c = this.add.image(at.x, at.y, "coin").setDepth(15);
      this.tweens.add({
        targets: c,
        x: at.x + (i - (n - 1) / 2) * 26,
        y: at.y - 70 - i * 6,
        alpha: 0,
        scale: 1.3,
        duration: 500,
        delay: i * 60,
        ease: "Quad.out",
        onComplete: () => c.destroy(),
      });
    }
    this.sparks(at.x, at.y, 3 + n);
  }

  collectEgg(at: { x: number; y: number }, index: number): void {
    sound(this).play("egg");
    this.score = collectEgg(this.score, index);
    this.registry.set(HUD_KEYS.eggs, this.score.eggs);
    this.sparks(at.x, at.y - 20, 30);
    this.cameras.main.flash(250, 255, 246, 214);
    const t = this.add
      .text(at.x, at.y - 70, `Egg found! ${this.score.eggs}/${this.score.eggsTotal}`, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "30px",
        fontStyle: "bold",
        color: "#fff6e0",
        stroke: "#d68a1f",
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(30);
    this.tweens.add({ targets: t, y: t.y - 50, alpha: 0, delay: 700, duration: 700, onComplete: () => t.destroy() });
  }

  releasePowerUp(kind: PowerUpKind, at: { x: number; y: number }): void {
    this.pickups.spawnPowerUp(kind, at);
  }

  /** Take a power-up bubble. False when it can't be taken now (Mega as a Baby Arni with no room for normal Arni): it stays where it is. */
  collectPowerUp(kind: PowerUpKind, at: { x: number; y: number }): boolean {
    // Mega swaps a Baby Arni out of his tiny body: only where normal Arni fits (not in a mouse hole or a hole-only room).
    const leaving = kind === "mega" && this.isBaby() ? babyPickupSpot(this.level, this.body.center.x, this.body.bottom, true) : null;
    if (kind === "mega" && this.isBaby() && !leaving) return false;
    sound(this).play(kind === "heart" ? "heal" : kind === "baby" || kind === "mega" ? "transform" : "powerUp");
    if (kind === "heart") {
      this.health = heal(this.health);
      this.registry.set(HUD_KEYS.hearts, this.health.hearts);
    } else {
      const wasBaby = this.isBaby();
      const duration = powerDuration(this.perks.perk, this.buddyRarity);
      const untilHit = grantsUntilHit(this.powers, kind, isPreview());
      this.powers = grantPower(this.powers, kind, kind === "mega" ? megaDuration(duration) : duration, untilHit);
      // Tough powers: a new classic power comes with the buddy's hit charges.
      if (untilHit && (CLASSIC_POWERS as readonly string[]).indexOf(kind) >= 0) this.powers = refillTough(this.powers, toughHits(this.perks.perk, this.buddyRarity));
      if (this.isBaby() !== wasBaby) this.changeForm(leaving?.cx, leaving?.pose);
    }
    this.sparks(at.x, at.y, 24);
    this.cameras.main.flash(180, 255, 246, 214);
    this.squashView(1.3, 0.8, 120);
    this.banner(isPreview() ? powerHint(kind, isTouchMode(this.registry)) : POWER_UP_LABELS[kind], at);
    return true;
  }

  /** The boss gate for the enemies-left cues: where it rises, and its right edge once closed (boss levels only). */
  private gateView = { triggerX: null as number | null, gateRightX: 0, closedX: null as number | null };
  private gateInfo(): { triggerX: number | null; gateRightX: number; closedX: number | null } | null {
    const gateRightX = this.boss.gateRightX;
    if (this.goal !== "boss" || gateRightX === null) return null;
    const g = this.gateView;
    g.triggerX = this.boss.triggerX;
    g.gateRightX = gateRightX;
    g.closedX = this.boss.closedGateRightX;
    return g;
  }

  /**
   * Arni 2 preview: this level's 3 trophy medals (the level map's), with a
   * word or two under each, at the top as the level starts, and its stopwatch
   * badge beside them when it has a target time. Earned ones are lit, so it
   * shows what's left. Fades after a few seconds.
   */
  private showStartTrophies(row: StartMedals): void {
    const xs = medalRowXs(row.trophies.length + (row.stopwatch ? 1 : 0), 118);
    const bar = this.add.container(VIEW_WIDTH / 2, 64).setScrollFactor(0).setDepth(41);
    const caption = (x: number, text: string) =>
      bar.add(this.add.text(x, 34, text, { fontFamily: "system-ui, sans-serif", fontSize: "17px", fontStyle: "bold", color: "#fff6e0", stroke: "#271f40", strokeThickness: 5 }).setOrigin(0.5, 0));
    row.trophies.forEach((t, k) => {
      bar.add(trophyMedal(this, xs[k], 0, t.accolade, t.earned, 26));
      caption(xs[k], TROPHY_LABEL[t.accolade]);
    });
    if (row.stopwatch) {
      const x = xs[xs.length - 1];
      bar.add(stopwatchMedal(this, x, 0, row.stopwatch.earned, 26));
      caption(x, targetCaption(row.stopwatch.targetMs));
    }
    bar.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: bar, scale: 1, alpha: 1, duration: 300, ease: "Back.out" });
    this.tweens.add({ targets: bar, alpha: 0, delay: 3800, duration: 500, onComplete: () => bar.destroy() });
  }

  /** Big friendly text that names a pickup and teaches its button. */
  /** Full-size Arni pressing against a Baby Arni doorway: say what it needs. */
  private hintAtMouseHole(): void {
    const bump = this.blocks.holeBumped();
    if (!bump) return;
    const now = this.time.now;
    if (!holeHintDue({ baby: this.isBaby(), arni: bump.arni, hole: bump.hole, nowMs: now, lastMs: this.holeHintAt })) return;
    this.holeHintAt = now;
    sound(this).play("locked");
    this.banner(HOLE_HINT, { x: (bump.hole.left + bump.hole.right) / 2, y: bump.hole.top - 20 });
  }

  private banner(text: string, at: { x: number; y: number }): void {
    const t = this.add
      .text(at.x, at.y - 60, text, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "30px",
        fontStyle: "bold",
        color: "#fff6e0",
        stroke: "#271f40",
        strokeThickness: 7,
        align: "center",
      })
      .setOrigin(0.5)
      .setDepth(30);
    this.tweens.add({ targets: t, y: t.y - 50, alpha: 0, delay: 1300, duration: 700, onComplete: () => t.destroy() });
  }

  /** "Level 3 · Thorny Trail" across the screen at the start. */
  private levelBanner(title: string, above: string): void {
    const style = { fontFamily: "system-ui, sans-serif", fontStyle: "bold", stroke: "#271f40", align: "center" };
    const top = this.add
      .text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 50, above, { ...style, fontSize: "36px", color: "#ffd36a", strokeThickness: 7 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(40);
    const name = this.add
      .text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 4, title, { ...style, fontSize: "60px", color: "#ffffff", strokeThickness: 10 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(40);
    for (const [i, t] of [top, name].entries()) {
      t.setAlpha(0).setScale(0.7);
      this.tweens.add({ targets: t, alpha: 1, scale: 1, delay: i * 120, duration: 350, ease: "Back.out" });
      this.tweens.add({ targets: t, alpha: 0, y: t.y - 30, delay: 1800 + i * 80, duration: 500, onComplete: () => t.destroy() });
    }
  }

  /** SPECIAL does whatever the current SPECIAL power does. */
  private useSpecial(input: PlayerInput): void {
    const power = specialPower(this.powers);
    if (power === "fire") this.tryFireRoar(input);
    else if (power === "dig") this.tryDigClaws(input);
    else if (power === "iceBreath") this.tryIceBreath(input);
    else if (power === null) this.tryRoccoRoar(input);
  }

  /** Rocco's roar beam: SPECIAL, when no timed power-up uses it. */
  private tryRoccoRoar(input: PlayerInput): void {
    const beam = this.roccoBeam;
    if (!beam || !input.special || this.specialHeld || !canRoar(this.perks.perk, null, beam.running, beam.cooldownMs)) return;
    beam.start();
  }

  private tryIceBreath(input: PlayerInput): void {
    if (!input.special || this.specialHeld) return;
    const { powers, breathed } = tryBreathe(this.powers);
    this.powers = powers;
    if (!breathed) return;
    const p = this.player;
    const y = p.pose === "stand" ? this.body.top + 22 : this.body.top + 14;
    this.enemies.breathe(this.body.center.x + p.facing * 26, y, p.facing);
    sound(this).play("iceBreath");
    this.squashView(1.12, 0.92, 60);
  }

  private tryDigClaws(input: PlayerInput): void {
    if (!input.special || this.specialHeld) return;
    const { powers, dug } = tryDig(this.powers);
    if (!dug) return;
    this.powers = powers;
    const facing = this.player.facing;
    const targets = this.blocks.swoopTargets(this.arniRect(), facing, input.down);
    // With nothing ahead to dig, the swoop goes under him (as digTargets does).
    const down = input.down || (targets.length > 0 && targets[0].ty === Math.floor((this.body.bottom + 2) / TILE_SIZE));
    this.swoopShovel(facing, down);
    this.squashView(1.15, 0.88, 70);
    // Blocks go as the blade reaches them: low first, then up the swing.
    targets.forEach((t, i) =>
      this.time.delayedCall(SHOVEL_SWOOP.impactMs + i * SHOVEL_SWOOP.staggerMs, () => {
        if (i === 0) sound(this).play("dig");
        this.blocks.digOut(t);
      }),
    );
  }

  /**
   * The shovel comes out of Arni's front hand and swoops: an underhand scoop up
   * through the wall ahead, or (digging down) a plunge into the ground under his feet.
   */
  private swoopShovel(facing: 1 | -1, down: boolean): void {
    const [from, to] = down ? SHOVEL_SWOOP.downAngles : SHOVEL_SWOOP.aheadAngles;
    const scale = this.gearScale() * 1.15;
    const shovel = this.add.image(0, 0, SHOVEL_KEY).setOrigin(0.5, 0.08).setDepth(11).setFlipX(facing < 0).setScale(scale * 0.6);
    const place = () => shovel.setPosition(this.body.center.x + facing * 16 * scale, this.body.center.y + (down ? 6 : 0) * scale);
    place();
    shovel.setAngle(from * facing);
    this.tweens.add({ targets: shovel, scale, duration: SHOVEL_SWOOP.swingMs * 0.4, ease: "Back.out" });
    this.tweens.add({
      targets: shovel,
      angle: to * facing,
      duration: SHOVEL_SWOOP.swingMs,
      ease: "Sine.inOut",
      onUpdate: place,
      onComplete: () =>
        this.tweens.add({ targets: shovel, alpha: 0, scale: scale * 0.6, delay: 60, duration: 120, onUpdate: place, onComplete: () => shovel.destroy() }),
    });
  }

  private tryFireRoar(input: PlayerInput): void {
    if (!input.special || this.specialHeld) return;
    const { powers, fired } = tryFire(this.powers);
    this.powers = powers;
    if (!fired) return;
    const p = this.player;
    const y = p.pose === "stand" ? this.body.top + 22 : this.body.top + 14;
    this.enemies.shootFireball(this.body.center.x, y, p.facing);
    sound(this).play("fireball");
    this.squashView(1.15, 0.92, 60);
  }

  // ── Lifecycle ─────────────────────────────────────────────────────

  create(data: LevelStartData = {}): void {
    // -1 = a dev sandbox level (dev only); otherwise an index into LEVELS.
    this.hub = !!data.hub;
    // Sky Rex was beaten but the app closed before the ending was saved: the hub plays it first.
    if (this.hub && isPreview() && endingOwed(loadPreviewSave(gameStorage()), true)) {
      this.scene.stop("hud");
      this.scene.start("ending", {}); // explicit: with none, a scene keeps its old data (a rewatch)
      return;
    }
    this.levelIndex = this.hub ? -1 : (data.levelIndex ?? 0);
    this.devLevel = data.devLevel ?? "test";
    const def = this.levelIndex >= 0 ? LEVELS[this.levelIndex] : undefined;
    this.deckFromCol = def?.deckFromCol;
    this.theme = def?.theme ?? (!this.hub && isPreview() ? DEV_THEME[this.devLevel] : undefined) ?? "volcano";
    this.level = parseLevel(this.hub ? HUB_LEVEL : (def ? levelRows(def, isPreview()) : DEV_LEVELS[this.devLevel]));
    this.goal = this.hub ? null : levelGoal(this.level);
    this.player = initialPlayer();
    // Arni 2 preview: the buddy and its perk, and the shop's upgrades (none of them in the World Hub).
    const preview = isPreview() ? loadPreviewSave(gameStorage()) : null;
    const buddyBaby = preview ? currentBuddy(preview) : null;
    this.perks = perksFor(this.hub ? null : buddyBaby);
    this.buddyRarity = buddyBaby ? buddyBaby.rarity : "common";
    this.upgrades = preview && !this.hub ? upgradesOf(preview) : NO_UPGRADES;
    this.lastSafe = null;
    // One-run treats (preview): bought at Barnaby's, spent on the next real level entered, win or lose. Not in the hub or a dev sandbox.
    this.treats = NO_RUN_TREATS;
    if (preview && !this.hub && this.levelIndex >= 0) {
      const entered = enterLevel(preview);
      this.treats = entered.run;
      if (entered.save !== preview) updatePreviewSave(gameStorage(), (cur) => enterLevel(cur).save);
    }
    this.health = startHealth(this.upgrades, this.treats.snack);
    this.powers = initialPowers();
    if (this.upgrades.startPower) {
      this.powers = grantStartPower(this.powers, this.upgrades.startPower, powerDuration(this.perks.perk, this.buddyRarity), isPreview());
      this.powers = refillTough(this.powers, toughHits(this.perks.perk, this.buddyRarity));
    }
    this.hudPowers = initialPowers().timers;
    this.hudGranted = initialPowers().grantedMs;
    this.prevPowerTimers = initialPowers().timers;
    this.specialHeld = false;
    this.progress = initialProgress();
    this.score = initialScore(this.level);
    this.checkpoints = [];
    this.lit = [];
    this.dying = false;
    this.respawnTimer = null;
    this.gameOver = false;
    // Per-run state must be reset here: scene.restart() reuses this instance,
    // and old Key objects die with the previous run's keyboard plugin.
    this.keys = new Map();
    this.lookahead = 0;
    this.tall = isTallLevel(this.level.height);
    this.lookY = CAMERA.baseOffsetY;
    this.hurtFlashUntil = 0;
    this.won = false;
    this.startedAt = this.time.now;

    const worldW = this.level.width * TILE_SIZE;
    const worldH = this.level.height * TILE_SIZE;
    const edges = worldEdges(this.level);
    this.physics.world.setBounds(edges.x, 0, edges.width, edges.height, edges.left, edges.right, edges.up, edges.down);

    this.createBackground();
    this.createArni();
    this.createParticles();
    this.blocks = new Blocks(this);
    this.pickups = new Pickups(this);
    this.mechanisms = new Mechanisms(this, this.blocks);
    this.mechanisms.onNeedKey = (at) => this.banner("Find a key!", at);
    this.platforms = new Platforms(this);
    this.sunflowers = new Sunflowers(this);
    this.icicles = new Icicles(this);
    const chaseDef = def?.chase ?? (this.levelIndex < 0 && !this.hub ? DEV_CHASES[this.devLevel] : undefined);
    this.wind = new Wind(this, chaseDef?.steadyUpdrafts === true);
    this.chase = chaseDef ? new Chase(this, chaseDef) : null;
    // A tall level starts at its rest framing; a chase frames the camera itself (see updateCamera).
    if (this.tall && !this.chase) this.lookY = CAMERA.tallRestOffsetY;
    if (this.chase) this.chase.onGo = () => this.banner("RUN!", { x: this.body.center.x, y: this.body.top - 20 });
    const waterDef = levelWater(def?.water, this.levelIndex < 0 && !this.hub ? DEV_WATER[this.devLevel] : undefined, isPreview());
    this.water = waterDef ? new Water(this, waterDef) : null;
    this.currents = new Currents(this);
    this.swirls = new Swirls(this);
    this.plantCypress();
    this.lagoon = this.theme === "lagoon" ? new Lagoon(this, () => (this.water ? this.water.surfaceY() : null)) : null;
    this.enemies = new Enemies(this, this.blocks);
    this.mechanisms.blockers = () => this.enemies.walkerRects();
    this.blocks.blockers = () => this.enemies.walkerRects();
    const devBoss = this.levelIndex < 0 && !this.hub && isPreview() ? DEV_BOSS[this.devLevel] : undefined;
    const bossId: BossId = def?.boss ?? devBoss?.boss ?? "rex";
    this.sceneBossId = devBoss?.boss;
    this.boss = new Boss(this, this.blocks, this.enemies, bossId, { difficulty: def?.difficulty ?? devBoss?.difficulty ?? 3, hard: def?.hard ?? false }, def?.bossOnThrone ?? false, this.water, def?.stages ?? (this.levelIndex < 0 && !this.hub ? DEV_STAGES[this.devLevel] : undefined) ?? null);
    this.boss.onHits = (n) => {
      this.registry.set(HUD_KEYS.bossName, bossName(bossId));
      this.registry.set(HUD_KEYS.bossMaxHits, this.boss.maxHits);
      this.registry.set(HUD_KEYS.bossHits, n);
    };
    this.boss.onStart = (arena) => {
      // Respawn inside the arena once the gate has closed.
      this.progress = activateCheckpoint(this.progress, { tx: arena.leftTx, ty: arena.floorTy }).progress;
    };
    this.boss.onHold = (hold) => this.holdForStage(hold);
    this.boss.arniDown = () => this.dying;
    this.boss.onDefeated = () => this.win();
    this.exiting = false;
    this.physics.world.resume();
    this.nest = new ExitGate(this, undefined, false, goalArtOf(def));
    this.nest.onEnter = () => this.freezeForExit();
    this.nest.onReached = () => this.win();
    const secretAt = def?.secretExit || (this.levelIndex < 0 && !this.hub) ? findSecretExit(this.level) : null;
    this.secretExit = secretAt ? new ExitGate(this, secretAt, true) : null;
    if (this.secretExit) {
      this.secretExit.onEnter = () => this.freezeForExit();
      this.secretExit.onReached = () => this.win(true);
    }
    this.doors = null;
    this.babyNest = null;
    this.brentHub = null;
    this.shopStall = null;
    this.trophyBoard = null;
    this.timeBoard = null;
    this.keeperWalk = null;
    this.reveal = null;
    this.introGuide = null;
    if (!this.hub) hadHubIntro = false; // out to play: the next trip home may introduce something
    this.petHeld = true;
    this.lastPetAt = -9999;
    this.decorations = null;
    this.wishStand = null;
    this.tourGuide = null;
    this.outfit = preview ? new Outfit(this, lookOf(preview, goatSkinLoaded(this))) : null;
    if (this.hub) {
      const loaded = loadPreviewSave(gameStorage());
      const save = settleTour(loaded);
      if (save !== loaded) updatePreviewSave(gameStorage(), () => save);
      this.doors = new Doors(this, save);
      this.doors.onEnter = (world) => this.enterWorld(world);
      const step = tourStep(save);
      this.babyNest = new BabyNest(this, save, step);
      this.babyNest.onHatch = () => this.openOverlay("hatch", step === "nest" || step === "more" ? ({ tour: step } satisfies HatchStartData) : undefined);
      this.babyNest.onBook = () => this.openOverlay("book");
      this.babyNest.onTalk = () => this.openOverlay("book", { guide: true } satisfies BookStartData);
      this.decorations = new Decorations(this, save, showsAllDecor(location.search, sessionStore()));
      this.decorations.onPhoto = () => this.openOverlay("photo");
      new Furniture(this, save);
      this.shopStall = new ShopStall(this, save);
      this.shopStall.onOpen = () => this.openOverlay("shop");
      this.trophyBoard = new TrophyBoard(this, save);
      this.trophyBoard.onOpen = () => this.openOverlay("board");
      this.timeBoard = new TimeBoard(this, save);
      this.timeBoard.onOpen = () => this.openOverlay("times");
      this.wishStand = new WishStand(this, save, showsAllDecor(location.search, sessionStore()));
      this.wishStand.onOpen = () => this.openOverlay("wishBook");
      const nestAt = this.level.spawns.filter((sp) => sp.kind === "babyNest")[0];
      if (nestAt) new HubBabies(this, save, showsAllDecor(location.search, sessionStore()), spawnPoint(nestAt.tx, nestAt.ty));
      this.brentHub = isPreview() && brentWhere(save) === "hub" ? new BrentHub(this) : null;
      if (this.brentHub) this.brentHub.onEncore = () => this.enterEncore();
      if (isPreview() && keeperTalkDue(save, data.hub ?? {})) this.keeperWalk = newKeeperWalk();
      if (step) this.tourGuide = new TourGuide(this, step, eggsLeftToHatch(save));
      const startDoor = hubStartDoor({ hub: data.hub ?? {}, last: sessionStore().getItem(LAST_DOOR_KEY), save });
      const at = arrivalTile(data.hub ?? {}, this.level, { brent: !!this.brentHub, door: startDoor });
      if (at) {
        this.placeArniAt(at);
        const p = spawnPoint(at.tx, at.ty);
        this.view.setPosition(p.x, p.y); // so the camera starts there too
      }
    }
    this.createCheckpoints();
    const cutieAt = isPreview() ? findCutie(this.level) : null;
    this.cutie = cutieAt ? new Cutie(this, cutieAt) : null;
    const scoutCave = isPreview() && def?.cutieScout ? findSecretExit(this.level) : null;
    this.guideKey = def?.cutieGuide?.waitForKey ?? null;
    this.cutieScout = scoutCave && def?.cutieScout ? CutieScout.scout(this, def.cutieScout, scoutCave) : isPreview() && def?.cutieGuide ? CutieScout.guide(this, def.cutieGuide) : null;
    const doorAt = isPreview() ? mainDoor(this.level) : null;
    this.keepDoor = doorAt ? new KeepDoor(this, doorAt) : null;
    this.melting = false;
    this.stageHold = false;
    this.dialogueHold = false;
    this.eatPress = false;
    this.dialogueBox = isPreview() ? new DialogueBox(this, () => ({ x: this.body.center.x, y: this.body.top })) : null;
    this.brentShip = null;
    const brentAt = isPreview() && !this.hub ? this.level.spawns.filter((s) => s.kind === "brent")[0] : undefined;
    if (brentAt && brentShowsOnShip(loadPreviewSave(gameStorage()), true)) {
      const ship = new BrentShip(this, brentAt);
      ship.onTalk = () => this.meetBrent(ship);
      this.brentShip = ship;
    }
    if (this.keepDoor) {
      this.keepDoor.onMeltStart = (focus) => this.holdForMelt(focus);
      this.keepDoor.onMeltEnd = () => this.endMelt();
    }
    this.pickups.magnet = this.perks.perk === "magnet";
    this.pickups.magnetRadius = magnetRadius(this.buddyRarity);
    this.pickups.magnetAmber = magnetPullsAmber(this.buddyRarity);
    this.pickups.onMagnet = () => {
      if (this.time.now - this.magnetCheerAt < 1500) return;
      this.magnetCheerAt = this.time.now;
      this.buddy?.cheer();
    };
    const startRow = preview && def ? startMedals(preview, def.id, TARGET_TIMES) : null;
    if (startRow) this.showStartTrophies(startRow);
    this.foesLeft = isPreview() && this.goal ? new FoesLeft(this, this.enemies, () => this.gateInfo()) : null;
    this.buddy = buddyBaby ? new Buddy(this, buddyBaby, { x: this.body.center.x, y: this.body.bottom }, this.perks.perk === "radar", preview ? preview.equipped.accessory : null) : null;
    this.roccoBeam = this.buddy && this.perks.perk === "roar" ? new RoccoBeam(this, this.buddy, this.enemies) : null;
    this.lastRoccoReady = !!this.roccoBeam;
    this.registry.set(HUD_KEYS.roccoReady, this.lastRoccoReady);
    this.lastRoccoSecs = 0;
    this.registry.set(HUD_KEYS.roccoCooldown, 0);
    const nestAt = this.perks.perk === "radar" ? findNest(this.level) : null;
    this.exitSpot = nestAt ? spawnPoint(nestAt.tx, nestAt.ty) : null;

    this.blocks.addArniColliders((tile) => this.touchHazard(tile.body, (tile.getData("tile") as { kind: string }).kind));
    this.platforms.addArniCollider();
    this.sunflowers.addArniCollider();

    const cam = this.cameras.main;
    // The hub's two floors fit on one screen, so its camera only moves sideways.
    cam.setBounds(0, this.hub ? worldH - VIEW_HEIGHT : 0, worldW, this.hub ? VIEW_HEIGHT : worldH);
    cam.startFollow(this.view, true, 0.12, 0.08);
    cam.setDeadzone(60, 140);

    this.bindKeyboard();
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncViews, this);

    // Pause: HUD button, Esc/P, or the window losing focus.
    const pause = () => this.openPause();
    this.game.events.on(HUD_EVENTS.pause, pause);
    this.game.events.on(Phaser.Core.Events.BLUR, pause);
    // The scene instance (and its emitters) survive restarts, so every
    // listener added in create() must be removed on shutdown.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(HUD_EVENTS.pause, pause);
      this.game.events.off(Phaser.Core.Events.BLUR, pause);
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.syncViews, this);
      this.input.keyboard?.off("keydown-ESC");
      this.input.keyboard?.off("keydown-P");
      sound(this).ambience(0);
    });

    if (def) this.levelBanner(def.name, `Level ${def.number}`);
    this.startChaseIntro();
    // Not over the ending's party or the goat statue's taunt: next time, then.
    const reveals = this.hub && isPreview() && !data.hub?.party && !data.hub?.taunt;
    const revealing = reveals && this.startReveal();
    const welcome = !revealing && !!data.hub && !data.hub.door && !choseSpot(data.hub);
    if (reveals && !revealing) this.startIntro(welcome ? HINT_DELAY_MS : INTRO_DELAY_MS);
    if (this.hub && data.hub?.party) this.levelBanner("The party's on!", "Hooray!");
    else if (welcome) this.levelBanner("World Hub", "Welcome home");
    if (this.hub && data.hub?.party) {
      this.partyConfetti();
      this.decorations?.unveil("familyPhoto");
    }
    // The base slam, taught once in the first level where it matters (preview only).
    if (def && !this.hub && slamHintDue(loadPreviewSave(gameStorage()), levelRows(def, isPreview()), isPreview())) {
      this.time.delayedCall(3200, () => {
        this.banner(slamHintText(isTouchMode(this.registry)), { x: this.body.center.x, y: this.body.top - 20 });
        updatePreviewSave(gameStorage(), markSlamHintSeen);
      });
    }
    // The one-run treats just spent: say what Arni has (a moment after the level's title).
    if (this.treats.feather || this.treats.snack) {
      const said = this.treats.snack ? (this.treats.feather ? "Yum! Extra heart and a feather!" : "Yum! Extra heart!") : "Magic feather ready!";
      this.time.delayedCall(1500, () => this.banner(said, { x: this.cameras.main.worldView.centerX, y: this.body.top - 60 }));
    }
    // Out of Goat Keep after the Goat King: the statue wakes and taunts Arni.
    if (data.hub?.taunt) this.decorations?.taunt();
    sound(this).playMusic(this.hub ? (data.hub?.party ? ENDING_SONG : hubSong(songForLevel(this.theme))) : songForLevel(this.theme));
    sound(this).duck(false);

    this.registry.set(HUD_KEYS.maxHearts, this.health.maxHearts);
    this.registry.set(HUD_KEYS.hearts, this.health.hearts);
    this.registry.set(HUD_KEYS.coins, 0);
    this.registry.set(HUD_KEYS.eggs, 0);
    this.registry.set(HUD_KEYS.eggsTotal, this.score.eggsTotal);
    if (this.hub) {
      // World Hub's counters: the coin wallet and every baby rescued so far.
      const save = loadPreviewSave(gameStorage());
      this.registry.set(HUD_KEYS.coins, save.wallet);
      this.registry.set(HUD_KEYS.eggs, eggsRescued(save));
      this.registry.set(HUD_KEYS.eggsTotal, totalEggs(save.goatKeepFound, save.encoreFound));
    }
    this.registry.set(HUD_KEYS.powers, this.hudPowers);
    this.registry.set(HUD_KEYS.powerGranted, this.hudGranted);
    this.touchInput = emptyInput(); // the HUD writes pressed touch buttons into this each frame
    this.registry.set(HUD_KEYS.touchInput, this.touchInput);
    this.registry.set(HUD_KEYS.padSwimUp, false);
    this.registry.set(HUD_KEYS.bossHits, -1); // hidden until the fight starts
    this.scene.launch("hud");
  }

  update(): void {
    const cam = this.cameras.main;
    const far = farLayer(cam.scrollX, cam.scrollY, this.level.height * TILE_SIZE, this.tall);
    this.bg.tilePositionX = far.tileX;
    if (this.bgTileY) {
      // A screen-high layer that tiles up and down: the clouds sink as the camera rises.
      this.bg.tilePositionY = VIEW_HEIGHT - far.y;
    } else this.bg.y = far.y;
    // Lockstep with physics: on frames without a physics step, contact flags
    // are stale (they cancelled jumps and re-triggered the mushroom). See frameTiming.ts.
    const dt = logicDeltaMs(this.physics.world.stepsLastFrame, this.physics.world.fps);
    if (this.exiting) {
      // The hat and trail follow Arni into the gate.
      this.outfit?.sync(this.view, this.player.pose === "stand" ? "stand" : "crouch", this.player.facing, false, false, this.isBaby(), this.isMega() ? 2 : 1);
    }
    if (this.chaseIntro) {
      // The physics is paused, so it has no step time: the intro runs on the frame clock.
      this.tickChaseIntro(Math.min(50, this.game.loop.delta));
      if (!this.chaseIntro) this.updateCamera();
      return;
    }
    if (this.reveal) {
      this.tickReveal(this.reveal, Math.min(50, this.game.loop.delta));
      return;
    }
    if (this.dialogueHold) {
      this.tickDialogue();
      this.updateCamera();
      return;
    }
    if (this.exiting || this.melting || this.stageHold) this.chase?.hush();
    if (dt === 0 || this.exiting || this.melting || this.stageHold) {
      this.updateCamera();
      return;
    }
    this.health = tickHealth(this.health, dt);
    this.powers = tickPowers(this.powers, dt);
    if (!this.dying) this.syncMegaForm();
    Object.assign(this.hudPowers, this.powers.timers);
    Object.assign(this.hudGranted, this.powers.grantedMs);
    if (isPreview()) this.powerCues(dt);

    const input = this.dying ? emptyInput() : this.keeperWalk ? this.walkToKeeper(this.keeperWalk, dt) : this.readInput();
    this.platforms.update(dt);
    this.sunflowers.update(dt);
    this.blocks.updateBalloons(dt);
    this.wind.update(dt);
    this.water?.update(dt);
    this.currents.update(dt);
    this.lagoon?.update(dt);
    this.updateArni(input, dt);
    this.enemies.update(dt);
    this.icicles.update(dt);
    if (!this.dying && this.chase?.update(dt, this.arniRect())) this.caughtByChase();
    this.boss.update(dt);
    if (!this.dying) this.nest.update();
    if (!this.dying) this.secretExit?.update();
    const use = hubInteract(input);
    let usedElsewhere = false;
    if (!this.dying && this.doors && this.doors.update(use)) usedElsewhere = true;
    if (!this.dying && this.babyNest && this.babyNest.update(use)) usedElsewhere = true;
    if (!this.dying && this.brentHub && this.brentHub.update(use)) usedElsewhere = true;
    if (!this.dying && this.brentShip) this.brentShip.update(use);
    if (!this.dying && this.shopStall && this.shopStall.update(use)) usedElsewhere = true;
    if (!this.dying && this.trophyBoard && this.trophyBoard.update(use)) usedElsewhere = true;
    if (!this.dying && this.timeBoard && this.timeBoard.update(use)) usedElsewhere = true;
    if (!this.dying && this.wishStand && this.wishStand.update(use)) usedElsewhere = true;
    if (!this.dying && this.decorations && this.decorations.update(use)) usedElsewhere = true;
    this.tourGuide?.update(this.body.bottom);
    this.introGuide?.update({ x: this.body.center.x, bottom: this.body.bottom, grounded: this.player.grounded });
    if (this.hub && !this.dying) this.petBuddy(use, usedElsewhere);

    if (!this.dying) {
      this.useSpecial(input);
      const sword = hasPower(this.powers, "sword");
      const whip = isWhipping(this.player) ? whipHitbox(this.arniRect(), sword ? POWER.swordReachMult : 1) : null;
      if (whip) this.blocks.whip(whip);
      if (this.isMega()) this.blocks.smashTouching(this.arniRect());
      this.mechanisms.update(whip);
      const enemyHit = this.enemies.contact(whip, this.lastBottom, sword ? POWER.swordDamage : 1);
      const bossHit = this.boss.contact(whip, this.lastBottom);
      if (enemyHit === "stomp" || bossHit !== "none") {
        sound(this).play("stomp");
        this.player = applyBounce(this.player, this.jumpHeld(), this.isBaby());
        this.body.setVelocityY(this.player.vy);
        this.squashView(0.8, 1.2);
      }
      this.pickups.update(dt);
      this.trackSafeGround();
      this.checkCheckpoints();
      this.cutie?.update(this.time.now, dt, { x: this.body.center.x, y: this.body.bottom, facing: this.player.facing });
      this.keepDoor?.update(this.time.now, this.cutie, this.player.grounded);
      this.hintAtMouseHole();
      const k = this.guideKey;
      this.cutieScout?.update(dt, { x: this.body.center.x, y: this.body.bottom }, !k || this.mechanisms.keyTaken(k.tx, k.ty));
    }
    this.specialHeld = input.special;

    this.foesLeft?.update();
    if (this.roccoBeam) {
      this.roccoBeam.update(dt);
      const ready = canRoar(this.perks.perk, specialPower(this.powers), this.roccoBeam.running, this.roccoBeam.cooldownMs);
      if (ready !== this.lastRoccoReady) {
        this.lastRoccoReady = ready;
        this.registry.set(HUD_KEYS.roccoReady, ready);
      }
      const secs = cooldownSeconds(this.roccoBeam.cooldownMs);
      if (secs !== this.lastRoccoSecs) {
        this.lastRoccoSecs = secs;
        this.registry.set(HUD_KEYS.roccoCooldown, secs);
      }
    }
    this.buddy?.update(this.time.now, dt, { x: this.body.center.x, y: this.body.bottom, facing: this.player.facing }, this.perks.perk === "radar" ? this.pickups.eggsLeft() : [], this.foesLeft?.lastMinion ?? null, this.exitSpot);
    this.updateCamera();
    this.lastBottom = this.body.bottom;
  }

  // ── Pause menu hooks ──────────────────────────────────────────────

  /**
   * Rex is beaten (or the nest reached): freeze the level and show the victory
   * screen. `secret`: out through the secret exit instead, which counts as
   * beating the level, then leads on to its LevelDef.secretExit (Goat Keep).
   */
  private win(secret = false): void {
    if (this.won || !this.goal) return;
    this.won = true;
    // Placed minions, plus the boss on a boss level (the enemies accolade; the live game ignores it).
    const foes = withBoss(this.enemies.foeCount, this.goal === "boss" ? (this.boss.beaten ? "beaten" : "standing") : "none");
    const earned = trophies(this.score, COIN_TROPHY, foes);
    // Preview: which accolades this run earned for the first time (they hatch on the end screen). Read before the win is saved.
    const levelId = this.levelIndex >= 0 ? LEVELS[this.levelIndex].id : undefined;
    const newly = levelId && isPreview() ? newAccolades(loadPreviewSave(gameStorage()).levels[levelId]?.trophies, earned, levelId) : undefined;
    // Preview: the save from before this run, for the end card's times ("Best", "New best!", the stopwatch).
    const before = levelId && isPreview() ? loadPreviewSave(gameStorage()) : null;
    const timeMs = this.time.now - this.startedAt;
    // Only a perfect run (every egg and baddie, out either exit) keeps its time.
    const perfect = isPerfect(earned);
    if (this.levelIndex >= 0) {
      saveWin(gameStorage(), isPreview(), this.levelIndex, { eggsFound: this.score.eggsFound.slice(), coins: this.score.coins, trophies: earned, timeMs: perfect ? timeMs : undefined });
    }
    const run = { timeMs, perfect };
    const times = before && levelId ? endTimes(before, loadPreviewSave(gameStorage()), levelId, run, TARGET_TIMES) : undefined;
    // The stopwatch challenge is explained once in the whole game.
    if (times?.intro) updatePreviewSave(gameStorage(), markStopwatchIntro);
    // Beating Sky Rex in his real level plays the ending (never in a dev sandbox, which has no level).
    const ending = this.levelIndex >= 0 && isPreview() ? endingPlays(LEVELS[this.levelIndex], loadPreviewSave(gameStorage()), true) : null;
    const to = secret && this.levelIndex >= 0 ? LEVELS[this.levelIndex].secretExit?.to : undefined;
    if (to && isPreview()) updatePreviewSave(gameStorage(), findGoatKeep);
    const data: VictoryData = {
      score: { ...this.score },
      timeMs,
      times,
      trophies: earned,
      foes,
      newAccolades: newly,
      beaten: !!before && !!levelId && !!before.levels[levelId],
      levelIndex: this.levelIndex,
      devLevel: this.devLevel,
      goal: this.goal,
      secret,
      secretTo: to,
      boss: this.levelIndex >= 0 ? LEVELS[this.levelIndex].boss : this.hub ? undefined : this.sandboxBoss(),
      ending: !!ending,
      // Out through Starry Night's painting frame (not a secret exit): the end card leads into the concert.
      concert: !secret && this.levelIndex >= 0 && isPreview() && goalArtOf(LEVELS[this.levelIndex]) === "frame",
    };
    this.scene.pause();
    sound(this).stopMusic();
    sound(this).play("victory");
    this.scene.launch("victory", data);
  }

  /** Back in the hub after the ending: confetti rains over the screen for a few seconds. */
  private partyConfetti(): void {
    const colors = [0xffd36a, 0xff8ab8, 0x7df9ff, 0xfff59d, 0xb9a6ff, 0x6fbf4a];
    for (let i = 0; i < 48; i++) {
      const bit = this.add
        .rectangle(Math.random() * VIEW_WIDTH, -20, 12, 8, colors[i % colors.length])
        .setScrollFactor(0)
        .setDepth(41)
        .setAngle(Math.random() * 180);
      this.tweens.add({
        targets: bit,
        y: VIEW_HEIGHT + 20,
        x: bit.x + (Math.random() - 0.5) * 260,
        angle: bit.angle + 360 * (Math.random() < 0.5 ? -1 : 1),
        delay: Math.random() * 2500,
        duration: 2200 + Math.random() * 1600,
        ease: "Sine.in",
        onComplete: () => bit.destroy(),
      });
    }
  }

  /** A dev sandbox's own boss (Captain Plantain's ship), for the victory screen; Rex's test arena keeps v1's. */
  private sandboxBoss(): BossId | undefined {
    return this.sceneBossId;
  }

  /** A chase level opens on what's chasing Arni: hold him still while it shows itself. */
  private startChaseIntro(): void {
    this.chaseIntro = this.chase ? newChaseIntro() : null;
    this.chaseIntroText = [];
    this.chaseIntroScroll = null;
    if (!this.chaseIntro) return;
    this.body.setVelocity(0, 0);
    this.physics.world.pause();
  }

  private tickChaseIntro(dtMs: number): void {
    const intro = this.chaseIntro;
    if (!intro || !this.chase) return;
    const input = this.readInput();
    const pressed = input.jump || input.attack || input.special || input.left || input.right;
    const was = intro.ms;
    const next = chaseIntroStep(intro, dtMs, pressed);
    this.chaseIntro = next;
    const I = CHASE_INTRO;
    const crossed = (at: number) => was < at && next.ms >= at;
    if (crossed(I.surgeAtMs)) this.cameras.main.shake(I.inMs, 0.004);
    if (crossed(I.surgeAtMs + I.inMs * 0.5)) {
      // Arni looks back over his shoulder at it.
      this.player = { ...this.player, facing: -1 };
      this.banner("!", { x: this.body.center.x, y: this.body.top - 10 });
    }
    if (crossed(I.textAtMs)) this.showChaseIntroText();
    if (next.done) {
      this.endChaseIntro(next.ms);
      return;
    }
    // The camera looks back past Arni at the wall (even past the map's left edge), then returns to him.
    const cam = this.cameras.main;
    if (this.chaseIntroScroll === null) {
      // On the first frame the camera hasn't been held to the map yet: start from where it will settle.
      this.chaseIntroScroll = Math.max(this.chase.cameraLeft, Math.min(cam.scrollX, this.level.width * TILE_SIZE - VIEW_WIDTH));
      cam.stopFollow();
      cam.removeBounds();
    }
    const frame = chaseIntroFrame(next.ms, this.body.center.x, this.chaseIntroScroll);
    cam.setScroll(frame.scrollX, cam.scrollY);
    this.chase.showIntro(dtMs, frame.front, frame.seen);
  }

  private showChaseIntroText(): void {
    const { title, sub } = chaseIntroLines(this.theme === "sky");
    const style = { fontFamily: "system-ui, sans-serif", fontStyle: "bold", stroke: "#271f40", align: "center" };
    const y = VIEW_HEIGHT * 0.74;
    const big = this.add.text(VIEW_WIDTH / 2, y, title, { ...style, fontSize: "52px", color: "#ffd36a", strokeThickness: 9 });
    const small = this.add.text(VIEW_WIDTH / 2, y + 52, sub, { ...style, fontSize: "28px", color: "#ffffff", strokeThickness: 6 });
    this.chaseIntroText = [big, small];
    for (const [i, t] of this.chaseIntroText.entries()) {
      t.setOrigin(0.5).setScrollFactor(0).setDepth(40).setAlpha(0).setScale(0.7);
      this.tweens.add({ targets: t, alpha: 1, scale: 1, delay: i * 140, duration: 320, ease: "Back.out" });
    }
  }

  /** The wall has slid back off (or a press skipped it): give Arni his legs, and the chase waits for his first step as usual. */
  private endChaseIntro(ms: number): void {
    this.chaseIntro = null;
    for (const t of this.chaseIntroText) {
      this.tweens.killTweensOf(t);
      this.tweens.add({ targets: t, alpha: 0, y: t.y + 20, duration: 300, onComplete: () => t.destroy() });
    }
    this.chaseIntroText = [];
    this.startedAt += ms; // the intro isn't part of his time
    this.player = { ...this.player, facing: 1 };
    this.physics.world.resume();
    if (this.chaseIntroScroll !== null) this.cameras.main.setScroll(this.chaseIntroScroll, this.cameras.main.scrollY);
    this.cameras.main.startFollow(this.view, true, 0.12, 0.08);
  }

  /** Arni stepped into the exit gate: stop the world so nothing moves or hurts him while the eggs go home. */
  private freezeForExit(): void {
    this.exiting = true;
    this.body.setVelocity(0, 0);
    this.physics.world.pause();
  }

  /** Cutie melted the guard: hold everything still (like the exit gate) and look at the two of them. */
  private holdForMelt(focus: { x: number; y: number }): void {
    this.melting = true;
    this.body.setVelocity(0, 0);
    this.physics.world.pause();
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.pan(focus.x, focus.y, 450, "Sine.easeInOut");
  }

  /** The camera is moving between a staged boss fight's stages: hold everything still, then give the camera back to Arni. */
  private holdForStage(hold: boolean): void {
    this.stageHold = hold;
    if (hold) {
      this.body.setVelocity(0, 0);
      this.physics.world.pause();
      return;
    }
    this.physics.world.resume();
    this.cameras.main.startFollow(this.view, true, 0.12, 0.08);
  }

  /** A scripted talk opens: hold everything still (like the exit gate) until its last line is dismissed. */
  private holdForDialogue(script: DialogueScript, onClose: () => void): void {
    const box = this.dialogueBox;
    if (!box) return;
    this.dialogueHold = true;
    this.body.setVelocity(0, 0);
    this.physics.world.pause();
    box.show(script, () => {
      this.dialogueHold = false;
      this.eatPress = true;
      this.physics.world.resume();
      onClose();
    });
  }

  /** While the box is open: it gets the frame time and the buttons. */
  private tickDialogue(): void {
    const keys = this.keys;
    const input = mergeInputs(inputFromPressed((name) => keys.get(name)?.isDown ?? false), this.touchInput);
    this.dialogueBox?.update(Math.min(50, this.game.loop.delta), input.jump || input.attack, input.special);
  }

  /** Arni talks to Brent on the ship: saved as met right away, then the meeting plays. */
  private meetBrent(ship: BrentShip): void {
    updatePreviewSave(gameStorage(), saveMetBrent);
    this.holdForDialogue(MEET_BRENT, () => ship.vanish());
  }

  /** The door is open: back to playing. */
  private endMelt(): void {
    if (!this.melting) return;
    this.melting = false;
    this.physics.world.resume();
    this.cameras.main.startFollow(this.view, true, 0.12, 0.08);
  }

  eggsFound(): readonly boolean[] {
    return this.score.eggsFound;
  }

  enterGate(x: number, y: number, ms: number): void {
    this.tweens.add({ targets: this.view, x, y: y + 30, scale: 0.15, alpha: 0, angle: 200, duration: ms, ease: "Quad.in" });
  }

  /** The tile Arni stands in. */
  get arniTile(): Tile {
    return standingTile({ x: this.body.center.x, bottom: this.body.bottom });
  }

  /** In World Hub (the hub) rather than a level. */
  get inHub(): boolean {
    return this.hub;
  }

  /** One step of the walk over to Nana Tess: what Arni does this frame. Beside her, her buddy guide opens and he's the player's again. */
  private walkToKeeper(walk: KeeperWalk, dtMs: number): PlayerInput {
    const nest = this.level.spawns.filter((s) => s.kind === "babyNest")[0];
    const at = nest ? keeperSpot(spawnPoint(nest.tx, nest.ty)) : { x: this.body.center.x };
    const step = keeperWalkStep(walk, dtMs, this.body.center.x, at.x);
    this.keeperWalk = step.talk ? null : step.walk;
    if (step.talk) {
      updatePreviewSave(gameStorage(), markKeeperTalk);
      this.eatPress = true;
      this.openOverlay("book", { guide: true } satisfies BookStartData);
    }
    return step.input;
  }

  /** A boss beaten since he was last home: hold him still while the camera shows its trophy and the door it opened. */
  private startReveal(): boolean {
    const due = revealDue(loadPreviewSave(gameStorage()));
    const statueX = due ? (this.decorations?.spotX(due.statue) ?? null) : null;
    const pop = due ? this.decorations?.conceal(due.statue) : null;
    if (!due || statueX === null || !pop) return false;
    const door = due.door ? (this.doors?.relock(due.door) ?? null) : null;
    this.reveal = { ms: 0, fromX: this.body.center.x, statueX, pop, door, doorWorld: due.door, held: true };
    this.body.setVelocity(0, 0);
    this.physics.world.pause();
    this.cameras.main.stopFollow();
    return true;
  }

  private tickReveal(r: HubReveal, dtMs: number): void {
    const input = this.readInput();
    const press = input.jump || input.attack || input.special;
    // A fresh press skips to the end; a button still held from the screen before doesn't.
    const skip = press && !r.held;
    r.held = press;
    const steps = revealSteps(r.ms, skip ? Infinity : r.ms + dtMs);
    r.ms = skip ? REVEAL.endMs : r.ms + dtMs;
    const inMap = (x: number) => Math.max(VIEW_WIDTH / 2, Math.min(x, this.level.width * TILE_SIZE - VIEW_WIDTH / 2));
    const cam = this.cameras.main;
    if (!skip) cam.setScroll(revealFocus(r.ms, inMap(r.fromX), inMap(r.statueX), r.door ? inMap(r.door.x) : null) - VIEW_WIDTH / 2, cam.scrollY);
    if (steps.indexOf("statue") >= 0) r.pop();
    if (steps.indexOf("door") >= 0 && r.door) {
      r.door.unlock();
      this.banner(`${WORLDS.filter((w) => w.id === r.doorWorld)[0]?.name ?? "A new world"} is open!`, { x: r.door.x, y: (UPPER_TY + 2) * TILE_SIZE + 80 });
    }
    // No door to show: nothing to wait for.
    if (steps.indexOf("end") < 0 && !(steps.indexOf("door") >= 0 && !r.door)) return;
    this.reveal = null;
    updatePreviewSave(gameStorage(), markRevealed);
    this.eatPress = true;
    this.physics.world.resume();
    cam.startFollow(this.view, true, 0.12, 0.08);
    this.startIntro(INTRO_DELAY_MS);
  }

  /** Something in the hub he hasn't been shown yet: someone calls him over to it, one per trip home. */
  private startIntro(delayMs: number): void {
    const id = introDue(loadPreviewSave(gameStorage()), hadHubIntro);
    const spot = id ? introSpot(id, this.level) : null;
    const arrow = id ? introArrow(id, this.level) : null;
    if (!id || !spot || !arrow) return;
    const guide = new IntroGuide(this, id, spot, arrow, delayMs);
    guide.onReached = () => {
      this.eatPress = true;
      this.openOverlay(INTRO_OVERLAY[id]);
    };
    this.introGuide = guide;
  }

  /** He has opened it, called over or not: no need to introduce it. */
  private introMade(id: IntroId): void {
    const guided = this.introGuide?.id === id;
    if (guided) {
      this.introGuide?.destroy();
      this.introGuide = null;
      hadHubIntro = true;
    }
    updatePreviewSave(gameStorage(), (s) => markIntro(s, id));
  }

  /** The level being played, an index into LEVELS (-1 in the hub or a sandbox). */
  get playing(): number {
    return this.levelIndex;
  }

  /** The world of the level being played (for the pause menu's way out). */
  get world(): WorldId | undefined {
    return this.levelIndex >= 0 ? LEVELS[this.levelIndex].world : undefined;
  }

  /** Hub only: a fresh WHIP press with the buddy close pets it (hearts and a chirp, nothing else). */
  private petBuddy(use: boolean, usedElsewhere: boolean): void {
    const fresh = use && !this.petHeld;
    this.petHeld = use;
    if (!fresh || !this.buddy) return;
    const buddy = this.buddy.position;
    if (!shouldPet({ fresh, usedElsewhere, now: this.time.now, lastPetAt: this.lastPetAt, arni: { x: this.body.center.x, y: this.body.bottom }, buddy })) return;
    this.lastPetAt = this.time.now;
    this.buddy.pet();
  }

  /** Through a hub door: that world's level list. */
  /**
   * Yes to Brent: the first time, Starry Encore is found and Arni goes straight into its first level;
   * after that, its level list (like a door).
   */
  private enterEncore(): void {
    if (this.won) return;
    const before = loadPreviewSave(gameStorage());
    if (before.encoreFound) {
      this.enterWorld(ENCORE_WORLD);
      return;
    }
    this.won = true;
    updatePreviewSave(gameStorage(), findEncore);
    sound(this).play("menuSelect");
    const levelIndex = levelListFor(ENCORE_WORLD)[0];
    this.cameras.main.fadeOut(420, 27, 20, 51);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.stop("hud");
      this.scene.start("level", { levelIndex } satisfies LevelStartData);
    });
  }

  private enterWorld(world: WorldId): void {
    if (this.won) return;
    this.won = true; // go through only once (also blocks the pause menu)
    updatePreviewSave(gameStorage(), finishTour);
    sessionStore().setItem(LAST_DOOR_KEY, world);
    sound(this).play("menuSelect");
    this.cameras.main.fadeOut(220, 27, 20, 51);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.stop("hud");
      this.scene.start("select", { world } satisfies SelectStartData);
    });
  }

  /** Lucky Amber (a shop upgrade): coin amber sometimes holds a power-up. */
  get luckyAmber(): boolean {
    return this.upgrades.lucky;
  }

  /** How long a frozen minion stays frozen (the plesiosaur stretches it). */
  get freezeMs(): number {
    return freezeMs(this.perks.perk, this.buddyRarity);
  }

  /** A placed minion was beaten at `at`: with Lucky Amber it may leave a power bubble (never fire over a level-long SPECIAL). */
  minionBeaten(at: { x: number; y: number }): void {
    const drop = minionDrop(this.upgrades.lucky, Math.random(), this.holdsSpecial);
    if (drop) this.releasePowerUp(drop, at);
  }

  /** A level-long SPECIAL is held: Lucky Amber must not roll fire. */
  get holdsSpecial(): boolean {
    return holdsLevelLongSpecial(this.powers);
  }

  get thinIceRegrowMs(): number {
    return thinIceRegrowMs(this.levelIndex >= 0 ? LEVELS[this.levelIndex].goal : "nest");
  }

  /** At the nest: the hatch (eggs waiting) or the Buddy Book (or Nana Tess's guide); at the stall, the shop. Over the paused valley. */
  private openOverlay(key: "hatch" | "book" | "shop" | "board" | "times" | "photo" | "wishBook", data?: HatchStartData | BookStartData): void {
    if (this.won || this.scene.isActive(key)) return;
    for (const id of INTRO_IDS) if (this.hub && INTRO_OVERLAY[id] === key) this.introMade(id);
    this.scene.pause();
    sound(this).play("menuSelect");
    // Always explicit data: a scene launched with none keeps its old data (the hatch scene's end-screen eggs or tour step).
    this.scene.launch(key, data ?? {});
  }

  /** The hub pause menu's Buddies: the Buddy Book over the still-paused valley (the pause menu has closed). */
  openBookFromPause(): void {
    sound(this).duck(false);
    this.scene.launch("book", {} satisfies BookStartData);
  }

  /** The hub pause menu's Wish Book, the same way. */
  openWishBookFromPause(): void {
    sound(this).duck(false);
    this.introMade("wishBook");
    this.scene.launch("wishBook", {});
  }

  openPause(): void {
    if (this.won || !this.sys.isActive() || this.scene.isActive("pause")) return;
    this.scene.pause();
    this.scene.launch("pause", {}); // {}: Phaser would keep the concert's data otherwise
    sound(this).play("pause");
    sound(this).duck(true);
  }

  /** Called by the pause menu when it closes. */
  resumeFromPause(): void {
    sound(this).duck(false);
    // Preview (best times): the scene's clock stood still while paused and jumps ahead on resume, so keep the pause out of the level's time.
    if (isPreview()) this.startedAt += Math.max(0, this.game.loop.time - this.time.now);
    this.input.keyboard?.resetKeys();
    this.scene.resume();
  }

  /** "Back to Checkpoint": full hearts, last checkpoint, keep coins & eggs. */
  restartFromCheckpoint(): void {
    // A death spin may still have its own respawn queued: don't respawn twice.
    this.respawnTimer?.remove(false);
    this.respawnTimer = null;
    this.respawn(true);
  }

  // ── Dev helpers (exposed via window.__arni in dev builds) ─────────

  debugState() {
    return {
      ...this.player,
      hearts: this.health.hearts,
      invulnMs: this.health.invulnMs,
      checkpoint: this.progress.checkpoint,
      coins: this.score.coins,
      eggs: this.score.eggs,
      enemiesLeft: this.enemies.aliveCount,
      tx: Math.floor(this.body.center.x / TILE_SIZE),
      ty: Math.floor((this.body.bottom - 1) / TILE_SIZE),
      paused: !this.sys.isActive(),
      boss: this.boss.debug(),
      ...(this.water ? { water: { surfaceY: this.water.surfaceY(), ...this.water.at(this.arniRect()) } } : {}),
    };
  }

  debugTeleport(tx: number, ty: number): void {
    this.placeArniAt({ tx, ty });
  }

  // ── World building ────────────────────────────────────────────────

  private createBackground(): void {
    const back = backdropFor(this.theme, this.levelIndex >= 0 ? LEVELS[this.levelIndex].backdrop : undefined);
    // The backdrop is the bottom layer (depth -10): scenery that sits behind the tiles (the airship deck's clouds, masts and balloon) goes between it and them. Nothing else may be created below depth 0 (it would vanish behind the backdrop): use 0 or more.
    this.add.image(0, 0, back.sky).setOrigin(0).setScrollFactor(0).setDisplaySize(VIEW_WIDTH, VIEW_HEIGHT).setDepth(-10);
    this.bgTileY = !!back.tileY;
    this.bg = this.add
      .tileSprite(0, VIEW_HEIGHT, VIEW_WIDTH, back.tileY ? VIEW_HEIGHT : back.farHeight, back.far)
      .setOrigin(0, 1)
      .setScrollFactor(0)
      .setDepth(-10);
  }

  /** Starry Night's cypress: the tree's flame shape stands behind its solid trunk (behind the tiles, over the backdrop and the swirls). */
  private plantCypress(): void {
    if (this.theme !== "starry" || !this.textures.exists(GALLERY_ART.cypressTree)) return;
    const street = this.level.height - 2;
    const trunk = cypressTrunk(this.level);
    if (trunk) this.add.image(((trunk.from + trunk.to + 1) / 2) * TILE_SIZE, street * TILE_SIZE + 4, GALLERY_ART.cypressTree).setOrigin(0.5, 1).setDepth(-4);
  }

  private createCheckpoints(): void {
    for (const s of this.level.spawns) {
      if (s.kind !== "checkpoint") continue;
      const { x, y } = spawnPoint(s.tx, s.ty);
      const img = this.add.image(x, y, themed("checkpoint", this.theme)).setOrigin(0.5, 1);
      this.checkpoints.push({ pos: { tx: s.tx, ty: s.ty }, img, rect: { left: x - 24, right: x + 24, top: y - 112, bottom: y } });
    }
  }

  private createArni(): void {
    const start = spawnPoint(this.level.playerStart.tx, this.level.playerStart.ty);
    const size = this.formBody("stand");
    this.body = this.physics.add.body(start.x - size.width / 2, start.y - size.height, size.width, size.height);
    this.body.setAllowGravity(false); // gravity is applied by stepPlayer
    this.body.setCollideWorldBounds(true); // only the side edges stop him (worldEdges)
    const a = ASSETS["arni-idle"];
    this.view = this.add.image(start.x, start.y, "arni-idle").setOrigin(a.originX, a.originY).setDepth(10);
    this.swordView = this.add.image(start.x, start.y, "sword").setOrigin(0, 0.5).setDepth(11).setVisible(false);
    this.wingsView = isPreview() ? this.add.image(start.x, start.y, WINGS_KEY).setDepth(9).setVisible(false) : null;
    this.fuelGauge = isPreview() ? this.add.graphics().setDepth(12) : null;
    this.clawsView = isPreview() ? this.add.image(start.x, start.y, CLAWS_KEY).setDepth(11).setVisible(false) : null;
    this.finsView = isPreview() ? this.add.image(start.x, start.y, FINS_KEY).setDepth(11).setVisible(false) : null;
    this.jetpackView = isPreview() ? this.add.image(start.x, start.y, JETPACK_KEY).setDepth(9).setVisible(false) : null;
    this.scarfView = isPreview() ? this.add.image(start.x, start.y, PEAKS_EXTRA_ART.icebreath).setDepth(11).setVisible(false) : null;
    // The scene is reused on restart and its old views are destroyed, so the glow pool starts empty each run.
    this.embers = [];
    this.groundRing = null;
    this.lastBottom = this.body.bottom;
  }

  private createParticles(): void {
    if (!this.textures.exists("dust")) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1).fillCircle(8, 8, 8);
      g.generateTexture("dust", 16, 16);
      g.destroy();
    }
    this.dustFx = this.add.particles(0, 0, "dust", {
      lifespan: 350,
      speed: { min: 40, max: 140 },
      angle: { min: 200, max: 340 },
      scale: { start: 0.9, end: 0 },
      alpha: { start: 0.8, end: 0 },
      tint: 0xf3e2c0,
      emitting: false,
    });
    this.dustFx.setDepth(11);
    this.sparkFx = this.add.particles(0, 0, "dust", {
      lifespan: 450,
      speed: { min: 120, max: 320 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.6, end: 0 },
      tint: [0xffd36a, 0xff7a2e, 0xfff8d8, 0x3ef0d0],
      emitting: false,
    });
    this.sparkFx.setDepth(12);
    this.splashFx = !isPreview() ? null : this.add.particles(0, 0, "dust", {
      lifespan: 520,
      speed: { min: 60, max: 240 },
      angle: { min: 230, max: 310 },
      gravityY: 700,
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint: [0xd8f4ff, 0x8fd3ff, 0xffffff],
      emitting: false,
    });
    this.splashFx?.setDepth(13);
  }

  // ── Input ─────────────────────────────────────────────────────────

  private bindKeyboard(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    for (const action of ACTIONS) {
      for (const name of KEYBOARD_BINDINGS[action]) {
        if (!this.keys.has(name)) this.keys.set(name, kb.addKey(name));
      }
    }
    // Fresh presses only: Esc held from the level list mustn't pause on arrival.
    kb.on("keydown-ESC", freshPress(() => this.openPause()));
    kb.on("keydown-P", freshPress(() => this.openPause()));
  }

  /** Keyboard and on-screen touch buttons combined. */
  private readInput(): PlayerInput {
    const keyboard = inputFromPressed((name) => this.keys.get(name)?.isDown ?? false);
    const input = mergeInputs(keyboard, this.touchInput);
    if (this.eatPress && !this.dialogueHold) {
      // The press that closed a talk: nothing acts on it until JUMP and WHIP are let go.
      if (input.jump || input.attack) {
        input.jump = false;
        input.attack = false;
      } else this.eatPress = false;
    }
    return input;
  }

  // ── Arni ──────────────────────────────────────────────────────────

  private canStand(): boolean {
    const baby = this.isBaby();
    const { width, height } = this.formBody("stand");
    const cx = this.body.center.x;
    const bottom = this.body.bottom;
    return !rectHitsSolid(this.level, cx - width / 2, bottom - height, cx + width / 2, bottom - 1, baby);
  }

  private updateArni(input: PlayerInput, dtMs: number): void {
    const b = this.body;
    const prevPose = this.player.pose;
    let ride = this.platforms.glue(b, this.player.rising || this.player.vy < -200);
    if (ride) {
      // Ride exactly on the surface, carried sideways by however far the slab moved. A solid island
      // that would carry him into a ceiling lets him go instead (the stone slabs are unchanged).
      const to = ride.solid ? ridePosition(this.level, { left: b.left, width: b.width, height: b.height }, ride.body.top, ride.movedX) : { x: b.x + ride.movedX, y: ride.body.top - b.height };
      if (to) {
        b.y = to.y;
        b.x = to.x;
      } else ride = null;
    }
    const grounded = !!ride || b.blocked.down || b.touching.down;

    // Head bumped a block while rising (amber cracks open).
    if (b.blocked.up && this.lastSetVy < 0) this.blocks.bonk(this.lastSetVy);

    const wasGrounded = this.player.grounded;
    const { state, events } = stepPlayer(
      this.player,
      input,
      {
        grounded,
        canStand: this.canStand(),
        slippery: grounded && this.enemies.onGoo(this.arniRect()),
        icy: grounded && onSlipperyGround(this.level, this.arniRect()),
        wind: scaleWind(this.wind.pushAt(this.arniRect()), pushScale(this.perks.perk, this.buddyRarity), input.right ? 1 : input.left ? -1 : this.player.facing),
        canPound: canSlam(isPreview(), hasPower(this.powers, "pound"), this.isBaby()),
        baseSlam: isPreview(),
        poundPower: hasPower(this.powers, "pound"),
        straightDownPounds: isTouchMode(this.registry) && touchStyle(this.registry) === "pad",
        airBelow: isPreview() && input.down ? airBelowFeet(this.level, this.arniRect(), SLAM_MIN_AIR_PX) : undefined,
        canJet: canThrust(this.powers),
        canGlide: hasPower(this.powers, "wings"),
        canSwim: hasPower(this.powers, "fins"),
        baby: this.isBaby(),
        water: this.swimWater(),
        swirl: this.swirls.pullAt(this.arniRect()),
        current: this.currents.pushAt(this.arniRect(), this.water ? this.water.surfaceY() : null),
        canClimb: hasPower(this.powers, "claws"),
        wallLeft: climbableWall(this.level, b.left, b.top, b.right, b.bottom, -1, this.isBaby()),
        wallRight: climbableWall(this.level, b.left, b.top, b.right, b.bottom, 1, this.isBaby()),
        vx: b.velocity.x,
        vy: b.velocity.y,
      },
      dtMs,
    );
    this.player = state;
    this.powers = burnJetFuel(this.powers, state.jetting, state.grounded, dtMs);
    const swimUp = padSwimsUp(state, this.touchInput.up);
    if (this.registry.get(HUD_KEYS.padSwimUp) !== swimUp) this.registry.set(HUD_KEYS.padSwimUp, swimUp);

    if (this.blocks.springHit && this.hub && !hubSpringFires({ wasGrounded, jump: input.jump || input.up })) this.blocks.springHit = null;
    if (this.blocks.springHit) {
      this.player = applySpring(this.player, input.jump || input.up, this.isBaby());
      this.blocks.bounceFx(this.blocks.springHit);
      sound(this).play("bounce");
      this.blocks.springHit = null;
      this.squashView(0.7, 1.35, 120);
    } else if (ride && this.player.grounded) {
      // Keep pace with a slab moving up or down.
      this.player = { ...this.player, vy: ride.body.velocity.y + TUNING.groundStick };
    }

    if (this.player.pose !== prevPose) this.resizeBody(this.player.pose);
    b.setVelocity(this.player.vx, this.player.vy);
    this.lastSetVy = this.player.vy;

    if (!this.dying && (b.top > this.level.height * TILE_SIZE + TILE_SIZE || this.boss.strayed(b.top))) this.fellOut();

    this.playEvents(events);
  }

  /** How Arni sits in the water now, for the swim physics (none on a dry level). */
  private swimWater(): PlayerEnv["water"] {
    const water = this.water;
    if (!water) return undefined;
    const c = water.at(this.arniRect());
    return c.inWater ? { submerged: c.submerged, surfaceVy: water.surfaceVelocity() } : undefined;
  }

  /** Change hitbox for a pose, keeping the feet where they are. */
  private resizeBody(pose: Pose): void {
    const b = this.body;
    const baby = this.isBaby();
    const { width, height } = this.formBody(pose);
    const bottom = b.bottom;
    // A wider pose (crouch) slides clear of walls instead of sinking into them.
    const cx = fitBodyX(this.level, b.center.x, bottom, width, height, baby) ?? b.center.x;
    b.setSize(width, height, false);
    b.reset(cx - width / 2, bottom - height);
  }

  private placeArniAt(pos: TilePos): void {
    const { x, y } = spawnPoint(pos.tx, pos.ty);
    this.player = initialPlayer();
    this.megaForm = false; // back at the spot he's small again; he grows once there's room
    this.resizeBody("stand");
    this.body.reset(x - this.body.width / 2, y - this.body.height);
    this.lastBottom = this.body.bottom;
  }

  // ── Damage & respawn ──────────────────────────────────────────────

  private touchHazard(tile: Phaser.Physics.Arcade.StaticBody, kind: string): void {
    if (kind === "lava") {
      // Lava works like a pit (one heart, back to the checkpoint) — never a
      // floor you can get stuck standing in while hearts drain away.
      if (this.dying) return;
      this.sparks(this.body.center.x, tile.top, 20);
      this.cameras.main.shake(150, 0.008);
      this.fellOut();
      return;
    }
    const fromAbove = this.body.bottom <= tile.top + 8;
    this.hurtArni(fromAbove ? 0 : (Math.sign(tile.center.x - this.body.center.x) as -1 | 1), 1, true);
  }

  /** `hazard`: a spike or other hazard tile, which pops even a sure-footed goat kid's buddy off it. */
  hurtArni(fromDir: -1 | 0 | 1, knock = 1, hazard = false): boolean {
    if (this.dying) return false;
    // Mega Arni: nothing hurts him (a pit or lava still sends him back: fellOut).
    if (this.isMega()) return false;
    // Baby Arni: a hit pops him back to normal Arni instead of costing a heart (the Woolly buddy's block isn't spent).
    if (this.isBaby()) {
      this.popBack(fromDir, knock * hitKnock(this.perks.perk, this.buddyRarity, hazard));
      return false;
    }
    // Woolly buddy: the first hit of the level is blocked.
    const guard = guardHit(this.perks, this.health);
    if (guard.blocked) {
      this.perks = guard.state;
      this.health = guard.health;
      this.buddy?.cheer();
      this.banner("Blocked!", { x: this.body.center.x, y: this.body.top });
      this.hurtFlashUntil = this.time.now + 140;
      return false;
    }
    // Parasaur buddy: the hit that takes the last heart gets him back up on the spot instead.
    const { state, health, result, saved } = encoreHit(this.perks, damage(this.health));
    if (result === "ignored") return false;
    this.perks = state;
    if (saved) {
      this.buddy?.cheer();
      this.banner("Encore!", { x: this.body.center.x, y: this.body.top });
    }
    this.takeHitPowers(result === "dead"); // preview: fire, pound and sword last until a hit (Tough powers: some hits)
    this.health = health;
    this.registry.set(HUD_KEYS.hearts, health.hearts);
    if (result === "dead") {
      this.die();
      return true;
    }
    // A sure-footed goat kid buddy: the hit costs its heart but doesn't fling or stun Arni.
    const flung = knockedBack(this.player, fromDir, knock, this.perks.perk, this.buddyRarity, hazard);
    if (flung !== this.player) {
      this.player = flung;
      if (this.player.pose !== "stand" && this.canStand()) this.player.pose = "stand";
      this.resizeBody(this.player.pose);
      this.body.setVelocity(this.player.vx, this.player.vy);
    }
    this.cameras.main.shake(120, 0.006);
    sound(this).play("hurt");
    this.hurtFlashUntil = this.time.now + 140;
    return true;
  }

  /**
   * Baby Arni got hit: back to normal Arni, no heart lost, a short blink and a pop. If he's somewhere the
   * standing body doesn't fit (a one-tile tunnel) he crouches there; in a mouse hole he's set down beside it.
   * If there's no such spot, or he's in a room only mouse holes lead to (normal Arni couldn't walk out), the hit
   * just glances off (he stays a baby and blinks), so he can never be stranded or stuck in a wall.
   */
  private popBack(fromDir: -1 | 0 | 1, knock: number): void {
    const b = this.body;
    const spot = pushOutOfTight(this.level, b.center.x, b.bottom);
    const hit = popBaby(this.powers, this.health);
    if (!hit.popped) return; // still blinking from the last hit
    if (!spot) {
      this.health = { ...this.health, invulnMs: BABY.popInvulnMs };
      this.hurtFlashUntil = this.time.now + 140;
      return;
    }
    this.powers = hit.powers;
    this.health = hit.health;
    this.changeForm(spot.cx, spot.pose);
    if (knock > 0) {
      this.player = applyHurt(this.player, fromDir, Math.min(knock, 1) * 0.7);
      this.body.setVelocity(this.player.vx, this.player.vy);
    }
    sound(this).play("popBack");
    this.hurtFlashUntil = this.time.now + 140;
    this.cameras.main.shake(90, 0.004);
    this.popFx(spot.cx, b.center.y);
  }

  /** A change of form either way (Baby or Mega Arni picked up, a hit, or Mega wearing off): the right body for the form, on the same ground. */
  private changeForm(cx?: number, popPose?: Pose): void {
    const b = this.body;
    const pose: Pose = this.isBaby() || this.isMega() ? this.player.pose : (popPose ?? "stand");
    const { width, height } = this.formBody(pose);
    const bottom = b.bottom;
    b.setSize(width, height, false);
    b.reset((cx ?? b.center.x) - width / 2, bottom - height);
    this.player = { ...this.player, pose };
    this.lastBottom = bottom;
  }

  /** The pop of turning back: a ring and a burst of sparkles. */
  private popFx(x: number, y: number): void {
    this.sparks(x, y, 22);
    const ring = this.add.circle(x, y, 18, 0xffffff, 0.0).setStrokeStyle(4, 0xffd9ec, 1).setDepth(14);
    this.tweens.add({ targets: ring, scale: 3.2, alpha: 0, duration: 320, ease: "Quad.out", onComplete: () => ring.destroy() });
    this.squashView(1.35, 0.75, 110);
  }

  /**
   * Mega Arni's body follows his power: he grows when he has it and there's room (a low space makes him wait
   * small), and shrinks back when it wears off or when the space gets too tight for him (megaArni.megaStep).
   */
  private syncMegaForm(): void {
    const power = hasPower(this.powers, "mega");
    if (!power && !this.megaForm) return;
    const b = this.body;
    const step = megaStep(this.level, b.center.x, b.bottom, power, this.megaForm, this.player.pose);
    if (step.action === "grow") {
      this.megaForm = true;
      this.changeForm(step.cx);
      sound(this).play("megaGrow");
      this.sparks(step.cx, b.center.y, 30);
      this.cameras.main.flash(160, 255, 240, 170);
      this.cameras.main.shake(200, 0.006);
      this.squashView(1.25, 0.8, 110);
    } else if (step.action === "shrink") {
      const spot = megaShrinkTo(this.level, b.center.x, b.bottom, this.player.pose);
      this.megaForm = false;
      this.powers = { ...this.powers, timers: { ...this.powers.timers, mega: 0 } }; // too tight: the power ends early
      this.changeForm(spot.cx, spot.pose);
      sound(this).play("megaShrink");
      this.popFx(spot.cx, b.center.y);
    }
  }

  hasJetPack(): boolean {
    return hasPower(this.powers, "jetpack");
  }

  /** How much of a Screamer's shove (and the wind's push) reaches Arni: less with a sure-footed goat kid buddy (none with a super-rare), else 1. */
  pushScale(): number {
    return pushScale(this.perks.perk, this.buddyRarity);
  }

  /** A Screamer's shockwave ring: shoved toward `dir`, no damage. */
  shoveArni(dir: -1 | 1, power = 1): void {
    if (this.dying) return;
    const braced = this.player.grounded && this.player.pose === "crouch";
    if (power <= 0) {
      this.dust(this.body.center.x, this.body.bottom, 6); // a super-rare goat kid buddy: the scream washes over him
      return;
    }
    this.player = applyShove(this.player, dir, power);
    this.resizeBody(this.player.pose);
    this.body.setVelocity(this.player.vx, this.player.vy);
    if (!braced) this.squashView(1.2, 0.85);
    else this.dust(this.body.center.x, this.body.bottom, 6); // braced against the ring: a puff at his feet, so it reads as working
  }

  moveArni(cx: number, bottom: number): void {
    const b = this.body;
    b.reset(cx - b.width / 2, bottom - b.height);
    this.player = { ...this.player, vy: 0 };
    this.lastBottom = bottom;
  }

  /** Remember solid, safe ground under Arni (for the pterodactyl's catch). */
  private trackSafeGround(): void {
    if ((this.perks.catchLeft <= 0 && !this.treats.feather) || !this.player.grounded) return;
    const tx = Math.floor(this.body.center.x / TILE_SIZE);
    const ty = Math.floor((this.body.bottom - 1) / TILE_SIZE);
    if (isSafeGround(this.level, tx, ty)) this.lastSafe = { tx, ty };
  }

  /**
   * Falling out of the world (or into lava) costs a heart and returns Arni
   * to the checkpoint.
   */
  private fellOut(): void {
    // Pterodactyl buddy: catches the first fall (a pit or lava, on purpose:
    // the same rescue) and sets Arni back on safe ground.
    // The magic feather (a one-run treat) catches the fall once the buddy's catch is used up.
    const c = catchWithTreat(this.perks, this.treats.feather, catchSpot(this.lastSafe, { chaseFront: this.chase ? this.chase.front : null, closedGateRightX: this.boss.closedGateRightX }));
    if (c.spot) {
      this.perks = c.state;
      this.treats = { ...this.treats, feather: c.feather };
      this.placeArniAt(c.spot);
      this.health = { ...this.health, invulnMs: TUNING.invulnMs };
      sound(this).play("respawn");
      this.buddy?.cheer();
      this.banner(c.by === "feather" ? "Feather!" : "Caught!", { x: this.body.center.x, y: this.body.top });
      return;
    }
    const { health, result } = damage({ ...this.health, invulnMs: 0 });
    this.takeHitPowers(result === "dead"); // a pit or the avalanche counts as a hit (it uses a Tough charge too)
    this.health = health;
    this.registry.set(HUD_KEYS.hearts, health.hearts);
    if (result === "dead") this.die();
    else this.respawn(false);
  }

  /**
   * A heart was lost (or a pit or the avalanche took one): fire, pound and sword go unless a Tough charge takes
   * the hit; Sticky Powers keeps them through the hit that ends the game.
   */
  private takeHitPowers(fatal: boolean): void {
    const before = this.powers;
    this.powers = takeHit(before, { sticky: this.upgrades.sticky, fatal });
    if (this.powers.toughLeft < before.toughLeft) {
      this.buddy?.cheer();
      this.banner("Tough!", { x: this.body.center.x, y: this.body.top });
    }
  }

  /** The avalanche got him: a heart, and back to the checkpoint (no pterodactyl rescue: it would land him in the snow). */
  private caughtByChase(): void {
    this.cameras.main.shake(220, 0.01);
    const { health, result } = damage({ ...this.health, invulnMs: 0 });
    this.takeHitPowers(result === "dead"); // a pit or the avalanche counts as a hit (it uses a Tough charge too)
    this.health = health;
    this.registry.set(HUD_KEYS.hearts, health.hearts);
    if (result === "dead") this.die();
    else this.respawn(false);
  }

  private die(): void {
    sound(this).play("death");
    this.dying = true;
    this.gameOver = true;
    // Running out of hearts loses the timed power-ups (falling in a pit doesn't).
    // Arni 2's movement powers last the whole level: levels need them to get through.
    this.powers = loseTimedPowers(this.powers, this.upgrades.sticky);
    this.body.setVelocity(0, -500);
    this.player = { ...this.player, vy: -500, vx: 0 };
    this.tweens.add({ targets: this.view, angle: 720, alpha: 0, scale: 0.4, duration: RESPAWN_DELAY_MS * 0.8 });
    this.respawnTimer = this.time.delayedCall(RESPAWN_DELAY_MS, () => this.respawn(true));
  }

  private respawn(refill: boolean): void {
    this.respawnTimer = null;
    this.lastSafe = null;
    if (this.gameOver) {
      this.gameOver = false;
      // A staged finale starts the stage he lost in over (the boss is back at that stage's health).
      this.boss.restartStage();
      // Sticky Powers keeps the held power, and then the Power Pack gives nothing (it only fills an empty slot).
      const had = holdsUntilHit(this.powers);
      this.powers = grantPackPower(this.powers, this.upgrades, powerDuration(this.perks.perk, this.buddyRarity), isPreview());
      if (!had) this.powers = refillTough(this.powers, toughHits(this.perks.perk, this.buddyRarity));
    }
    sound(this).play("respawn");
    this.boss.crewOverboard();
    this.boss.respawned();
    this.placeArniAt(respawnTile(this.level, this.progress));
    // Calm respawn (preview): nearby living foes go back to their placed spot, asleep; the chase front and boss are left alone.
    const fight = this.boss.active ? this.boss.arena : null;
    this.enemies.resetNear(
      { x: this.body.center.x, y: this.body.bottom },
      this.arniRect(),
      fight ? { left: fight.leftTx * TILE_SIZE, right: (fight.rightTx + 1) * TILE_SIZE } : null,
      isPreview(),
    );
    this.chase?.restart(this.body.center.x, this.body.bottom);
    this.cutie?.respawned({ x: this.body.center.x, y: this.body.bottom, facing: this.player.facing });
    this.health = refill ? respawnHealth(this.health) : { ...this.health, invulnMs: TUNING.invulnMs };
    this.registry.set(HUD_KEYS.hearts, this.health.hearts);
    this.dying = false;
    this.tweens.killTweensOf(this.view);
    this.view.setAlpha(1).setScale(1).setAngle(0);
    this.tweens.add({ targets: this.view, scale: { from: 0.3, to: 1 }, duration: 300, ease: "Back.out" });
    this.cameras.main.flash(200, 255, 240, 200);
  }

  private checkCheckpoints(): void {
    const arni = this.arniRect();
    for (const c of this.checkpoints) {
      if (!overlaps(arni, c.rect)) continue;
      const { progress, activated } = activateCheckpoint(this.progress, c.pos);
      if (!activated) continue;
      this.progress = progress;
      for (const other of this.checkpoints) other.img.setTexture(themed("checkpoint", this.theme));
      c.img.setTexture(themed("checkpoint-on", this.theme));
      sound(this).play("checkpoint");
      const perk = checkpointPerks(this.lit, c.pos, this.perks, this.health);
      const firstLight = perk.lit.length > this.lit.length;
      this.lit = perk.lit;
      if (firstLight) {
        // Super-rare Tough powers: the hit charge comes back.
        const back = toughAtCheckpoint(this.powers, this.perks.perk, this.buddyRarity);
        if (back !== this.powers) {
          this.powers = back;
          this.buddy?.cheer();
        }
      }
      this.perks = perk.state;
      if (perk.health !== this.health) {
        this.health = perk.health;
        this.registry.set(HUD_KEYS.hearts, this.health.hearts);
      }
      if (perk.cheer) this.buddy?.cheer();
      this.sparks(centerX(c.rect), c.rect.top + 20, 24);
      this.tweens.add({ targets: c.img, scaleY: { from: 1.25, to: 1 }, duration: 350, ease: "Back.out" });
    }
  }

  // ── Feedback ──────────────────────────────────────────────────────

  private squashView(sx: number, sy: number, ms = 90): void {
    this.tweens.killTweensOf(this.view);
    this.view.setScale(sx, sy);
    this.tweens.add({ targets: this.view, scaleX: 1, scaleY: 1, duration: ms * 2, ease: "Back.out" });
  }

  private playEvents(events: PlayerEvent[]): void {
    const puff = (n: number) => this.dust(this.body.center.x, this.body.bottom, n);
    for (const e of events) {
      switch (e) {
        case "jump":
          sound(this).play("jump");
          this.squashView(0.82, 1.2);
          puff(4);
          break;
        case "chargedJump":
          sound(this).play("chargedJump");
          this.squashView(0.7, 1.35, 120);
          puff(10);
          this.cameras.main.shake(80, 0.003);
          break;
        case "land":
          sound(this).play("land");
          this.squashView(1.25, 0.78);
          puff(5);
          break;
        case "slideStart":
          sound(this).play("slide");
          puff(6);
          break;
        case "chargeReady":
          sound(this).play("chargeReady");
          this.squashView(1.12, 0.9, 60);
          break;
        case "whip":
          sound(this).play(hasPower(this.powers, "sword") ? "sword" : "whip");
          this.enemies.newSwing();
          this.boss.newSwing();
          this.mechanisms.newSwing();
          this.whipSwoosh();
          break;
        case "poundStart":
          this.squashView(0.8, 1.2, 80);
          break;
        case "poundLand":
          sound(this).play("pound");
          this.poundImpact();
          break;
        case "splashIn":
        case "splashOut":
          // The death pop can leave the water: don't let a splash cancel the death spin.
          if (this.dying) break;
          sound(this).play("splash");
          this.splash(this.body.center.x, this.water ? this.water.surfaceY() : this.body.bottom, 10);
          this.squashView(1.1, 0.9, 70);
          break;
        case "stroke":
          sound(this).play("stroke");
          this.splash(this.body.center.x - this.player.facing * 20, this.body.center.y, 2);
          break;
        case "finKick":
          sound(this).play("fins");
          this.splash(this.body.center.x - this.player.facing * 30, this.body.bottom - 10, 3);
          break;
        case "surfaceHop":
          sound(this).play("jump");
          this.splash(this.body.center.x, this.water ? this.water.surfaceY() : this.body.bottom, 8);
          this.squashView(0.88, 1.15, 90);
          break;
        case "glideStart":
          sound(this).play("glide");
          break;
        case "cling":
          sound(this).play("cling");
          this.squashView(0.9, 1.1, 60);
          this.dust(this.body.center.x + this.player.facing * 24, this.body.center.y, 4);
          break;
        case "wallKick":
          sound(this).play("wallKick");
          this.squashView(0.82, 1.2);
          this.dust(this.body.center.x - this.player.facing * 24, this.body.center.y, 6);
          break;
        case "ledgePop":
          sound(this).play("jump");
          break;
        case "clawsTired":
          // Claws give out: a scrape of snow off the wall as he starts to slide.
          sound(this).play("cling");
          this.squashView(1.08, 0.92, 90);
          this.dust(this.body.center.x + this.player.facing * 24, this.body.top + 10, 8);
          break;
        case "jetStart":
          sound(this).play("jet");
          this.dust(this.body.center.x, this.body.bottom, 4);
          break;
        default:
          break;
      }
    }
  }

  /** Ground pound landing: smash blocks underfoot, shockwave nearby minions. */
  private poundImpact(): void {
    const b = this.body;
    const preview = isPreview();
    this.blocks.smashBelow(this.arniRect(), slamTouchesIceAndSwitches(preview));
    // Preview: the slam is free, but only the pound power-up adds the shockwave.
    if (slamShockwave(preview, hasPower(this.powers, "pound"))) {
      this.enemies.poundShock(b.center.x, b.bottom, TUNING.poundRadius);
      this.boss.poundShock(b.center.x, b.bottom, TUNING.poundRadius);
    }
    this.cameras.main.shake(160, 0.01);
    this.squashView(1.45, 0.6, 140);
    this.dust(b.center.x - 30, b.bottom, 8);
    this.dust(b.center.x + 30, b.bottom, 8);
    const ring = this.add.ellipse(b.center.x, b.bottom - 4, 40, 14).setStrokeStyle(6, 0xffd36a, 1).setDepth(9);
    ring.isFilled = false;
    this.tweens.add({
      targets: ring,
      scaleX: (TUNING.poundRadius * 2) / 40,
      scaleY: 2,
      alpha: 0,
      duration: 350,
      ease: "Quad.out",
      onComplete: () => ring.destroy(),
    });
  }

  private whipSwoosh(): void {
    const sword = hasPower(this.powers, "sword");
    const r = whipHitbox(this.arniRect(), sword ? POWER.swordReachMult : 1);
    const ring = this.add
      .ellipse(centerX(r), (r.top + r.bottom) / 2, r.right - r.left, (r.bottom - r.top) * 0.9)
      .setStrokeStyle(9, sword ? 0xc9f1ff : 0xffd36a, 1)
      .setDepth(9);
    ring.isFilled = false;
    this.tweens.add({
      targets: ring,
      scaleX: 1.15,
      scaleY: 1.1,
      alpha: 0,
      duration: TUNING.whipMs + 80,
      onComplete: () => ring.destroy(),
    });
  }

  /** Runs after physics so every view sits exactly on its body. */
  private syncViews(): void {
    this.platforms.syncViews();
    this.sunflowers.syncViews();
    this.enemies.syncViews();
    this.boss.syncView();

    const p = this.player;
    const v = this.view;
    v.setPosition(this.body.center.x, this.body.bottom);
    this.swordView.setVisible(false);
    this.syncWings();
    this.syncJetPack();
    this.syncGlow();
    this.syncFins();
    // Swimming tucks Arni in (the crouch art), nose tilted the way he's heading.
    const pose = p.pose === "stand" && !p.pounding && !p.swimming ? "stand" : "crouch";
    if (this.dying) {
      this.syncScarf(pose);
      this.outfit?.sync(v, pose, p.facing, false, true, this.isBaby(), this.isMega() ? 2 : 1);
      return;
    }
    v.setFlipX(p.facing < 0);
    const baby = this.isBaby();
    const mega = this.isMega();
    v.setTexture(mega ? (pose === "stand" ? MEGA_ART.idle : MEGA_ART.crouch) : baby ? (pose === "stand" ? BABY_ART.idle : BABY_ART.crouch) : this.outfit ? this.outfit.texture(pose) : pose === "stand" ? "arni-idle" : "arni-crouch");

    if (p.pounding) {
      // Curled up and spinning on the way down.
      v.setAngle((this.time.now * 1.4 * p.facing) % 360);
    } else if (isWhipping(p)) {
      const angle = (1 - p.attackMs / TUNING.whipMs) * 360 * p.facing;
      v.setAngle(angle);
      if (hasPower(this.powers, "sword")) {
        // The tail swings the sword around with the spin.
        const rad = Phaser.Math.DegToRad(angle + (p.facing > 0 ? 180 : 0));
        this.swordView
          .setVisible(true)
          .setPosition(this.body.center.x, this.body.center.y)
          .setScale(this.gearScale())
          .setRotation(rad);
      }
    } else if (p.swimming) {
      const kick = hasPower(this.powers, "fins") && (Math.abs(p.vx) > 60 || Math.abs(p.vy) > 60) ? Math.sin(this.time.now / 80) * 3 : Math.sin(this.time.now / 260) * 2;
      v.setAngle(p.facing * Phaser.Math.Clamp(p.vy / 12, -28, 28) + kick);
    } else {
      // Clinging: lean into the wall, with a little bob while climbing.
      const lean = p.clinging !== 0 ? p.clinging * 8 + (p.vy !== 0 ? Math.sin(this.time.now / 60) * 2 : 0) : p.pose === "slide" ? 10 * p.facing : (p.vx / TUNING.runSpeed) * 4;
      v.setAngle(lean);
    }

    const now = this.time.now;
    // Mega Arni flickers in his last two seconds, so it's no surprise when he shrinks.
    const megaWarning = mega && this.powers.timers.mega < 2000 && Math.floor(now / 120) % 2 === 0;
    v.setAlpha(isInvulnerable(this.health) && Math.floor(now / 80) % 2 === 0 ? 0.35 : megaWarning ? 0.6 : 1);
    if (now < this.hurtFlashUntil) {
      v.setTint(HURT_TINT).setTintMode(Phaser.TintModes.FILL);
    } else if (p.chargeMs >= TUNING.chargeMinMs && Math.floor(now / 90) % 2 === 0) {
      v.setTint(CHARGE_TINT).setTintMode(Phaser.TintModes.MULTIPLY);
    } else {
      v.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }
    this.syncScarf(pose);
    this.outfit?.sync(v, pose, p.facing, Math.abs(p.vx) > 60 || !this.body.blocked.down, false, baby, mega ? 2 : 1);
  }

  /** Swim fins on his feet (kicking while he swims), and a bubble now and then while he's under. */
  private syncFins(): void {
    const p = this.player;
    const now = this.time.now;
    const fins = this.finsView;
    const on = hasPower(this.powers, "fins") && !this.dying;
    if (fins) {
      fins.setVisible(on);
      if (on) {
        const kick = p.swimming ? Math.sin(now / 80) * 0.2 : 0;
        const g = this.gearScale();
        fins.setPosition(this.body.center.x + p.facing * 6 * g, this.body.bottom - 6 * g).setFlipX(p.facing < 0).setRotation(kick * p.facing).setScale(g);
      }
    }
    if (p.swimming && now >= this.bubbleAt && !this.dying) {
      this.bubbleAt = now + 500;
      this.splash(this.body.center.x + p.facing * 14, this.body.top + 14, 1);
    }
  }

  /** A tick each second of a timed power's last 3 s, and a fizzle when it ends (preview). */
  private powerCues(dt: number): void {
    const cue = powerCue(this.prevPowerTimers, this.powers.timers, dt);
    if (cue && !this.dying) sound(this).play(cue === "tick" ? "powerTick" : "powerFizzle");
    for (const k of TIMED_POWERS) this.prevPowerTimers[k] = this.powers.timers[k];
  }

  /** A few embers drifting up from Arni while fire is on, and a faint dust ring under his feet while pound is on (preview; a fixed pool, nothing made per frame). */
  private syncGlow(): void {
    if (!isPreview()) return;
    if (this.embers.length === 0) {
      for (let i = 0; i < EMBER_COUNT; i++) this.embers.push(this.add.circle(0, 0, 3, 0xffa030, 1).setDepth(12).setVisible(false));
      this.groundRing = this.add.ellipse(0, 0, 64, 14, 0xe8d8b0, 0).setDepth(9).setVisible(false);
    }
    const fire = hasPower(this.powers, "fire") && !this.dying;
    const pound = hasPower(this.powers, "pound") && !this.dying;
    const now = this.time.now;
    const x = this.body.center.x;
    const y = this.body.bottom;
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      if (e.visible !== fire) e.setVisible(fire);
      if (!fire) continue;
      emberAt(this.emberOut, i, this.embers.length, now);
      e.setPosition(x + this.emberOut.x, y + this.emberOut.y).setAlpha(this.emberOut.alpha);
    }
    const ring = this.groundRing;
    if (!ring) return;
    if (ring.visible !== pound) ring.setVisible(pound);
    if (!pound) return;
    groundRingAt(this.ringOut, now);
    ring.setPosition(x, y - 2).setScale(this.ringOut.scale, 1).setAlpha(this.ringOut.alpha);
  }

  /** Ice breath: a frosty scarf round Arni's neck, its tail flapping behind him. */
  /** Call once Arni's sprite has its pose art and angle for the frame: the scarf follows his neck through crouches, spins and leans. */
  private syncScarf(pose: "stand" | "crouch"): void {
    const scarf = this.scarfView;
    if (!scarf) return;
    const on = hasPower(this.powers, "iceBreath") && !this.dying;
    scarf.setVisible(on);
    if (!on) return;
    const p = this.player;
    const v = this.view;
    const g = this.gearScale();
    // Anchors are in his sprite's own pixels: Baby Arni has his own, Mega Arni is Arni drawn bigger.
    const size = this.isMega() ? g : 1;
    const flap = Math.abs(p.vx) > 60 ? Math.sin(this.time.now / 70) * 2 : 0;
    const a = neckAnchor(pose, p.facing, v.angle, this.isBaby(), flap);
    scarf
      .setPosition(v.x + a.x * size, v.y + a.y * size)
      .setFlipX(a.flip)
      .setAngle(a.angle)
      .setScale(g)
      .setAlpha(v.alpha);
  }

  /** Jet pack: flames under Arni while he flies, and the fuel gauge over his head until it's full again. */
  private syncJetPack(): void {
    const g = this.fuelGauge;
    if (!g) return;
    g.clear();
    const p = this.player;
    const now = this.time.now;
    const pack = this.jetpackView;
    const wearing = hasPower(this.powers, "jetpack") && !this.dying;
    if (pack) {
      pack.setVisible(wearing);
      if (wearing) {
        const shake = p.jetting ? Math.sin(now / 25) * 1.5 : 0;
        const g = this.gearScale();
        pack.setPosition(this.body.center.x - p.facing * 20 * g + shake, this.body.top + 42 * g).setFlipX(p.facing < 0).setScale(g);
      }
    }
    if (p.jetting && now >= this.jetFlameAt) {
      this.jetFlameAt = now + 45;
      this.sparks(this.body.center.x - p.facing * 10, this.body.bottom, 1);
    }
    const on = hasPower(this.powers, "jetpack") && !this.dying;
    const fuel = this.powers.jetFuelMs / POWER.jetFuelMs;
    if (!on || fuel >= 1) return;
    const w = 56;
    const x = this.body.center.x - w / 2;
    const y = this.body.top - 22;
    g.fillStyle(0x271f40, 0.7).fillRoundedRect(x - 3, y - 3, w + 6, 14, 6);
    g.fillStyle(fuel > 0.25 ? 0x5fd0ff : 0xff6a4a, 1).fillRoundedRect(x, y, Math.max(2, w * fuel), 8, 4);
  }

  /** Wings fold on Arni's back, and spread and flap while he glides; claws scratch up dust as he climbs. */
  private syncWings(): void {
    const p = this.player;
    const now = this.time.now;
    if (p.clinging !== 0 && p.vy !== 0 && now >= this.clawDustAt) {
      this.clawDustAt = now + 110;
      this.dust(this.body.center.x + p.clinging * 24, this.body.center.y, 1);
    }
    const claws = this.clawsView;
    if (claws) {
      const gripping = p.clinging !== 0 && !this.dying;
      claws.setVisible(gripping);
      if (gripping) {
        const bob = p.vy !== 0 ? Math.sin(now / 60) * 3 : 0;
        // At belly height, digging into the wall (his head pokes out over the wall above them).
        const g = this.gearScale();
        claws.setPosition(this.body.center.x + p.clinging * 34 * g, this.body.top + 54 * g + bob).setFlipX(p.clinging < 0).setScale(g);
      }
    }
    const w = this.wingsView;
    if (!w) return;
    const on = hasPower(this.powers, "wings") && !this.dying;
    w.setVisible(on);
    if (!on) return;
    const g = this.gearScale();
    w.setPosition(this.body.center.x - p.facing * 8 * g, this.body.top + 30 * g).setFlipX(p.facing < 0);
    if (p.gliding) w.setScale(1.05 * g, (0.8 + 0.25 * Math.sin(now / 55)) * g);
    else w.setScale(0.55 * g, 0.5 * g);
  }

  private updateCamera(): void {
    const p = this.player;
    const target = Math.abs(p.vx) > 40 ? p.facing * LOOKAHEAD_X : this.lookahead;
    this.lookahead += (target - this.lookahead) * 0.04;
    // Tall levels also look up while climbing and down while falling fast (camera.ts).
    // A boss arena, a stage pan or a chase frames the camera itself: the tall levels' rest framing is for free roaming.
    const held = this.chase !== null || this.boss.active || this.stageHold;
    this.lookY += (followOffsetY(p, this.tall, held) - this.lookY) * 0.04;
    this.cameras.main.setFollowOffset(-this.lookahead, this.lookY);
    // A chase: the camera never looks back into the snow.
    if (this.chase) {
      const left = this.chase.cameraLeft;
      this.cameras.main.setBounds(left, 0, this.level.width * TILE_SIZE - left, this.level.height * TILE_SIZE);
    }
  }
}
