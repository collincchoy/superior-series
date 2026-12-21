/**
 * Sound-effect list — the one place that defines how each sound is made.
 * Like the art manifest: to use a recorded file instead, the SoundBank can
 * be pointed at a file for that id; game code only ever says play("jump").
 */
import type { BabySpecies } from "../babies.js";
import type { SfxRecipe } from "./synth.js";

export const SFX = {
  // Arni moves
  jump: { wave: "square", freq: 330, freqEnd: 680, ms: 140, volume: 0.28, duty: 0.25 },
  chargedJump: {
    wave: "square",
    freq: 280,
    freqEnd: 1100,
    ms: 280,
    volume: 0.3,
    duty: 0.25,
    layers: [{ wave: "triangle", freq: 140, freqEnd: 520, ms: 280, volume: 0.35 }],
  },
  chargeReady: { wave: "sine", freq: 880, ms: 110, volume: 0.3, arp: [0, 7] },
  land: { wave: "noise", freq: 0, ms: 60, volume: 0.18, layers: [{ wave: "sine", freq: 130, freqEnd: 60, ms: 60, volume: 0.4 }] },
  slide: { wave: "noise", freq: 0, ms: 220, volume: 0.16 },
  whip: { wave: "noise", freq: 0, ms: 130, volume: 0.22, layers: [{ wave: "sine", freq: 900, freqEnd: 320, ms: 130, volume: 0.22 }] },
  sword: {
    wave: "noise",
    freq: 0,
    ms: 170,
    volume: 0.2,
    layers: [{ wave: "square", freq: 1300, freqEnd: 650, ms: 170, volume: 0.14, duty: 0.2 }],
  },
  pound: { wave: "sine", freq: 170, freqEnd: 40, ms: 360, volume: 0.7, layers: [{ wave: "noise", freq: 0, ms: 220, volume: 0.35 }] },
  fireball: { wave: "noise", freq: 0, ms: 240, volume: 0.22, layers: [{ wave: "saw", freq: 320, freqEnd: 140, ms: 240, volume: 0.18 }] },
  hurt: { wave: "saw", freq: 420, freqEnd: 120, ms: 280, volume: 0.3, vibrato: { hz: 30, depth: 0.08 } },
  death: { wave: "square", freq: 620, freqEnd: 70, ms: 950, volume: 0.28, vibrato: { hz: 9, depth: 0.06 }, duty: 0.3 },
  respawn: { wave: "triangle", freq: 300, freqEnd: 900, ms: 320, volume: 0.35 },
  // Arni 2 movement powers
  glide: { wave: "noise", freq: 0, ms: 280, volume: 0.1, layers: [{ wave: "sine", freq: 520, freqEnd: 760, ms: 280, volume: 0.14 }] },
  cling: { wave: "noise", freq: 0, ms: 80, volume: 0.22, layers: [{ wave: "square", freq: 1400, freqEnd: 900, ms: 60, volume: 0.08, duty: 0.2 }] },
  jet: { wave: "noise", freq: 0, ms: 380, volume: 0.22, layers: [{ wave: "saw", freq: 90, freqEnd: 180, ms: 380, volume: 0.14 }] },
  fins: { wave: "noise", freq: 0, ms: 200, volume: 0.14, layers: [{ wave: "sine", freq: 300, freqEnd: 620, ms: 200, volume: 0.16, vibrato: { hz: 14, depth: 0.08 } }] },
  splash: { wave: "noise", freq: 0, ms: 260, volume: 0.3, layers: [{ wave: "sine", freq: 700, freqEnd: 180, ms: 220, volume: 0.18 }] },
  stroke: { wave: "noise", freq: 0, ms: 110, volume: 0.12, layers: [{ wave: "sine", freq: 260, freqEnd: 420, ms: 100, volume: 0.1 }] },
  // Baby Arni: a rising twinkle for the change, a bubbly pop when a hit turns him back
  transform: { wave: "sine", freq: 520, freqEnd: 1320, ms: 260, volume: 0.3, vibrato: { hz: 16, depth: 0.05 }, layers: [{ wave: "triangle", freq: 1040, freqEnd: 1980, ms: 220, volume: 0.14 }] },
  popBack: { wave: "sine", freq: 1000, freqEnd: 180, ms: 130, volume: 0.36, layers: [{ wave: "noise", freq: 0, ms: 70, volume: 0.28 }] },
  // Mega Arni: a rising rumble as he grows, a big thump when he smashes through, a deflating wobble when he shrinks
  megaGrow: { wave: "saw", freq: 90, freqEnd: 420, ms: 520, volume: 0.3, vibrato: { hz: 11, depth: 0.1 }, layers: [{ wave: "sine", freq: 180, freqEnd: 840, ms: 480, volume: 0.22 }, { wave: "noise", freq: 0, ms: 160, volume: 0.18 }] },
  megaStomp: { wave: "sine", freq: 130, freqEnd: 38, ms: 300, volume: 0.6, layers: [{ wave: "noise", freq: 0, ms: 170, volume: 0.42 }, { wave: "square", freq: 220, freqEnd: 70, ms: 140, volume: 0.2, duty: 0.3 }] },
  megaShrink: { wave: "triangle", freq: 700, freqEnd: 140, ms: 380, volume: 0.3, vibrato: { hz: 14, depth: 0.12 }, layers: [{ wave: "noise", freq: 0, ms: 90, volume: 0.14 }] },
  dig: { wave: "noise", freq: 0, ms: 140, volume: 0.3, layers: [{ wave: "triangle", freq: 220, freqEnd: 110, ms: 120, volume: 0.25 }] },
  key: { wave: "triangle", freq: 880, ms: 260, volume: 0.32, arp: [0, 7, 12, 19] },
  unlock: { wave: "square", freq: 330, ms: 360, volume: 0.24, arp: [0, 4, 7, 12], duty: 0.25, layers: [{ wave: "noise", freq: 0, ms: 90, volume: 0.25 }] },
  locked: { wave: "square", freq: 180, freqEnd: 150, ms: 160, volume: 0.22, duty: 0.4 },
  switchFlip: { wave: "square", freq: 700, freqEnd: 350, ms: 90, volume: 0.24, duty: 0.25, layers: [{ wave: "noise", freq: 0, ms: 50, volume: 0.25 }] },
  wallKick: { wave: "square", freq: 400, freqEnd: 820, ms: 150, volume: 0.26, duty: 0.25, layers: [{ wave: "noise", freq: 0, ms: 60, volume: 0.2 }] },

  // Hitting things
  stomp: { wave: "square", freq: 520, freqEnd: 140, ms: 130, volume: 0.32, layers: [{ wave: "noise", freq: 0, ms: 50, volume: 0.2 }] },
  enemyHit: { wave: "square", freq: 240, freqEnd: 110, ms: 110, volume: 0.28, duty: 0.3 },
  enemyDefeat: { wave: "square", freq: 600, ms: 160, volume: 0.25, arp: [0, 4, 7, 12], duty: 0.25 },
  break: { wave: "noise", freq: 0, ms: 220, volume: 0.4, layers: [{ wave: "square", freq: 130, freqEnd: 55, ms: 160, volume: 0.25 }] },
  amber: { wave: "sine", freq: 1500, ms: 180, volume: 0.35, layers: [{ wave: "triangle", freq: 2250, ms: 120, volume: 0.25 }] },
  crumble: { wave: "noise", freq: 0, ms: 420, volume: 0.25, layers: [{ wave: "sine", freq: 85, freqEnd: 40, ms: 420, volume: 0.35 }] },
  iceCrack: { wave: "noise", freq: 0, ms: 90, volume: 0.22, layers: [{ wave: "triangle", freq: 1900, freqEnd: 1300, ms: 80, volume: 0.2 }] },
  iceBreath: { wave: "noise", freq: 0, ms: 260, volume: 0.2, layers: [{ wave: "sine", freq: 1400, freqEnd: 900, ms: 240, volume: 0.15, vibrato: { hz: 22, depth: 0.1 } }] },
  freeze: { wave: "triangle", freq: 1568, ms: 300, volume: 0.28, arp: [0, 5, 12, 17], layers: [{ wave: "noise", freq: 0, ms: 80, volume: 0.18 }] },
  thaw: { wave: "sine", freq: 900, freqEnd: 300, ms: 280, volume: 0.22, layers: [{ wave: "noise", freq: 0, ms: 200, volume: 0.12 }] },
  snowballBurst: { wave: "noise", freq: 0, ms: 200, volume: 0.28, layers: [{ wave: "sine", freq: 220, freqEnd: 90, ms: 160, volume: 0.2 }] },
  gust: { wave: "noise", freq: 0, ms: 750, volume: 0.16, layers: [{ wave: "sine", freq: 260, freqEnd: 620, ms: 750, volume: 0.07, vibrato: { hz: 5, depth: 0.15 } }] },
  rumble: { wave: "noise", freq: 0, ms: 900, volume: 0.22, layers: [{ wave: "sine", freq: 55, freqEnd: 40, ms: 900, volume: 0.3, vibrato: { hz: 9, depth: 0.2 } }] },
  icicleCrack: { wave: "triangle", freq: 2100, freqEnd: 1700, ms: 160, volume: 0.18, vibrato: { hz: 30, depth: 0.08 } },
  icicleShatter: { wave: "noise", freq: 0, ms: 260, volume: 0.3, layers: [{ wave: "triangle", freq: 2600, freqEnd: 900, ms: 220, volume: 0.22, arp: [0, 7, -5] }] },
  iceBreak: { wave: "noise", freq: 0, ms: 320, volume: 0.32, layers: [{ wave: "triangle", freq: 2400, freqEnd: 600, ms: 260, volume: 0.22, arp: [0, -5, -12] }] },
  // World 5's terrain: a soft puff landing on a cloud, a balloon platform's squeaky wobble, and its pop
  cloudPuff: { wave: "noise", freq: 0, ms: 110, volume: 0.12, layers: [{ wave: "sine", freq: 420, freqEnd: 260, ms: 110, volume: 0.1 }] },
  skyBalloonWobble: { wave: "triangle", freq: 640, freqEnd: 760, ms: 160, volume: 0.14, vibrato: { hz: 30, depth: 0.12 } },
  skyBalloonPop: { wave: "noise", freq: 0, ms: 130, volume: 0.34, layers: [{ wave: "square", freq: 900, freqEnd: 180, ms: 90, volume: 0.2, duty: 0.3 }] },
  bounce: { wave: "sine", freq: 190, freqEnd: 720, ms: 260, volume: 0.45, vibrato: { hz: 18, depth: 0.12 } },

  // Pickups
  coin: { wave: "triangle", freq: 1046, ms: 170, volume: 0.32, arp: [0, 4, 7, 12] },
  egg: {
    wave: "triangle",
    freq: 523,
    ms: 760,
    volume: 0.42,
    arp: [0, 4, 7, 12, 16, 19, 24, 24],
    layers: [{ wave: "sine", freq: 262, ms: 760, volume: 0.25, arp: [0, 0, 7, 7, 12, 12, 12, 12] }],
  },
  powerUp: { wave: "square", freq: 262, ms: 620, volume: 0.26, arp: [0, 4, 7, 12, 7, 12, 16, 19], duty: 0.25 },
  heal: { wave: "sine", freq: 660, ms: 420, volume: 0.38, arp: [0, 5, 9, 12] },
  // A timed power running out: a soft tick each second of its last 3, and a sagging fizzle when it ends
  powerTick: { wave: "square", freq: 1500, freqEnd: 1300, ms: 50, volume: 0.16, duty: 0.2 },
  powerFizzle: { wave: "triangle", freq: 640, freqEnd: 150, ms: 300, volume: 0.3, vibrato: { hz: 18, depth: 0.1 }, layers: [{ wave: "noise", freq: 0, ms: 140, volume: 0.14 }] },
  checkpoint: { wave: "triangle", freq: 659, ms: 420, volume: 0.36, arp: [0, 5, 12] },

  // Minions
  peelThrow: { wave: "noise", freq: 0, ms: 90, volume: 0.16, layers: [{ wave: "sine", freq: 820, freqEnd: 420, ms: 90, volume: 0.2 }] },
  crownAim: { wave: "sine", freq: 400, freqEnd: 950, ms: 460, volume: 0.18, vibrato: { hz: 14, depth: 0.04 } },
  magicShot: { wave: "sine", freq: 700, freqEnd: 1400, ms: 230, volume: 0.24, vibrato: { hz: 25, depth: 0.1 } },
  // Lagoon minions: the shark's lunge is a quick rising whoosh with a chomp; the Puffnana inflates with a squeaky swell
  sharkLunge: { wave: "noise", freq: 0, ms: 240, volume: 0.24, layers: [{ wave: "saw", freq: 160, freqEnd: 420, ms: 220, volume: 0.16 }, { wave: "square", freq: 220, freqEnd: 90, ms: 70, volume: 0.2, duty: 0.3 }] },
  puff: { wave: "sine", freq: 300, freqEnd: 760, ms: 300, volume: 0.26, vibrato: { hz: 22, depth: 0.07 }, layers: [{ wave: "noise", freq: 0, ms: 120, volume: 0.12 }] },
  // A stranded shark's wet slap, the Puffnana letting its air out, a cannonball plunking under
  flop: { wave: "noise", freq: 0, ms: 110, volume: 0.2, layers: [{ wave: "sine", freq: 200, freqEnd: 90, ms: 100, volume: 0.3 }] },
  deflate: { wave: "sine", freq: 700, freqEnd: 240, ms: 280, volume: 0.22, vibrato: { hz: 26, depth: 0.08 } },
  plunk: { wave: "sine", freq: 520, freqEnd: 150, ms: 180, volume: 0.28, layers: [{ wave: "noise", freq: 0, ms: 70, volume: 0.14 }] },
  // Sky minions: a Bananacopter's propeller whirr (a low buzzing chop), and a balloon popping (a sharp snap with a squeaky rush of air)
  propeller: { wave: "saw", freq: 95, freqEnd: 120, ms: 230, volume: 0.11, vibrato: { hz: 38, depth: 0.22 }, layers: [{ wave: "noise", freq: 0, ms: 200, volume: 0.06 }] },
  balloonPop: { wave: "noise", freq: 0, ms: 110, volume: 0.34, layers: [{ wave: "square", freq: 1000, freqEnd: 180, ms: 70, volume: 0.14 }, { wave: "sine", freq: 520, freqEnd: 760, ms: 160, volume: 0.1 }] },
  minionAlert: { wave: "square", freq: 880, ms: 90, volume: 0.18, arp: [0, 5], duty: 0.2 },
  // Goat Keep: the Screamer's huge, wobbly "MAAAAAHHH" (a rising then cracking bleat)
  goatScream: {
    wave: "saw",
    freq: 520,
    freqEnd: 300,
    ms: 950,
    volume: 0.34,
    attackMs: 20,
    vibrato: { hz: 11, depth: 0.14 },
    layers: [
      { wave: "square", freq: 780, freqEnd: 420, ms: 950, volume: 0.16, duty: 0.3, vibrato: { hz: 13, depth: 0.12 } },
      { wave: "noise", freq: 0, ms: 700, volume: 0.14 },
    ],
  },
  // Goat Keep: Cutie's tiny "meh-eh", the guard's grumpy "MEH-meh" (no dinos!) and his happy melting "maaa~"
  cutieBleat: { wave: "saw", freq: 980, freqEnd: 860, ms: 260, volume: 0.18, arp: [0, 2], vibrato: { hz: 16, depth: 0.1 } },
  // The Encore: a crowd far away screaming for the band (Brent, on the ship). Swells in, sags away; kept quiet under the music.
  "fan-scream": {
    wave: "saw",
    freq: 640,
    freqEnd: 900,
    ms: 800,
    volume: 0.07,
    attackMs: 260,
    vibrato: { hz: 9, depth: 0.05 },
    layers: [
      { wave: "saw", freq: 760, freqEnd: 1060, ms: 800, volume: 0.05, attackMs: 300, vibrato: { hz: 11, depth: 0.06 } },
      { wave: "triangle", freq: 1220, freqEnd: 1500, ms: 760, volume: 0.05, attackMs: 280, vibrato: { hz: 13, depth: 0.04 } },
      { wave: "noise", freq: 0, ms: 800, volume: 0.07, attackMs: 240 },
    ],
  },
  guardNo: { wave: "saw", freq: 220, freqEnd: 170, ms: 420, volume: 0.26, arp: [0, -3], vibrato: { hz: 8, depth: 0.1 } },
  // A goat's "baa-aah": a bleat that wobbles and drops on its second half (played faster or slower for each goat's voice)
  goatBaa: {
    wave: "saw",
    freq: 520,
    freqEnd: 430,
    ms: 420,
    volume: 0.2,
    arp: [0, -2],
    vibrato: { hz: 13, depth: 0.12 },
    layers: [{ wave: "square", duty: 0.3, freq: 260, freqEnd: 215, ms: 420, volume: 0.05 }],
  },
  guardMelt: {
    wave: "saw",
    freq: 330,
    ms: 1100,
    volume: 0.24,
    arp: [0, 4, 7, 12, 7],
    vibrato: { hz: 9, depth: 0.1 },
    layers: [{ wave: "triangle", freq: 660, ms: 1100, volume: 0.12, arp: [0, 4, 7, 12, 7] }],
  },

  // Rex
  rexTaunt: { wave: "saw", freq: 180, ms: 520, volume: 0.22, arp: [0, 3, 0, -2], vibrato: { hz: 6, depth: 0.05 } },
  rexCharge: { wave: "saw", freq: 110, freqEnd: 220, ms: 500, volume: 0.25, layers: [{ wave: "noise", freq: 0, ms: 300, volume: 0.15 }] },
  rexSlam: { wave: "sine", freq: 120, freqEnd: 35, ms: 420, volume: 0.7, layers: [{ wave: "noise", freq: 0, ms: 300, volume: 0.4 }] },
  rexHit: { wave: "square", freq: 220, freqEnd: 80, ms: 320, volume: 0.35, layers: [{ wave: "noise", freq: 0, ms: 150, volume: 0.3 }] },
  rexDefeat: { wave: "square", freq: 420, freqEnd: 60, ms: 1300, volume: 0.3, vibrato: { hz: 8, depth: 0.08 }, duty: 0.3 },
  // Captain Plantain: the cannon's boom, a ball whipped back, the low rumble of a flood or an incoming tide (one recipe for both), and his hit
  cannon: { wave: "sine", freq: 150, freqEnd: 45, ms: 380, volume: 0.6, layers: [{ wave: "noise", freq: 0, ms: 260, volume: 0.4 }] },
  reflect: { wave: "square", freq: 700, freqEnd: 1500, ms: 130, volume: 0.3, duty: 0.25, layers: [{ wave: "noise", freq: 0, ms: 60, volume: 0.25 }] },
  floodRumble: { wave: "noise", freq: 0, ms: 1400, volume: 0.3, layers: [{ wave: "sine", freq: 62, freqEnd: 40, ms: 1400, volume: 0.5, vibrato: { hz: 7, depth: 0.12 } }] },
  // His crew: a rope whooshing through the air as a pirate swings in, and a sabre slash
  ropeSwing: { wave: "noise", freq: 0, ms: 900, volume: 0.2, layers: [{ wave: "saw", freq: 180, freqEnd: 420, ms: 900, volume: 0.1, vibrato: { hz: 5, depth: 0.06 } }] },
  pirateSlash: { wave: "noise", freq: 0, ms: 180, volume: 0.25, layers: [{ wave: "saw", freq: 900, freqEnd: 260, ms: 180, volume: 0.14 }] },
  plantainHit: { wave: "square", freq: 300, freqEnd: 90, ms: 300, volume: 0.35, layers: [{ wave: "noise", freq: 0, ms: 140, volume: 0.3 }] },
  // Sky Rex: the whoosh of his dash, and his hit (a higher, huffier cousin of Rex's)
  skyRexDash: { wave: "noise", freq: 0, ms: 380, volume: 0.28, layers: [{ wave: "saw", freq: 220, freqEnd: 520, ms: 380, volume: 0.16 }] },
  skyRexHit: { wave: "square", freq: 360, freqEnd: 100, ms: 320, volume: 0.35, layers: [{ wave: "noise", freq: 0, ms: 140, volume: 0.28 }] },
  gateClose: { wave: "noise", freq: 0, ms: 650, volume: 0.32, layers: [{ wave: "square", freq: 72, freqEnd: 50, ms: 650, volume: 0.22 }] },

  // Menus & results
  menuMove: { wave: "square", freq: 660, ms: 50, volume: 0.16, duty: 0.25 },
  menuSelect: { wave: "square", freq: 523, ms: 150, volume: 0.22, arp: [0, 7], duty: 0.25 },
  pause: { wave: "triangle", freq: 440, freqEnd: 330, ms: 130, volume: 0.3 },
  victory: {
    wave: "square",
    freq: 523,
    ms: 1200,
    volume: 0.24,
    duty: 0.25,
    arp: [0, 4, 7, 12, 7, 12, 16, 24],
    layers: [{ wave: "triangle", freq: 262, ms: 1200, volume: 0.35, arp: [0, 0, 7, 7, 12, 12, 12, 12] }],
  },

  // World Hub: hatching (timings in nest.ts hatchTimeline; same feel as the Baby Lab)
  eggWobble: { wave: "triangle", freq: 180, freqEnd: 240, ms: 120, volume: 0.45 },
  eggCrack: { wave: "noise", freq: 0, ms: 90, volume: 0.45, layers: [{ wave: "square", freq: 1600, ms: 50, volume: 0.1 }] },
  eggPop: { wave: "sine", freq: 300, freqEnd: 1200, ms: 180, volume: 0.45, layers: [{ wave: "noise", freq: 0, ms: 120, volume: 0.3 }] },
  glintRare: { wave: "sine", freq: 1046, ms: 210, volume: 0.25, arp: [0, 7, 12] },
  glintSuper: { wave: "triangle", freq: 784, ms: 480, volume: 0.28, arp: [0, 4, 7, 12, 16, 19], layers: [{ wave: "noise", freq: 0, ms: 700, volume: 0.08 }] },
  hatchFanfare: { wave: "triangle", freq: 523, ms: 630, volume: 0.32, arp: [0, 4, 7, 12, 16, 19, 24] },

  // Enemies-left cues (Arni 2 preview)
  foesLeft: { wave: "square", freq: 660, ms: 200, volume: 0.22, arp: [0, 5, 9], duty: 0.25 },
  lastOne: { wave: "square", freq: 523, ms: 420, volume: 0.26, arp: [0, 7, 12, 19], duty: 0.25, layers: [{ wave: "triangle", freq: 262, ms: 420, volume: 0.3 }] },

  // Baby chirps, one per species (played faster or slower for each baby's voice)
  chirpRaptor: { wave: "square", freq: 620, freqEnd: 1100, ms: 240, volume: 0.2, arp: [0, 2], duty: 0.25 },
  chirpBolt: { wave: "square", freq: 880, ms: 180, volume: 0.18, arp: [0, 7], duty: 0.25 },
  chirpWoolly: { wave: "triangle", freq: 260, freqEnd: 340, ms: 320, volume: 0.42, vibrato: { hz: 9, depth: 0.06 } },
  chirpPlesio: { wave: "sine", freq: 480, freqEnd: 760, ms: 260, volume: 0.42, vibrato: { hz: 16, depth: 0.06 } },
  chirpPtero: { wave: "saw", freq: 1300, freqEnd: 760, ms: 200, volume: 0.16 },
  chirpGoat: { wave: "saw", freq: 420, freqEnd: 380, ms: 360, volume: 0.2, vibrato: { hz: 7, depth: 0.06 } },
  chirpParasaur: { wave: "square", freq: 392, ms: 330, volume: 0.18, arp: [0, 0, 7], duty: 0.35, vibrato: { hz: 6, depth: 0.02 } },
  // The special-edition buddies: a bright little "hee-hee!"
  chirpFriend: { wave: "triangle", freq: 660, ms: 280, volume: 0.32, arp: [0, 5, 0, 9], vibrato: { hz: 12, depth: 0.03 } },
  // Rocco's roar beam: a rising ping per tummy light (played faster each time), a big roar, then the beam
  roccoPing: { wave: "sine", freq: 660, freqEnd: 880, ms: 150, volume: 0.32, layers: [{ wave: "triangle", freq: 1320, ms: 120, volume: 0.12 }] },
  roccoRoar: { wave: "saw", freq: 150, freqEnd: 60, ms: 520, volume: 0.42, vibrato: { hz: 22, depth: 0.12 }, layers: [{ wave: "noise", freq: 0, ms: 420, volume: 0.28 }, { wave: "square", freq: 90, freqEnd: 45, ms: 480, volume: 0.2, duty: 0.3 }] },
  roccoBeam: { wave: "saw", freq: 220, freqEnd: 880, ms: 900, volume: 0.28, vibrato: { hz: 40, depth: 0.05 }, layers: [{ wave: "noise", freq: 0, ms: 900, volume: 0.2 }, { wave: "sine", freq: 110, freqEnd: 330, ms: 900, volume: 0.3 }] },
  chirpRocco: { wave: "triangle", freq: 523, ms: 630, volume: 0.3, arp: [0, 4, 7, 12, 7, 12, 16] },
} satisfies Record<string, SfxRecipe>;

export type SoundId = keyof typeof SFX;
export const SFX_IDS = Object.keys(SFX) as SoundId[];

/** Each baby species' chirp. */
export const CHIRPS: Record<BabySpecies, SoundId> = {
  raptor: "chirpRaptor",
  bolt: "chirpBolt",
  woolly: "chirpWoolly",
  plesio: "chirpPlesio",
  ptero: "chirpPtero",
  goat: "chirpGoat",
  parasaur: "chirpParasaur",
  golden: "chirpRocco",
  friend: "chirpFriend",
};
