/**
 * Runtime audio (Web Audio). Plays synthesized sound effects and schedules
 * chiptune music. All the sound design lives in pure modules (sfx.ts,
 * music.ts, synth.ts); this class just makes noise.
 *
 * Browsers only allow audio after a user gesture, so the AudioContext is
 * created on the first tap/click/keypress. The context is suspended while
 * the tab is hidden and closed (with every listener removed) on destroy().
 */
import { noteToFreq, ringingAt, songEvents, SONGS, type Instrument, type NoteEvent, type Song, type SongId } from "./music.js";
import { CROWD_LEVEL, RELEASE_S, ROCK_RATE, renderCrowd, renderVoice, rockVoices, voiceKey, voiceLevel, type CrowdSound, type RockVoice, type Stereo } from "./rockKit.js";
import { loadSoundSettings, storeSoundSettings, toggle, type SoundSettings } from "./settings.js";
import { bleatFor } from "./bleats.js";
import { SFX, type SoundId } from "./sfx.js";
import { renderSfx } from "./synth.js";
import type { StorageLike } from "../save.js";

const MASTER = 0.6;
const MUSIC = 0.22;
const MUSIC_DUCKED = 0.08;
/** The chase's background rumble at its loudest: low-passed, well under the music. */
const AMBIENCE_MAX = 0.16;
const AMBIENCE_CUTOFF_HZ = 140;
/** A far-off roll of thunder (the storm chase's lightning). */
const THUNDER_MAX = 0.22;
const BROWN_S = 4;
const BROWN_FADE_S = 0.05;
/** The rock band goes through its own compressor (as a record would), then up to sit above the chip tunes: at the concert the music is the point. */
const ROCK_MAKEUP = 1.9;
const SCHEDULE_EVERY_MS = 25;
const LOOKAHEAD_S = 0.15;
/** Sounds that repeat a lot get a little random pitch so they don't grate. */
const VARY: Partial<Record<SoundId, number>> = { jump: 0.05, coin: 0.04, whip: 0.08, land: 0.1, stomp: 0.05, enemyHit: 0.06 };

export class SoundBank {
  settings: SoundSettings;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxGain!: GainNode;
  private musicGain!: GainNode;
  private buffers = new Map<SoundId, AudioBuffer>();
  private bleats = new Map<SoundId, AudioBuffer>();
  /** Goat mode (Arni 2 preview): every sound effect plays as a bleat (bleats.ts). Music is unchanged. */
  goat = false;
  private noise: AudioBuffer | null = null;
  private wantSong: SongId | null = null;
  private playing: { id: SongId; start: number; until: number } | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private ducked = false;
  private destroyed = false;
  /** The chase's rumble bed: a looped brown-noise buffer through a low-pass, made on first use. */
  private bed: { gain: GainNode; src: AudioBufferSourceNode } | null = null;
  private bedLevel = 0;
  private brown: AudioBuffer | null = null;
  /** The rock band's sounds (rockKit.ts), rendered by prepareRock or on first use. */
  private rock = new Map<string, AudioBuffer>();
  private rockQueue: { song: SongId; voices: RockVoice[] } | null = null;
  private rockBus: DynamicsCompressorNode | null = null;
  /** The part Arni plays at the concert (the lead and the big chords), on its own fader into the bus. */
  private arniPart: GainNode | null = null;
  /** A paused rock song, and how far in it was. */
  private held: { id: SongId; at: number } | null = null;
  /** The rock band's notes that are sounding or about to, so a pause can stop them. */
  private live = new Set<{ src: AudioBufferSourceNode; g: GainNode }>();

  constructor(private storage: StorageLike) {
    this.settings = loadSoundSettings(storage);
    for (const ev of ["pointerdown", "keydown", "touchstart"]) window.addEventListener(ev, this.unlock, { passive: true });
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  // ── Lifecycle ──────────────────────────────────────────────────

  private unlock = (): void => {
    if (this.destroyed) return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = MASTER;
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.settings.sfx ? 1 : 0;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.settings.music ? this.musicLevel() : 0;
      this.musicGain.connect(this.master);
      this.timer = setInterval(this.schedule, SCHEDULE_EVERY_MS);
    }
    if (this.ctx.state === "suspended" && !document.hidden) void this.ctx.resume();
  };

  private onVisibility = (): void => {
    if (!this.ctx || this.ctx.state === "closed") return;
    if (document.hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  };

  destroy(): void {
    this.destroyed = true;
    for (const ev of ["pointerdown", "keydown", "touchstart"]) window.removeEventListener(ev, this.unlock);
    document.removeEventListener("visibilitychange", this.onVisibility);
    if (this.timer) clearInterval(this.timer);
    if (this.ctx && this.ctx.state !== "closed") void this.ctx.close();
    this.ctx = null;
  }

  // ── Settings ───────────────────────────────────────────────────

  toggle(which: keyof SoundSettings): SoundSettings {
    this.settings = toggle(this.settings, which);
    storeSoundSettings(this.storage, this.settings);
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.sfxGain.gain.setTargetAtTime(this.settings.sfx ? 1 : 0, t, 0.02);
      this.musicGain.gain.setTargetAtTime(this.settings.music ? this.musicLevel() : 0, t, 0.05);
    }
    return this.settings;
  }

  /** Quieter music while paused. */
  duck(on: boolean): void {
    this.ducked = on;
    if (this.ctx && this.settings.music) this.musicGain.gain.setTargetAtTime(this.musicLevel(), this.ctx.currentTime, 0.1);
    if (this.ctx && this.bed) this.bed.gain.gain.setTargetAtTime(this.bedGain(), this.ctx.currentTime, 0.1);
  }

  // ── Ambience ───────────────────────────────────────────────────

  /** The chase's low background rumble, 0 (off) to 1; it glides to the new level. Follows the sound-effects toggle, quiet while paused. */
  ambience(level: number): void {
    const v = Math.max(0, Math.min(1, level));
    if (this.bed && Math.abs(v - this.bedLevel) < 0.01 && (v > 0) === (this.bedLevel > 0)) return;
    this.bedLevel = v;
    const ctx = this.ctx;
    if (!ctx || ctx.state === "closed") return;
    if (!this.bed) {
      if (v === 0) return;
      const src = ctx.createBufferSource();
      src.buffer = this.brownBuffer();
      src.loop = true;
      src.loopEnd = BROWN_S - BROWN_FADE_S;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = AMBIENCE_CUTOFF_HZ;
      lp.Q.value = 0.4;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(lp).connect(gain).connect(this.sfxGain);
      src.start();
      this.bed = { gain, src };
    }
    this.bed.gain.gain.setTargetAtTime(this.bedGain(), ctx.currentTime, 0.4);
  }

  private bedGain(): number {
    return this.ducked ? 0 : this.bedLevel * AMBIENCE_MAX;
  }

  /** A soft, far-off roll of thunder (0..1 loud). */
  thunder(level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.settings.sfx || ctx.state !== "running" || level <= 0) return;
    const at = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.brownBuffer();
    src.playbackRate.value = 0.8 + Math.random() * 0.3;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(380, at);
    lp.frequency.exponentialRampToValueAtTime(110, at + 1.6);
    const g = ctx.createGain();
    const peak = THUNDER_MAX * Math.min(1, level);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 2);
    src.connect(lp).connect(g).connect(this.sfxGain);
    src.start(at, Math.random() * 2);
    src.stop(at + 2.05);
  }

  /** Four seconds of brown noise (a deep, soft rush: no hiss), shared by the bed and the thunder. */
  private brownBuffer(): AudioBuffer {
    if (!this.brown) {
      const ctx = this.ctx!;
      const n = Math.floor(ctx.sampleRate * BROWN_S);
      this.brown = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = this.brown.getChannelData(0);
      let last = 0;
      let peak = 0;
      for (let i = 0; i < n; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = last;
        peak = Math.max(peak, Math.abs(last));
      }
      // The start blends in from the last BROWN_FADE_S: looped to end there (loopEnd), the seam doesn't click.
      const fade = Math.floor(ctx.sampleRate * BROWN_FADE_S);
      for (let i = 0; i < fade; i++) {
        const k = i / fade;
        d[i] = d[i] * k + d[n - fade + i] * (1 - k);
      }
      const norm = peak > 0 ? 0.9 / peak : 1;
      for (let i = 0; i < n; i++) d[i] *= norm;
    }
    return this.brown;
  }

  private musicLevel(): number {
    return this.ducked ? MUSIC_DUCKED : MUSIC;
  }

  // ── Sound effects ──────────────────────────────────────────────

  /** `rate`: play faster/higher (>1) or slower/lower (<1), e.g. a baby's own voice. */
  play(id: SoundId, rate?: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.settings.sfx || ctx.state !== "running") return;
    const cache = this.goat ? this.bleats : this.buffers;
    let buf = cache.get(id);
    if (!buf) {
      const data = renderSfx(this.goat ? bleatFor(id) : SFX[id], ctx.sampleRate);
      buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buf.getChannelData(0).set(data);
      cache.set(id, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const vary = VARY[id];
    if (rate) src.playbackRate.value = rate;
    else if (vary) src.playbackRate.value = 1 + (Math.random() * 2 - 1) * vary;
    src.connect(this.sfxGain);
    src.start();
  }

  // ── Music ──────────────────────────────────────────────────────

  playMusic(id: SongId): void {
    this.wantSong = id;
    this.held = null;
    if (this.playing?.id === id) return;
    this.playing = null; // the scheduler starts the new song on its next tick
  }

  /**
   * Seconds since the current song started, on the audio clock (the clock the
   * notes are scheduled on), or null when no song is playing yet. It can be a
   * few ms negative right after playMusic(): the start is scheduled just ahead.
   * Keeps counting past the song's end (songs loop), so stop it at the end.
   */
  songTime(): number | null {
    if (this.held) return this.held.at;
    if (!this.ctx || !this.playing || !this.wantSong) return null;
    return this.ctx.currentTime - this.playing.start;
  }

  stopMusic(): void {
    this.wantSong = null;
    this.playing = null;
    this.held = null;
  }

  /** Freeze the concert's song where it is (songTime() stands still), silencing the band. Only rock songs: the others just duck. */
  pauseMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.playing) return;
    const song: Song = SONGS[this.playing.id];
    if (song.kit !== "rock") return;
    this.held = { id: this.playing.id, at: ctx.currentTime - this.playing.start };
    this.playing = null;
    const now = ctx.currentTime;
    this.live.forEach(({ src, g }) => {
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0, now, 0.012);
      src.stop(now + 0.07);
    });
    this.live.clear();
  }

  musicPaused(): boolean {
    return this.held !== null;
  }

  /** Carry on from where pauseMusic() stopped, picking up the notes that were ringing. */
  resumeMusic(): void {
    const ctx = this.ctx;
    const held = this.held;
    if (!ctx || !held) return;
    this.held = null;
    const now = ctx.currentTime + 0.05;
    this.playing = { id: held.id, start: now - held.at, until: now };
    const song = SONGS[held.id];
    for (const ev of ringingAt(song, held.at)) this.scheduleRock(ev, this.playing.start + ev.time, song, held.at - ev.time);
  }

  private schedule = (): void => {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running" || !this.wantSong || this.held) return;
    if (!this.playing) {
      const start = ctx.currentTime + 0.05;
      this.playing = { id: this.wantSong, start, until: start };
    }
    const song: Song = SONGS[this.playing.id];
    const from = this.playing.until - this.playing.start;
    const to = ctx.currentTime + LOOKAHEAD_S - this.playing.start;
    if (to <= from) return;
    for (const ev of songEvents(song, from, to)) {
      if (song.kit === "rock") this.scheduleRock(ev, this.playing.start + ev.time, song);
      else this.scheduleNote(ev, this.playing.start + ev.time);
    }
    this.playing.until = this.playing.start + to;
  };

  // ── The rock band ──────────────────────────────────────────────

  /**
   * Render a rock song's sounds ahead of time, a few milliseconds' worth per
   * call (once a frame), so it can start without a hitch. True once they're all
   * ready. False while audio is still locked: nothing can be made before the
   * first tap, so call it again.
   */
  prepareRock(id: SongId, budgetMs = 6): boolean {
    if (!this.ctx) return false;
    if (!this.rockQueue || this.rockQueue.song !== id) this.rockQueue = { song: id, voices: rockVoices(SONGS[id]) };
    const { voices } = this.rockQueue;
    const until = performance.now() + budgetMs;
    while (voices.length && performance.now() < until) this.rockBuffer(voices.pop()!);
    return voices.length === 0;
  }

  /** Let the rock band's sounds go (about 10 MB). */
  releaseRock(): void {
    this.setArniPart(1);
    this.rock.clear();
    this.rockQueue = null;
  }

  /** The concert's crowd and stage sounds; `level` scales their usual loudness. */
  playCrowd(id: CrowdSound, level = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.settings.sfx || ctx.state !== "running") return;
    let buf = this.rock.get(id);
    if (!buf) this.rock.set(id, (buf = this.stereoBuffer(renderCrowd(id))));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = CROWD_LEVEL[id] * level;
    src.connect(g).connect(this.sfxGain);
    src.start();
  }

  /** One sound from the rock band right now, let go after `seconds` (the concert's lesson). It must be one of the song's own. */
  playRock(instrument: Instrument, note: string, seconds: number): void {
    const ctx = this.ctx;
    const buf = this.rock.get(voiceKey(instrument, note));
    if (!ctx || !buf || ctx.state !== "running") return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    const at = ctx.currentTime;
    g.gain.setValueAtTime(voiceLevel(instrument, note), at);
    g.gain.setTargetAtTime(0, at + seconds, 0.06);
    src.connect(g).connect(this.rockOut());
    src.start();
  }

  /** How much of Arni's part is in the mix, 0 to 1: it drops when he misses, and comes straight back when he plays. */
  setArniPart(level: number): void {
    if (!this.ctx) return;
    this.rockOut();
    this.arniPart!.gain.setTargetAtTime(level, this.ctx.currentTime, 0.015);
  }

  private rockOut(): AudioNode {
    const ctx = this.ctx!;
    if (!this.rockBus) {
      this.rockBus = ctx.createDynamicsCompressor();
      this.rockBus.threshold.value = -12;
      this.rockBus.ratio.value = 4;
      this.rockBus.attack.value = 0.008;
      this.rockBus.release.value = 0.15;
      const makeup = ctx.createGain();
      makeup.gain.value = ROCK_MAKEUP;
      this.rockBus.connect(makeup).connect(this.musicGain);
      this.arniPart = ctx.createGain();
      this.arniPart.connect(this.rockBus);
    }
    return this.rockBus;
  }

  private stereoBuffer(data: Stereo): AudioBuffer {
    const buf = this.ctx!.createBuffer(2, data[0].length, ROCK_RATE);
    buf.getChannelData(0).set(data[0]);
    buf.getChannelData(1).set(data[1]);
    return buf;
  }

  private rockBuffer(v: RockVoice): AudioBuffer {
    let buf = this.rock.get(v.key);
    if (!buf) this.rock.set(v.key, (buf = this.stereoBuffer(renderVoice(v.instrument, v.note, v.seconds))));
    return buf;
  }

  /** `into`: join the note this many seconds after it began (coming back from a pause). */
  private scheduleRock(ev: NoteEvent, at: number, song: Song, into = 0): void {
    const ctx = this.ctx!;
    const bus = this.rockOut();
    const key = voiceKey(ev.instrument, ev.note);
    // Normally ready (prepareRock); the jukebox renders each sound as it comes up.
    const buf = this.rock.get(key) || this.rockBuffer(rockVoices(song).filter((v) => v.key === key)[0]);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    const level = voiceLevel(ev.instrument, ev.note);
    g.gain.setValueAtTime(level, at + into);
    if (ev.instrument !== "drums") {
      // Let go of the string at the end of the note.
      g.gain.setValueAtTime(level, at + ev.duration);
      g.gain.linearRampToValueAtTime(0, at + ev.duration + RELEASE_S);
    }
    src.connect(g).connect(ev.instrument === "lead" || ev.instrument === "guitar" ? this.arniPart! : bus);
    src.start(at + into, into);
    if (ev.instrument !== "drums") src.stop(at + ev.duration + RELEASE_S + 0.01);
    const voice = { src, g };
    this.live.add(voice);
    src.onended = () => this.live.delete(voice);
  }

  private scheduleNote(ev: NoteEvent, at: number): void {
    const ctx = this.ctx!;
    if (ev.instrument === "drums") return this.scheduleDrum(ev.note, at);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = ev.instrument === "lead" ? "square" : "triangle";
    osc.frequency.value = noteToFreq(ev.note);
    const peak = ev.instrument === "lead" ? 0.16 : 0.45;
    const end = at + Math.max(0.05, ev.duration * 0.92);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + 0.008);
    g.gain.exponentialRampToValueAtTime(peak * 0.5, at + Math.min(0.12, ev.duration * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0005, end);
    osc.connect(g).connect(this.musicGain);
    osc.start(at);
    osc.stop(end + 0.02);
  }

  private scheduleDrum(kind: string, at: number): void {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.connect(this.musicGain);
    if (kind === "k") {
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(150, at);
      osc.frequency.exponentialRampToValueAtTime(40, at + 0.12);
      g.gain.setValueAtTime(0.9, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.15);
      osc.connect(g);
      osc.start(at);
      osc.stop(at + 0.16);
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = kind === "h" ? 7000 : 1500;
    const len = kind === "h" ? 0.04 : 0.12;
    g.gain.setValueAtTime(kind === "h" ? 0.25 : 0.45, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + len);
    src.connect(filter).connect(g);
    src.start(at);
    src.stop(at + len + 0.01);
  }

  private noiseBuffer(): AudioBuffer {
    if (!this.noise) {
      const ctx = this.ctx!;
      const n = Math.floor(ctx.sampleRate * 0.2);
      this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }
}

/** A silent stand-in (e.g. if a scene runs without the game's SoundBank). */
export const SILENT = {
  play: () => {},
  playCrowd: () => {},
  ambience: () => {},
  thunder: () => {},
  playMusic: () => {},
  stopMusic: () => {},
  duck: () => {},
};
