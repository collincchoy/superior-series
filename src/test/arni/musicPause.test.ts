import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SoundBank } from "../../lib/arni/audio/SoundBank.js";
import { ENCORE_SONG } from "../../lib/arni/audio/encoreSong.js";
import { ringingAt, songEvents } from "../../lib/arni/audio/music.js";

/** Just enough Web Audio to run the scheduler: a clock we move by hand, and a list of what was started. */
class FakeParam {
  value = 0;
  setValueAtTime() {}
  setTargetAtTime() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  cancelScheduledValues() {}
}
interface Started {
  at: number;
  offset: number;
  stopAt: number;
}
const started: Started[] = [];
class FakeNode {
  gain = new FakeParam();
  threshold = new FakeParam();
  ratio = new FakeParam();
  attack = new FakeParam();
  release = new FakeParam();
  playbackRate = new FakeParam();
  buffer: unknown = null;
  onended: (() => void) | null = null;
  private me: Started | null = null;
  connect(to: unknown) {
    return to;
  }
  start(at = 0, offset = 0) {
    this.me = { at, offset, stopAt: Infinity };
    started.push(this.me);
  }
  stop(at = 0) {
    if (this.me) this.me.stopAt = at;
  }
}
let now = 0;
class FakeContext {
  state = "running";
  sampleRate = 44100;
  destination = {};
  get currentTime() {
    return now;
  }
  createGain() {
    return new FakeNode();
  }
  createDynamicsCompressor() {
    return new FakeNode();
  }
  createBufferSource() {
    return new FakeNode();
  }
  createBuffer(_ch: number, n: number) {
    const d = new Float32Array(n);
    return { getChannelData: () => d };
  }
  close() {
    this.state = "closed";
    return Promise.resolve();
  }
}

describe("ringingAt: what is still sounding when a song is paused", () => {
  it("is every note that has begun and not ended, and nothing else", () => {
    for (const t of [10, 37.1, 60, 86]) {
      const want = songEvents(ENCORE_SONG, 0, t).filter((e) => e.instrument !== "drums" && e.time + e.duration > t);
      expect(ringingAt(ENCORE_SONG, t)).toEqual(want);
    }
    expect(ringingAt(ENCORE_SONG, 86).length).toBeGreaterThan(2); // the last chord
    expect(ringingAt(ENCORE_SONG, -0.02)).toEqual([]);
  });
});

describe("pausing the concert's song", () => {
  let bank: SoundBank;
  const listeners: Record<string, () => void> = {};
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / 0.025); i++) {
      now += 0.025;
      vi.advanceTimersByTime(25);
    }
  };
  beforeEach(() => {
    vi.useFakeTimers();
    now = 100;
    started.length = 0;
    vi.stubGlobal("window", { AudioContext: FakeContext, addEventListener: (k: string, f: () => void) => (listeners[k] = f), removeEventListener: () => {} });
    vi.stubGlobal("document", { hidden: false, addEventListener: () => {}, removeEventListener: () => {} });
    bank = new SoundBank({ getItem: () => null, setItem: () => {} });
    listeners.keydown();
    bank.playMusic("encore");
    run(12);
  });
  afterEach(() => {
    bank.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("the song's clock stands still, nothing new plays, and what was sounding stops", () => {
    const at = bank.songTime()!;
    bank.pauseMusic();
    expect(bank.musicPaused()).toBe(true);
    const n = started.length;
    run(5);
    expect(bank.songTime()).toBeCloseTo(at, 6);
    expect(started.length).toBe(n);
    for (const s of started) if (s.at > 112.1) expect(s.stopAt).toBeLessThan(112.2);
  });

  it("carries on from the same moment, with the notes that were ringing", () => {
    const at = bank.songTime()!;
    bank.pauseMusic();
    run(5);
    const n = started.length;
    const ringing = ringingAt(ENCORE_SONG, at).length;
    bank.resumeMusic();
    expect(bank.musicPaused()).toBe(false);
    const picked = started.slice(n);
    expect(picked.length).toBe(ringing);
    for (const p of picked) expect(p.offset).toBeGreaterThan(0);
    run(2);
    expect(bank.songTime()!).toBeCloseTo(at + 2 - 0.05, 2);
    // Every note in that stretch is played once, on time: none twice, none lost.
    const end = bank.songTime()!;
    const due = songEvents(ENCORE_SONG, at, end).length;
    const fresh = started.slice(n + ringing).filter((s) => s.at < now - 1e-6);
    expect(Math.abs(fresh.length - due)).toBeLessThanOrEqual(1);
  });

  it("pausing twice keeps the first place, and stopping or starting a song forgets it", () => {
    const at = bank.songTime()!;
    bank.pauseMusic();
    run(1);
    bank.pauseMusic();
    expect(bank.songTime()).toBeCloseTo(at, 6);
    bank.stopMusic();
    expect(bank.musicPaused()).toBe(false);
    bank.resumeMusic();
    expect(bank.songTime()).toBeNull();
  });
});
