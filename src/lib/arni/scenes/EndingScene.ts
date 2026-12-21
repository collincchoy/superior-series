import Phaser from "phaser";
import { CHIRPS } from "../audio/sfx.js";
import { GOLDEN_BABY } from "../babies.js";
import { CRACK_KEYS, BABY_LOAD_SIZE, babyKey } from "../babyAssets.js";
import { perkDescription } from "../buddy.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { ENDING_SONG } from "../decorations.js";
import {
  GOLDEN_HATCH,
  canFastForward,
  completeEnding,
  rescueRocco,
  endingAutoAdvanceMs,
  endingCards,
  endingHint,
  endingTap,
  partyBabies,
  type EndingCard,
  type EndingStage,
} from "../ending.js";
import { awardFamilyPhoto } from "../familyPhoto.js";
import { freshPress } from "../input.js";
import { loadPreviewSave, updatePreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import { tapeSpeed, vcrJitter } from "../vcr.js";
import type { LevelStartData } from "./LevelScene.js";
import { sound } from "./sound.js";
import { CreditsRoll } from "./systems/CreditsRoll.js";
import { FamilyFinale } from "./systems/FamilyFinale.js";
import { VcrOverlay } from "./systems/VcrOverlay.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
/** Where the egg (and then Rocco) stands. */
const GROUND_Y = 560;
/** Rocco's size in the close-up (px). */
const ROCCO_SCALE = 230 / BABY_LOAD_SIZE;
/** The egg is drawn a little bigger than a normal one: it is the Golden Egg. */
const EGG_SCALE = 1.35;

export interface EndingStartData {
  /** Just the credits again, from the family photo in the hub. */
  rewatch?: boolean;
}

/**
 * The ending (Arni 2 Milestone 7, preview only), after Sky Rex: the Golden
 * Egg hatches (a scripted hatch with a golden shell), Rocco is saved and
 * becomes the buddy, the party title cards play, then the credits roll
 * (CreditsRoll) and the family photo is taken (FamilyFinale), then Arni is
 * back in the hub with confetti. What can be skipped and when, and the cards,
 * are decided in ending.ts; this only draws them.
 *
 * A tap skips the hatch's animation (to Rocco, hatched) and turns the cards;
 * holding fast-forwards the credits, like an old video tape. `rewatch` (the family photo in the hub) starts at
 * the credits and goes back to the photo. Rocco is saved at the pop; the ending counts as seen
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
  private roll: CreditsRoll | null = null;
  private finale: FamilyFinale | null = null;
  private rewatch = false;
  /** How long the credits' current press has been held (ms); null: nothing pressed. */
  private heldMs: number | null = null;
  private vcr: VcrOverlay | null = null;
  /** How much of the credits and the photo has played (ms), for the tape's counter. */
  private tapeMs = 0;

  constructor() {
    super("ending");
  }

  create(data?: EndingStartData): void {
    const save = loadPreviewSave(gameStorage());
    this.first = !save.hardUnlocked;
    this.stage = "hatch";
    this.hatchDone = false;
    this.finished = false;
    this.timers = [];
    this.box = null;
    this.roll = null;
    this.finale = null;
    this.rewatch = !!data?.rewatch;
    this.heldMs = null;
    this.cardIndex = 0;
    this.cards = endingCards(partyBabies(save));
    sound(this).stopMusic();
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433).setOrigin(0).setDepth(-10);
    this.hint = this.add
      .text(VIEW_WIDTH - 30, VIEW_HEIGHT - 20, "", { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#d6ccff", stroke: "#271f40", strokeThickness: 4 })
      .setOrigin(1, 1)
      .setDepth(100);
    this.vcr = new VcrOverlay(this);
    this.tapeMs = 0;
    this.tweens.timeScale = 1;
    this.refreshHint();

    const kb = this.input.keyboard;
    const release = () => {
      this.heldMs = null;
    };
    this.input.on("pointerdown", this.press, this);
    this.input.on("pointerup", release);
    this.input.on("pointerupoutside", release);
    for (const key of ["ENTER", "SPACE", "ESC", "X"]) {
      kb?.on(`keydown-${key}`, freshPress(() => this.press()));
      kb?.on(`keyup-${key}`, release);
    }
    // Switching away mid-press: the let-go never arrives.
    this.game.events.on(Phaser.Core.Events.BLUR, release);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off("pointerdown", this.press, this);
      this.input.off("pointerup", release);
      this.input.off("pointerupoutside", release);
      this.game.events.off(Phaser.Core.Events.BLUR, release);
      kb?.removeAllListeners();
      this.clearTimers();
      sound(this).duck(false);
    });

    if (this.rewatch) {
      sound(this).playMusic(ENDING_SONG);
      this.startCredits();
    } else this.playHatch();
  }

  update(_time: number, delta: number): void {
    if (this.finished || !canFastForward(this.stage)) return;
    if (this.heldMs !== null) this.heldMs += delta;
    const speed = tapeSpeed(this.heldMs);
    this.runTape(speed, delta);
    const ms = delta * speed;
    this.tapeMs += ms;
    if (this.stage === "credits" && this.roll?.update(ms)) this.startFinale();
    else if (this.stage === "finale" && this.finale?.update(ms)) this.finish();
  }

  // ── Taps and holds ────────────────────────────────────────────────

  /** In the credits a press is held to fast-forward; before them it's a tap, at once. */
  private press(): void {
    if (this.finished) return;
    if (canFastForward(this.stage)) this.heldMs = 0;
    else this.tap();
  }

  /** The look and sound of the tape at this speed (1: just playing). */
  private runTape(speed: number, delta: number): void {
    const fast = speed > 1;
    if (this.tweens.timeScale !== speed) {
      this.tweens.timeScale = speed;
      sound(this).duck(fast);
    }
    if (fast) this.box?.setX(vcrJitter(this.vcr?.show(delta, this.tapeMs) ?? 0));
    else {
      this.vcr?.hide();
      this.box?.setX(0);
    }
  }

  private tap(): void {
    if (this.finished) return;
    const action = endingTap(this.stage, this.hatchDone);
    if (action === "skipHatch") this.skipHatch();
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
    this.hint?.setText(endingHint(this.stage, this.hatchDone));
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
      this.flash = flash;
      this.tweens.add({ targets: flash, alpha: { from: 0, to: 0.95 }, duration: 200, yoyo: true, onComplete: () => flash.destroy() });
      this.tweens.add({ targets: glow, fillAlpha: 0.7, scale: 1.6, duration: 400 });
      sound(this).play("glintSuper");
    });
    this.later(t.popMs, () => this.pop(egg, cracks, glow));
    this.later(t.cardMs, () => this.showRoccoCard());
    this.later(t.chirpMs, () => this.chirp());
    this.later(t.doneMs, () => this.hatched());
  }

  /** The hatch is over (played or skipped): the next tap goes on. */
  private hatched(): void {
    this.hatchDone = true;
    this.refreshHint();
    this.autoAdvance();
  }

  /** Straight to the end of the hatch: Rocco out of his egg, with his name card. */
  private skipHatch(): void {
    this.clearTimers();
    const box = this.newBox();
    box.add(this.add.image(CX, GROUND_Y + 40, "hub-nest").setOrigin(0.5, 1).setScale(1.5));
    box.add(this.add.circle(CX, GROUND_Y - 100, 150, 0xffd36a, 0.3).setScale(1.5));
    this.flash?.destroy();
    updatePreviewSave(gameStorage(), rescueRocco);
    this.rocco = this.add.image(CX, GROUND_Y, babyKey(GOLDEN_BABY.id)).setOrigin(0.5, 1).setScale(ROCCO_SCALE);
    box.add(this.rocco);
    this.confetti(box, CX, GROUND_Y - 100, 70);
    sound(this).play("eggPop");
    sound(this).playMusic(ENDING_SONG);
    this.showRoccoCard();
    this.chirp();
    this.hatched();
  }

  private rocco: Phaser.GameObjects.Image | null = null;
  /** The golden flash just before the pop (outside the box, over everything). */
  private flash: Phaser.GameObjects.Rectangle | null = null;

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

  // ── 3. The credits, then the family photo ─────────────────────────

  private startCredits(): void {
    this.stage = "credits";
    this.clearTimers();
    this.roll = new CreditsRoll(this, this.newBox(), loadPreviewSave(gameStorage()));
    this.refreshHint();
  }

  private startFinale(): void {
    this.stage = "finale";
    // The tape stops here: the family's moment plays properly unless it's held again.
    this.heldMs = null;
    this.roll = null;
    this.finale = new FamilyFinale(this, this.newBox());
    // Saved the moment it's developed, so closing the app on the last screen keeps it.
    this.finale.onPhoto = () => updatePreviewSave(gameStorage(), awardFamilyPhoto);
    this.refreshHint();
  }

  // ── The way out ───────────────────────────────────────────────────

  /** Back to the hub with confetti (or to the photo, after a rewatch). */
  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.runTape(1, 0);
    this.clearTimers();
    // Seen to the end (or skipped): now it counts. completeEnding keeps a buddy already chosen.
    updatePreviewSave(gameStorage(), completeEnding);
    sound(this).play("menuSelect");
    this.cameras.main.fadeOut(400, 27, 20, 51);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start("level", { hub: this.rewatch ? { atPhoto: true } : { party: true } } satisfies LevelStartData);
    });
  }
}
