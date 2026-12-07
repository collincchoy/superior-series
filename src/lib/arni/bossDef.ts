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

export type BossId = "rex" | "bananaSplit";

export interface BossSense {
  /** Arni's position relative to the boss's feet (centre x, bottom). */
  arniDx: number;
  arniDy: number;
  /** A wall right in front (ends a charge). */
  wallAhead: boolean;
  grounded: boolean;
}

export type BossAction =
  /** Throw a projectile in an arc at a point relative to the boss. */
  | { kind: "lob"; dx: number; dy: number }
  /** Call in minions across the arena floor. */
  | { kind: "summon"; enemy: MinionKind; count: number }
  /** Crack the thin ice under a point on the floor (relative to the boss's middle). */
  | { kind: "crack"; dx: number };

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
}

export interface BossStep<S> {
  state: S;
  vx: number;
  /** Upward launch velocity this frame (negative), or 0. */
  jump: number;
  actions: BossAction[];
  /** Named moments for the boss's voice (lines, sounds, shakes). */
  events: string[];
}

export interface BossDef<S> {
  id: BossId;
  /** Collision and art size. */
  width: number;
  height: number;
  defeatedTexture: string;
  /** difficulty: 1–10. throne: starts seated behind arena guards. */
  initial(difficulty: number, opts: { throne?: boolean }): S;
  step(s: S, sense: BossSense, dtMs: number): BossStep<S>;
  hit(s: S): { state: S; result: "hit" | "immune" | "defeated" };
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
  /** Pieces fighting on their own instead of the whole boss (none for most bosses). */
  parts?(s: S): BossPart[];
  hitPart?(s: S, i: number): { state: S; result: "hit" | "immune" | "defeated" };
}

const REX_SIZE = bossConfig(3);

export const REX: BossDef<BossState> = {
  id: "rex",
  width: REX_SIZE.width,
  height: REX_SIZE.height,
  defeatedTexture: "rex-defeated",
  initial: (difficulty, opts) => initialBoss(bossConfig(difficulty), opts),
  step(s, sense, dtMs) {
    const out = stepBoss(s, sense, dtMs);
    const actions: BossAction[] = out.throws.map((t) => ({ kind: "lob" as const, dx: t.dx, dy: t.dy }));
    if (out.summon > 0) actions.push({ kind: "summon", enemy: "bunchling", count: out.summon });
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
  readonly width: number;
  readonly height: number;
  readonly defeatedTexture: string;
  /** Advance one frame; returns what the boss wants to do. */
  step(sense: BossSense, dtMs: number): Omit<BossStep<unknown>, "state">;
  hit(): "hit" | "immune" | "defeated";
  guardsBeaten(): void;
  vulnerable(): boolean;
  harmless(): boolean;
  defeated(): boolean;
  waitingForGuards(): boolean;
  hitsLeft(): number;
  maxHits(): number;
  facing(): 1 | -1;
  mode(): string;
  texture(): string;
  parts(): BossPart[];
  hitPart(i: number): "hit" | "immune" | "defeated";
}

export function instantiate<S>(def: BossDef<S>, difficulty: number, opts: { throne?: boolean }): BossInstance {
  let state = def.initial(difficulty, opts);
  return {
    id: def.id,
    width: def.width,
    height: def.height,
    defeatedTexture: def.defeatedTexture,
    step(sense, dtMs) {
      const out = def.step(state, sense, dtMs);
      state = out.state;
      return { vx: out.vx, jump: out.jump, actions: out.actions, events: out.events };
    },
    hit() {
      const out = def.hit(state);
      state = out.state;
      return out.result;
    },
    guardsBeaten() {
      state = def.guardsBeaten(state);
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
    parts: () => (def.parts ? def.parts(state) : []),
    hitPart(i) {
      if (!def.hitPart) return "immune";
      const out = def.hitPart(state, i);
      state = out.state;
      return out.result;
    },
  };
}

/** The name over the boss's health bar. */
export function bossName(id: BossId): string {
  return id === "bananaSplit" ? "BANANA SPLIT" : "REX";
}

/** Make the boss with this id, at a level's difficulty (1–10). */
export const BOSSES: Record<BossId, (difficulty: number, opts: { throne?: boolean }) => BossInstance> = {
  rex: (difficulty, opts) => instantiate(REX, difficulty, opts),
  bananaSplit: (difficulty, opts) => instantiate(BANANA_SPLIT, difficulty, opts),
};
