/**
 * Level legend: one character per tile in an ASCII level string.
 * Tiles live in the grid; spawns are entities placed on top of an empty cell.
 */

import type { SwirlSpin } from "../swirl.js";

export const TILE_KINDS = [
  "ground", // volcanic basalt
  "branch", // tree branch — one-way platform (jump up through it)
  "boulder", // cracked pumice boulder — breakable (jungle)
  "crate", // Rex's banana crate — breakable (factory)
  "amber", // glowing amber — mystery block, holds goodies
  "spent", // amber that's been cracked open — just a block now
  "thorns", // bramble — hurts
  "lava", // lava pool — hurts
  "bounce", // bouncy lava-mushroom — springs Arni high
  "crumble", // crumbly rock — falls shortly after being stood on, then regrows
  // Arni 2 (preview-only levels)
  "lockedDoor", // a locked door: walk into it with a key to open it (stacked tiles open together)
  "switchGate", // a gate a switch opens and shuts
  "switchGateOpen", // the same gate, open (not there for collisions)
  "snow", // packed snow — solid; dig claws clear it
  "sand", // packed sand — solid; dig claws clear it
  "ice", // ice — slippery underfoot
  "thinIce", // thin ice — cracks when stood on, then breaks (and grows back, except on a boss's lake)
  "windRight", // a gusty patch of air blowing right
  "windLeft", // …blowing left
  "windUp", // …blowing up (an updraft)
  // World 4, Lagoon (preview only)
  "currentRight", // water flowing right: pushes a swimmer (only underwater)
  "currentLeft", // …flowing left
  "currentUp", // …flowing up
  "currentDown", // …flowing down
  "jelly", // a bouncy jellyfish: springs Arni high, in or out of water; harmless
  "mouseHole", // a hole in a wall only Baby Arni fits through: solid to everything else
  // World 5, Sky (preview only)
  "cloud", // a cloud: one-way platform like a branch (soft landing, no bounce)
  "balloon", // a balloon platform: wobbles after a landing, pops, and grows back
  // Ground pound as a base move (preview only)
  "poundSwitch", // a floor button: a ground-pound slam on top presses it (opens or shuts every switch gate, like a whipped switch)
] as const;
export type TileKind = (typeof TILE_KINDS)[number];

/** Which way a wind tile blows. */
export type WindDir = "left" | "right" | "up";

/** Which way a water current flows. */
export type CurrentDir = "left" | "right" | "up" | "down";

/** A tile Arni springs off (the lava mushroom, the Lagoon's jellyfish). */
export function isSpringTile(kind: TileKind | null): boolean {
  return kind === "bounce" || kind === "jelly";
}

export interface TileProps {
  /** Blocks movement from every side. */
  solid: boolean;
  /** Can be stood on from above, passed through from below/sides. */
  oneWay: boolean;
  /** Something Arni can stand on (hazards don't count). */
  standable: boolean;
  /** Touching it hurts. */
  hazard: boolean;
  /** The tail whip smashes it. */
  breakable: boolean;
  /** Dig claws clear it. */
  diggable: boolean;
  /** Slippery underfoot: slow to get going, slow to stop. */
  slippery: boolean;
  /** Wind blowing through this (empty) cell, in gusts. */
  wind: WindDir | null;
  /** Water flowing through this (empty) cell: pushes a swimmer, steadily. */
  current: CurrentDir | null;
  /** Solid, but Baby Arni walks through it (a mouse hole). */
  babyPass: boolean;
}

const solid = { solid: true, oneWay: false, standable: true, hazard: false, breakable: false, diggable: false, slippery: false, wind: null, current: null, babyPass: false };

export const TILE_PROPS: Record<TileKind, TileProps> = {
  ground: solid,
  branch: { ...solid, solid: false, oneWay: true },
  boulder: { ...solid, breakable: true },
  crate: { ...solid, breakable: true },
  amber: solid,
  spent: solid,
  thorns: { ...solid, standable: false, hazard: true },
  lava: { ...solid, standable: false, hazard: true },
  bounce: solid,
  crumble: solid,
  lockedDoor: solid,
  switchGate: solid,
  switchGateOpen: { ...solid, solid: false, standable: false },
  snow: { ...solid, diggable: true },
  sand: { ...solid, diggable: true },
  ice: { ...solid, slippery: true },
  thinIce: solid,
  windRight: { ...solid, solid: false, standable: false, wind: "right" },
  windLeft: { ...solid, solid: false, standable: false, wind: "left" },
  windUp: { ...solid, solid: false, standable: false, wind: "up" },
  currentRight: { ...solid, solid: false, standable: false, current: "right" },
  currentLeft: { ...solid, solid: false, standable: false, current: "left" },
  currentUp: { ...solid, solid: false, standable: false, current: "up" },
  currentDown: { ...solid, solid: false, standable: false, current: "down" },
  jelly: solid,
  mouseHole: { ...solid, babyPass: true },
  cloud: { ...solid, solid: false, oneWay: true },
  balloon: solid,
  poundSwitch: solid,
};

export const SPAWN_KINDS = [
  "coin",
  "egg",
  "checkpoint",
  // Moving stone slabs (2 tiles wide, spawn marks the left tile)
  "platformH", // slides right and back
  "platformV", // rises and falls
  // Boss fight
  "rex", // Rex the Banana (one per level, needs a gate)
  "gate", // arena entrance: a stone gate rises here when the fight starts
  // Non-boss levels end here instead
  "nest", // goal nest: touch it to finish the level
  "secretExit", // a hidden cave mouth: finishes the level another way, on to its LevelDef.secretExit
  // World Hub (the hub)
  "door", // a world door; numbered left to right (World 1, 2, …)
  "babyNest", // where rescued eggs hatch and the babies play
  "shop", // Barnaby's stall: spend the coin wallet
  // Rex's banana minions, by ripeness
  "bunchling", // green — jittery walker
  "peelback", // ripe yellow — charger
  "bruiser", // bruised — tough, 2 HP
  "spotter", // brown — lobs peels
  "mush", // rotten — goo trail, splits
  "crownie", // flying crown — hovers and shoots fireballs (later levels)
  // Arni 2 (preview-only levels)
  "key", // opens one locked door
  "switch", // whip it to open (or shut) every switch gate in the level
  "icicle", // hangs from the block above; falls when Arni walks under it, then grows back
  "frostling", // a frozen bunchling: slides across ice and can't stop
  "snowpeel", // lobs snowballs that grow as they roll
  // World 4, Lagoon (preview-only levels)
  "peelShark", // swims, telegraphs, lunges; flops stranded when the tide leaves it
  "puffnana", // puffs up into spikes when Arni gets close
  // World 5, Sky (preview-only levels)
  "island", // a bobbing island: a solid slab that bobs up and down (3 tiles wide, spawn marks the left tile)
  "bananacopter", // flies a sine-wave patrol on a propeller
  "balloonBunch", // a bunchling floating under 2 balloons; pop them and it drops
  // Goat Keep (preview-only levels)
  "billyRam", // paws, then charges; stomp him while he's stunned against a wall
  "screamer", // its scream's shockwave rings shove Arni (no damage)
  "fainter", // fainting goat: startle it and it's a platform for a few seconds
  "kid", // kid goat: tiny, hops in herds
  "cutie", // Cutie the baby goat: follows Arni once he reaches her (cutie.ts)
  "mainDoor", // the Keep's 2×3 main door, marked at its bottom-left tile; its guard stands just left of it
  // The Encore bonus world (preview-only)
  "brent", // Brent Smith waits here until Arni meets him (brent.ts)
  "sunflower", // a drooping sunflower (2 tiles wide, spawn marks the left tile; its head is a one-way platform at the top of the spawn cell, droop.ts)
] as const;
export type SpawnKind = (typeof SPAWN_KINDS)[number];

// wings, claws, jetpack, dig: Arni 2's movement powers (preview only)
export const POWER_UP_KINDS = ["heart", "fire", "pound", "sword", "wings", "claws", "jetpack", "dig", "iceBreath", "fins", "baby", "mega"] as const;
export type PowerUpKind = (typeof POWER_UP_KINDS)[number];

/** Amber blocks that hold a power-up instead of coins (plain `A` holds coins). */
export const AMBER_CHARS: Record<string, PowerUpKind> = {
  h: "heart", // extra heart
  f: "fire", // fire roar
  p: "pound", // ground pound
  w: "sword", // sword ("weapon")
  // Arni 2 (preview-only levels)
  v: "wings", // wings (the shape of a pair)
  k: "claws", // claws ("klaws": c is the crownie)
  t: "jetpack", // jet pack ("thrust")
  d: "dig", // dig claws
  i: "iceBreath", // ice breath
  l: "fins", // swim fins ("flippers")
  r: "baby", // Baby Arni ("rompers")
  x: "mega", // Mega Arni (the giant "x"; timed, 10 s)
};

/**
 * Swirl currents (Starry Encore): the char marks the centre cell, which stays empty.
 * `(` `)` are small (radius 3 tiles), `/` `\\` large (5): the opening stroke curls
 * the way it spins, `(` clockwise and `)` anticlockwise.
 */
export const SWIRL_CHARS: Record<string, { r: number; spin: SwirlSpin }> = {
  "(": { r: 3, spin: "cw" },
  ")": { r: 3, spin: "ccw" },
  "/": { r: 5, spin: "cw" },
  "\\": { r: 5, spin: "ccw" },
};

export const EMPTY_CHARS = new Set([".", " "]);
export const PLAYER_START_CHAR = "P";

export const TILE_CHARS: Record<string, TileKind> = {
  "#": "ground",
  "=": "branch",
  R: "boulder",
  X: "crate",
  A: "amber",
  a: "spent",
  "^": "thorns",
  "~": "lava",
  U: "bounce",
  "%": "crumble",
  L: "lockedDoor",
  G: "switchGate",
  "*": "snow",
  ":": "sand",
  I: "ice",
  "-": "thinIce",
  ">": "windRight", // points the way it blows
  "<": "windLeft",
  "'": "windUp", // a puff rising
  "}": "currentRight", // points the way it flows
  "{": "currentLeft",
  "]": "currentUp",
  "[": "currentDown",
  J: "jelly",
  O: "mouseHole", // the hOle
  "+": "cloud", // a puff of cloud
  "0": "balloon", // a round balloon
  _: "poundSwitch", // a flat plate in the floor
};

export const SPAWN_CHARS: Record<string, SpawnKind> = {
  o: "coin",
  E: "egg",
  C: "checkpoint",
  H: "platformH",
  V: "platformV",
  K: "rex",
  "|": "gate",
  N: "nest",
  "@": "secretExit", // a hole in the rock
  D: "door",
  n: "babyNest",
  $: "shop",
  g: "bunchling",
  y: "peelback",
  b: "bruiser",
  s: "spotter",
  m: "mush",
  c: "crownie",
  q: "key", // looks like one
  S: "switch",
  "!": "icicle", // a spike with a drip
  F: "frostling", // f is the fire amber
  W: "snowpeel", // sno-W
  B: "billyRam",
  Y: "screamer", // yell
  Z: "fainter", // zonked
  j: "kid", // jumpy
  u: "cutie", // a little goat face
  M: "mainDoor", // the Main door
  T: "peelShark", // a dorsal fin, T for the Teeth
  z: "puffnana", // a puff of z-z-z, air going in
  Q: "island", // a floating rock: Q for the bobbing island
  e: "bananacopter", // a banana with a propeller on its head (the Elevator)
  "9": "balloonBunch", // a bunch of 9s: balloons on strings
  "&": "brent", // Brent Smith: a rocker (the Encore bonus world)
  "8": "sunflower", // a flower head: eight petals, more or less
};
