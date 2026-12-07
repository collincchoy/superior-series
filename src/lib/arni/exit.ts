import type { Rect } from "./combat.js";

/**
 * The exit gate (Arni 2 preview): where a level without a boss ends (the
 * level letter is still `N`, once a goal nest). Stepping into it brings the
 * eggs home: each egg found this level flies into the gate and is counted,
 * then Arni steps through. Nothing can hurt him while it plays.
 */
export const EXIT = {
  /** Between one egg setting off and the next. */
  eggGapMs: 450,
  /** One egg's flight from Arni into the gate. */
  flightMs: 600,
  /** A beat before the first egg goes. */
  leadMs: 250,
  /** Arni stepping through and the gate flaring. */
  stepInMs: 550,
  /** Half the opening Arni must reach (the frame's opening is 104 px wide). */
  halfOpening: 44,
  /** How tall the touch area is: the opening, from the sill up. */
  openingHeight: 150,
} as const;

/** Where Arni has to be to go through: the gate's opening (feet at `y`, centred on `x`). */
export function portalRect(x: number, y: number): Rect {
  return { left: x - EXIT.halfOpening, right: x + EXIT.halfOpening, top: y - EXIT.openingHeight, bottom: y };
}

export interface EggsHome {
  /** One per egg found: which egg, when it sets off, and the count once it lands. */
  flights: { egg: number; atMs: number; count: number }[];
  /** When Arni steps through. */
  stepInMs: number;
  /** When the level is won. */
  doneMs: number;
}

/** The order and timing of the eggs-home moment, for the eggs found this level. */
export function eggsHome(eggsFound: readonly boolean[]): EggsHome {
  const flights: EggsHome["flights"] = [];
  eggsFound.forEach((found, egg) => {
    if (found) flights.push({ egg, atMs: EXIT.leadMs + flights.length * EXIT.eggGapMs, count: flights.length + 1 });
  });
  const last = flights[flights.length - 1];
  const stepInMs = last ? last.atMs + EXIT.flightMs : EXIT.leadMs;
  return { flights, stepInMs, doneMs: stepInMs + EXIT.stepInMs };
}
