/**
 * The Lagoon's two minions (Arni 2 preview only): the pure rules the
 * Enemies system needs beyond their AI (enemyAi.ts): which frame each pose
 * uses, who can hurt Arni when, and what a stomp does.
 *
 * Peel Shark: a swimmer that never leaves the water on its own. When the
 * tide drops below it, it is stranded: it flops (harmless, stompable) until
 * the water comes back. Puffnana: spiky only in its `puffed` window, so a
 * stomp then hurts Arni. Whip, fire and sword are not touches, so they hit
 * it in every pose.
 */
import type { AiMode, MinionKind } from "./enemyAi.js";
import { LAGOON_ART, type LagoonArtKey } from "./lagoonArt.js";

export const LAGOON_MINION_KINDS = ["peelShark", "puffnana"] as const;
export type LagoonMinionKind = (typeof LAGOON_MINION_KINDS)[number];

export function isLagoonMinion(kind: MinionKind): kind is LagoonMinionKind {
  return (LAGOON_MINION_KINDS as readonly string[]).indexOf(kind) >= 0;
}

/** Every Lagoon minion frame. */
export const LAGOON_MINION_ART = {
  peelShark: LAGOON_ART.peelShark,
  peelSharkAlert: LAGOON_ART.peelSharkAlert,
  peelSharkFlop: LAGOON_ART.peelSharkFlop,
  puffnana: LAGOON_ART.puffnana,
  puffnanaPuffed: LAGOON_ART.puffnanaPuffed,
} as const;

/** The frame for this minion in this pose (null: not a Lagoon minion). */
export function lagoonMinionTexture(kind: MinionKind, mode: AiMode): LagoonArtKey | null {
  const L = LAGOON_MINION_ART;
  switch (kind) {
    case "peelShark":
      return mode === "windup" || mode === "lunge" ? L.peelSharkAlert : mode === "flop" || mode === "dizzy" ? L.peelSharkFlop : L.peelShark;
    case "puffnana":
      return mode === "puffed" ? L.puffnanaPuffed : L.puffnana;
    default:
      return null;
  }
}

/** A Puffnana's spikes are out. */
export function puffnanaSpiky(mode: AiMode): boolean {
  return mode === "puffed";
}

/** Does walking into it hurt? Not a stranded or worn-out shark. */
export function lagoonContactHurts(kind: LagoonMinionKind, mode: AiMode): boolean {
  return kind === "peelShark" ? mode !== "flop" && mode !== "dizzy" : true;
}

/** Landing on a spiky Puffnana hurts Arni (no bounce); any other stomp is a plain hit. */
export function lagoonStomp(kind: LagoonMinionKind, mode: AiMode): { bounce: boolean; effect: "hit" | "hurt" } {
  return kind === "puffnana" && puffnanaSpiky(mode) ? { bounce: false, effect: "hurt" } : { bounce: true, effect: "hit" };
}

/**
 * What the Arcade body of a Peel Shark does this frame. A swimmer has no gravity and takes the AI's
 * vertical speed. A stranded one gets gravity (the body's own `gravityY`; the world has none) and keeps
 * whatever vertical speed it has, so it falls to the beach and the tile colliders stop it.
 */
export function sharkBodyControl(mode: AiMode, aiVy: number | undefined): { gravity: boolean; vy: number | undefined } {
  return mode === "flop" ? { gravity: true, vy: undefined } : { gravity: false, vy: aiVy };
}
