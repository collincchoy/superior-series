/**
 * Goat mode's sound effects (Arni 2 preview): every sound becomes a bleat.
 * A bleat is a buzzy saw voice with a fast wobble; each sound effect gets a
 * voice (a short high "meh" for a jump, an indignant "MEHH" when hurt, a deep
 * bellow for the boss) that keeps roughly the original's length, and the
 * happy jingles keep their own melody, sung as a run of bleats.
 * Music doesn't change. Pure, so it's unit-tested; SoundBank plays it.
 */
import { SFX, type SoundId } from "./sfx.js";
import type { SfxRecipe } from "./synth.js";

export type BleatVoice = "tiny" | "hop" | "meh" | "grunt" | "happy" | "ouch" | "sad" | "bellow" | "kid";

/** Which bleat each sound effect becomes. A sound left out gets a plain "meh". */
export const BLEAT_VOICE: Partial<Record<SoundId, BleatVoice>> = {
  // Arni moves
  jump: "hop",
  chargedJump: "hop",
  chargeReady: "tiny",
  land: "grunt",
  slide: "grunt",
  whip: "grunt",
  sword: "grunt",
  pound: "grunt",
  fireball: "meh",
  hurt: "ouch",
  death: "sad",
  respawn: "happy",
  glide: "meh",
  cling: "tiny",
  jet: "grunt",
  dig: "grunt",
  transform: "happy",
  popBack: "hop",
  megaGrow: "bellow",
  megaStomp: "grunt",
  megaShrink: "meh",
  fins: "meh",
  splash: "grunt",
  stroke: "tiny",
  key: "happy",
  unlock: "happy",
  locked: "grunt",
  switchFlip: "tiny",
  wallKick: "hop",
  // Hitting things
  stomp: "hop",
  enemyHit: "grunt",
  enemyDefeat: "happy",
  break: "grunt",
  amber: "tiny",
  crumble: "grunt",
  iceCrack: "tiny",
  iceBreath: "meh",
  freeze: "happy",
  thaw: "meh",
  snowballBurst: "grunt",
  gust: "meh",
  goatScream: "ouch", // a Screamer is a goat already: in goat mode its scream is a big indignant MEHH
  cutieBleat: "kid",
  goatBaa: "meh",
  guardNo: "grunt",
  "fan-scream": "happy", // a far-off crowd cheering: excited bleats
  guardMelt: "happy",
  rumble: "bellow",
  cannon: "bellow",
  reflect: "hop",
  floodRumble: "bellow",
  plantainHit: "ouch",
  ropeSwing: "meh",
  pirateSlash: "grunt",
  skyRexDash: "grunt",
  skyRexHit: "ouch",
  icicleCrack: "tiny",
  icicleShatter: "grunt",
  iceBreak: "grunt",
  cloudPuff: "tiny",
  skyBalloonWobble: "tiny",
  skyBalloonPop: "meh",
  bounce: "hop",
  // Pickups
  coin: "happy",
  egg: "happy",
  powerUp: "happy",
  heal: "happy",
  powerTick: "tiny",
  powerFizzle: "sad",
  checkpoint: "happy",
  // Minions
  peelThrow: "tiny",
  crownAim: "meh",
  magicShot: "meh",
  minionAlert: "tiny",
  sharkLunge: "grunt",
  puff: "meh",
  flop: "grunt",
  deflate: "meh",
  propeller: "tiny",
  balloonPop: "tiny",
  plunk: "tiny",
  // The boss
  rexTaunt: "bellow",
  rexCharge: "bellow",
  rexSlam: "bellow",
  rexHit: "bellow",
  rexDefeat: "bellow",
  gateClose: "bellow",
  // Menus & results
  menuMove: "tiny",
  menuSelect: "happy",
  pause: "meh",
  victory: "happy",
  // Hatching
  eggWobble: "tiny",
  eggCrack: "tiny",
  eggPop: "hop",
  glintRare: "happy",
  glintSuper: "happy",
  hatchFanfare: "happy",
  // Enemies left
  foesLeft: "tiny",
  lastOne: "happy",
  // Baby chirps (played faster or slower for each baby's voice)
  chirpRaptor: "kid",
  chirpBolt: "kid",
  chirpWoolly: "kid",
  chirpPlesio: "kid",
  chirpPtero: "kid",
  chirpGoat: "kid",
  chirpParasaur: "kid",
  chirpRocco: "happy",
  chirpFriend: "happy",
  // Rocco's roar beam: a rising ping per light, a big roar, the beam
  roccoPing: "tiny",
  roccoRoar: "bellow",
  roccoBeam: "bellow",
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A rising run for a happy sound: the original's own melody if it has one. */
function rising(src: SfxRecipe): number[] {
  const arp = src.arp;
  return arp && arp.length > 1 && arp[arp.length - 1] > arp[0] ? arp.slice() : [0, 5, 12];
}

function voiced(voice: BleatVoice, src: SfxRecipe): SfxRecipe {
  const ms = src.ms;
  switch (voice) {
    case "tiny":
      return { wave: "square", duty: 0.3, freq: 1100, freqEnd: 940, ms: clamp(ms, 60, 120), volume: 0.16, vibrato: { hz: 18, depth: 0.08 } };
    case "hop":
      return {
        wave: "saw",
        freq: 880,
        freqEnd: 740,
        ms: clamp(ms, 100, 160),
        volume: 0.22,
        vibrato: { hz: 16, depth: 0.07 },
        layers: [{ wave: "square", duty: 0.25, freq: 440, freqEnd: 370, ms: clamp(ms, 100, 160), volume: 0.06 }],
      };
    case "meh":
      return { wave: "saw", freq: 620, freqEnd: 520, ms: clamp(ms, 150, 320), volume: 0.24, vibrato: { hz: 12, depth: 0.09 } };
    case "grunt":
      return { wave: "saw", freq: 300, freqEnd: 240, ms: clamp(ms, 80, 220), volume: 0.26, vibrato: { hz: 10, depth: 0.08 } };
    case "happy":
      return { wave: "saw", freq: 700, ms: clamp(ms, 160, 1000), volume: 0.22, arp: rising(src), vibrato: { hz: 14, depth: 0.07 } };
    case "ouch":
      return {
        wave: "saw",
        freq: 560,
        freqEnd: 400,
        ms: 380,
        volume: 0.34,
        vibrato: { hz: 20, depth: 0.14 },
        layers: [{ wave: "square", duty: 0.3, freq: 280, freqEnd: 200, ms: 380, volume: 0.14 }],
      };
    case "sad":
      return { wave: "saw", freq: 620, freqEnd: 160, ms: clamp(ms, 250, 1000), volume: 0.28, vibrato: { hz: 9, depth: 0.12 } };
    case "bellow":
      return {
        wave: "saw",
        freq: 130,
        freqEnd: 95,
        ms: clamp(ms, 250, 1000),
        volume: 0.34,
        vibrato: { hz: 7, depth: 0.1 },
        layers: [{ wave: "sine", freq: 65, freqEnd: 48, ms: clamp(ms, 250, 1000), volume: 0.3 }],
      };
    case "kid":
      return { wave: "saw", freq: 900, freqEnd: 820, ms: clamp(ms, 150, 320), volume: 0.2, vibrato: { hz: 15, depth: 0.1 } };
  }
}

/** The bleat that plays instead of sound effect `id` in goat mode. */
export function bleatFor(id: SoundId): SfxRecipe {
  return voiced(BLEAT_VOICE[id] ?? "meh", SFX[id]);
}
