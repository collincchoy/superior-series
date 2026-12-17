/**
 * The brace prompt (Goat King, phase 2 on). Crouching on the ground braces against a scream's rings,
 * but nothing says so: on each scream windup a short prompt shows over Arni until he has braced once
 * in this fight. The deciding is pure; scenes/systems/Boss.ts draws it.
 */
import type { Pose } from "./player.js";

/** How long the prompt stays up (about a windup; it goes the moment the scream is over). */
export const BRACE_HINT_MS = 1100;

/** The prompt's words, with the controls the player really has (like slamHintText). */
export function braceHintText(touch: boolean): string {
  return touch ? "Hold ⬇ to brace!" : "⬇ Brace!";
}

/** Show the prompt for this boss event? On every scream windup until Arni has braced. */
export function braceHintDue(event: string, learned: boolean): boolean {
  return event === "screamWindup" && !learned;
}

/** Has Arni braced: grounded and crouched while the King winds up or screams? */
export function braceLearned(mode: string, grounded: boolean, pose: Pose): boolean {
  return (mode === "screamWindup" || mode === "scream") && grounded && pose === "crouch";
}
