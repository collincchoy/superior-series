import { describe, it, expect } from "vitest";
import { SONGS, noteToFreq } from "../../lib/arni/audio/music.js";
import { CROWD_SOUNDS, ROCK_RATE, ROCK_LEVEL, renderCrowd, renderVoice, rockVoices, voiceKey } from "../../lib/arni/audio/rockKit.js";

const rms = (d: Float32Array, a = 0, b = d.length) => {
  let s = 0;
  for (let i = a; i < b; i++) s += d[i] * d[i];
  return Math.sqrt(s / (b - a));
};
const peak = (d: Float32Array) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** Energy at one frequency (Goertzel). */
function at(d: Float32Array, hz: number): number {
  const w = (2 * Math.PI * hz) / ROCK_RATE;
  let re = 0;
  let im = 0;
  for (let i = 0; i < d.length; i++) {
    re += d[i] * Math.cos(w * i);
    im += d[i] * Math.sin(w * i);
  }
  return Math.hypot(re, im) / d.length;
}
/** The strongest frequency near `hz`, as cents away from it. */
function centsOff(d: Float32Array, hz: number): number {
  let best = 0;
  let e = -1;
  for (let c = -60; c <= 60; c += 2) {
    const v = at(d, hz * Math.pow(2, c / 1200));
    if (v > e) {
      e = v;
      best = c;
    }
  }
  return best;
}

describe("the rock band's instruments", () => {
  const all = [
    ...rockVoices(SONGS.encore).map((v) => ({ key: v.key, ch: renderVoice(v.instrument, v.note, v.seconds) })),
    ...CROWD_SOUNDS.map((id) => ({ key: id, ch: renderCrowd(id) })),
  ];

  it("every sound is stereo, clean of NaN, never clips, and starts and ends without a click", () => {
    for (const { key, ch } of all) {
      expect(ch.length, key).toBe(2);
      for (const d of ch) {
        expect(d.every(Number.isFinite), key).toBe(true);
        expect(peak(d), key).toBeLessThanOrEqual(1);
        expect(peak(d), key).toBeGreaterThan(0.2);
        expect(Math.abs(d[0]), key).toBeLessThan(0.2);
        expect(Math.abs(d[d.length - 1]), key).toBeLessThan(0.01);
      }
    }
  });

  it("is the same every time", () => {
    expect(Array.from(renderVoice("guitar", "D2", 0.3)[0])).toEqual(Array.from(renderVoice("guitar", "D2", 0.3)[0]));
  });

  it("is in tune", () => {
    expect(Math.abs(centsOff(renderVoice("clean", "A3", 1)[0], noteToFreq("A3")))).toBeLessThanOrEqual(8);
    expect(Math.abs(centsOff(renderVoice("lead", "A4", 1)[0], noteToFreq("A4")))).toBeLessThanOrEqual(10);
    expect(Math.abs(centsOff(renderVoice("bass", "D2", 1)[0], noteToFreq("D2")))).toBeLessThanOrEqual(8);
  });

  it("the guitar plays power chords (root, fifth, octave), one take on each side", () => {
    const [l, r] = renderVoice("guitar", "D2", 1);
    const between = at(l, noteToFreq("D2") * 1.22);
    expect(at(l, noteToFreq("D2"))).toBeGreaterThan(between * 4);
    expect(at(l, noteToFreq("A2"))).toBeGreaterThan(between * 4);
    expect(Array.from(l.slice(0, 2000))).not.toEqual(Array.from(r.slice(0, 2000)));
  });

  it("the distorted guitar sustains where the clean one dies away; the palm mute chokes", () => {
    const held = (d: Float32Array) => rms(d, ROCK_RATE * 0.7, ROCK_RATE * 0.9) / rms(d, 0, ROCK_RATE * 0.1);
    const guitar = held(renderVoice("guitar", "D2", 1)[0]);
    expect(guitar).toBeGreaterThan(0.4);
    expect(guitar).toBeGreaterThan(held(renderVoice("clean", "D3", 1)[0]));
    const mute = renderVoice("mute", "D2", 0.4)[0];
    expect(rms(mute, ROCK_RATE * 0.25, ROCK_RATE * 0.35)).toBeLessThan(rms(mute, 0, ROCK_RATE * 0.08) * 0.35);
  });

  it("is warm, not fizzy: little of the guitar is above 6 kHz", () => {
    const d = renderVoice("guitar", "D2", 0.5)[0];
    let diff = 0;
    for (let i = 1; i < d.length; i++) diff += (d[i] - d[i - 1]) ** 2;
    // rms slope as a frequency: the sound's centre of mass
    const centre = (Math.sqrt(diff / d.length) / rms(d)) * (ROCK_RATE / (2 * Math.PI));
    expect(centre).toBeGreaterThan(300);
    expect(centre).toBeLessThan(2600);
  });

  it("the crowd sings the note it is given, and comes in softly", () => {
    const v = renderVoice("voices", "D4", 1)[0];
    expect(Math.abs(centsOff(v, noteToFreq("D4")))).toBeLessThanOrEqual(14);
    expect(rms(v, 0, ROCK_RATE * 0.02)).toBeLessThan(rms(v, ROCK_RATE * 0.3, ROCK_RATE * 0.5) * 0.6);
  });

  it("lists each sound once, long enough for its longest note, with a level for every instrument", () => {
    const vs = rockVoices(SONGS.encore);
    expect(new Set(vs.map((v) => v.key)).size).toBe(vs.length);
    expect(vs.length).toBeLessThan(100);
    expect(vs.filter((v) => v.key === voiceKey("guitar", "D2"))[0].seconds).toBeGreaterThanOrEqual(0.5);
    for (const v of vs) expect(ROCK_LEVEL[v.instrument]).toBeGreaterThan(0);
  });
});
