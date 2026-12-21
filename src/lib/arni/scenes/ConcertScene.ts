import Phaser from "phaser";
import type { SoundBank } from "../audio/SoundBank.js";
import { BRENT_NAME } from "../brent.js";
import {
  COUNT_IN_BEATS,
  HIT_Y,
  LANE_WIDTH,
  LANE_X,
  TOP_Y,
  beatLength,
  brentFrame,
  concertResults,
  countInLabel,
  crowdFrame,
  finishConcert,
  hitLineFlash,
  laneForKeyCode,
  laneForTapX,
  noteY,
  SONG_LENGTH_S,
  shouldStopMusic,
  visibleNotes,
} from "../concert.js";
import { CONCERT_ART } from "../concertArt.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { ENCORE_CHART } from "../encoreChart.js";
import {
  applyJudgement,
  expireMisses,
  matchPress,
  newScore,
  noteTime,
  stars,
  type Judgement,
  type Lane,
  type ScoreState,
} from "../rhythm.js";
import { updatePreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";
import { sound, soundBank } from "./sound.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
const LANE_COLOURS = [0xff6a8a, 0xffd36a, 0x6ad0ff];
const NOTE_R = 34;
/** The first tap on a blocked audio context shows the hint after this long. */
const WAIT_HINT_MS = 1500;

type Stage = "wake" | "banner" | "count" | "wait" | "play" | "over" | "results";

export interface ConcertStartData {
  /** Came through the painting (spinIntoConcert): wake up from white. */
  transition?: boolean;
}

/**
 * The Encore concert (preview only): Brent performs and Arni, in the crowd,
 * plays along. Three lanes of notes fall to a hit line; LEFT / JUMP (UP or
 * SPACE) / RIGHT, or a tap on a lane, hits them, judged against the song's
 * audio clock (SoundBank.songTime), never the frame clock. You can't fail: a
 * miss only costs stars. At the end Brent hands over the VIP backstage pass
 * (concertDone is saved when the card shows) and Arni goes back to the hub.
 * Timing, lanes and words are in concert.ts and rhythm.ts.
 */
export class ConcertScene extends Phaser.Scene {
  private stage: Stage = "wake";
  private resolved = new Set<number>();
  private score: ScoreState = newScore();
  private notes = new Map<number, Phaser.GameObjects.Arc>();
  private brent!: Phaser.GameObjects.Image;
  private crowd!: Phaser.GameObjects.Image;
  private arni!: Phaser.GameObjects.Image;
  private flash!: Phaser.GameObjects.Rectangle;
  private lineGlow: Phaser.GameObjects.Rectangle[] = [];
  private comboText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private lastHit = [-9, -9, -9];
  private waitedMs = 0;
  private fallbackStart = 0;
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
    this.score = newScore();
    this.notes = new Map();
    this.lineGlow = [];
    this.lastHit = [-9, -9, -9];
    this.waitedMs = 0;
    this.musicStopped = false;
    this.leaving = false;
    this.canLeave = false;
    this.frameKey = "";
    this.crowdKey = 0;
    sound(this).stopMusic();
    this.cameras.main.setBackgroundColor("#0d0a1f");

    this.add.image(CX, VIEW_HEIGHT / 2, CONCERT_ART.stage).setDisplaySize(VIEW_WIDTH, VIEW_HEIGHT).setDepth(0);
    this.flash = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0xffffff, 0).setOrigin(0).setDepth(1);

    // The lanes: dark glass columns over the stage, a ring per lane on the hit line.
    const g = this.add.graphics().setDepth(2);
    for (let i = 0; i < 3; i++) {
      g.fillStyle(0x0d0a1f, 0.45).fillRect(LANE_X[i] - LANE_WIDTH / 2, TOP_Y - 30, LANE_WIDTH, HIT_Y - TOP_Y + 110);
      g.lineStyle(3, LANE_COLOURS[i], 0.35).strokeRect(LANE_X[i] - LANE_WIDTH / 2, TOP_Y - 30, LANE_WIDTH, HIT_Y - TOP_Y + 110);
      g.lineStyle(6, LANE_COLOURS[i], 0.95).strokeCircle(LANE_X[i], HIT_Y, NOTE_R + 4);
      const glow = this.add.rectangle(LANE_X[i], HIT_Y - 40, LANE_WIDTH, 220, LANE_COLOURS[i], 0).setDepth(2);
      this.lineGlow.push(glow);
    }

    this.brent = this.add.image(CX, 470, CONCERT_ART.brentPerform1).setOrigin(0.5, 1).setScale(1.7).setDepth(3);
    this.crowd = this.add.image(CX, VIEW_HEIGHT, CONCERT_ART.crowd1).setOrigin(0.5, 1).setDepth(5);
    this.arni = this.add.image(250, VIEW_HEIGHT + 8, CONCERT_ART.arniCrowd).setOrigin(0.5, 1).setScale(1.5).setDepth(6);

    const big = { fontFamily: FONT, fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 8 };
    this.comboText = this.add.text(1090, 330, "", { ...big, fontSize: "64px", color: "#ffd36a", align: "center" }).setOrigin(0.5).setDepth(10);
    this.scoreText = this.add.text(VIEW_WIDTH - 24, 20, "", { ...big, fontSize: "30px", strokeThickness: 5 }).setOrigin(1, 0).setDepth(10);
    this.banner = this.add.text(CX, 250, "", { ...big, fontSize: "62px", align: "center", wordWrap: { width: 1100 } }).setOrigin(0.5).setDepth(20).setAlpha(0);
    this.hint = this.add.text(CX, 660, "", { ...big, fontSize: "26px", strokeThickness: 5 }).setOrigin(0.5).setDepth(20);

    this.input.addPointer(2);
    this.input.on("pointerdown", this.onPointer, this);
    const kb = this.input.keyboard;
    kb?.on("keydown", this.onKey, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off("pointerdown", this.onPointer, this);
      kb?.off("keydown", this.onKey, this);
      sound(this).stopMusic();
    });

    this.wakeUp(!!data.transition);
  }

  // ── The way in ─────────────────────────────────────────────────

  /** Waking up: the white fades into the stage and the crowd cheers. */
  private wakeUp(fromPainting: boolean): void {
    const white = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0xffffff, fromPainting ? 1 : 0).setOrigin(0).setDepth(100);
    if (!fromPainting) this.cameras.main.fadeIn(300, 13, 10, 31);
    this.tweens.add({ targets: white, alpha: 0, duration: 900, onComplete: () => white.destroy() });
    sound(this).play("fan-scream");
    this.time.delayedCall(250, () => sound(this).play("fan-scream", 1.15));
    this.time.delayedCall(1200, () => this.showBanner());
  }

  private showBanner(): void {
    this.stage = "banner";
    this.banner.setText("Shinedown Nation,\nare you ready?!").setAlpha(0).setScale(0.7);
    this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 350, ease: "Back.out" });
    this.hint.setText(this.touchy() ? "Tap a lane in time with the notes" : "LEFT  ·  JUMP  ·  RIGHT  (or tap a lane)");
    this.time.delayedCall(2100, () => this.countIn(0));
  }

  private touchy(): boolean {
    return !!this.sys.game.device.input.touch && !this.sys.game.device.os.desktop;
  }

  /** 3, 2, 1, GO! on the beat, then the song. */
  private countIn(i: number): void {
    this.stage = "count";
    if (i >= COUNT_IN_BEATS) {
      this.banner.setAlpha(0);
      this.startSong();
      return;
    }
    this.banner.setText(countInLabel(i)).setAlpha(1).setScale(1.5);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 200, ease: "Back.out" });
    sound(this).play(i === COUNT_IN_BEATS - 1 ? "menuSelect" : "menuMove");
    this.pulse();
    this.time.delayedCall(beatLength() * 1000, () => this.countIn(i + 1));
  }

  private startSong(): void {
    this.stage = "wait";
    this.waitedMs = 0;
    this.fallbackStart = this.time.now;
    sound(this).playMusic("encore");
  }

  /** Seconds into the song on the audio clock; null until the music is really running. With no sound bank at all, a frame clock stands in. */
  private clock(): number | null {
    const bank: SoundBank | undefined = soundBank(this);
    if (!bank) return (this.time.now - this.fallbackStart) / 1000 - 0.05;
    return bank.songTime();
  }

  // ── Input ──────────────────────────────────────────────────────

  private onKey = (e: KeyboardEvent): void => {
    if (this.stage === "results") {
      if (e.code === "Enter" || e.code === "Space" || e.code === "Escape") this.leave();
      return;
    }
    const lane = laneForKeyCode(e.code);
    if (lane === null) return;
    e.preventDefault();
    if (!e.repeat) this.press(lane);
  };

  private onPointer = (p: Phaser.Input.Pointer): void => {
    if (this.stage === "results") {
      this.leave();
      return;
    }
    this.press(laneForTapX(p.x));
  };

  private press(lane: Lane): void {
    if (this.stage === "wait") {
      // A blocked audio context wakes up with this very press (SoundBank unlocks on it): ask for the song again.
      sound(this).playMusic("encore");
      return;
    }
    if (this.stage !== "play") return;
    const t = this.clock();
    if (t === null) return;
    const m = matchPress(ENCORE_CHART, this.resolved, lane, t);
    if (!m) return;
    this.lastHit[lane] = this.time.now / 1000;
    this.resolved.add(m.index);
    this.judged(m.judgement, lane);
  }

  // ── Judging ────────────────────────────────────────────────────

  private judged(j: Judgement, lane: Lane): void {
    this.score = applyJudgement(this.score, j);
    const hit = j !== "miss";
    const pop = this.add
      .text(LANE_X[lane], HIT_Y - 90, hit ? j.toUpperCase() : "MISS", {
        fontFamily: FONT,
        fontStyle: "bold",
        fontSize: "34px",
        color: j === "perfect" ? "#ffd36a" : j === "good" ? "#9dffb0" : "#c9c0e6",
        stroke: "#271f40",
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(12);
    this.tweens.add({ targets: pop, y: pop.y - 50, alpha: 0, duration: 550, onComplete: () => pop.destroy() });
    if (hit) {
      this.tweens.add({ targets: this.flash, fillAlpha: { from: j === "perfect" ? 0.2 : 0.1, to: 0 }, duration: 220 });
      this.flash.setFillStyle(LANE_COLOURS[lane], 0.2);
      sound(this).play(j === "perfect" ? "coin" : "menuMove", j === "perfect" ? 1.2 : 1);
    }
    this.comboText.setText(this.score.combo >= 3 ? `${this.score.combo}\nCOMBO` : "");
    this.scoreText.setText(String(this.score.score));
  }

  private pulse(): void {
    this.flash.setFillStyle(0xffffff, 0.2);
    this.tweens.add({ targets: this.flash, fillAlpha: { from: 0.2, to: 0 }, duration: 200 });
  }

  // ── Every frame ────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    if (this.stage === "wait") {
      const t = this.clock();
      if (t !== null && t >= -0.1) {
        this.stage = "play";
        this.hint.setText("");
      } else {
        this.waitedMs += delta;
        if (this.waitedMs > WAIT_HINT_MS) this.hint.setText(this.touchy() ? "Tap to start the music" : "Press a key to start the music");
      }
    }
    if (this.stage !== "play" && this.stage !== "over") return;
    const t = this.clock();
    if (t === null) return;
    this.dress(t);
    if (this.stage === "play") {
      this.drawNotes(t);
      for (const i of expireMisses(ENCORE_CHART, this.resolved, t)) {
        this.resolved.add(i);
        this.judged("miss", ENCORE_CHART.notes[i].lane);
      }
    }
    if (!this.musicStopped && shouldStopMusic(t)) {
      this.musicStopped = true;
      sound(this).stopMusic();
      // The clock stops with the music: the last chord rings out, then the show is over.
      this.time.delayedCall(Math.max(0, SONG_LENGTH_S - t) * 1000 + 600, () => this.finishSong());
    }
  }

  /** Brent, the crowd and Arni, on the beat. */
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
      this.arni.setY(VIEW_HEIGHT + 8 - (c === 2 ? 10 : 0));
    }
    const now = this.time.now / 1000;
    for (let i = 0; i < 3; i++) {
      const glow = hitLineFlash(now - this.lastHit[i]);
      this.lineGlow[i].setFillStyle(LANE_COLOURS[i], 0.5 * glow);
    }
  }

  private drawNotes(t: number): void {
    const want = visibleNotes(ENCORE_CHART, this.resolved, t);
    const keep = new Set(want);
    this.notes.forEach((dot, i) => {
      if (!keep.has(i)) {
        dot.destroy();
        this.notes.delete(i);
      }
    });
    for (const i of want) {
      const n = ENCORE_CHART.notes[i];
      let dot = this.notes.get(i);
      if (!dot) {
        dot = this.add.circle(LANE_X[n.lane], 0, NOTE_R, LANE_COLOURS[n.lane]).setStrokeStyle(6, 0xffffff).setDepth(8);
        this.notes.set(i, dot);
      }
      dot.setY(noteY(noteTime(ENCORE_CHART, n), t));
    }
  }

  // ── The end ────────────────────────────────────────────────────

  private finishSong(): void {
    if (this.stage === "over" || this.stage === "results") return;
    this.stage = "over";
    this.notes.forEach((d) => d.destroy());
    this.notes.clear();
    this.comboText.setText("");
    this.banner.setText("ENCORE!").setAlpha(1).setScale(0.6);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: "Back.out" });
    sound(this).play("fan-scream");
    this.time.delayedCall(1800, () => this.showResults());
  }

  private showResults(): void {
    this.stage = "results";
    this.banner.setAlpha(0);
    sound(this).stopMusic();
    updatePreviewSave(gameStorage(), finishConcert);
    const n = stars(this.score);
    const r = concertResults(n);
    const card = this.add.container(CX, VIEW_HEIGHT / 2).setDepth(50);
    card.add(this.add.rectangle(0, 0, 1000, 560, 0x241b45, 0.96).setStrokeStyle(6, 0xffd36a));
    let starText = "";
    for (let i = 0; i < 3; i++) starText += i < n ? "★" : "☆";
    card.add(this.add.text(0, -225, starText, { fontFamily: FONT, fontSize: "84px", color: "#ffd36a", stroke: "#271f40", strokeThickness: 8 }).setOrigin(0.5));
    card.add(this.add.image(-380, -40, CONCERT_ART.brentPortrait).setScale(1.2));
    card.add(this.add.text(-380, 50, BRENT_NAME, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffd36a" }).setOrigin(0.5));
    card.add(this.add.text(-90, -140, r.line, { fontFamily: FONT, fontSize: "32px", fontStyle: "bold", color: "#ffffff", wordWrap: { width: 560 } }).setOrigin(0, 0));
    card.add(this.add.text(-90, -50, r.pass, { fontFamily: FONT, fontSize: "24px", color: "#d6ccff", wordWrap: { width: 560 } }).setOrigin(0, 0));
    card.add(
      this.add.text(-90, 22, `Perfect ${this.score.perfect}   Good ${this.score.good}   Missed ${this.score.miss}\nBest combo ${this.score.bestCombo}   Score ${this.score.score}`, { fontFamily: FONT, fontSize: "22px", color: "#9fa6d8", lineSpacing: 6 }).setOrigin(0, 0),
    );
    // The VIP backstage pass: a card on a lanyard.
    const pass = this.add.container(340, 168).setScale(0.9);
    const lanyard = this.add.rectangle(0, -92, 20, 54, 0xff6a8a);
    const body = this.add.rectangle(0, 0, 260, 130, 0xfff1c9).setStrokeStyle(5, 0xc9902a);
    const hole = this.add.rectangle(0, -52, 46, 10, 0xc9902a);
    const vip = this.add.text(0, -26, "VIP", { fontFamily: FONT, fontSize: "46px", fontStyle: "bold", color: "#7a2a8f" }).setOrigin(0.5);
    const back = this.add.text(0, 16, "BACKSTAGE", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#3a2f66" }).setOrigin(0.5);
    const who = this.add.text(0, 46, "ARNI", { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#c9902a" }).setOrigin(0.5);
    pass.add([lanyard, body, hole, vip, back, who]);
    card.add(pass);
    const go = this.add.text(0, 225, this.touchy() ? "Tap to go back" : "Press ENTER or tap to go back", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffffff", backgroundColor: "#ff4f7b", padding: { x: 18, y: 8 } }).setOrigin(0.5);
    card.add(go);
    card.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 350, ease: "Back.out" });
    this.tweens.add({ targets: pass, angle: { from: -6, to: 6 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    sound(this).play("hatchFanfare");
    this.time.delayedCall(900, () => (this.canLeave = true));
  }

  private leave(): void {
    if (this.leaving || !this.canLeave) return;
    this.leaving = true;
    sound(this).play("menuSelect");
    this.cameras.main.fadeOut(400, 27, 20, 51);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start("level", { hub: { atBrent: true } } satisfies LevelStartData);
    });
  }
}
