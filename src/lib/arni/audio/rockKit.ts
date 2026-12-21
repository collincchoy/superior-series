/**
 * The rock band: turns notes into the sound of real-ish instruments, as raw
 * samples. Pure and deterministic (seeded noise), like synth.ts, so it is
 * unit-tested; the SoundBank copies the samples into AudioBuffers.
 *
 * Guitars and bass are plucked strings (Karplus-Strong: a burst of noise going
 * round a tuned delay line that loses its brightness as it rings). The guitar
 * then goes through an amp (heavy soft clipping, which is what makes it growl
 * and sustain) and a speaker cabinet (which takes off the fizz). Chords are
 * summed *before* the amp, as on a real guitar, and each is played twice, one
 * take left and one right: the wide "wall" of a rock record.
 */
import { noteToFreq, parsePattern, stepSeconds, type Instrument, type Song } from "./music.js";

/** Rock samples' own rate: nothing here has much above 8 kHz, and old iPads have less to render. */
export const ROCK_RATE = 32000;

export type Stereo = [Float32Array, Float32Array];

/** How loud each instrument sits in the mix (its samples peak at about 1). */
export const ROCK_LEVEL: Record<Instrument, number> = { guitar: 0.66, mute: 0.8, clean: 0.42, lead: 0.5, bass: 0.4, drums: 0.62, voices: 0.5, pad: 0.2 };

/** A struck string is let go this long before its written end, and fades over it. */
export const RELEASE_S = 0.04;

// ── Building blocks ─────────────────────────────────────────────────

function noiseFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };
}

function seedOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

type FilterKind = "low" | "high" | "peak";

/** A standard second-order filter, in place. */
function filter(d: Float32Array, kind: FilterKind, hz: number, q: number, gainDb = 0): Float32Array {
  const w = (2 * Math.PI * hz) / ROCK_RATE;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const A = Math.pow(10, gainDb / 40);
  let b0: number;
  let b1: number;
  let b2: number;
  let a0 = 1 + alpha;
  let a2 = 1 - alpha;
  const a1 = -2 * cos;
  if (kind === "low") {
    b1 = 1 - cos;
    b0 = b2 = b1 / 2;
  } else if (kind === "high") {
    b1 = -(1 + cos);
    b0 = b2 = -b1 / 2;
  } else {
    b0 = 1 + alpha * A;
    b1 = a1;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a2 = 1 - alpha / A;
  }
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < d.length; i++) {
    const x = d[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    d[i] = y;
  }
  return d;
}

function scaleTo(d: Float32Array, top: number): Float32Array {
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  if (peak > 0) for (let i = 0; i < d.length; i++) d[i] *= top / peak;
  return d;
}

/** A hair of fade-in and a short fade-out, so nothing clicks. */
function edges(d: Float32Array, outS = 0.02): Float32Array {
  const a = 24;
  for (let i = 0; i < a && i < d.length; i++) d[i] *= i / a;
  const n = Math.min(d.length, Math.floor(outS * ROCK_RATE));
  for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n;
  return d;
}

interface Pluck {
  hz: number;
  /** Seconds to ring down by 60 dB. */
  ring: number;
  /** 0 (bright) to 1 (dull): how much brightness each trip round the string loses. */
  damp: number;
  /** Pick brightness: the starting noise is low-passed here. */
  pickHz: number;
  /** Finger vibrato: fraction of the pitch, coming in after a moment. */
  vibrato?: number;
}

/** One plucked string, added into `out` at `level`. */
function pluck(out: Float32Array, p: Pluck, level: number, noise: () => number): void {
  const period = ROCK_RATE / p.hz;
  const size = Math.ceil(period * 1.05) + 4;
  const line = new Float32Array(size);
  const n = Math.floor(period);
  const burst = new Float32Array(n);
  for (let i = 0; i < n; i++) burst[i] = noise();
  filter(burst, "low", Math.min(p.pickHz, ROCK_RATE * 0.45), 0.7);
  // Picked about a fifth of the way along: that harmonic is missing, which is what sounds "guitar".
  const at = Math.floor(n * 0.21);
  let mean = 0;
  for (let i = 0; i < n; i++) mean += line[i] = burst[i] - burst[(i + n - at) % n];
  mean /= n;
  let top = 0;
  for (let i = 0; i < n; i++) top = Math.max(top, Math.abs((line[i] -= mean)));
  for (let i = 0; i < n; i++) line[i] /= top || 1;
  const damp = p.damp * 0.5;
  const loss = Math.pow(10, -3 / (p.hz * p.ring));
  let w = n;
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    if (i < n) {
      out[i] += line[i] * level;
      continue;
    }
    let len = period - damp;
    if (p.vibrato) {
      const t = i / ROCK_RATE;
      len *= 1 + p.vibrato * Math.min(1, Math.max(0, (t - 0.18) / 0.25)) * Math.sin(2 * Math.PI * 5.4 * t);
    }
    let r = w - len;
    while (r < 0) r += size;
    const i0 = Math.floor(r);
    const f = r - i0;
    const v = line[i0 % size] * (1 - f) + line[(i0 + 1) % size] * f;
    const y = (v * (1 - damp) + last * damp) * loss;
    last = v;
    line[w] = y;
    w = (w + 1) % size;
    out[i] += y * level;
  }
}

/** Preamp, power amp and a 4x12 cabinet. */
function amp(d: Float32Array, drive: number, topHz: number): Float32Array {
  filter(d, "high", 110, 0.7); // tight lows into the gain: no flub
  filter(d, "peak", 750, 0.8, 5);
  scaleTo(d, 1);
  for (let i = 0; i < d.length; i++) d[i] = Math.tanh(drive * d[i] + 0.25) - 0.245;
  filter(d, "high", 70, 0.7);
  filter(d, "peak", 130, 1, 5); // cabinet thump
  filter(d, "peak", 420, 0.9, -4); // less honk
  filter(d, "peak", 2300, 1.1, 5); // speaker bite
  filter(d, "low", topHz, 0.75);
  filter(d, "low", topHz * 1.15, 0.6);
  return d;
}

const buffer = (seconds: number): Float32Array => new Float32Array(Math.max(64, Math.round(seconds * ROCK_RATE)));

// ── The players ─────────────────────────────────────────────────────

function powerChord(note: string, seconds: number, muted: boolean, seed: number, detune: number): Float32Array {
  const noise = noiseFrom(seed);
  const d = buffer(seconds);
  const root = noteToFreq(note) * detune;
  const string: Omit<Pluck, "hz"> = muted ? { ring: 0.32, damp: 0.95, pickHz: 2600 } : { ring: 5, damp: 0.5, pickHz: 5200 };
  pluck(d, { ...string, hz: root }, 1, noise);
  pluck(d, { ...string, hz: root * 1.4983 }, 0.8, noise);
  if (!muted) pluck(d, { ...string, hz: root * 2.001 }, 0.55, noise);
  amp(d, muted ? 7 : 13, muted ? 3600 : 4300);
  if (muted) {
    filter(d, "peak", 115, 0.9, 5); // the chug
    for (let i = 0; i < d.length; i++) d[i] *= Math.exp(-Math.max(0, i / ROCK_RATE - 0.045) / 0.07);
  }
  return edges(scaleTo(d, 0.95));
}

function leadNote(note: string, seconds: number, seed: number, detune: number): Float32Array {
  const d = buffer(seconds);
  pluck(d, { hz: noteToFreq(note) * detune, ring: 9, damp: 0.7, pickHz: 3500, vibrato: 0.006 }, 1, noiseFrom(seed));
  amp(d, 9, 3200);
  // One quiet echo, a dotted eighth later: room around the lead.
  const gap = Math.round(0.45 * ROCK_RATE);
  for (let i = d.length - 1; i >= gap; i--) d[i] += d[i - gap] * 0.18;
  return edges(scaleTo(d, 0.95));
}

function cleanNote(note: string, seconds: number, seed: number, detune: number): Float32Array {
  const d = buffer(seconds);
  pluck(d, { hz: noteToFreq(note) * detune, ring: 2.2, damp: 0.75, pickHz: 3800 }, 1, noiseFrom(seed));
  for (let i = 0; i < d.length; i++) d[i] = Math.tanh(1.6 * d[i]);
  filter(d, "high", 120, 0.7);
  filter(d, "low", 4200, 0.7);
  return edges(scaleTo(d, 0.9));
}

function bassNote(note: string, seconds: number, seed: number): Float32Array {
  const d = buffer(seconds);
  const hz = noteToFreq(note);
  pluck(d, { hz, ring: 3, damp: 0.85, pickHz: 2400 }, 1, noiseFrom(seed));
  // A pick bass with a bit of grit, over a solid low fundamental.
  for (let i = 0; i < d.length; i++) {
    const t = i / ROCK_RATE;
    d[i] = Math.tanh(3 * d[i]) * 0.6 + Math.sin(2 * Math.PI * hz * t) * 0.6 * Math.exp(-t / 1.4) * Math.min(1, t / 0.008);
  }
  filter(d, "low", 2000, 0.7);
  filter(d, "high", 35, 0.7);
  return edges(scaleTo(d, 0.95));
}

/** A room of people singing one open "oh": many slightly different voices through the shape of a mouth. */
function crowdNote(note: string, seconds: number, seed: number): Float32Array {
  const noise = noiseFrom(seed);
  const d = buffer(seconds);
  const hz = noteToFreq(note);
  for (let v = 0; v < 7; v++) {
    // Low and high singers together; nobody is exactly in tune, or exactly on time.
    const own = hz * (v < 3 ? 0.5 : 1) * (1 + noise() * 0.006);
    const late = 0.02 + (noise() + 1) * 0.02;
    const wobble = 4.6 + noise();
    let phase = (noise() + 1) / 2;
    for (let i = 0; i < d.length; i++) {
      const t = i / ROCK_RATE;
      phase += (own * (1 + 0.005 * Math.sin(2 * Math.PI * wobble * t + v))) / ROCK_RATE;
      if (phase >= 1) phase -= 1;
      if (t > late) d[i] += (2 * phase - 1) * Math.min(1, (t - late) / 0.09);
    }
  }
  for (let i = 0; i < d.length; i++) d[i] += noise() * 0.5 * Math.min(1, i / ROCK_RATE / 0.1); // breath
  filter(d, "peak", 480, 2.2, 13);
  filter(d, "peak", 850, 2.6, 9);
  filter(d, "peak", 2600, 2, 5);
  filter(d, "low", 1900, 0.6);
  filter(d, "high", 130, 0.7);
  return edges(scaleTo(d, 0.9), 0.06);
}

/** Strings a long way back: root, fifth and octave, swelling in. */
function padChord(note: string, seconds: number, seed: number): Float32Array {
  const noise = noiseFrom(seed);
  const d = buffer(seconds);
  for (const ratio of [1, 1.4983, 2]) {
    for (let v = 0; v < 2; v++) {
      const hz = noteToFreq(note) * ratio * (1 + noise() * 0.003);
      let phase = (noise() + 1) / 2;
      for (let i = 0; i < d.length; i++) {
        phase += hz / ROCK_RATE;
        if (phase >= 1) phase -= 1;
        d[i] += (2 * phase - 1) * Math.min(1, i / ROCK_RATE / 0.3);
      }
    }
  }
  filter(d, "low", 1300, 0.6);
  filter(d, "high", 160, 0.7);
  return edges(scaleTo(d, 0.9), 0.08);
}

/** Seconds each drum rings for. */
const DRUM_S: Record<string, number> = { k: 0.4, s: 0.5, t: 0.55, h: 0.09, o: 0.5, c: 1.9, r: 0.09, p: 0.22 };

function drum(kind: string, seed: number): Float32Array {
  if (kind === "r") return crowdSide("stick", 1);
  if (kind === "p") return crowdSide("clap", 1);
  const d = buffer(DRUM_S[kind] || 0.2);
  const noise = noiseFrom(seed);
  let phase = 0;
  const sweep = (hz: number) => Math.sin((phase += (2 * Math.PI * hz) / ROCK_RATE));
  if (kind === "k" || kind === "t") {
    const [from, to, len] = kind === "k" ? [170, 50, 0.11] : [210, 88, 0.16];
    for (let i = 0; i < d.length; i++) {
      const t = i / ROCK_RATE;
      d[i] = Math.tanh(2.2 * sweep(to + (from - to) * Math.exp(-t / 0.028)) * Math.exp(-t / len)) + noise() * 0.5 * Math.exp(-t / 0.004);
    }
    filter(d, "low", 5200, 0.7);
    if (kind === "k") filter(d, "peak", 3200, 1.2, 6); // beater click
  } else if (kind === "s") {
    const wires = buffer(DRUM_S.s);
    for (let i = 0; i < wires.length; i++) {
      const t = i / ROCK_RATE;
      wires[i] = noise() * (Math.exp(-t / 0.075) + 0.16 * Math.exp(-t / 0.17)); // the snares, and the room behind them
    }
    filter(wires, "high", 700, 0.7);
    filter(wires, "low", 7000, 0.7);
    for (let i = 0; i < d.length; i++) {
      const t = i / ROCK_RATE;
      const body = Math.sin(2 * Math.PI * 188 * t) + 0.5 * Math.sin(2 * Math.PI * 331 * t);
      d[i] = Math.tanh(1.8 * (body * 0.8 * Math.exp(-t / 0.06) + wires[i]));
    }
  } else {
    // Cymbals: a few clashing high partials and a wash of noise.
    const partials = [2.0, 3.01, 4.17, 5.43, 6.79, 8.21];
    const base = kind === "c" ? 410 : 520;
    const len = kind === "h" ? 0.018 : kind === "o" ? 0.13 : 0.5;
    for (let i = 0; i < d.length; i++) {
      const t = i / ROCK_RATE;
      let metal = 0;
      for (const m of partials) metal += Math.sin(2 * Math.PI * base * m * t + m) > 0 ? 1 : -1;
      d[i] = (metal / 14 + noise() * 0.8) * Math.exp(-t / len);
    }
    filter(d, "high", kind === "c" ? 2600 : 5200, 0.7);
    filter(d, "low", 9500, 0.7);
  }
  return edges(scaleTo(d, 0.95));
}

/** Cymbals sit well under the drums, and a little to one side. */
const DRUM_PAN: Record<string, readonly [number, number]> = { h: [0.2, 0.13], o: [0.2, 0.14], c: [0.3, 0.38], t: [0.75, 0.9], r: [0.3, 0.3], p: [0.6, 0.6] };

/** One sound, both sides. `seconds` is ignored by the drums, which ring for as long as they ring. */
export function renderVoice(instrument: Instrument, note: string, seconds: number): Stereo {
  const seed = seedOf(`${instrument}:${note}`);
  switch (instrument) {
    case "guitar":
    case "mute":
      return [powerChord(note, seconds, instrument === "mute", seed, 0.9985), powerChord(note, seconds, instrument === "mute", seed + 7, 1.0015)];
    case "lead": {
      const d = leadNote(note, seconds, seed, 1);
      return [d, d.slice()];
    }
    case "clean":
      return [cleanNote(note, seconds, seed, 0.9985), cleanNote(note, seconds, seed + 7, 1.0015)];
    case "voices":
      return [crowdNote(note, seconds, seed), crowdNote(note, seconds, seed + 7)];
    case "pad":
      return [padChord(note, seconds, seed), padChord(note, seconds, seed + 7)];
    case "bass": {
      const d = bassNote(note, seconds, seed);
      return [d, d.slice()];
    }
    case "drums": {
      const d = drum(note, seed);
      const [l, r] = DRUM_PAN[note] || [1, 1];
      // Kept at full scale here (the pan is relative), so the level lives in drumLevel().
      const top = Math.max(l, r);
      return [d.map((v) => (v * l) / top), d.map((v) => (v * r) / top)];
    }
  }
}

/** A drum's level against the rest of the kit. */
export function voiceLevel(instrument: Instrument, note: string): number {
  const pan = instrument === "drums" ? DRUM_PAN[note] : undefined;
  return ROCK_LEVEL[instrument] * (pan ? Math.max(pan[0], pan[1]) : 1);
}

// ── What a song needs ───────────────────────────────────────────────

export interface RockVoice {
  key: string;
  instrument: Instrument;
  note: string;
  /** Long enough for its longest note in the song. */
  seconds: number;
}

export const voiceKey = (instrument: Instrument, note: string): string => `${instrument}:${note}`;

/** Every sound a song plays, once each. */
export function rockVoices(song: Song): RockVoice[] {
  const step = stepSeconds(song);
  const out: RockVoice[] = [];
  const seen: Record<string, RockVoice> = {};
  for (const t of song.tracks) {
    for (const n of parsePattern(t.pattern)) {
      const key = voiceKey(t.instrument, n.note);
      const seconds = n.steps * step + RELEASE_S;
      const have = seen[key];
      if (have) have.seconds = Math.max(have.seconds, seconds);
      else out.push((seen[key] = { key, instrument: t.instrument, note: n.note, seconds }));
    }
  }
  return out;
}

// ── The crowd, and the show's own sounds ────────────────────────────

export const CROWD_SOUNDS = ["roar", "clap", "stick", "thud", "rake"] as const;
/** roar: the crowd · clap: the crowd claps · stick: the drummer's count-in · thud: a strum at nothing, a dead string · rake: the pick across the strings as Arni plays */
export type CrowdSound = (typeof CROWD_SOUNDS)[number];
export const CROWD_LEVEL: Record<CrowdSound, number> = { roar: 0.5, clap: 0.4, stick: 0.6, thud: 0.4, rake: 0.3 };

export function renderCrowd(id: CrowdSound): Stereo {
  return [crowdSide(id, 1), crowdSide(id, 2)];
}

function crowdSide(id: CrowdSound, side: number): Float32Array {
  const noise = noiseFrom(seedOf(id) + side);
  if (id === "roar") {
    // Hundreds of voices shouting "yeah": noise through a mouth's two resonances, swelling and settling.
    const d = buffer(2.8);
    let flutter = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / ROCK_RATE;
      flutter += (noise() - flutter) * 0.0006;
      d[i] = noise() * Math.min(1, t / 0.25) * Math.exp(-Math.max(0, t - 0.9) / 0.6) * (1 + flutter * 8);
    }
    filter(d, "peak", 620, 1.4, 16);
    filter(d, "peak", 1250, 2, 11);
    filter(d, "high", 260, 0.7);
    filter(d, "low", 2600, 0.6);
    return edges(scaleTo(d, 0.9), 0.3);
  }
  if (id === "clap") {
    const d = buffer(0.22);
    const hands = [0, 0.007, 0.013, 0.021, 0.028].map((t) => t + (noise() + 1) * 0.003);
    for (let i = 0; i < d.length; i++) {
      const t = i / ROCK_RATE;
      let e = 0;
      for (const h of hands) if (t >= h) e += Math.exp(-(t - h) / 0.012);
      d[i] = noise() * (e + 0.25 * Math.exp(-t / 0.06));
    }
    filter(d, "peak", 1300, 1.2, 9);
    filter(d, "high", 500, 0.7);
    filter(d, "low", 4200, 0.7);
    return edges(scaleTo(d, 0.9));
  }
  if (id === "stick") {
    const d = buffer(0.09);
    for (let i = 0; i < d.length; i++) {
      const t = i / ROCK_RATE;
      d[i] = (Math.sin(2 * Math.PI * 1750 * t) + 0.6 * Math.sin(2 * Math.PI * 2630 * t)) * Math.exp(-t / 0.011) + noise() * 0.4 * Math.exp(-t / 0.003);
    }
    return edges(scaleTo(d, 0.9));
  }
  if (id === "rake") {
    // Six strings caught one after another by the pick, damped at once.
    const d = buffer(0.16);
    [110, 147, 196, 247, 330, 392].forEach((hz, s) => {
      const from = Math.round(s * 0.006 * ROCK_RATE);
      const one = buffer(0.16 - s * 0.006);
      pluck(one, { hz, ring: 0.12, damp: 0.8, pickHz: 3400 }, 1, noise);
      for (let i = 0; i < one.length && i + from < d.length; i++) d[i + from] += one[i] * Math.exp(-i / ROCK_RATE / 0.035);
    });
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(1.5 * d[i]);
    filter(d, "high", 250, 0.7);
    filter(d, "low", 3600, 0.7);
    return edges(scaleTo(d, 0.9));
  }
  // thud: a dead, muffled string
  const d = buffer(0.2);
  pluck(d, { hz: 73.4, ring: 0.12, damp: 1, pickHz: 900 }, 1, noise);
  for (let i = 0; i < d.length; i++) d[i] = Math.tanh(3 * d[i]) * Math.exp(-i / ROCK_RATE / 0.05);
  filter(d, "low", 1200, 0.7);
  return edges(scaleTo(d, 0.9));
}
