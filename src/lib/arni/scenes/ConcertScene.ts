import Phaser from "phaser";
import type { SoundBank } from "../audio/SoundBank.js";
import { BRENT_NAME } from "../brent.js";
import {
  AMP_X,
  ARNI_X,
  COUNT_IN_BEATS,
  HIT_X,
  HOUSE_LIGHT,
  LANE_PAD_X,
  LANE_PAD_Y,
  LANE_Y,
  LESSON,
  NOTE_UP,
  ROLL_SPEED,
  SONG_LENGTH_S,
  beatLength,
  bigMoment,
  brentFrame,
  concertResults,
  concertScoreCard,
  countInLabel,
  crowdFrame,
  finishConcert,
  formatScore,
  hopLane,
  isStrumSide,
  keyAction,
  laneForThumb,
  lessonStrum,
  lighting,
  noteX,
  nextLane,
  shouldStopMusic,
  tailLength,
  visibleNotes,
} from "../concert.js";
import { CONCERT_ART } from "../concertArt.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { ENCORE_CHART } from "../encoreChart.js";
import { applyHold, applyJudgement, expireMisses, matchPress, newScore, noteTime, stars, type ChartNote, type Judgement, type Lane, type ScoreState } from "../rhythm.js";
import { TARGET_SETTER } from "../levelTimes.js";
import { loadPreviewSave, updatePreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import { TARGET_CONCERT_SCORE } from "../targetTimes.js";
import { TOUCH_BUTTONS } from "../touch.js";
import { goatSkinLoaded } from "./BootScene.js";
import { TOUCH_MODE_KEY, isTouchMode } from "./HudScene.js";
import type { LevelStartData } from "./LevelScene.js";
import type { PauseStartData } from "./PauseScene.js";
import { sound, soundBank } from "./sound.js";
import { Outfit, lookOf } from "./systems/Outfit.js";

const FONT = "system-ui, sans-serif";
/** Tall, heavy poster lettering for the show itself (each of our devices has one of these). */
const POSTER = 'Impact, "HelveticaNeue-CondensedBlack", "Roboto Condensed", system-ui, sans-serif';
const CX = VIEW_WIDTH / 2;
/** The results card's scores are centred here (from the card's middle), right of Brent. */
const RESULTS_X = 130;
/** The middle of the stage left of the amps. */
const STAGE_CX = AMP_X / 2 + 60;
const AMBER = 0xffb45a;
const RED = 0xff3b22;
/** With audio still locked this long after the banner, ask for a tap. */
const WAIT_HINT_MS = 1500;
/** Changing catwalk takes this long to watch; it counts at once. */
const HOP_S = 0.13;
/** The crowd roars at these combos. */
const ROAR_COMBOS = [10, 25, 50, 75];

const WALK = "concert-walk";
const EMBER = "concert-ember";
const SCRAP = "concert-scrap";
/** Arni's guitar in the mix after a miss, until he plays again: nearly gone. */
const PART_DROPPED = 0.12;
/** In the lesson a note rolls in from here, and waits in the ring. */
const LESSON_FROM = HIT_X + 430;
const LESSON_ROLL_S = 1.3;
/** Letting go a touch early still finishes a long note. */
const HOLD_SLACK_S = 0.12;

type Stage = "wake" | "banner" | "ready" | "lesson" | "count" | "wait" | "play" | "over" | "results";

export interface ConcertStartData {
  /** Came through the painting (spinIntoConcert): wake up from white. */
  transition?: boolean;
}

/**
 * The Encore concert (preview only): Brent and the band play, and Arni is up
 * on stage with a guitar, running on three moving catwalks. Notes (guitar
 * picks) roll out of the amps into the ring by his guitar, and he strums each
 * one on the beat, holding the long ones. The lead and the big chords are his
 * part: miss and they drop out of the song, play and they're back. Strums are
 * judged against the song's audio clock (SoundBank.songTime), never the frame
 * clock.
 *
 * SPACE strums, UP / DOWN change catwalk. On a touch screen the right half is
 * all STRUM, and the left thumb goes to the catwalk it is level with. A short
 * lesson before the song waits for each of these to be done once.
 *
 * You can't fail: a miss only costs stars. At the end Brent hands over the VIP
 * backstage pass (concertDone is saved when the card shows) and Arni goes back
 * to the hub. Geometry, timing and words are in concert.ts and rhythm.ts.
 */
export class ConcertScene extends Phaser.Scene {
  private stage: Stage = "wake";
  /** Notes judged (played or missed), and the ones finished with and gone. */
  private resolved = new Set<number>();
  private done = new Set<number>();
  /** The long note being held: its index, and when it began and ends (song time). */
  private holding: { i: number; from: number; to: number } | null = null;
  private score: ScoreState = newScore();
  private notes = new Map<number, Phaser.GameObjects.Container>();
  private walks: Phaser.GameObjects.TileSprite[] = [];
  private ampGlow: Phaser.GameObjects.Ellipse[] = [];
  private landing!: Phaser.GameObjects.Triangle;
  private brent!: Phaser.GameObjects.Image;
  private crowd!: Phaser.GameObjects.Image;
  private arni!: Phaser.GameObjects.Image;
  private outfit!: Outfit;
  private guitar!: Phaser.GameObjects.Image;
  private arm!: Phaser.GameObjects.Image;
  private ring!: Phaser.GameObjects.Arc;
  private lesson: { step: number; at: number; note: Phaser.GameObjects.Container; heldFrom: number | null; passed: boolean } | null = null;
  private flames: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private backdrop!: Phaser.GameObjects.Image;
  /** The stage again, added on top of itself: the lights blazing. */
  private blaze!: Phaser.GameObjects.Image;
  private glow = 0.4;
  /** The light on the stage now (r, g, b), easing to what the song asks for. */
  private light: [number, number, number] = [255, 194, 122];
  private phones: Phaser.GameObjects.Arc[] = [];
  private phonesUp = 0;
  private confetti!: Phaser.GameObjects.Particles.ParticleEmitter;
  private flash!: Phaser.GameObjects.Rectangle;
  private lanePads: Phaser.GameObjects.Arc[] = [];
  private touchParts: (Phaser.GameObjects.Arc | Phaser.GameObjects.Text)[] = [];
  private strumRing!: Phaser.GameObjects.Arc;
  private comboText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  /** Key events already acted on this frame: Phaser hands them all out again each time another key arrives in the same frame. */
  private seenKeys: KeyboardEvent[] = [];
  /** Strum keys that are down now (long notes). */
  private strumKeys: Record<string, boolean> = {};
  /** Milliseconds this scene has run for: unlike Phaser's clock, it doesn't jump ahead after a pause. */
  private ranMs = 0;
  private pauseButton!: Phaser.GameObjects.Image;
  /** Back from a pause and counting in: the song is still frozen. */
  private countingBack: Phaser.Time.TimerEvent | null = null;
  /** When each finger went down, as it was when the pause menu opened. */
  private downBefore: number[] = [];
  /** Fingers still down from pressing the pause menu: those aren't playing. A thumb resting since before the pause still is. */
  private menuFingers: Phaser.Input.Pointer[] = [];
  private lane: Lane = 1;
  private hopFrom = LANE_Y[1];
  /** Scene-clock seconds of the last catwalk change, strum and miss. */
  private hopAt = -9;
  private strumAt = -9;
  private missAt = -9;
  private waitedMs = 0;
  private fallbackStart = 0;
  private bigMoments = 0;
  private musicStopped = false;
  private leaving = false;
  private canLeave = false;
  private frameKey = "";
  private crowdKey = 0;

  constructor() {
    super("concert");
  }

  create(data: ConcertStartData = {}): void {
    this.stage = "wake";
    this.resolved = new Set();
    this.done = new Set();
    this.holding = null;
    this.lesson = null;
    this.strumKeys = {};
    this.ranMs = 0;
    this.countingBack = null;
    this.menuFingers = [];
    this.score = newScore();
    this.notes = new Map();
    this.walks = [];
    this.ampGlow = [];
    this.flames = [];
    this.lanePads = [];
    this.touchParts = [];
    this.seenKeys = [];
    this.lane = 1;
    this.hopFrom = LANE_Y[1];
    this.hopAt = this.strumAt = this.missAt = -9;
    this.waitedMs = 0;
    this.bigMoments = 0;
    this.musicStopped = false;
    this.leaving = false;
    this.canLeave = false;
    this.frameKey = "";
    this.crowdKey = 0;
    sound(this).stopMusic();
    this.cameras.main.setBackgroundColor("#0a0708");
    this.makeTextures();

    this.phones = [];
    this.glow = 0.4;
    this.phonesUp = 0;
    this.light = [HOUSE_LIGHT >> 16, (HOUSE_LIGHT >> 8) & 255, HOUSE_LIGHT & 255];
    this.backdrop = this.add.image(CX, VIEW_HEIGHT / 2, CONCERT_ART.stage).setDisplaySize(VIEW_WIDTH, VIEW_HEIGHT).setDepth(0);
    this.flash = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, AMBER, 0).setOrigin(0).setDepth(1);
    for (const y of LANE_Y) {
      this.walks.push(this.add.tileSprite(0, y, AMP_X + 8, 32, WALK).setOrigin(0).setDepth(4));
      this.ampGlow.push(this.add.ellipse(AMP_X + 30, y - 45, 150, 110, AMBER, 0).setDepth(3));
    }
    // A mark on the next note's catwalk when Arni isn't on it: go here.
    this.landing = this.add.triangle(ARNI_X, 0, 0, 0, 40, 0, 20, 26, AMBER).setStrokeStyle(4, 0x0a0708).setDepth(9).setVisible(false);

    for (const x of [150, 440, 730]) {
      this.flames.push(
        this.add
          .particles(x, 566, EMBER, {
            lifespan: 620,
            frequency: 14,
            speedY: { min: -620, max: -380 },
            speedX: { min: -45, max: 45 },
            scale: { start: 2.6, end: 0.3 },
            alpha: { start: 0.8, end: 0 },
            tint: [0xfff0c0, AMBER, 0xff7a24, RED],
            blendMode: "ADD",
            emitting: false,
          })
          .setDepth(3),
      );
    }
    this.sparks = this.add
      .particles(0, 0, EMBER, {
        lifespan: 380,
        speed: { min: 120, max: 380 },
        angle: { min: 200, max: 340 },
        gravityY: 700,
        scale: { start: 0.7, end: 0.1 },
        tint: [0xffffff, AMBER, RED],
        blendMode: "ADD",
        emitting: false,
      })
      .setDepth(11);

    this.brent = this.add.image(1142, 600, CONCERT_ART.brentPerform1).setOrigin(0.5, 1).setScale(1.75).setDepth(9);
    this.crowd = this.add.image(CX, VIEW_HEIGHT + 34, CONCERT_ART.crowd1).setOrigin(0.5, 1).setDepth(12);
    this.blaze = this.add.image(CX, VIEW_HEIGHT / 2, CONCERT_ART.stage).setDisplaySize(this.backdrop.displayWidth, this.backdrop.displayHeight).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.backdrop.depth).setAlpha(this.glow);
    // Phone lights over the crowd's heads, for the quiet parts.
    for (let i = 0; i < 34; i++) this.phones.push(this.add.circle(20 + i * 37.5, 582 + ((i * 53) % 60), 4, 0xffffff).setStrokeStyle(9, 0xffffff, 0.22).setDepth(12.5).setAlpha(0));
    this.confetti = this.add
      .particles(0, -10, SCRAP, {
        x: { min: 0, max: VIEW_WIDTH },
        lifespan: 4200,
        frequency: 38,
        speedY: { min: 130, max: 220 },
        speedX: { min: -50, max: 50 },
        rotate: { min: 0, max: 720 },
        scaleX: { start: 1, end: 0.4 },
        tint: [0xffdf9a, 0xffffff, 0xff5c3c, 0x7f9cff],
        emitting: false,
      })
      .setDepth(6);
    this.outfit = new Outfit(this, lookOf(loadPreviewSave(gameStorage()), goatSkinLoaded(this)));
    this.arni = this.add.image(ARNI_X, LANE_Y[1], this.outfit.texture("stand")).setOrigin(0.5, 1).setDepth(10);

    this.guitar = this.add.image(0, 0, CONCERT_ART.guitar).setOrigin(0.3, 0.58).setDepth(10.6);
    this.arm = this.add.image(0, 0, CONCERT_ART.arm).setOrigin(0.1, 0.2).setDepth(10.7).setTint(this.skinColour());
    // The ring: play a note when it is in here. It is always on Arni's catwalk.
    this.ring = this.add.circle(HIT_X, 0, 36, 0x0a0708, 0.45).setStrokeStyle(6, 0xfff0d8, 0.95).setDepth(7).setVisible(false);

    const big = { fontFamily: POSTER, color: "#fff0d8", stroke: "#0a0708", strokeThickness: 10 };
    this.comboText = this.add.text(STAGE_CX, 150, "", { ...big, fontSize: "58px", color: "#ffb45a", align: "center" }).setOrigin(0.5).setDepth(14);
    this.scoreText = this.add.text(VIEW_WIDTH - 92, 24, "", { ...big, fontSize: "38px", strokeThickness: 7 }).setOrigin(1, 0).setDepth(14);
    this.banner = this.add.text(STAGE_CX, 190, "", { ...big, fontSize: "84px", align: "center", strokeThickness: 14 }).setOrigin(0.5).setDepth(20).setAlpha(0);
    this.hint = this.add.text(CX, 640, "", { ...big, fontSize: "32px", strokeThickness: 8 }).setOrigin(0.5).setDepth(20);
    this.makeTouchControls();
    this.pauseButton = this.add.image(VIEW_WIDTH - 20, 20, "pause-button").setOrigin(1, 0).setDepth(17).setInteractive({ useHandCursor: true });
    this.pauseButton.on("pointerdown", () => this.openPause());

    if (this.input.manager.pointersTotal < 4) this.input.addPointer(4 - this.input.manager.pointersTotal);
    this.input.on("pointerdown", this.onPointer, this);
    const kb = this.input.keyboard;
    kb?.on("keydown", this.onKey, this);
    // The line of help under the game is about levels: say what the keys do here instead.
    const pageHint = document.querySelector(".hint");
    const levelHint = pageHint ? pageHint.textContent : "";
    if (pageHint) pageHint.textContent = "Space strum (hold it for long notes) · ↑ ↓ change catwalk · Esc pause";
    kb?.on("keyup", this.onKeyUp, this);
    const pause = (): void => this.openPause();
    this.game.events.on(Phaser.Core.Events.BLUR, pause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off("pointerdown", this.onPointer, this);
      if (pageHint) pageHint.textContent = levelHint;
      kb?.off("keydown", this.onKey, this);
      kb?.off("keyup", this.onKeyUp, this);
      this.game.events.off(Phaser.Core.Events.BLUR, pause);
      sound(this).stopMusic();
      soundBank(this)?.releaseRock();
    });

    this.wakeUp(!!data.transition);
  }

  // ── Drawing the pieces ─────────────────────────────────────────

  private makeTextures(): void {
    if (this.textures.exists(WALK)) return;
    const g = this.make.graphics({}, false);
    // The catwalk: a lit steel edge over a cross-braced side. It repeats every 128 px.
    g.fillStyle(0x171314).fillRect(0, 0, 128, 24);
    g.fillStyle(0xffb45a).fillRect(0, 0, 128, 3);
    g.fillStyle(0x7d746e).fillRect(0, 3, 128, 5);
    g.fillStyle(0x4d4744).fillRect(0, 20, 128, 4);
    g.lineStyle(3, 0x4d4744);
    for (let x = 0; x < 128; x += 32) g.lineBetween(x, 20, x + 16, 8).lineBetween(x + 16, 8, x + 32, 20);
    g.generateTexture(WALK, 128, 32);
    g.clear();
    g.fillStyle(0xffffff, 0.35).fillCircle(16, 16, 15);
    g.fillStyle(0xffffff, 1).fillCircle(16, 16, 8);
    g.generateTexture(EMBER, 32, 32);
    g.clear();
    g.fillStyle(0xffffff).fillRect(0, 0, 12, 8);
    g.generateTexture(SCRAP, 12, 8);
    g.destroy();
  }

  /** Arni's own green (or whatever he is wearing), for his strumming arm. */
  private skinColour(): number {
    const key = this.arni.texture.key;
    const k = this.arni.frame.realWidth / 96;
    const c = this.textures.getPixel(Math.round(34 * k), Math.round(62 * k), key);
    return c && c.alpha > 200 ? c.color : 0x5fc93a;
  }

  /** A note: a guitar pick, with a glowing tail when it is a long one. An all-lanes chord is three red ones on one string. */
  private makeNote(n: ChartNote): Phaser.GameObjects.Container {
    const all = n.lane === "all";
    const box = this.add.container(0, n.lane === "all" ? 0 : LANE_Y[n.lane] - NOTE_UP).setDepth(8);
    const ys = all ? LANE_Y.map((y) => y - NOTE_UP) : [0];
    if (all) box.add(this.add.rectangle(0, (ys[0] + ys[2]) / 2, 10, ys[2] - ys[0], RED, 0.8).setStrokeStyle(3, 0xfff0d8, 0.7));
    for (const y of ys) {
      if (n.hold) {
        const tail = this.add.rectangle(0, y, tailLength(n, ENCORE_CHART.bpm), 20, all ? RED : AMBER, 0.75).setOrigin(0, 0.5).setStrokeStyle(3, 0xfff0d8, 0.8);
        box.add(tail.setName("tail"));
      }
      box.add(this.add.image(0, y, all ? CONCERT_ART.pickBig : CONCERT_ART.pick));
    }
    return box;
  }

  /** How much of a long note is left to hold (px). */
  private setTail(box: Phaser.GameObjects.Container, px: number): void {
    for (const t of box.getAll("name", "tail") as Phaser.GameObjects.Rectangle[]) t.setSize(Math.max(0.01, px), 20).setVisible(px > 1);
  }

  private makeTouchControls(): void {
    LANE_PAD_Y.forEach((y, i) => {
      this.lanePads.push(this.add.circle(LANE_PAD_X, y, 50, 0xffffff, 0.14).setStrokeStyle(5, 0xffffff, 0.55).setDepth(15));
      const mark = this.add.text(LANE_PAD_X, y, ["▲", "●", "▼"][i], { fontFamily: FONT, fontSize: "36px", color: "#ffffff", stroke: "#0a0708", strokeThickness: 5 }).setOrigin(0.5).setDepth(16);
      this.touchParts.push(mark);
    });
    const jump = TOUCH_BUTTONS.filter((b) => b.id === "jump")[0];
    this.strumRing = this.add.circle(jump.x, jump.y, jump.r, 0xffffff, 0.18).setStrokeStyle(6, 0xffffff, 0.7).setDepth(15);
    const label = this.add.text(jump.x, jump.y, "STRUM", { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#ffffff", stroke: "#0a0708", strokeThickness: 6 }).setOrigin(0.5).setDepth(16);
    this.touchParts.push(this.strumRing, label, ...this.lanePads);
    this.showTouchControls(isTouchMode(this.registry));
  }

  private showTouchControls(on: boolean): void {
    for (const p of this.touchParts) p.setVisible(on);
  }

  // ── The way in ─────────────────────────────────────────────────

  /** Waking up: the white fades into the stage and the crowd roars. */
  private wakeUp(fromPainting: boolean): void {
    const white = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0xffffff, fromPainting ? 1 : 0).setOrigin(0).setDepth(100);
    if (!fromPainting) this.cameras.main.fadeIn(300, 10, 7, 8);
    this.tweens.add({ targets: white, alpha: 0, duration: 900, onComplete: () => white.destroy() });
    sound(this).playCrowd("roar");
    this.time.delayedCall(1200, () => this.showBanner());
  }

  private showBanner(): void {
    this.stage = "banner";
    this.banner.setText("SHINEDOWN NATION,\nARE YOU READY?!").setAlpha(0).setScale(0.7);
    this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 350, ease: "Back.out" });
    this.showHowTo();
    this.time.delayedCall(2100, () => this.banner.setText("ARNI,\nGRAB A GUITAR!"));
    this.time.delayedCall(3500, () => {
      this.stage = "ready";
      this.waitedMs = 0;
    });
  }

  private showHowTo(): void {
    this.hint.setText(isTouchMode(this.registry) ? "◀ PICK A CATWALK          STRUM ▶" : "SPACE  strum          ▲ ▼  change catwalk");
  }

  // ── The lesson: each note waits in the ring until it is played ──

  private startLesson(step: number): void {
    this.lesson?.note.destroy();
    this.stage = "lesson";
    const l = LESSON[step];
    this.lesson = { step, at: this.seconds(), note: this.makeNote({ beat: 0, lane: l.lane, hold: l.hold }), heldFrom: null, passed: false };
    this.lesson.note.setX(LESSON_FROM);
    this.hint.setText("");
    this.banner.setFontSize(50).setText(l.text(isTouchMode(this.registry))).setAlpha(1).setScale(1);
  }

  private stepLesson(): void {
    const l = this.lesson;
    if (!l || l.passed) return;
    const def = LESSON[l.step];
    const k = Math.min(1, (this.seconds() - l.at) / LESSON_ROLL_S);
    l.note.setX(LESSON_FROM + (HIT_X - LESSON_FROM) * k);
    if (l.heldFrom !== null && def.hold) {
      const need = def.hold * beatLength();
      const held = this.seconds() - l.heldFrom;
      this.setTail(l.note, tailLength({ beat: 0, lane: def.lane, hold: def.hold * Math.max(0, 1 - held / need) }, ENCORE_CHART.bpm));
      this.holdSparks();
      if (held >= need - HOLD_SLACK_S) this.passLesson();
      else if (!this.strumHeld() || this.lane !== def.lane) {
        // Let go too soon: the note is whole again, and still waiting.
        l.heldFrom = null;
        this.setTail(l.note, tailLength({ beat: 0, lane: def.lane, hold: def.hold }, ENCORE_CHART.bpm));
        this.banner.setText("KEEP IT HELD DOWN!");
      }
    }
  }

  private strumLesson(): void {
    const l = this.lesson;
    if (!l || l.passed) return;
    const def = LESSON[l.step];
    if (!lessonStrum(def, this.lane, this.seconds() - l.at > LESSON_ROLL_S - 0.15)) {
      sound(this).playCrowd("thud", 0.5);
      return;
    }
    soundBank(this)?.playRock("guitar", "D2", def.hold ? def.hold * beatLength() : 0.7);
    if (def.hold) l.heldFrom = this.seconds();
    else this.passLesson();
  }

  private passLesson(): void {
    const l = this.lesson;
    if (!l) return;
    l.passed = true;
    this.burst(LESSON[l.step].lane, 18);
    l.note.destroy();
    sound(this).playCrowd("clap");
    this.banner.setText("ROCK ON!");
    this.time.delayedCall(700, () => {
      if (l.step + 1 < LESSON.length) {
        this.startLesson(l.step + 1);
        return;
      }
      this.lesson = null;
      this.banner.setFontSize(84);
      this.countIn(0);
    });
  }

  /** 3, 2, 1, GO! on the drummer's sticks, then the song. */
  private countIn(i: number): void {
    this.stage = "count";
    if (i >= COUNT_IN_BEATS) {
      this.banner.setAlpha(0);
      this.startSong();
      return;
    }
    this.banner.setText(countInLabel(i)).setAlpha(1).setScale(1.5);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 200, ease: "Back.out" });
    sound(this).playCrowd("stick");
    this.pulse(0.1);
    this.time.delayedCall(beatLength() * 1000, () => this.countIn(i + 1));
  }

  private startSong(): void {
    this.stage = "wait";
    this.waitedMs = 0;
    this.fallbackStart = this.seconds();
    soundBank(this)?.setArniPart(1);
    sound(this).playMusic("encore");
  }

  /** Seconds into the song on the audio clock; null until the music is really running. With no sound bank at all, a frame clock stands in. */
  private clock(): number | null {
    const bank: SoundBank | undefined = soundBank(this);
    if (!bank) return this.seconds() - this.fallbackStart - 0.05;
    return bank.songTime();
  }

  // ── Pause ──────────────────────────────────────────────────────

  /** The pause button, Esc / P, or the window losing focus. */
  private openPause(): void {
    this.strumKeys = {};
    if (this.stage === "results" || this.leaving || !this.sys.isActive() || this.scene.isActive("pause")) return;
    this.downBefore = this.input.manager.pointers.map((p) => p.downTime);
    soundBank(this)?.pauseMusic();
    sound(this).play("pause");
    this.scene.pause();
    this.scene.launch("pause", { concert: true } satisfies PauseStartData);
    this.scene.bringToTop("pause"); // this scene comes later in the game's list, so it would be drawn over the menu
  }

  /** Called by the pause menu when it closes. Mid-song, count 3, 2, 1 before the music picks up again. */
  resumeFromPause(): void {
    this.input.keyboard?.resetKeys();
    this.menuFingers = this.input.manager.pointers.filter((p, i) => p.isDown && p.downTime !== this.downBefore[i]);
    this.scene.resume();
    this.countingBack?.remove();
    this.countingBack = null;
    if (soundBank(this)?.musicPaused()) this.countBack(0);
  }

  private countBack(i: number): void {
    this.comboText.setVisible(i >= COUNT_IN_BEATS - 1); // the numbers go where the combo is
    if (i >= COUNT_IN_BEATS - 1) {
      this.countingBack = null;
      this.banner.setAlpha(0);
      soundBank(this)?.resumeMusic();
      return;
    }
    this.banner.setText(countInLabel(i)).setAlpha(1).setScale(1.5);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 200, ease: "Back.out" });
    sound(this).playCrowd("stick");
    this.countingBack = this.time.delayedCall(beatLength() * 1000, () => this.countBack(i + 1));
  }

  // ── Input ──────────────────────────────────────────────────────

  private onKey = (e: KeyboardEvent): void => {
    if (this.seenKeys.indexOf(e) >= 0) return;
    this.seenKeys.push(e);
    if (this.stage === "results") {
      if (e.code === "Enter" || e.code === "Space" || e.code === "Escape") this.leave();
      return;
    }
    if ((e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
      this.openPause();
      return;
    }
    const action = keyAction(e.code);
    if (!action) return;
    e.preventDefault();
    if (e.repeat) return;
    if (action === "strum") {
      this.strumKeys[e.code] = true;
      this.strum();
    } else this.goToLane(hopLane(this.lane, action));
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    delete this.strumKeys[e.code];
  };

  /** Is STRUM still down (a key, or a finger that landed on the right half)? */
  private strumHeld(): boolean {
    return Object.keys(this.strumKeys).length > 0 || this.input.manager.pointers.some((p) => p.isDown && this.menuFingers.indexOf(p) < 0 && isStrumSide(p.downX));
  }

  private onPointer = (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void => {
    if (over.indexOf(this.pauseButton) >= 0) return;
    if (this.stage === "results") {
      this.leave();
      return;
    }
    if (p.wasTouch && !isTouchMode(this.registry)) {
      this.registry.set(TOUCH_MODE_KEY, true);
      this.showTouchControls(true);
      if (this.stage === "banner") this.showHowTo();
    }
    if (isStrumSide(p.x)) this.strum();
    else this.goToLane(laneForThumb(p.y, this.lane));
  };

  /** A left thumb that is still down can slide to another catwalk. */
  private followThumb(): void {
    for (const p of this.input.manager.pointers) {
      if (p.isDown && this.menuFingers.indexOf(p) < 0 && !isStrumSide(p.downX)) {
        this.goToLane(laneForThumb(p.y, this.lane));
        return;
      }
    }
  }

  private seconds(): number {
    return this.ranMs / 1000;
  }

  private goToLane(lane: Lane): void {
    if (lane === this.lane || this.stage === "wake") return;
    this.hopFrom = this.walkY();
    this.lane = lane;
    this.hopAt = this.seconds();
  }

  private strum(): void {
    if (this.stage === "wake" || this.stage === "over") return;
    this.strumAt = this.seconds();
    this.tweens.add({ targets: this.strumRing, scale: { from: 0.88, to: 1 }, duration: 140 });
    if (this.stage === "lesson") return this.strumLesson();
    if (this.stage !== "play" || this.countingBack) return;
    const t = this.clock();
    if (t === null) return;
    const m = matchPress(ENCORE_CHART, this.resolved, this.lane, t);
    if (!m) {
      // Nothing there: a dead string, and no harm done.
      sound(this).playCrowd("thud", 0.35);
      return;
    }
    this.finishHold(t);
    const n = ENCORE_CHART.notes[m.index];
    this.resolved.add(m.index);
    this.judged(m.judgement);
    this.burst(this.lane, n.lane === "all" ? 24 : 12);
    if (n.hold) this.holding = { i: m.index, from: t, to: noteTime(ENCORE_CHART, n) + n.hold * beatLength() };
    else this.done.add(m.index);
  }

  /** A strum lands: sparks off the ring, and a wave of sound rolling out of it. */
  private burst(lane: Lane, sparks: number): void {
    const y = LANE_Y[lane] - NOTE_UP;
    this.sparks.emitParticleAt(HIT_X, y, sparks);
    const wave = this.add.circle(HIT_X, y, 36).setStrokeStyle(7, AMBER, 1).setDepth(7.5);
    this.tweens.add({ targets: wave, scale: 2.3, alpha: 0, duration: 260, ease: "Quad.out", onComplete: () => wave.destroy() });
  }

  private holdSparks(): void {
    if (Math.random() < 0.4) this.sparks.emitParticleAt(HIT_X, LANE_Y[this.lane] - NOTE_UP, 2);
  }

  /** A long note is over, held to the end or not: count what was held. */
  private finishHold(t: number): void {
    const h = this.holding;
    if (!h) return;
    this.holding = null;
    this.done.add(h.i);
    const whole = t >= h.to - HOLD_SLACK_S;
    this.score = applyHold(this.score, ((whole ? h.to : t) - h.from) / beatLength());
    this.scoreText.setText(String(this.score.score));
    if (whole) this.burst(this.lane, 14);
  }

  // ── Judging ────────────────────────────────────────────────────

  private judged(j: Judgement): void {
    this.score = applyJudgement(this.score, j);
    const hit = j !== "miss";
    const pop = this.add
      .text(ARNI_X - 84, LANE_Y[this.lane] - 80, hit ? `${j.toUpperCase()}!` : "MISS", {
        fontFamily: POSTER,
        fontSize: "38px",
        color: j === "perfect" ? "#ffb45a" : j === "good" ? "#fff0d8" : "#a09088",
        stroke: "#0a0708",
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(14);
    this.tweens.add({ targets: pop, y: pop.y - 40, alpha: 0, duration: 520, onComplete: () => pop.destroy() });
    if (hit) {
      this.pulse(j === "perfect" ? 0.12 : 0.06);
      soundBank(this)?.setArniPart(1);
      sound(this).playCrowd("rake", j === "perfect" ? 1 : 0.7);
      if (ROAR_COMBOS.indexOf(this.score.combo) >= 0) sound(this).playCrowd("roar", 0.6);
    }
    this.comboText.setText(this.score.combo >= 3 ? `${this.score.combo} COMBO` : "");
    if (hit && this.score.combo >= 3) this.tweens.add({ targets: this.comboText, scale: { from: 1.18, to: 1 }, duration: 160 });
    this.scoreText.setText(String(this.score.score));
  }

  private missed(i: number): void {
    this.resolved.add(i);
    this.missAt = this.seconds();
    // His part drops out of the song until he plays again.
    soundBank(this)?.setArniPart(PART_DROPPED);
    this.judged("miss");
  }

  private pulse(alpha: number): void {
    this.tweens.killTweensOf(this.flash);
    this.flash.setFillStyle(AMBER, alpha);
    this.tweens.add({ targets: this.flash, fillAlpha: { from: alpha, to: 0 }, duration: 240 });
  }

  // ── Every frame ────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    this.seenKeys.length = 0;
    this.ranMs += delta;
    if (this.menuFingers.length) this.menuFingers = this.menuFingers.filter((p) => p.isDown);
    const bank = soundBank(this);
    if (this.stage === "wake" || this.stage === "banner" || this.stage === "ready") {
      const ready = bank ? bank.prepareRock("encore") : true;
      if (this.stage === "ready") {
        if (ready) {
          this.startLesson(0);
        } else this.askForTap(delta);
      }
    }
    if (this.stage === "lesson") this.stepLesson();
    if (this.stage === "wait") {
      const t = this.clock();
      if (t !== null && t >= -0.1) {
        this.stage = "play";
        this.hint.setText("");
      } else this.askForTap(delta);
    }
    const t = this.stage === "play" || this.stage === "over" ? this.clock() : null;
    if (t !== null) {
      this.dress(t);
      if (this.stage === "play") {
        for (const i of expireMisses(ENCORE_CHART, this.resolved, t)) this.missed(i);
        // Counting back in from a pause: a long note waits too, so STRUM can be pressed again in time to keep it.
        if (this.holding && !this.countingBack) {
          if (t >= this.holding.to || !this.strumHeld() || this.offHeldLane()) this.finishHold(t);
          else this.holdSparks();
        }
        this.drawNotes(t);
      }
      if (!this.musicStopped && shouldStopMusic(t)) {
        this.musicStopped = true;
        sound(this).stopMusic();
        // The clock stops with the music: the last chord rings out, then the show is over.
        this.time.delayedCall(Math.max(0, SONG_LENGTH_S - t) * 1000 + 600, () => this.finishSong());
      }
    }
    if (this.stage !== "results" && this.stage !== "wake") this.followThumb();
    this.lightStage(t, delta);
    this.placeArni(delta);
    this.lightPads(t);
  }

  /** Audio is still locked (the first tap or key of the visit unlocks it): say so. */
  private askForTap(delta: number): void {
    this.waitedMs += delta;
    if (this.waitedMs > WAIT_HINT_MS) this.hint.setText(isTouchMode(this.registry) ? "TAP TO START THE SHOW" : "PRESS A KEY TO START THE SHOW");
  }

  /** Brent, the crowd and the flames, on the beat. */
  private dress(t: number): void {
    const f = brentFrame(t);
    if (f !== this.frameKey) {
      this.frameKey = f;
      this.brent.setTexture(f === "perform1" ? CONCERT_ART.brentPerform1 : f === "perform2" ? CONCERT_ART.brentPerform2 : CONCERT_ART.brentPerform3);
    }
    const c = crowdFrame(t);
    if (c !== this.crowdKey) {
      this.crowdKey = c;
      this.crowd.setTexture(c === 1 ? CONCERT_ART.crowd1 : CONCERT_ART.crowd2);
      // The better it's going, the higher they jump.
      this.crowd.setY(VIEW_HEIGHT + 34 - (c === 2 ? 6 + Math.min(18, this.score.combo) : 0));
    }
    const big = bigMoment(t);
    if (big > this.bigMoments) {
      this.bigMoments = big;
      for (const e of this.flames) e.start();
      this.time.delayedCall(1100, () => this.flames.forEach((e) => e.stop()));
      sound(this).playCrowd("roar", 0.7);
    }
  }

  /** Left the catwalk a long note is on. */
  private offHeldLane(): boolean {
    if (!this.holding) return false;
    const lane = ENCORE_CHART.notes[this.holding.i].lane;
    return lane !== "all" && lane !== this.lane;
  }

  /** The light show: ease the stage's colour, raise or lower the phones, let the confetti go. */
  private lightStage(t: number | null, delta: number): void {
    const want = t !== null ? lighting(t) : null;
    const over = this.stage === "over" || this.stage === "results";
    if (!want && over) return; // the last chord's light stays on
    const c = want ? want.colour : HOUSE_LIGHT;
    const k = Math.min(1, delta / 180);
    [c >> 16, (c >> 8) & 255, c & 255].forEach((v, i) => (this.light[i] += (v - this.light[i]) * k));
    const tint = (Math.round(this.light[0]) << 16) | (Math.round(this.light[1]) << 8) | Math.round(this.light[2]);
    this.backdrop.setTint(tint);
    this.glow += ((want ? want.glow : 0.4) - this.glow) * k;
    // The blaze breathes with the beat.
    const beat = t !== null && t > 0 ? (t / beatLength()) % 1 : 1;
    this.blaze.setTint(tint).setAlpha(this.glow * (0.8 + 0.2 * (1 - beat)));
    this.crowd.setTint(tint);
    this.phonesUp += ((want && want.phones ? 1 : 0) - this.phonesUp) * Math.min(1, delta / 400);
    const sway = Math.sin((this.seconds() * Math.PI) / beatLength() / 2) * 9;
    this.phones.forEach((p, i) => p.setAlpha(this.phonesUp * (0.65 + 0.35 * Math.sin(i * 7 + this.seconds() * 2))).setX(20 + i * 37.5 + sway));
    if (want && want.confetti && !this.confetti.emitting) this.confetti.start();
  }

  private drawNotes(t: number): void {
    const want = visibleNotes(ENCORE_CHART, this.done, t);
    const keep = new Set(want);
    this.notes.forEach((box, i) => {
      if (keep.has(i)) return;
      box.destroy();
      this.notes.delete(i);
    });
    const glow = [0, 0, 0];
    for (const i of want) {
      const n = ENCORE_CHART.notes[i];
      let box = this.notes.get(i);
      if (!box) {
        box = this.makeNote(n);
        this.notes.set(i, box);
      }
      const held = this.holding && this.holding.i === i ? this.holding : null;
      const x = held ? HIT_X : noteX(noteTime(ENCORE_CHART, n), t);
      if (held) this.setTail(box, (held.to - t) * ROLL_SPEED);
      const missed = this.resolved.has(i) && !held;
      box.setX(x).setAlpha(missed ? 0.25 : Math.min(1, Math.max(0, (AMP_X + 10 - x) / 50)));
      const out = Math.max(0, 1 - (AMP_X - x) / 90);
      if (n.lane === "all") for (let l = 0; l < 3; l++) glow[l] = Math.max(glow[l], out);
      else glow[n.lane] = Math.max(glow[n.lane], out);
    }
    this.ampGlow.forEach((e, l) => e.setFillStyle(AMBER, 0.45 * glow[l]));
  }

  /** Where the ground is under Arni, part-way between catwalks while he hops across. */
  private walkY(): number {
    const k = Math.min(1, (this.seconds() - this.hopAt) / HOP_S);
    return this.hopFrom + (LANE_Y[this.lane] - this.hopFrom) * k * (2 - k);
  }

  private placeArni(delta: number): void {
    const now = this.seconds();
    // The catwalks roll with the notes, so he is always running.
    if (this.stage !== "results" && this.stage !== "over" && !this.countingBack) for (const w of this.walks) w.tilePositionX += (ROLL_SPEED * delta) / 1000;
    const still = this.stage === "over" || this.stage === "results" || !!this.countingBack;
    const stride = still ? 0 : Math.sin((now * 2 * Math.PI) / beatLength());
    const since = now - this.strumAt;
    /** 1 as he strikes the strings, easing to 0. A long note keeps him leaning back into it. */
    const hit = since < 0.22 ? 1 - since / 0.22 : 0;
    const leaning = this.holding || this.lesson?.heldFrom ? 1 : hit;
    const sad = now - this.missAt < 0.3 ? 1 : 0;
    const angle = leaning * -12 + (leaning ? 0 : stride * 4) + sad * 7;
    const y = this.walkY() + 5 - Math.abs(stride) * 5 - hit * 9;
    this.arni.setPosition(ARNI_X, y).setAngle(angle).setScale(1, 1 - Math.abs(stride) * 0.03);
    this.outfit.sync(this.arni, "stand", 1, this.stage === "play", false);
    // The guitar hangs at his belly and turns with him; his arm swings down across the strings.
    const r = (angle * Math.PI) / 180;
    const hang = (dx: number, dy: number): [number, number] => [ARNI_X + dx * Math.cos(r) - dy * Math.sin(r), y + dx * Math.sin(r) + dy * Math.cos(r)];
    const [gx, gy] = hang(6, -31);
    this.guitar.setPosition(gx, gy).setAngle(angle - 14 - hit * 5);
    const [ax, ay] = hang(-8, -46);
    this.arm.setPosition(ax, ay).setAngle(angle + (hit > 0 ? 28 - hit * 55 : this.holding ? Math.sin(now * 38) * 14 : stride * 5));
    const t = this.stage === "play" ? this.clock() : null;
    const beat = t !== null && t > 0 ? (t / beatLength()) % 1 : 1;
    this.ring
      .setVisible(this.stage === "lesson" || this.stage === "count" || this.stage === "wait" || this.stage === "play")
      .setPosition(HIT_X, this.walkY() - NOTE_UP)
      .setScale(1 + 0.12 * Math.max(0, 1 - beat * 3))
      .setStrokeStyle(6, sad ? 0x8a7a72 : hit ? AMBER : 0xfff0d8, 0.95);
  }

  /** Light the lane pad Arni is on, and point at the next note's catwalk when it's another one. */
  private lightPads(t: number | null): void {
    const next = t !== null && this.stage === "play" ? nextLane(ENCORE_CHART, this.resolved, t) : this.lesson && !this.lesson.passed ? LESSON[this.lesson.step].lane : null;
    const away = next !== null && next !== this.lane;
    const throb = 0.5 + 0.5 * Math.sin(this.seconds() * 12);
    this.landing.setVisible(away);
    if (away) this.landing.setPosition(ARNI_X, LANE_Y[next] - 34 - throb * 10);
    this.lanePads.forEach((p, i) => {
      if (i === this.lane) p.setFillStyle(AMBER, 0.6).setStrokeStyle(5, 0xffffff, 0.95);
      else if (i === next) p.setFillStyle(AMBER, 0.12 + 0.3 * throb).setStrokeStyle(6, AMBER, 1);
      else p.setFillStyle(0xffffff, 0.12).setStrokeStyle(5, 0xffffff, 0.45);
    });
  }

  // ── The end ────────────────────────────────────────────────────

  private finishSong(): void {
    if (this.stage === "over" || this.stage === "results") return;
    this.stage = "over";
    this.notes.forEach((d) => d.destroy());
    this.notes.clear();
    this.landing.setVisible(false);
    this.comboText.setText("");
    this.banner.setText("ENCORE!").setAlpha(1).setScale(0.6);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: "Back.out" });
    sound(this).playCrowd("roar", 1.3);
    this.time.delayedCall(1800, () => this.showResults());
  }

  private showResults(): void {
    this.stage = "results";
    this.confetti.stop();
    this.banner.setAlpha(0);
    this.showTouchControls(false);
    this.pauseButton.setVisible(false);
    sound(this).stopMusic();
    const prevBest = loadPreviewSave(gameStorage()).concertBest;
    updatePreviewSave(gameStorage(), (s) => finishConcert(s, this.score.score));
    const scores = concertScoreCard(this.score.score, prevBest, TARGET_CONCERT_SCORE);
    const n = stars(this.score);
    const card = this.add.container(CX, VIEW_HEIGHT / 2).setDepth(50);
    card.add(this.add.rectangle(0, 0, 1000, 560, 0x121012, 0.98).setStrokeStyle(6, AMBER));

    // Left: Brent, and the VIP backstage pass he hands over, on its lanyard.
    card.add(this.add.image(-355, -135, CONCERT_ART.brentPortrait).setScale(1.3));
    card.add(this.add.text(-355, -32, BRENT_NAME, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffb45a" }).setOrigin(0.5));
    const pass = this.add.container(-355, 140).setScale(0.9);
    const lanyard = this.add.rectangle(0, -92, 20, 54, 0xc22d12);
    const body = this.add.rectangle(0, 0, 260, 130, 0xfff1c9).setStrokeStyle(5, 0xc9902a);
    const hole = this.add.rectangle(0, -52, 46, 10, 0xc9902a);
    const vip = this.add.text(0, -26, "VIP", { fontFamily: FONT, fontSize: "46px", fontStyle: "bold", color: "#c22d12" }).setOrigin(0.5);
    const back = this.add.text(0, 16, "BACKSTAGE", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#1c1614" }).setOrigin(0.5);
    const who = this.add.text(0, 46, "ARNI", { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#c9902a" }).setOrigin(0.5);
    pass.add([lanyard, body, hole, vip, back, who]);
    card.add(pass);

    // Right: the stars, Brent's line, and this show's score, the biggest thing on the card.
    const label = (x: number, y: number, text: string, size: number, color: string) => {
      const t = this.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: "bold", color }).setOrigin(0.5);
      card.add(t);
      return t;
    };
    let starText = "";
    for (let i = 0; i < 3; i++) starText += i < n ? "★" : "☆";
    label(RESULTS_X, -218, starText, 84, "#ffb45a");
    label(RESULTS_X, -148, concertResults(n), 28, "#ffffff");
    const big = label(RESULTS_X, -62, formatScore(this.score.score), 112, "#ffb45a").setStroke("#0a0708", 8);
    if (scores.newBest) {
      const tag = this.add.text(RESULTS_X + big.width / 2 + 78, -88, "NEW BEST!", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffffff", backgroundColor: "#c22d12", padding: { x: 10, y: 5 } }).setOrigin(0.5).setAngle(8);
      card.add(tag);
      this.tweens.add({ targets: tag, scale: { from: 1, to: 1.1 }, duration: 450, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    }
    // The scores to compare it with: the best so far, and Collin's once one is set.
    const box = (x: number, name: string, value: string, lit: boolean) => {
      card.add(this.add.rectangle(x, 44, 280, 76, 0x2a2226).setStrokeStyle(4, lit ? 0x6fd36a : 0x6a5a50));
      label(x, 23, name, 20, "#cdbcac");
      label(x, 54, value, 34, lit ? "#8fe88a" : "#ffffff");
    };
    const { target } = scores;
    box(target ? RESULTS_X - 150 : RESULTS_X, "Your best", formatScore(scores.best), false);
    if (target) box(RESULTS_X + 150, `${TARGET_SETTER}'s score`, `${formatScore(target.score)}${target.beaten ? " ✓" : ""}`, target.beaten);
    // How it went: a number over each word.
    const counts: [string, number, string][] = [
      ["Perfect", this.score.perfect, "#ffb45a"],
      ["Good", this.score.good, "#ffffff"],
      ["Missed", this.score.miss, "#b8a898"],
      ["Best combo", this.score.bestCombo, "#ffffff"],
    ];
    counts.forEach(([name, value, color], i) => {
      const x = RESULTS_X + (i - 1.5) * 150;
      label(x, 122, String(value), 36, color);
      label(x, 154, name, 20, "#cdbcac");
    });
    label(RESULTS_X, 225, isTouchMode(this.registry) ? "Tap to go back" : "Press ENTER or tap to go back", 26, "#ffffff").setBackgroundColor("#c22d12").setPadding(18, 8);
    card.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 350, ease: "Back.out" });
    this.tweens.add({ targets: pass, angle: { from: -6, to: 6 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    sound(this).playCrowd("roar");
    this.time.delayedCall(900, () => (this.canLeave = true));
  }

  private leave(): void {
    if (this.leaving || !this.canLeave) return;
    this.leaving = true;
    sound(this).play("menuSelect");
    this.cameras.main.fadeOut(400, 10, 7, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start("level", { hub: { atBrent: true } } satisfies LevelStartData);
    });
  }
}
