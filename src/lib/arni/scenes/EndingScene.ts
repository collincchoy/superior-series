import Phaser from "phaser";
import { CHIRPS } from "../audio/sfx.js";
import { GOLDEN_BABY } from "../babies.js";
import { CRACK_KEYS, BABY_LOAD_SIZE, babyKey } from "../babyAssets.js";
import { BOSS_INFO } from "../bossInfo.js";
import { perkDescription } from "../buddy.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { ENDING_SONG } from "../decorations.js";
import {
  GOLDEN_HATCH,
  completeEnding,
  rescueRocco,
  creditsPlan,
  creditsScroll,
  endingAutoAdvanceMs,
  endingCards,
  endingTap,
  layoutCredits,
  paradeBabies,
  paradeX,
  partyBabies,
  type EndingCard,
  type EndingStage,
  type LaidEntry,
} from "../ending.js";
import { freshPress } from "../input.js";
import type { SaveData } from "../save.js";
import { loadPreviewSave, updatePreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";
import { sound } from "./sound.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
/** Where the egg (and then Rocco) stands. */
const GROUND_Y = 560;
/** Rocco's size in the close-up (px). */
const ROCCO_SCALE = 230 / BABY_LOAD_SIZE;
/** The egg is drawn a little bigger than a normal one: it is the Golden Egg. */
const EGG_SCALE = 1.35;
/** Where the parade babies walk, from the top of their credits row (px), and how big they are. */
const PARADE_FEET = 170;
const PARADE_SCALE = 0.45;

/**
 * The ending (Arni 2 Milestone 7, preview only), after Sky Rex: the Golden
 * Egg hatches (a scripted hatch with a golden shell), Rocco is saved and
 * becomes the buddy, the party title cards play, then the credits scroll, then
 * Arni is back in the hub with confetti. What can be skipped and when, the
 * cards and the credits are all decided in ending.ts; this only draws them.
 *
 * The first viewing can't be tapped past the hatch; later ones are skipped
 * with one tap. Rocco is saved at the pop; the ending counts as seen
 * (`hardUnlocked`) only when the credits finish. Closing the game before that
 * is safe: Rocco is kept, and the hub plays the ending again (endingOwed).
 */
export class EndingScene extends Phaser.Scene {
  private first = true;
  private stage: EndingStage = "hatch";
  private hatchDone = false;
  private finished = false;
  private timers: Phaser.Time.TimerEvent[] = [];
  private box: Phaser.GameObjects.Container | null = null;
  private hint: Phaser.GameObjects.Text | null = null;
  private cards: EndingCard[] = [];
  private cardIndex = 0;
  private scroller: Phaser.GameObjects.Container | null = null;
  private creditsMs = 0;
  private creditsTotal = 0;
  private walkers: Phaser.GameObjects.Image[] = [];

  constructor() {
    super("ending");
  }

  create(): void {
    const save = loadPreviewSave(gameStorage());
    this.first = !save.hardUnlocked;
    this.stage = "hatch";
    this.hatchDone = false;
    this.finished = false;
    this.timers = [];
    this.box = null;
    this.scroller = null;
    this.walkers = [];
    this.cardIndex = 0;
    this.cards = endingCards(partyBabies(save));
    sound(this).stopMusic();
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433).setOrigin(0).setDepth(-10);
    this.hint = this.add
      .text(VIEW_WIDTH - 30, VIEW_HEIGHT - 20, "", { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#d6ccff", stroke: "#271f40", strokeThickness: 4 })
      .setOrigin(1, 1)
      .setDepth(100);
    this.refreshHint();

    const tap = freshPress(() => this.tap());
    this.input.on("pointerdown", this.tap, this);
    const kb = this.input.keyboard;
    kb?.on("keydown-ENTER", tap);
    kb?.on("keydown-SPACE", tap);
    kb?.on("keydown-ESC", tap);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off("pointerdown", this.tap, this);
      kb?.removeAllListeners();
      this.clearTimers();
    });

    this.playHatch();
  }

  update(_time: number, delta: number): void {
    if (this.stage !== "credits" || !this.scroller || this.finished) return;
    this.creditsMs += delta;
    const sc = creditsScroll(this.creditsMs, this.creditsTotal);
    this.scroller.setY(VIEW_HEIGHT - sc.offset);
    const n = this.walkers.length;
    for (let i = 0; i < n; i++) this.walkers[i].setX(paradeX(i, this.creditsMs, n));
    if (sc.done) this.finish();
  }

  // ── Taps ──────────────────────────────────────────────────────────

  private tap(): void {
    if (this.finished) return;
    const action = endingTap(this.first, this.stage, this.hatchDone);
    if (action === "skipAll") this.finish();
    else if (action === "next") this.next();
  }

  private next(): void {
    sound(this).play("menuMove");
    if (this.stage === "hatch") {
      this.stage = "cards";
      this.cardIndex = 0;
      this.showCard(this.cards[0]);
    } else if (this.stage === "cards") {
      this.cardIndex++;
      if (this.cardIndex < this.cards.length) this.showCard(this.cards[this.cardIndex]);
      else this.startCredits();
    }
    this.refreshHint();
  }

  private refreshHint(): void {
    const action = endingTap(this.first, this.stage, this.hatchDone);
    this.hint?.setText(action === "skipAll" ? "Tap to skip ▶▶" : action === "next" ? "Tap to continue ▶" : "");
  }

  private later(ms: number, fn: () => void): void {
    this.timers.push(this.time.delayedCall(ms, fn));
  }

  private clearTimers(): void {
    for (const t of this.timers) t.remove(false);
    this.timers = [];
  }

  private newBox(): Phaser.GameObjects.Container {
    this.tweens.killAll();
    this.box?.destroy();
    const box = this.add.container(0, 0);
    this.box = box;
    return box;
  }

  // ── 1. The Golden Egg hatches ─────────────────────────────────────

  private playHatch(): void {
    const t = GOLDEN_HATCH;
    const box = this.newBox();
    box.add(this.add.image(CX, GROUND_Y + 40, "hub-nest").setOrigin(0.5, 1).setScale(1.5));
    const glow = this.add.circle(CX, GROUND_Y - 100, 150, 0xffd36a, 0);
    box.add(glow);
    const egg = this.add.image(CX, GROUND_Y, "shell-egg-golden").setOrigin(0.5, 0.9).setScale(EGG_SCALE);
    const cracks = CRACK_KEYS.map((k) => this.add.image(CX, GROUND_Y, k).setOrigin(0.5, 0.9).setScale(EGG_SCALE).setVisible(false));
    box.add([egg, ...cracks]);
    const wobbly = [egg, ...cracks];
    const wobble = (deg: number) => {
      this.tweens.add({ targets: wobbly, angle: { from: -deg, to: deg }, duration: 110, yoyo: true, repeat: 2, onComplete: () => wobbly.forEach((o) => o.setAngle(0)) });
    };
    // Three wobbles, each bigger, and the egg glows brighter each time.
    t.wobbleMs.forEach((at, i) =>
      this.later(at, () => {
        wobble(7 + i * 4);
        sound(this).play("eggWobble", 0.9 + i * 0.15);
        this.tweens.add({ targets: glow, fillAlpha: 0.15 + i * 0.15, duration: 500 });
      }),
    );
    this.later(t.crackMs[0], () => {
      cracks[0].setVisible(true);
      wobble(12);
      sound(this).play("eggCrack");
    });
    this.later(t.crackMs[1], () => {
      cracks[1].setVisible(true);
      wobble(16);
      sound(this).play("eggCrack");
    });
    // A golden flash fills the screen just before the pop.
    this.later(t.flashMs, () => {
      const flash = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0xfff3b0, 0).setOrigin(0).setDepth(50);
      this.tweens.add({ targets: flash, alpha: { from: 0, to: 0.95 }, duration: 200, yoyo: true, onComplete: () => flash.destroy() });
      this.tweens.add({ targets: glow, fillAlpha: 0.7, scale: 1.6, duration: 400 });
      sound(this).play("glintSuper");
    });
    this.later(t.popMs, () => this.pop(egg, cracks, glow));
    this.later(t.cardMs, () => this.showRoccoCard());
    this.later(t.chirpMs, () => this.chirp());
    this.later(t.doneMs, () => {
      this.hatchDone = true;
      this.refreshHint();
      this.autoAdvance();
    });
  }

  private rocco: Phaser.GameObjects.Image | null = null;

  private pop(egg: Phaser.GameObjects.Image, cracks: Phaser.GameObjects.Image[], glow: Phaser.GameObjects.Arc): void {
    const box = this.box;
    if (!box) return;
    // Rocco is in the save the moment he hatches (roccoHome, and the buddy the first time). The ending counts as seen only when the credits finish.
    updatePreviewSave(gameStorage(), rescueRocco);
    egg.setVisible(false);
    cracks.forEach((c) => c.setVisible(false));
    const top = this.add.image(CX, GROUND_Y, "shell-egg-golden-top").setOrigin(0.5, 0.9).setScale(EGG_SCALE);
    const bottom = this.add.image(CX, GROUND_Y, "shell-egg-golden-bottom").setOrigin(0.5, 0.9).setScale(EGG_SCALE);
    box.add([bottom, top]);
    this.tweens.add({ targets: top, y: GROUND_Y - 300, x: CX + 140, angle: 220, alpha: 0, duration: 800, ease: "Quad.out" });
    this.time.delayedCall(300, () => bottom.destroy());
    this.tweens.add({ targets: glow, fillAlpha: { from: 0.8, to: 0.3 }, scale: { from: 0.7, to: 1.5 }, duration: 900, ease: "Quad.out" });
    const img = this.add.image(CX, GROUND_Y, babyKey(GOLDEN_BABY.id)).setOrigin(0.5, 1).setScale(ROCCO_SCALE * 0.2);
    box.add(img);
    this.rocco = img;
    this.tweens.add({ targets: img, scale: ROCCO_SCALE, duration: 550, ease: "Back.out" });
    this.tweens.add({ targets: img, y: GROUND_Y - 70, duration: 240, yoyo: true, ease: "Quad.out" });
    this.confetti(box, CX, GROUND_Y - 100, 70);
    sound(this).play("eggPop");
    sound(this).playMusic(ENDING_SONG);
  }

  private chirp(): void {
    sound(this).play(CHIRPS[GOLDEN_BABY.species], GOLDEN_BABY.voice);
    const img = this.rocco;
    if (img) this.tweens.add({ targets: img, y: GROUND_Y - 36, duration: 170, yoyo: true, repeat: 1, ease: "Quad.out" });
  }

  /** Rocco's name card: who he is, and (the first time) what he can do. */
  private showRoccoCard(): void {
    const box = this.box;
    if (!box) return;
    sound(this).play("hatchFanfare");
    const card = this.add.container(CX, 165);
    box.add(card);
    card.add(this.add.rectangle(0, 0, 840, 280, 0x3a2f66, 0.97).setStrokeStyle(6, 0xffd36a));
    card.add(this.add.text(0, -72, GOLDEN_BABY.name, { fontFamily: FONT, fontSize: "62px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 9 }).setOrigin(0.5));
    card.add(this.add.text(270, -84, "NEW!", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffffff", backgroundColor: "#ff4f7b", padding: { x: 10, y: 4 } }).setOrigin(0.5).setAngle(8));
    card.add(this.add.text(0, -16, "LEGENDARY", { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#271f40", backgroundColor: "#ff8ab8", padding: { x: 10, y: 3 } }).setOrigin(0.5));
    const about = this.first ? `${GOLDEN_BABY.name} is your buddy now!\n${perkDescription(GOLDEN_BABY)}` : GOLDEN_BABY.personality;
    card.add(this.add.text(0, 52, about, { fontFamily: FONT, fontSize: "22px", fontStyle: this.first ? "bold" : "normal", color: this.first ? "#ffd36a" : "#ffffff", align: "center", wordWrap: { width: 790 } }).setOrigin(0.5, 0));
    card.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 350, ease: "Back.out" });
  }

  private confetti(box: Phaser.GameObjects.Container, x: number, y: number, n: number): void {
    const cols = [0xffd36a, 0xfff59d, 0xff8ab8, 0x7ad0ff, 0x5cb8ee];
    for (let i = 0; i < n; i++) {
      const bit = this.add.rectangle(x, y, 12, 8, cols[i % cols.length]).setAngle(Math.random() * 180);
      box.add(bit);
      const ang = Math.random() * Math.PI;
      const dist = 160 + Math.random() * 260;
      this.tweens.add({
        targets: bit,
        x: x + Math.cos(ang) * dist * (Math.random() < 0.5 ? -1 : 1),
        y: y - Math.sin(ang) * dist + 140,
        angle: bit.angle + 360,
        alpha: 0,
        duration: 1000 + Math.random() * 800,
        ease: "Quad.out",
      });
    }
  }

  // ── 2. The party title cards ──────────────────────────────────────

  private showCard(c: EndingCard): void {
    const box = this.newBox();
    this.clearTimers();
    box.setAlpha(0);
    box.add(this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, c.sky).setOrigin(0));
    box.add(this.add.rectangle(0, 600, VIEW_WIDTH, VIEW_HEIGHT - 600, 0x271f40, 0.5).setOrigin(0));
    for (const p of c.props) {
      if (!this.textures.exists(p.texture)) continue;
      const img = this.add.image(p.x, p.y, p.texture).setOrigin(0.5, 1).setScale(p.scale).setFlipX(!!p.flipX);
      box.add(img);
      if (p.bob) this.tweens.add({ targets: img, y: p.y - 16, duration: 450 + Math.random() * 200, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    }
    box.add(this.add.text(CX, 110, c.title, { fontFamily: FONT, fontSize: "60px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 10, align: "center" }).setOrigin(0.5));
    box.add(this.add.text(CX, 650, c.text, { fontFamily: FONT, fontSize: "32px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 6, align: "center", wordWrap: { width: 1100 } }).setOrigin(0.5));
    if (this.cardIndex === this.cards.length - 1) this.confetti(box, CX, 260, 60);
    this.tweens.add({ targets: box, alpha: 1, duration: 300 });
    this.autoAdvance();
  }

  /** A later viewing plays itself on a timer (ending.ts endingAutoAdvanceMs). */
  private autoAdvance(): void {
    const ms = endingAutoAdvanceMs(this.first, this.stage);
    if (ms !== null) this.later(ms, () => this.next());
  }

  // ── 3. The credits ────────────────────────────────────────────────

  private startCredits(): void {
    this.stage = "credits";
    this.newBox();
    this.clearTimers();
    const save = loadPreviewSave(gameStorage());
    const laid = layoutCredits(creditsPlan(save));
    this.creditsTotal = laid.total;
    this.creditsMs = 0;
    const scroller = this.add.container(0, VIEW_HEIGHT);
    this.scroller = scroller;
    this.box?.add(scroller);
    for (const l of laid.entries) this.drawEntry(scroller, l, save);
  }

  private drawEntry(scroller: Phaser.GameObjects.Container, l: LaidEntry, save: SaveData): void {
    const e = l.entry;
    const text = (t: string, size: number, color: string, y: number) =>
      scroller.add(this.add.text(CX, y, t, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: "bold", color, stroke: "#271f40", strokeThickness: Math.round(size / 8), align: "center" }).setOrigin(0.5, 0));
    switch (e.kind) {
      case "title":
        text(e.text, 64, "#ffd36a", l.y);
        return;
      case "heading":
        text(e.text, 40, "#ffffff", l.y);
        return;
      case "line":
        text(e.text, 32, "#d6ccff", l.y + 4);
        return;
      case "gap":
        return;
      case "boss": {
        const info = BOSS_INFO[e.boss];
        const pic = this.textures.exists(info.victoryArt.texture) ? this.add.image(CX - 150, l.y + l.height - 10, info.victoryArt.texture).setOrigin(0.5, 1) : null;
        if (pic) {
          pic.setScale(Math.min(1, 130 / pic.height, 150 / pic.width));
          scroller.add(pic);
        }
        scroller.add(this.add.text(CX - 60, l.y + l.height / 2, info.name, { fontFamily: FONT, fontSize: "36px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 5 }).setOrigin(0, 0.5));
        return;
      }
      case "parade": {
        // A row of babies walking left to right (moved every frame in update).
        const ids = paradeBabies(save);
        const row = this.add.container(0, l.y);
        scroller.add(row);
        ids.forEach((id) => {
          const key = babyKey(id);
          if (!this.textures.exists(key)) return;
          const img = this.add.image(-200, PARADE_FEET, key).setOrigin(0.5, 1).setScale(PARADE_SCALE);
          row.add(img);
          this.walkers.push(img);
        });
        return;
      }
    }
  }

  // ── The way out ───────────────────────────────────────────────────

  /** Back to the hub with confetti. */
  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.clearTimers();
    // Seen to the end (or a replay skipped): now it counts. completeEnding keeps a buddy already chosen.
    updatePreviewSave(gameStorage(), completeEnding);
    sound(this).play("menuSelect");
    this.cameras.main.fadeOut(400, 27, 20, 51);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start("level", { hub: { party: true } } satisfies LevelStartData);
    });
  }
}
