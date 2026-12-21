import Phaser from "phaser";
import type { Baby, BabyArea } from "../babies.js";
import { BABY_LOAD_SIZE, CRACK_KEYS, babyKey, babyScale, shellKeys } from "../babyAssets.js";
import { CHIRPS } from "../audio/sfx.js";
import { currentBuddy, perkIcon, setBuddy, speciesPerkName } from "../buddy.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { cardAbility, cardNote, cardStrength, hatchGroup, leaveParty, partyTimeline, partyTitle } from "../hatchParty.js";
import { freshPress } from "../input.js";
import { areaProgress, setCounter } from "../nest.js";
import { RARITY_STYLE } from "../rarity.js";
import { loadPreviewSave, updatePreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import { sound } from "./sound.js";

/** Started over the end card, which carries on when it emits PARTY_DONE. */
export interface HatchPartyData {
  /** The save keys of the eggs to hatch, in order. */
  eggs: string[];
}

/** Emitted on the victory scene once the player has chosen (or there was nothing to hatch). */
export const PARTY_DONE = "party-done";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
const CARD = { w: 380, gap: 20, top: 150, h: 456 } as const;
/** Where the eggs, and then the babies, stand. */
const GROUND_Y = 335;
const BABY_SCALE = 150 / BABY_LOAD_SIZE;
/** The choice ignores presses for this long, so hurrying the eggs along never chooses by accident. */
const CHOICE_WAIT_MS = 700;
/** "Flint is your buddy!" before moving on. */
const CHOSEN_MS = 900;

interface PartyButton {
  rect: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  go: () => void;
}

/**
 * The group hatch (hatchParty.ts): the level's eggs wobble together and pop
 * one by one (a press shows them all at once), then each new baby gets a card
 * with its power and a "Make buddy" button, and "Keep …" keeps the one you have.
 * The babies are saved as it opens, so closing the game never loses one.
 */
export class HatchPartyScene extends Phaser.Scene {
  private babies: Baby[] = [];
  private eggLayer: Phaser.GameObjects.Container | null = null;
  private popped: boolean[] = [];
  private timers: Phaser.Time.TimerEvent[] = [];
  private buttons: PartyButton[] = [];
  private focus = 0;
  /** The cards are up. */
  private choosing = false;
  /** Presses count (a moment after the cards come up). */
  private ready = false;
  private done = false;

  constructor() {
    super("hatchParty");
  }

  create(data: HatchPartyData): void {
    // Phaser reuses this scene object.
    this.timers = [];
    this.buttons = [];
    this.focus = 0;
    this.choosing = this.ready = this.done = false;
    this.eggLayer = null;
    const out = hatchGroup(loadPreviewSave(gameStorage()), data.eggs, Math.random);
    this.babies = out.babies;
    this.popped = out.babies.map(() => false);
    if (!out.babies.length) {
      this.finish();
      return;
    }
    updatePreviewSave(gameStorage(), () => out.save);

    this.add
      .rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433)
      .setOrigin(0)
      .setInteractive()
      .on("pointerdown", () => this.hurry());
    const kb = this.input.keyboard;
    if (kb) {
      const confirm = freshPress(() => (this.choosing ? this.press(this.focus) : this.hurry()));
      kb.on("keydown-ENTER", confirm);
      kb.on("keydown-SPACE", confirm);
      kb.on("keydown-LEFT", () => this.moveFocus(-1));
      kb.on("keydown-RIGHT", () => this.moveFocus(1));
      kb.on("keydown-ESC", freshPress(() => (this.choosing ? this.ready && this.finish() : this.hurry())));
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    }
    this.playEggs();
  }

  /** The middle of each baby's place, left to right. */
  private slotX(i: number): number {
    return CX + (i - (this.babies.length - 1) / 2) * (CARD.w + CARD.gap);
  }

  private later(ms: number, fn: () => void): void {
    this.timers.push(this.time.delayedCall(ms, fn));
  }

  // ── The eggs ───────────────────────────────────────────────────────

  private playEggs(): void {
    const layer = this.add.container(0, 0);
    this.eggLayer = layer;
    const plan = partyTimeline(this.babies.map((b) => b.rarity));
    sound(this).play("eggWobble");
    this.babies.forEach((b, i) => {
      const x = this.slotX(i);
      const area = b.area as BabyArea;
      const shell = shellKeys(area, b.rarity);
      const glow = this.add.circle(x, GROUND_Y - 80, 110, RARITY_STYLE[b.rarity].glow, 0);
      const egg = this.add.image(x, GROUND_Y, shellKeys(area, "common").whole).setOrigin(0.5, 0.9);
      const cracks = CRACK_KEYS.map((k) => this.add.image(x, GROUND_Y, k).setOrigin(0.5, 0.9).setVisible(false));
      const parts = [egg, ...cracks];
      layer.add([glow, ...parts]);
      const wobble = (deg: number) => this.tweens.add({ targets: parts, angle: { from: -deg, to: deg }, duration: 90, yoyo: true, repeat: 1, onComplete: () => parts.forEach((o) => o.setAngle(0)) });
      wobble(8);
      const t = plan.eggs[i];
      if (t.glintMs !== null) {
        this.later(t.glintMs, () => {
          egg.setTexture(shell.whole);
          this.tweens.add({ targets: glow, fillAlpha: 0.5, duration: 500 });
          wobble(12);
          sound(this).play(b.rarity === "rare" ? "glintRare" : "glintSuper");
        });
      }
      this.later(t.crackMs, () => {
        cracks.forEach((c) => c.setVisible(true));
        wobble(14);
        sound(this).play("eggCrack");
      });
      this.later(t.popMs, () => {
        parts.forEach((o) => o.setVisible(false));
        const top = this.add.image(x, GROUND_Y, shell.top).setOrigin(0.5, 0.9);
        const bottom = this.add.image(x, GROUND_Y, shell.bottom).setOrigin(0.5, 0.9);
        layer.add([bottom, top]);
        this.tweens.add({ targets: top, y: GROUND_Y - 220, x: x + 90, angle: 220, alpha: 0, duration: 550, ease: "Quad.out" });
        this.tweens.add({ targets: bottom, alpha: 0, delay: 150, duration: 200 });
        this.showBaby(i);
      });
    });
    this.later(plan.cardsMs, () => this.showCards());
  }

  private showBaby(i: number): void {
    if (this.popped[i]) return;
    this.popped[i] = true;
    const b = this.babies[i];
    const x = this.slotX(i);
    const img = this.add.image(x, GROUND_Y, babyKey(b.id)).setOrigin(0.5, 1).setScale(BABY_SCALE * 0.2).setDepth(2);
    this.tweens.add({ targets: img, scale: BABY_SCALE, duration: 400, ease: "Back.out" });
    this.confetti(b, x);
    sound(this).play("eggPop");
    // The full fanfare is for the special ones.
    if (b.rarity === "common") sound(this).play(CHIRPS[b.species], b.voice);
    else sound(this).play("hatchFanfare");
  }

  private confetti(b: Baby, x: number): void {
    const cols = [b.art.body, b.art.accent, "#fff59d", "#ff8ab8", "#7ad0ff"].map((c) => Phaser.Display.Color.HexStringToColor(c).color);
    const n = b.rarity === "common" ? 10 : b.rarity === "rare" ? 22 : 32;
    for (let i = 0; i < n; i++) {
      const bit = this.add.rectangle(x, GROUND_Y - 80, 12, 8, cols[i % cols.length]).setAngle(Math.random() * 180).setDepth(3);
      const ang = Math.random() * Math.PI * 2;
      const dist = 90 + Math.random() * 130;
      this.tweens.add({ targets: bit, x: x + Math.cos(ang) * dist, y: GROUND_Y - 80 + Math.sin(ang) * dist, angle: bit.angle + 360, alpha: 0, duration: 700 + Math.random() * 500, ease: "Quad.out", onComplete: () => bit.destroy() });
    }
  }

  /** A press while they hatch: everyone's out, cards up. */
  private hurry(): void {
    if (this.choosing || this.done) return;
    this.babies.forEach((_, i) => this.showBaby(i));
    this.showCards();
  }

  // ── The choice ─────────────────────────────────────────────────────

  private showCards(): void {
    if (this.choosing) return;
    this.choosing = true;
    this.timers.forEach((t) => t.remove(false));
    this.timers = [];
    this.eggLayer?.destroy();
    this.eggLayer = null;
    const save = loadPreviewSave(gameStorage());
    const buddy = currentBuddy(save);
    const first = this.babies[0];
    const prog = areaProgress(save, first.area as BabyArea);
    const left = prog.total - prog.hatched;

    const heading = this.add.text(CX, 52, partyTitle(this.babies.length), { fontFamily: FONT, fontSize: "48px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 9 }).setOrigin(0.5);
    const tally = `${setCounter(first.species, prog.hatched, prog.total)} · ${left > 0 ? `${left} still to find` : "You found them all!"}`;
    const counter = this.add.text(CX, 108, tally, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);
    const layer = this.add.container(0, 0, [heading, counter]).setDepth(1).setAlpha(0);
    this.tweens.add({ targets: layer, alpha: 1, duration: 250 });

    const chooseY = CARD.top + CARD.h - 44;
    this.babies.forEach((b, i) => {
      const x = this.slotX(i);
      const rs = RARITY_STYLE[b.rarity];
      const mid = CARD.top + CARD.h / 2;
      layer.add(this.add.rectangle(x, mid, CARD.w, CARD.h, 0x3a2f66).setStrokeStyle(rs.frameWidth, rs.frame).setInteractive());
      layer.add(this.add.text(x, GROUND_Y + 28, b.name, { fontFamily: FONT, fontSize: "32px", fontStyle: "bold", color: "#ffd36a" }).setOrigin(0.5));
      if (rs.highlight) {
        layer.add(this.add.text(x - CARD.w / 2 + 14, CARD.top + 14, `${rs.shiny ? "✦ " : ""}${rs.label.toUpperCase()}`, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: rs.badgeText, backgroundColor: rs.badgeBg, padding: { x: 10, y: 4 } }));
      }
      const power = this.add.text(x + 16, GROUND_Y + 68, speciesPerkName(b.species), { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#7df9ff" }).setOrigin(0.5);
      layer.add([power, this.add.image(power.x - power.width / 2 - 20, power.y, perkIcon(b.species)).setDisplaySize(30, 30)]);
      const note = cardNote(b, buddy);
      const about = this.add.text(x, GROUND_Y + 88, cardAbility(b), { fontFamily: FONT, fontSize: "19px", color: "#ffffff", align: "center", wordWrap: { width: CARD.w - 30 } }).setOrigin(0.5, 0);
      const strength = cardStrength(b);
      layer.add([about, this.add.text(x, about.y + about.height + 4, note ? `${strength} · ${note}` : strength, { fontFamily: FONT, fontSize: "19px", fontStyle: "bold", color: rs.highlight ? "#ffd36a" : "#d6ccff", align: "center" }).setOrigin(0.5, 0)]);
      this.addButton(layer, x, chooseY, CARD.w - 40, "Make buddy", () => this.choose(b));
    });

    if (buddy) {
      // Keeping is the way on: big, in the middle, and what Enter presses.
      const y = VIEW_HEIGHT - 70;
      this.addButton(layer, CX, y, 460, `Keep ${buddy.name} ▶`, () => this.finish());
      const label = this.buttons[this.buttons.length - 1].label;
      layer.add(this.add.image(label.x - label.width / 2 - 34, y + 26, babyKey(buddy.id)).setOrigin(0.5, 1).setScale(babyScale(buddy.id, 54)));
      this.focus = this.buttons.length - 1;
    } else {
      layer.add(this.add.text(CX, VIEW_HEIGHT - 70, "Pick a buddy to come along with you!", { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#ffd36a" }).setOrigin(0.5));
    }
    this.paint();
    this.time.delayedCall(CHOICE_WAIT_MS, () => (this.ready = true));
  }

  private addButton(layer: Phaser.GameObjects.Container, x: number, y: number, w: number, text: string, go: () => void): void {
    const i = this.buttons.length;
    const rect = this.add.rectangle(x, y, w, 60, 0x4b3e74).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
    const label = this.add.text(x, y, text, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);
    layer.add([rect, label]);
    rect.on("pointerdown", () => this.press(i));
    this.buttons.push({ rect, label, go });
  }

  private paint(): void {
    this.buttons.forEach((b, i) => {
      const on = i === this.focus;
      b.rect.setFillStyle(on ? 0xffd36a : 0x4b3e74);
      b.label.setColor(on ? "#271f40" : "#ffffff");
    });
  }

  private moveFocus(d: number): void {
    if (!this.choosing || this.done) return;
    const to = Phaser.Math.Clamp(this.focus + d, 0, this.buttons.length - 1);
    if (to === this.focus) return;
    this.focus = to;
    sound(this).play("menuMove");
    this.paint();
  }

  private press(i: number): void {
    if (!this.ready || this.done) return;
    this.focus = i;
    this.paint();
    this.buttons[i].go();
  }

  private choose(b: Baby): void {
    this.done = true;
    updatePreviewSave(gameStorage(), (s) => setBuddy(s, b.id));
    sound(this).play("hatchFanfare");
    this.buttons[this.focus].rect.setFillStyle(0x6fbf4a);
    this.buttons[this.focus].label.setText(`${b.name} is your buddy ★`).setColor("#ffffff");
    this.time.delayedCall(CHOSEN_MS, () => this.leave());
  }

  /** On without choosing: the buddy stays (or, with none yet, the first new baby comes along). */
  private finish(): void {
    if (this.done) return;
    this.done = true;
    const babies = this.babies;
    if (babies.length) {
      sound(this).play("menuSelect");
      updatePreviewSave(gameStorage(), (s) => leaveParty(s, babies));
    }
    this.leave();
  }

  private leave(): void {
    this.scene.get("victory").events.emit(PARTY_DONE);
    this.scene.stop();
  }
}
