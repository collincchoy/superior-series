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

export type BossId = "rex";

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
  | { kind: "summon"; enemy: MinionKind; count: number };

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

// One entry per BossId. `BossDef<any>`: each boss keeps its own state type;
// the runtime only ever hands a boss back the state it produced.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const BOSSES: Record<BossId, BossDef<any>> = {
  rex: REX,
};
