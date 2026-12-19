/**
 * Boss personality (Arni 2 preview only): taunts that react to the fight. A boss grumbles when his
 * run misses Arni (or his cannonball does), grumbles again when Arni hits him twice in a row, and
 * gloats when he hurts Arni twice in a row. On the finale's balloon roof the babies and Rocco's egg
 * cheer when Arni lands a hit.
 *
 * Pure: the arena runtime (scenes/systems/Boss.ts) feeds in what happened and shows what comes out.
 * The tracker never touches a boss's moves, timings or health; it only decides when a line is due.
 * No allocation per frame: one state object, mutated.
 *
 * Not spammy: a reaction waits a few seconds after the last one, never talks over a boss's own
 * announcement (a phase shout, "Fire!", a stage title) or his hit line, and a reaction that has
 * waited too long is dropped rather than said late.
 */
import type { SoundId } from "./audio/sfx.js";
import type { BossId } from "./bossDef.js";

export type ReactionKind = "miss" | "streak" | "smug";
export const REACTION_KINDS: readonly ReactionKind[] = ["miss", "streak", "smug"];

/** Who is speaking: a boss's own event line or announcement, his hit line, or one of these reactions. */
export type LineSource = "announce" | "phase" | "hit" | "reaction";

/** Boss events that open a new phase (their shout holds the roof's cheer; a move callout doesn't). */
const PHASE_EVENTS: readonly string[] = ["phase2", "phase3", "rise"];

/** Does this frame's batch of boss events include a phase shout? */
export function hasPhaseEvent(events: readonly string[]): boolean {
  for (let i = 0; i < events.length; i++) if (PHASE_EVENTS.indexOf(events[i]) >= 0) return true;
  return false;
}

export const REACT = {
  /** At least this long between two reaction lines (ms). */
  cooldownMs: 6000,
  /** A hurt this recent (ms) means a cannonball spent now was part of a volley that hit. */
  volleyMs: 1500,
  /** A boss's line is left alone for as long as it floats (its own `ms`) and this much longer (ms). */
  lineGapMs: 300,
  /** A moment after the moment itself before the line comes (ms). */
  missDelayMs: 300,
  smugDelayMs: 500,
  /** Arni's streak waits out the boss's own "OUCH!" first. */
  streakDelayMs: 1400,
  /** A reaction held back this long past its time is dropped (ms). */
  waitMs: 2500,
  /** The roof's crew cheers at most this often (ms). */
  cheerCooldownMs: 2500,
} as const;

export interface ReactState {
  clock: number;
  lastReactionAt: number;
  lastCheerAt: number;
  announceQuietUntil: number;
  /** Only a phase shout or stage title holds the roof's cheer. */
  phaseQuietUntil: number;
  hitQuietUntil: number;
  /** A reaction line is floating until this time. */
  reactionUntil: number;
  /** Arni was hurt at this time (clock) and by a ball in the volley still in the air. */
  lastHurtAt: number;
  volleyHit: boolean;
  /** A run (charge, slide, dash) is under way that has not yet hurt Arni or ended. */
  running: boolean;
  /** Hits Arni has landed since the boss last hurt him, and the boss's since Arni last hit. */
  arniHits: number;
  bossHits: number;
  pending: ReactionKind | null;
  pendingFrom: number;
  pendingUntil: number;
  /** How many reactions have fired (picks the next line). */
  fired: number;
}

const LONG_AGO = -1e9;

export function reactStart(): ReactState {
  return { clock: 0, lastReactionAt: LONG_AGO, lastCheerAt: LONG_AGO, announceQuietUntil: 0, phaseQuietUntil: 0, hitQuietUntil: 0, reactionUntil: 0, lastHurtAt: LONG_AGO, volleyHit: false, running: false, arniHits: 0, bossHits: 0, pending: null, pendingFrom: 0, pendingUntil: 0, fired: 0 };
}

/** Reaction taunts are preview only: the live game gets no tracker at all. */
export function reactionsFor(preview: boolean): ReactState | null {
  return preview ? reactStart() : null;
}

/** A stage starts over (a game over): nothing carries over, though the clock and cooldowns keep running. */
export function reactReset(s: ReactState): void {
  s.running = false;
  s.arniHits = 0;
  s.bossHits = 0;
  s.pending = null;
  s.volleyHit = false;
}

// ── What happened ───────────────────────────────────────────────

/** The events that start a boss's run at Arni. The Captain doesn't run: only his cannon can miss. */
const RUN_STARTS: Record<BossId, readonly string[]> = {
  rex: ["charge"],
  bananaSplit: ["slide"],
  goatKing: ["charge"],
  skyRex: ["charge", "dash", "dive"],
  plantain: [],
};
/** The events that end one (at a wall, or worn out). */
const RUN_ENDS: readonly string[] = ["slam", "crash", "dizzy"];

/** What wins when two reactions are due: the gloat, then the grumble, then the miss. */
const RANK: Record<ReactionKind, number> = { miss: 0, streak: 1, smug: 2 };

function queue(s: ReactState, kind: ReactionKind, delayMs: number): void {
  if (s.pending !== null && RANK[s.pending] >= RANK[kind]) return;
  s.pending = kind;
  s.pendingFrom = s.clock + delayMs;
  s.pendingUntil = s.pendingFrom + REACT.waitMs;
}

/** One of the boss's named events (`out.events`). */
export function noteBossEvent(s: ReactState, boss: BossId, ev: string): void {
  if (ev === "fire") s.volleyHit = false;
  if (RUN_STARTS[boss].indexOf(ev) >= 0) s.running = true;
  else if (s.running && RUN_ENDS.indexOf(ev) >= 0) {
    // The run is over and Arni was not hurt on the way (that would have cleared `running`).
    s.running = false;
    queue(s, "miss", REACT.missDelayMs);
  }
}

/** A cannonball was spent (it expired, sank or hit a wall) without reaching Arni. */
export function noteCannonSpent(s: ReactState): void {
  // A volley counts as a miss only if no ball in it hit.
  if (s.volleyHit || s.clock - s.lastHurtAt < REACT.volleyMs) return;
  queue(s, "miss", REACT.missDelayMs);
}

/** The boss (or his cannonball) hurt Arni: a heart was really lost (not an i-frame overlap, a Woolly block or a Baby Arni pop). */
export function noteArniHurt(s: ReactState): void {
  s.running = false;
  s.lastHurtAt = s.clock;
  s.volleyHit = true;
  // He did hit: any miss waiting to be said no longer fits.
  if (s.pending === "miss") s.pending = null;
  s.arniHits = 0;
  s.bossHits += 1;
  if (s.bossHits >= 2) {
    s.bossHits = 0;
    queue(s, "smug", REACT.smugDelayMs);
  }
}

/** Arni hit the boss. */
export function noteBossHit(s: ReactState): void {
  s.running = false;
  s.bossHits = 0;
  s.arniHits += 1;
  if (s.arniHits >= 2) {
    s.arniHits = 0;
    queue(s, "streak", REACT.streakDelayMs);
  }
}

/**
 * Something is said over the boss that floats for `ms`: reactions wait it out; a phase shout holds the cheer too.
 * Returns true when a reaction line is still floating and this line covers it: the runtime takes the reaction down
 * (two texts never share the spot). A reaction's own line never cuts anything.
 */
export function noteLine(s: ReactState, source: LineSource, ms: number): boolean {
  const until = s.clock + ms + REACT.lineGapMs;
  if (source === "reaction") {
    s.reactionUntil = s.clock + ms;
    return false;
  }
  if (source === "hit") s.hitQuietUntil = Math.max(s.hitQuietUntil, until);
  else {
    s.announceQuietUntil = Math.max(s.announceQuietUntil, until);
    if (source === "phase") s.phaseQuietUntil = Math.max(s.phaseQuietUntil, until);
  }
  const cut = s.clock < s.reactionUntil;
  s.reactionUntil = 0;
  return cut;
}

/** Every frame the fight runs: the reaction that is due now, if any (at most one, never inside the cooldown or over an announcement). */
export function reactAdvance(s: ReactState, dtMs: number): ReactionKind | null {
  s.clock += dtMs;
  const kind = s.pending;
  if (kind === null || s.clock < s.pendingFrom) return null;
  if (s.clock > s.pendingUntil) {
    s.pending = null;
    return null;
  }
  if (s.clock < s.announceQuietUntil || s.clock < s.hitQuietUntil || s.clock - s.lastReactionAt < REACT.cooldownMs) return null;
  s.pending = null;
  s.lastReactionAt = s.clock;
  s.fired += 1;
  return kind;
}

/** The roof's crew would cheer for this hit now: true at most once per cooldown, and never over a phase shout. */
export function tryCheer(s: ReactState): boolean {
  if (s.clock < s.phaseQuietUntil || s.clock - s.lastCheerAt < REACT.cheerCooldownMs) return false;
  s.lastCheerAt = s.clock;
  return true;
}

// ── The lines ───────────────────────────────────────────────────

export interface ReactionLine {
  text: string;
  color: string;
  sound: SoundId;
}

const COLOR = "#ffd36a";

/** Two lines of each kind per boss (short: they float over his head on an iPad). */
const LINES: Record<BossId, Record<ReactionKind, readonly [string, string]>> = {
  rex: {
    miss: ["Hey! Hold still!", "Oops! Wrong way!"],
    streak: ["Two?! No fair!", "Ow ow! Stop that!"],
    smug: ["Ha! Two for me!", "Peel power!"],
  },
  bananaSplit: {
    miss: ["Whoops! Wrong way!", "Wheee! Missed!"],
    streak: ["Brrr! Again?!", "Hey! That's cold!"],
    smug: ["Chill out, dino!", "Double scoop!"],
  },
  plantain: {
    miss: ["Blast! Missed ye!", "Me aim be off!"],
    streak: ["Arr! Ye're good!", "Ouch, ye scallywag!"],
    smug: ["Har har! Walk the plank!", "Yo ho! Take that!"],
  },
  skyRex: {
    miss: ["Hmph! Slippery dino!", "Hey! Hold still!"],
    streak: ["My helmet! Again?!", "No fair, dino!"],
    smug: ["Nyah nyah! Too high!", "Fly, dino, fly!"],
  },
  goatKing: {
    miss: ["Bleh! Hold still!", "Meh! I missed!"],
    streak: ["Meh! My crown!", "Bleeat! Stop it!"],
    smug: ["Bleat! Kneel, dino!", "Mwahaha-meh!"],
  },
};

/** The sound each boss makes with a reaction line (goat mode bleats it like every sound). */
const SOUNDS: Record<BossId, SoundId> = { rex: "rexTaunt", bananaSplit: "iceCrack", plantain: "pirateSlash", skyRex: "rexTaunt", goatKing: "guardNo" };

/** The line for the `n`th reaction of this kind (alternating, so a boss doesn't repeat himself). */
export function reactionLine(boss: BossId, kind: ReactionKind, n: number): ReactionLine {
  const pair = LINES[boss][kind];
  return { text: pair[n % 2], color: COLOR, sound: SOUNDS[boss] };
}

/** What the roof's crew calls (the babies' words are shown over a baby; the egg's over the egg). */
export const CHEER_LINES = {
  babies: ["Go Arni!", "Yay!", "You can do it!", "Hooray!"],
  egg: ["Peep peep!", "Peep!"],
} as const;
