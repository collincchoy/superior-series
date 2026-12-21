/**
 * Bosses, as data the shared arena runtime (scenes/systems/Boss.ts) can drive.
 *
 * A BossDef is a pure state machine plus a few questions the runtime asks:
 * is it open to a hit right now, can touching it hurt Arni, which texture
 * does it wear. It reports what it wants to *do* as generic actions (lob a
 * projectile, summon minions) and named events the boss's "voice" turns into
 * lines and sounds. Rex is the first; each world's boss adds one more.
 */
import { bossConfig, bossHit, initialBoss, stepBoss, throneCleared, type BossState } from "./boss.js";
import type { MinionKind } from "./enemyAi.js";
import { BANANA_SPLIT } from "./bananaSplit.js";
import { BOSS_INFO } from "./bossInfo.js";
import type { TuningInput } from "./bossTuning.js";
import { GOAT_KING } from "./goatKing.js";
import { PLANTAIN_BOSS } from "./plantain.js";
import { SKY_REX_BOSS } from "./skyRex.js";

export type BossId = "rex" | "bananaSplit" | "goatKing" | "plantain" | "skyRex";

/** The game's last boss: beating him in his level is what plays the ending. */
export const FINAL_BOSS: BossId = "skyRex";

export interface BossSense {
  /** Arni's position relative to the boss's feet (centre x, bottom). */
  arniDx: number;
  arniDy: number;
  /** A wall right in front (ends a charge). */
  wallAhead: boolean;
  grounded: boolean;
  /** Something that stops a charge like a wall right in front (a stiff or fainted fainting goat). */
  obstacleAhead?: boolean;
  /** Minions in the arena still standing, by kind (a kind with none may be left out). */
  minions?: Partial<Record<MinionKind, number>>;
  /** Where the boss started (its throne), relative to its middle. */
  homeDx?: number;
  /** How far above the boss's floor a ledge stands `dx` px from its middle, in px (0: no ledge there). */
  ledgeAt?: (dx: number) => number;
  /** How high the boss's feet are over the arena's floor (px). */
  altitude?: number;
  /** How far a part can go either way from the boss's middle before it meets the arena's walls (px; a kicked half shatters there). */
  partBounds?: { left: number; right: number };
}

/** Where a boss's summoned minions appear (bossSummons.ts summonSpots). */
export type SummonSpot = "spread" | "throne" | "scaffolds" | "row" | "right" | "middle";

/** What landed the blow. */
export type HitHow = "stomp" | "whip" | "fire" | "pound" | "reflect";

/** The boss's hitbox is its body less this much on each side and at the top (a fair, slimmer box than the art). */
export const BOSS_HIT_INSET = { side: 10, top: 12 } as const;

export type BossAction =
  /** Throw a projectile in an arc at a point relative to the boss. */
  | { kind: "lob"; dx: number; dy: number }
  /** Call in minions: where they appear, dropped in from `dropTiles` above where they land. */
  | { kind: "summon"; enemy: MinionKind; count: number; at: SummonSpot; dropTiles: number; fainted?: boolean }
  /** A huge scream: shockwave rings that shove (`power` × a Screamer's) out to `reachTiles`; with `startleAll`, every fainting goat in the arena. */
  | { kind: "scream"; power: number; reachTiles: number; startleAll: boolean }
  /** Charging: standing fainting goats in the way are knocked aside. */
  | { kind: "barge" }
  /**
   * Fire a cannonball at a point relative to the boss's feet (Captain Plantain). `shot`: a roller
   * set rolling along the deck toward `dx`'s side, or a skipper aimed at the water's surface `dx` away
   * (both ignore `dy`), or a high lob that lands on the floor `dx` away after `ms`; without it, a straight shot.
   */
  | { kind: "cannon"; dx: number; dy: number; speed: number; shot?: "roll" | "skip" | "lob"; ms?: number }
  /** Swing on a rope `dx` px sideways, taking `ms`, the arc lifting him `arc` px at its middle, to a deck `rise` px higher (or lower). */
  | { kind: "ropeSwing"; dx: number; ms: number; arc: number; rise: number }
  /** Put back the arena's broken and cracked crates (Captain Plantain's flood floats them up again). */
  | { kind: "restock" }
  /** The flood: the surface starts pulsing (`warn`), or the water moves on to its next step (`advance`). */
  | { kind: "flood"; step: "warn" | "advance" }
  /** Move to a perch `dx` px sideways and `rise` px up from where he stands now (the crow's nest). */
  | { kind: "perch"; dx: number; rise: number }
  /** Drop a bomb from where he flies: it bursts on the floor below `fuseMs` later, into `n` shards (Sky Rex's bomb run). */
  | { kind: "bomb"; fuseMs: number; n: number; speed: number; lifeMs: number }
  /** Drop a slow, sinking banana into the water (Captain Plantain, phase 3). */
  | { kind: "depthBanana" }
  /** His crew swings in on ropes: `count` banana pirates land on the deck (Captain Plantain, phase 2). */
  | { kind: "swingIn"; count: number }
  /** The flood washes every pirate on deck overboard (Captain Plantain, into phase 3). */
  | { kind: "washCrew" };

/** A piece of a boss that fights on its own (Banana Split's halves), placed relative to the boss's feet. */
export interface BossPart {
  dx: number;
  /** Up is negative (a hop). */
  dy: number;
  width: number;
  height: number;
  texture: string;
  /** Knocked out: drawn faded, can't hurt or be hit. */
  down: boolean;
  vulnerable: boolean;
  harmless: boolean;
  /** Frozen solid by ice breath (a step Arni can stand on; a hit takes it down). */
  frozen?: boolean;
  /** While frozen: how long until it thaws (ms). */
  frozenLeftMs?: number;
  /** Kicked: a frozen part sliding across the floor (can't be stood on or hit). */
  sliding?: boolean;
}

export interface BossStep<S> {
  state: S;
  vx: number;
  /** Upward launch velocity this frame (negative), or 0. */
  jump: number;
  /** Flying: he moves at exactly `vx` and this (px/s, down is positive), through ledges and without gravity. Left out: he's on his feet. */
  fly?: { vy: number };
  actions: BossAction[];
  /** Named moments for the boss's voice (lines, sounds, shakes). */
  events: string[];
}

/** How a boss on a rocket pack is drawn (Sky Rex on the roof). */
export interface BossFlight {
  /** The pack is burning. */
  thrust: boolean;
  /** Stuck in the floor head first. */
  upsideDown: boolean;
  /** Mark the floor under him: he's about to come straight down. */
  mark: boolean;
}

export interface BossDef<S> {
  id: BossId;
  /** Kept between the arena's walls (a hop back after a hit never carries it out through the gate). */
  staysInArena: boolean;
  /** Collision and art size. */
  width: number;
  height: number;
  defeatedTexture: string;
  /** Drawn this much bigger than its texture (to fit its body). Default 1. */
  artScale?: number;
  /** Its own throne art (else Rex's golden throne), `dx` px from its feet. */
  throne?: { texture: string; dx: number };
  /** Its scream shoves, and crouching braces: the runtime prompts "Brace!" on each scream windup until Arni has (braceHint.ts). Default false. */
  bracePrompt?: boolean;
  /** Fights on a frozen lake: ice breath freezes its parts, and later rounds thin the ice and drop icicles (preview). Default false. */
  icyLake?: boolean;
  /** Fires cannonballs Arni can whip back (the runtime gives it a Cannonballs system). Default false. */
  cannonballs?: boolean;
  /** tuning: the level's difficulty (1–15) and hard mode; a bare number is a difficulty, not hard. throne: starts seated behind arena guards. */
  initial(tuning: TuningInput, opts: { throne?: boolean }): S;
  step(s: S, sense: BossSense, dtMs: number): BossStep<S>;
  hit(s: S, how?: HitHow): { state: S; result: "hit" | "immune" | "defeated" };
  vulnerable(s: S): boolean;
  /** Touching it can't hurt Arni right now. */
  harmless(s: S): boolean;
  defeated(s: S): boolean;
  /** Seated behind its guards: won't fight until they're all beaten. */
  waitingForGuards(s: S): boolean;
  guardsBeaten(s: S): S;
  hitsLeft(s: S): number;
  maxHits(s: S): number;
  facing(s: S): 1 | -1;
  /** Short mode name, for the voice (e.g. why a hit was shrugged off). */
  mode(s: S): string;
  texture(s: S): string;
  /** How tall its body is right now, feet planted (the Goat King on his knees). Default: `height`. */
  bodyHeight?(s: S): number;
  /**
   * The state a later stage of a staged fight opens with, from the one the previous stage ended in
   * (health and phase kept; what he was in the middle of is dropped). Default: the state as it is.
   */
  carry?(s: S): S;
  /** Did this hit reach a checkpoint: a point a game over goes back to, instead of the stage's start? Default: never. */
  checkpoint?(before: S, after: S): boolean;
  /** Draw speed lines behind the boss right now (Sky Rex's split dash). Default: never. */
  speedLines?(s: S): boolean;
  /** Wearing a rocket pack right now, and how (Sky Rex on the roof). Default: null, never. */
  flight?(s: S): BossFlight | null;
  /** Pieces fighting on their own instead of the whole boss (none for most bosses). */
  parts?(s: S): BossPart[];
  hitPart?(s: S, i: number): { state: S; result: "hit" | "immune" | "defeated" };
  /** Ice breath on a part (Banana Split's halves): frozen for `ms`, or immune. */
  freezePart?(s: S, i: number, ms?: number): { state: S; result: "frozen" | "immune" };
  /** A whip on a frozen part kicks it sliding `dir` (Banana Split's curling), or it's immune. */
  kickPart?(s: S, i: number, dir: 1 | -1): { state: S; result: "kicked" | "immune" };
  /** Ice breath on the whole boss (Banana Split mid-slide: frozen to the lake, dizzy), or immune. */
  freeze?(s: S): { state: S; result: "frozen" | "immune" };
  /** Frozen solid by ice breath right now (drawn ice-blue). Default: never. */
  frozen?(s: S): boolean;
  /** Which round of the fight this is, from 0 (a boss that fights in rounds; default 0). */
  round?(s: S): number;
}

const REX_SIZE = bossConfig(3);

export const REX: BossDef<BossState> = {
  id: "rex",
  // The live game's Rex was never held in, and isn't.
  staysInArena: false,
  width: REX_SIZE.width,
  height: REX_SIZE.height,
  defeatedTexture: "rex-defeated",
  initial: (tuning, opts) => initialBoss(bossConfig(tuning), opts),
  step(s, sense, dtMs) {
    const out = stepBoss(s, sense, dtMs);
    const actions: BossAction[] = out.throws.map((t) => ({ kind: "lob" as const, dx: t.dx, dy: t.dy }));
    if (out.summon > 0) actions.push({ kind: "summon", enemy: "bunchling", count: out.summon, at: "spread", dropTiles: 3 });
    return { state: out.state, vx: out.vx, jump: out.jump, actions, events: out.events };
  },
  hit: bossHit,
  vulnerable: (s) => s.mode === "dizzy",
  harmless: (s) => s.mode === "dizzy" || s.mode === "hurt" || s.mode === "intro" || s.mode === "throne",
  defeated: (s) => s.mode === "defeated",
  waitingForGuards: (s) => s.mode === "throne",
  guardsBeaten: throneCleared,
  hitsLeft: (s) => s.hitsLeft,
  maxHits: (s) => s.cfg.hits,
  facing: (s) => s.facing,
  mode: (s) => s.mode,
  texture: (s) => (s.mode === "dizzy" ? "rex-dizzy" : "rex"),
};

/**
 * A boss in play: a BossDef bundled with its own state, so the runtime can
 * hold any boss without knowing its state type.
 */
export interface BossInstance {
  readonly id: BossId;
  readonly staysInArena: boolean;
  readonly width: number;
  readonly height: number;
  readonly defeatedTexture: string;
  readonly artScale: number;
  readonly throne?: { texture: string; dx: number };
  readonly cannonballs: boolean;
  readonly bracePrompt: boolean;
  readonly icyLake: boolean;
  /** Advance one frame; returns what the boss wants to do. */
  step(sense: BossSense, dtMs: number): Omit<BossStep<unknown>, "state">;
  hit(how?: HitHow): "hit" | "immune" | "defeated";
  guardsBeaten(): void;
  /** A stage of a staged fight ended: carry health and phase into the next stage, and remember that as where a restart goes back to. */
  carry(): void;
  /** A game over in a staged fight: back to the state the current stage began in (the whole fight's start in the first stage), or to a checkpoint reached since. */
  restartStage(): void;
  vulnerable(): boolean;
  harmless(): boolean;
  defeated(): boolean;
  waitingForGuards(): boolean;
  hitsLeft(): number;
  maxHits(): number;
  facing(): 1 | -1;
  mode(): string;
  texture(): string;
  /** Its body's height right now (see `BossDef.bodyHeight`). */
  bodyHeight(): number;
  speedLines(): boolean;
  flight(): BossFlight | null;
  parts(): BossPart[];
  hitPart(i: number): "hit" | "immune" | "defeated";
  freezePart(i: number, ms?: number): "frozen" | "immune";
  kickPart(i: number, dir: 1 | -1): "kicked" | "immune";
  freeze(): "frozen" | "immune";
  frozen(): boolean;
  /** Which round of the fight this is, from 0. */
  round(): number;
}

export function instantiate<S>(def: BossDef<S>, tuning: TuningInput, opts: { throne?: boolean }): BossInstance {
  let state = def.initial(tuning, opts);
  let stageStart = state;
  return {
    id: def.id,
    staysInArena: def.staysInArena,
    width: def.width,
    height: def.height,
    defeatedTexture: def.defeatedTexture,
    artScale: def.artScale ?? 1,
    throne: def.throne,
    cannonballs: def.cannonballs ?? false,
    bracePrompt: def.bracePrompt ?? false,
    icyLake: def.icyLake ?? false,
    step(sense, dtMs) {
      const out = def.step(state, sense, dtMs);
      state = out.state;
      return { vx: out.vx, jump: out.jump, fly: out.fly, actions: out.actions, events: out.events };
    },
    hit(how) {
      const out = def.hit(state, how);
      if (out.result === "hit" && def.checkpoint?.(state, out.state)) stageStart = def.carry ? def.carry(out.state) : out.state;
      state = out.state;
      return out.result;
    },
    guardsBeaten() {
      state = def.guardsBeaten(state);
    },
    carry() {
      state = def.carry ? def.carry(state) : state;
      stageStart = state;
    },
    restartStage() {
      state = stageStart;
    },
    vulnerable: () => def.vulnerable(state),
    harmless: () => def.harmless(state),
    defeated: () => def.defeated(state),
    waitingForGuards: () => def.waitingForGuards(state),
    hitsLeft: () => def.hitsLeft(state),
    maxHits: () => def.maxHits(state),
    facing: () => def.facing(state),
    mode: () => def.mode(state),
    texture: () => def.texture(state),
    bodyHeight: () => (def.bodyHeight ? def.bodyHeight(state) : def.height),
    speedLines: () => (def.speedLines ? def.speedLines(state) : false),
    flight: () => (def.flight ? def.flight(state) : null),
    parts: () => (def.parts ? def.parts(state) : []),
    hitPart(i) {
      if (!def.hitPart) return "immune";
      const out = def.hitPart(state, i);
      state = out.state;
      return out.result;
    },
    freezePart(i, ms) {
      if (!def.freezePart) return "immune";
      const out = def.freezePart(state, i, ms);
      state = out.state;
      return out.result;
    },
    kickPart(i, dir) {
      if (!def.kickPart) return "immune";
      const out = def.kickPart(state, i, dir);
      state = out.state;
      return out.result;
    },
    freeze() {
      if (!def.freeze) return "immune";
      const out = def.freeze(state);
      state = out.state;
      return out.result;
    },
    frozen: () => (def.frozen ? def.frozen(state) : false),
    round: () => (def.round ? def.round(state) : 0),
  };
}

/** The name over the boss's health bar. */
export function bossName(id: BossId): string {
  return BOSS_INFO[id].name;
}

/** Make the boss with this id, tuned by a level's difficulty (1–15) and hard flag. */
export const BOSSES: Record<BossId, (tuning: TuningInput, opts: { throne?: boolean }) => BossInstance> = {
  rex: (tuning, opts) => instantiate(REX, tuning, opts),
  bananaSplit: (tuning, opts) => instantiate(BANANA_SPLIT, tuning, opts),
  goatKing: (tuning, opts) => instantiate(GOAT_KING, tuning, opts),
  plantain: (tuning, opts) => instantiate(PLANTAIN_BOSS, tuning, opts),
  skyRex: (tuning, opts) => instantiate(SKY_REX_BOSS, tuning, opts),
};
