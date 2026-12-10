import Phaser from "phaser";
import { AREA_LABEL, type Baby, type BabyArea } from "../babies.js";
import { BABY_LOAD_SIZE, CRACK_KEYS, babyKey, shellKeys } from "../babyAssets.js";
import { CHIRPS } from "../audio/sfx.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { hatchMode } from "../endHatch.js";
import { areaProgress, hatchEgg, hatchNext, hatchTimeline, offerHatchAll, setCounter, waitingEggs, type Hatch } from "../nest.js";
import { loadPreviewSave, updatePreviewSave } from "../saveStore.js";
import { canBeBuddy, claimFirstBuddy, compareToBuddy, currentBuddy, perkAbility, perkIcon, perkSummary, setBuddy, speciesPerkName } from "../buddy.js";
import { RARITY_STYLE } from "../rarity.js";
import { NEST_KEEPER_NAME, buddyStepLine } from "../nestKeeper.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";
import { freshPress } from "../input.js";
import { sound } from "./sound.js";

interface ButtonSpec {
  label: string;
  go: () => void;
  /** Greyed out and dead until something else unlocks it (the walkthrough's Continue, after Make buddy). */
  locked?: boolean;
  /** A one-time button: its label once pressed, after which it switches off. */
  done?: string;
}

interface HatchButton {
  spec: ButtonSpec;
  rect: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  used: boolean;
  locked: boolean;
}

/** Babies in the "Hatch them all" group photo (3 rows of 9). */
const PHOTO_MAX = 27;
/** Started from the end screen with the eggs just earned (their save keys, in order). Without it: World Hub's nest. */
export interface HatchStartData {
  eggs?: string[];
  /**
   * The nest keeper's walkthrough (tour.ts). "nest": hatch the first egg and
   * make the baby the buddy (required), then the perk line. "more": the rest,
   * with "Hatch them all!" up front.
   */
  tour?: "nest" | "more";
}

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
/** Where the egg (and then the baby) stands. */
const GROUND_Y = 560;
/** Baby size in the close-up. */
const BABY_SCALE = 160 / BABY_LOAD_SIZE;


/**
 * The hatch moment (Arni 2 preview), over a paused World Hub. One egg at a
 * time: wobble, wobble, (a glint for rare and super), crack, CRACK, pop, and
 * the baby says hi with a name card. Tap to skip ahead. After 3 hatches with
 * more waiting, "Hatch them all!" pops the rest quickly into a group photo.
 *
 * The baby is drawn and saved the moment the egg starts hatching, so closing
 * the game mid-hatch never loses it. Timings: nest.ts hatchTimeline.
 */
export class HatchScene extends Phaser.Scene {
  private stage: Phaser.GameObjects.Container | null = null;
  private timers: Phaser.Time.TimerEvent[] = [];
  private hatchedThisVisit = 0;
  /** This hatch gave Arni his first buddy. */
  private firstBuddy = false;
  private current: Hatch | null = null;
  /** The sequence reached the name card (taps no longer skip). */
  private settled = false;
  /** The buttons on screen; ← → move the highlight, Enter presses it ("Hi" first). */
  private buttons: HatchButton[] = [];
  private focus = 0;
  private closing = false;
  /** On the end screen: the eggs still to hatch here. Null in the nest. */
  private queue: string[] | null = null;
  /** The current baby is in the save (on the end screen that happens at the pop). */
  private committed = false;
  /** The nest keeper's walkthrough step, if it's on. */
  private tour: "nest" | "more" | null = null;
  /** Walkthrough: Arni has tapped Make buddy (until then the hatch can't be closed). */
  private tourBuddyDone = false;

  constructor() {
    super("hatch");
  }

  init(data?: HatchStartData): void {
    const mode = hatchMode(data);
    this.queue = mode.kind === "end" ? mode.eggs : null;
    this.tour = mode.kind === "tour" ? mode.step : null;
    this.tourBuddyDone = false;
  }

  create(): void {
    this.hatchedThisVisit = 0;
    this.closing = false;
    this.stage = null;
    // On the end screen the panel behind is hidden: the hatch is the whole picture.
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, this.queue ? 1 : 0.82).setOrigin(0).setInteractive();
    this.input.on("pointerdown", this.onTap, this);
    if (this.queue) this.addSkipButton();
    const kb = this.input.keyboard;
    const confirm = () => (this.settled ? this.pressFocused() : this.skip());
    kb?.on("keydown-LEFT", () => this.moveFocus(-1));
    kb?.on("keydown-RIGHT", () => this.moveFocus(1));
    // Fresh presses only: holding Enter mustn't race through babies.
    kb?.on("keydown-ENTER", freshPress(confirm));
    kb?.on("keydown-SPACE", freshPress(confirm));
    kb?.on("keydown-ESC", freshPress(() => (this.tourLocked() ? undefined : this.close())));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off("pointerdown", this.onTap, this);
      kb?.removeAllListeners();
      this.clearTimers();
    });
    if (this.tour === "more") this.showTourMore();
    else this.hatchOne();
  }

  /** Walkthrough: the baby can't be left until Arni has made it his buddy. */
  private tourLocked(): boolean {
    return this.tour === "nest" && !this.tourBuddyDone;
  }

  private onTap(_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    // Buttons handle their own taps; a tap anywhere else skips ahead.
    if (!this.settled && !this.closing && over.length <= 1) this.skip();
  }

  private later(ms: number, fn: () => void): void {
    this.timers.push(this.time.delayedCall(ms, fn));
  }

  private clearTimers(): void {
    for (const t of this.timers) t.remove(false);
    this.timers = [];
  }

  /** Draw the next egg's baby, save it, and play the hatch. */
  private hatchOne(): void {
    let out: Hatch | null = null;
    if (this.queue) {
      // End screen: the eggs just earned, one by one (one that can't hatch is passed over).
      while (!out && this.queue.length) out = hatchEgg(loadPreviewSave(gameStorage()), this.queue.shift() as string, Math.random());
    } else {
      out = hatchNext(loadPreviewSave(gameStorage()), Math.random());
    }
    if (!out) {
      this.close();
      return;
    }
    this.current = out;
    this.committed = false;
    // In the nest the baby is saved as the egg starts hatching (quitting mid-hatch loses nothing);
    // on the end screen it's saved at the pop, so an egg left mid-hatch waits at the nest.
    if (!this.queue) this.commit(out);
    this.hatchedThisVisit++;
    this.play(out);
  }

  /** Write the baby to the save. The very first baby becomes Arni's buddy on the spot (the hub tour shows it off). */
  private commit(out: Hatch): void {
    if (this.committed) return;
    this.committed = true;
    // The walkthrough asks Arni to pick (Make buddy), so nothing is chosen for him.
    const save = this.tour ? out.save : claimFirstBuddy(out.save, out.baby.id);
    this.firstBuddy = !out.save.buddy && save.buddy === out.baby.id;
    updatePreviewSave(gameStorage(), () => save);
  }

  /** End screen: skip the rest. Eggs not hatched yet wait at the nest. */
  private addSkipButton(): void {
    const x = VIEW_WIDTH - 90;
    const rect = this.add.rectangle(x, 44, 130, 52, 0x4b3e74).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true }).setDepth(100);
    this.add.text(x, 44, "Skip ▶▶", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    rect.on("pointerdown", () => {
      sound(this).play("menuSelect");
      this.close();
    });
  }

  private newStage(): Phaser.GameObjects.Container {
    this.clearTimers();
    this.tweens.killAll();
    this.stage?.destroy();
    this.settled = false;
    this.buttons = [];
    this.focus = 0;
    const box = this.add.container(0, 0);
    this.stage = box;
    return box;
  }

  private play(h: Hatch): void {
    const b = h.baby;
    const area = b.area as BabyArea;
    const t = hatchTimeline(b.rarity);
    const plain = shellKeys(area, "common");
    const shell = shellKeys(area, b.rarity);
    const box = this.newStage();

    box.add(this.add.image(CX, GROUND_Y + 40, "hub-nest").setOrigin(0.5, 1).setScale(1.5));
    const glow = this.add.circle(CX, GROUND_Y - 90, 120, RARITY_STYLE[b.rarity].glow, 0.0);
    box.add(glow);
    const egg = this.add.image(CX, GROUND_Y, plain.whole).setOrigin(0.5, 0.9);
    const cracks = CRACK_KEYS.map((k) => this.add.image(CX, GROUND_Y, k).setOrigin(0.5, 0.9).setVisible(false));
    box.add([egg, ...cracks]);
    const wobbly = [egg, ...cracks];
    const wobble = (deg: number) => {
      this.tweens.add({ targets: wobbly, angle: { from: -deg, to: deg }, duration: 110, yoyo: true, repeat: 2, onComplete: () => wobbly.forEach((o) => o.setAngle(0)) });
    };

    this.later(t.wobbleMs[0], () => {
      wobble(9);
      sound(this).play("eggWobble");
    });
    this.later(t.wobbleMs[1], () => {
      wobble(9);
      sound(this).play("eggWobble");
    });
    const tellMs = t.tellMs;
    if (tellMs !== null) {
      this.later(tellMs, () => {
        egg.setTexture(shell.whole);
        this.tweens.add({ targets: glow, fillAlpha: 0.45, duration: 600 });
        sound(this).play(b.rarity === "super" ? "glintSuper" : "glintRare");
      });
    }
    this.later(t.crackMs[0], () => {
      cracks[0].setVisible(true);
      wobble(8);
      sound(this).play("eggCrack");
    });
    this.later(t.crackMs[1], () => {
      cracks[1].setVisible(true);
      wobble(14);
      sound(this).play("eggCrack");
    });
    this.later(t.popMs, () => this.pop(h, egg, cracks, glow, shell.top, shell.bottom));
    this.later(t.cardMs, () => this.showCard(h));
    this.later(t.chirpMs, () => this.chirp(b));
  }

  private pop(h: Hatch, egg: Phaser.GameObjects.Image, cracks: Phaser.GameObjects.Image[], glow: Phaser.GameObjects.Arc, topKey: string, bottomKey: string): void {
    const box = this.stage;
    if (!box) return;
    this.commit(h);
    egg.setVisible(false);
    cracks.forEach((c) => c.setVisible(false));
    const top = this.add.image(CX, GROUND_Y, topKey).setOrigin(0.5, 0.9);
    const bottom = this.add.image(CX, GROUND_Y, bottomKey).setOrigin(0.5, 0.9);
    box.add([bottom, top]);
    this.tweens.add({ targets: top, y: GROUND_Y - 260, x: CX + 120, angle: 220, alpha: 0, duration: 700, ease: "Quad.out" });
    this.time.delayedCall(250, () => bottom.destroy());
    this.tweens.add({ targets: glow, fillAlpha: { from: 0.7, to: 0.25 }, scale: { from: 0.6, to: 1.4 }, duration: 800, ease: "Quad.out" });
    this.showBaby(h.baby, true);
    this.confetti(h.baby);
    sound(this).play("eggPop");
  }

  private babyImage: Phaser.GameObjects.Image | null = null;

  private showBaby(b: Baby, bounce: boolean): void {
    const box = this.stage;
    if (!box) return;
    const img = this.add.image(CX, GROUND_Y, babyKey(b.id)).setOrigin(0.5, 1).setScale(BABY_SCALE);
    box.add(img);
    this.babyImage = img;
    if (bounce) {
      img.setScale(BABY_SCALE * 0.2);
      this.tweens.add({ targets: img, scale: BABY_SCALE, duration: 500, ease: "Back.out" });
      this.tweens.add({ targets: img, y: GROUND_Y - 60, duration: 220, yoyo: true, ease: "Quad.out" });
    }
  }

  private confetti(b: Baby): void {
    const box = this.stage;
    if (!box) return;
    const cols = [b.art.body, b.art.accent, "#fff59d", "#ff8ab8", "#7ad0ff"].map((c) => Phaser.Display.Color.HexStringToColor(c).color);
    const n = b.rarity === "common" ? 16 : b.rarity === "rare" ? 26 : 40;
    for (let i = 0; i < n; i++) {
      const bit = this.add.rectangle(CX, GROUND_Y - 80, 12, 8, cols[i % cols.length]).setAngle(Math.random() * 180);
      box.add(bit);
      const ang = Math.random() * Math.PI;
      const dist = 140 + Math.random() * 200;
      this.tweens.add({
        targets: bit,
        x: CX + Math.cos(ang) * dist * (Math.random() < 0.5 ? -1 : 1),
        y: GROUND_Y - 80 - Math.sin(ang) * dist + 120,
        angle: bit.angle + 360,
        alpha: 0,
        duration: 900 + Math.random() * 700,
        ease: "Quad.out",
      });
    }
  }

  private chirp(b: Baby): void {
    sound(this).play(CHIRPS[b.species], b.voice);
    const img = this.babyImage;
    if (img) this.tweens.add({ targets: img, y: GROUND_Y - 30, duration: 160, yoyo: true, repeat: 1, ease: "Quad.out" });
  }

  /** Tap during the hatch: jump straight to the baby and its card. */
  private skip(): void {
    const h = this.current;
    if (!h || this.settled) return;
    this.commit(h);
    const box = this.newStage();
    box.add(this.add.image(CX, GROUND_Y + 40, "hub-nest").setOrigin(0.5, 1).setScale(1.5));
    this.showBaby(h.baby, true);
    this.confetti(h.baby);
    sound(this).play("eggPop");
    this.showCard(h);
    this.later(300, () => this.chirp(h.baby));
  }

  /** Name card, counter, and what to do next. */
  private showCard(h: Hatch): void {
    const box = this.stage;
    if (!box || this.settled) return;
    this.settled = true;
    const b = h.baby;
    const area = b.area as BabyArea;
    const save = loadPreviewSave(gameStorage());
    const prog = areaProgress(save, area);
    const waiting = this.queue ? this.queue.length : waitingEggs(save).length;
    sound(this).play("hatchFanfare");

    // The awarded card: who it is, how rare, and (always) what it does as a buddy.
    const rs = RARITY_STYLE[b.rarity];
    const card = this.add.container(CX, 196);
    box.add(card);
    const cardTop = -174;
    const cardBg = this.add.rectangle(0, 0, 920, 348, 0x3a2f66, 0.97).setStrokeStyle(rs.highlight ? 8 : 6, rs.highlight ? rs.frame : 0xc9b48a);
    card.add(cardBg);
    card.add(this.add.text(0, -130, b.name, { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 9 }).setOrigin(0.5));
    const badge = this.add.text(340, -140, "NEW!", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffffff", backgroundColor: "#ff4f7b", padding: { x: 10, y: 4 } }).setOrigin(0.5).setAngle(8);
    card.add(badge);
    const pill = this.add.text(0, -76, `${rs.shiny ? "✦ " : ""}${rs.label.toUpperCase()}${rs.shiny ? " ✦" : ""}`, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: rs.badgeText, backgroundColor: rs.badgeBg, padding: { x: 12, y: 4 } });
    const counter = this.add.text(0, -76, `${setCounter(b.species, prog.hatched, prog.total)} · ${AREA_LABEL[area]}`, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#d6ccff" });
    const rowW = pill.width + 14 + counter.width;
    pill.setOrigin(0, 0.5).setX(-rowW / 2);
    counter.setOrigin(0, 0.5).setX(-rowW / 2 + pill.width + 14);
    card.add([pill, counter]);
    if (rs.shiny) this.tweens.add({ targets: pill, scale: { from: 1, to: 1.08 }, duration: 500, yoyo: true, repeat: -1, ease: "Sine.inOut" });

    // Its trick, at its rarity.
    // Sized to its words: a short trick ("Catches 1 fall per level.") gets a short box.
    const ability = b.species === "golden" ? perkSummary("golden") : perkAbility(b);
    const abilityText = this.add.text(-366, -12, ability.charAt(0).toUpperCase() + ability.slice(1) + (ability.endsWith(".") ? "" : "."), { fontFamily: FONT, fontSize: "22px", color: "#ffffff", wordWrap: { width: 770 } });
    const boxH = abilityText.height + 66;
    card.add(this.add.rectangle(0, -46 + boxH / 2, 860, boxH, 0x271f40, 0.85).setStrokeStyle(2, 0x7df9ff));
    card.add(this.add.image(-392, -6, perkIcon(b.species)).setDisplaySize(44, 44));
    card.add(this.add.text(-366, -28, `Buddy trick: ${speciesPerkName(b.species)}`, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#7df9ff" }).setOrigin(0, 0.5));
    card.add(abilityText);

    const buddyBefore = currentBuddy(save);
    const compare = compareToBuddy(b, buddyBefore);
    const about = this.tour === "nest"
      ? `${NEST_KEEPER_NAME}: "Tap Make buddy and ${b.name} will come along with you!"`
      : this.firstBuddy
      ? `${b.name} is your buddy and will follow you into the levels!`
      : compare ?? b.personality;
    const loud = this.firstBuddy || !!this.tour || (!!compare && compare.startsWith("Stronger"));
    const aboutText = this.add.text(0, Math.min(140, -46 + boxH + 36), about, { fontFamily: FONT, fontSize: "22px", fontStyle: loud ? "bold" : "normal", color: loud ? "#ffd36a" : "#ffffff", align: "center", wordWrap: { width: 860 } }).setOrigin(0.5);
    card.add(aboutText);
    // The card hugs its words (its top stays put).
    const cardH = aboutText.y + aboutText.height / 2 + 28 - cardTop;
    cardBg.setSize(920, cardH).setY(cardTop + cardH / 2);
    card.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 350, ease: "Back.out" });

    // Buttons under the baby
    const buttons: ButtonSpec[] = [];
    if (this.tour === "nest") {
      // Guided: Make buddy is the highlighted button and the only way on; then the perk line and Continue.
      buttons.push({
        label: "Make buddy",
        done: `${b.name} is your buddy ★`,
        go: () => {
          updatePreviewSave(gameStorage(), (s) => setBuddy(s, b.id));
          this.tourBuddyDone = true;
          sound(this).play("hatchFanfare");
          aboutText.setText(`${NEST_KEEPER_NAME}: "${buddyStepLine(b)}"`);
          this.unlock(1);
        },
      });
      buttons.push({ label: "Continue", locked: true, go: () => this.close() });
      this.addButtons(box, buttons, VIEW_HEIGHT - 90);
      this.pulse(0);
      return;
    }
    const more = waiting > 0;
    buttons.push({ label: `Hi, ${b.name}!`, go: () => (more ? this.nextEgg(waiting) : this.close()) });
    if (canBeBuddy(save, b.id) && save.buddy !== b.id) {
      buttons.push({
        label: "Make buddy",
        done: `${b.name} is your buddy ★`,
        go: () => {
          updatePreviewSave(gameStorage(), (s) => setBuddy(s, b.id));
          sound(this).play("hatchFanfare");
          this.toast(`${b.name} is your buddy!`);
          aboutText.setText(`${b.name} is your buddy and will follow you into the levels!`).setColor("#ffd36a").setFontStyle("bold");
        },
      });
    }
    if (!this.queue && offerHatchAll(this.hatchedThisVisit, waiting)) buttons.push({ label: `Hatch them all! (${waiting})`, go: () => this.hatchAll() });
    this.addButtons(box, buttons, VIEW_HEIGHT - 90);
  }

  /** Walkthrough: unlock a locked button and move the highlight to it. */
  private unlock(i: number): void {
    const b = this.buttons[i];
    if (!b) return;
    b.locked = false;
    b.rect.setInteractive({ useHandCursor: true });
    this.focus = i;
    this.paintButtons();
    this.pulse(i);
  }

  /** Walkthrough: a gentle pulse on the button Arni should tap. */
  private pulse(i: number): void {
    const b = this.buttons[i];
    if (b) this.tweens.add({ targets: [b.rect, b.label], scale: { from: 1, to: 1.08 }, duration: 450, yoyo: true, repeat: -1, ease: "Sine.inOut" });
  }

  private addButtons(box: Phaser.GameObjects.Container, specs: ButtonSpec[], y: number): void {
    const w = 300;
    this.buttons = specs.map((spec, i) => {
      const x = CX + (i - (specs.length - 1) / 2) * (w + 20);
      const rect = this.add.rectangle(x, y, w, 64, 0x4b3e74).setStrokeStyle(4, 0xffffff);
      if (!spec.locked) rect.setInteractive({ useHandCursor: true });
      const label = this.add.text(x, y, spec.label, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);
      box.add([rect, label]);
      const btn: HatchButton = { spec, rect, label, used: false, locked: !!spec.locked };
      rect.on("pointerdown", () => this.press(btn));
      return btn;
    });
    this.focus = 0;
    this.paintButtons();
  }

  /** The highlighted button is gold; a used one (Make buddy) is greyed out. */
  private paintButtons(): void {
    this.buttons.forEach((b, i) => {
      const on = i === this.focus && !b.used && !b.locked;
      b.rect.setFillStyle(b.locked ? 0x2c2548 : b.used ? 0x6fbf4a : on ? 0xffd36a : 0x4b3e74);
      b.label.setColor(on ? "#271f40" : b.locked ? "#7d74a6" : "#ffffff");
    });
  }

  private moveFocus(d: number): void {
    if (!this.settled) return;
    const n = this.buttons.length;
    for (let i = this.focus + d; i >= 0 && i < n; i += d) {
      if (this.buttons[i].used || this.buttons[i].locked) continue;
      this.focus = i;
      sound(this).play("menuMove");
      this.paintButtons();
      return;
    }
  }

  private pressFocused(): void {
    const b = this.buttons[this.focus];
    if (b) this.press(b);
  }

  private press(btn: HatchButton): void {
    if (btn.used || btn.locked) return;
    sound(this).play("menuSelect");
    if (btn.spec.done) {
      // A one-time button (Make buddy): it says so and switches off; the highlight goes back to "Hi".
      btn.used = true;
      btn.rect.disableInteractive();
      btn.label.setText(btn.spec.done);
      this.focus = 0;
      this.paintButtons();
      this.tweens.killTweensOf([btn.rect, btn.label]);
      btn.rect.setScale(1);
      btn.label.setScale(1);
    }
    btn.spec.go();
  }

  private toast(text: string): void {
    const t = this.add
      .text(CX, VIEW_HEIGHT - 150, text, { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#7df9ff", stroke: "#271f40", strokeThickness: 7 })
      .setOrigin(0.5);
    this.stage?.add(t);
    this.tweens.add({ targets: t, y: t.y - 30, alpha: 0, delay: 1200, duration: 500, onComplete: () => t.destroy() });
  }

  private nextEgg(waiting: number): void {
    const box = this.newStage();
    // Nothing to skip to while "2 more eggs!" shows (a tap would replay the last baby's card).
    this.current = null;
    const t = this.add
      .text(CX, VIEW_HEIGHT / 2, waiting === 1 ? "1 more egg!" : `${waiting} more eggs!`, { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 9 })
      .setOrigin(0.5);
    box.add(t);
    this.tweens.add({ targets: t, scale: { from: 0.6, to: 1 }, duration: 300, ease: "Back.out" });
    this.later(900, () => this.hatchOne());
  }

  /** Walkthrough, after the first baby: "You've got N more eggs!" and the Hatch them all! button. */
  private showTourMore(): void {
    const left = waitingEggs(loadPreviewSave(gameStorage())).length;
    const box = this.newStage();
    this.settled = true;
    box.add(this.add.image(CX, GROUND_Y + 40, "hub-nest").setOrigin(0.5, 1).setScale(1.5));
    const t = this.add
      .text(CX, 220, left === 1 ? "1 more egg!" : `${left} more eggs!`, { fontFamily: FONT, fontSize: "64px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 10 })
      .setOrigin(0.5);
    box.add(t);
    this.tweens.add({ targets: t, scale: { from: 0.6, to: 1 }, duration: 300, ease: "Back.out" });
    this.addButtons(box, [{ label: `Hatch them all! (${left})`, go: () => this.hatchAll() }], VIEW_HEIGHT - 90);
    this.pulse(0);
  }

  /** Hatch every waiting egg at once, then pop them into a group photo. */
  private hatchAll(): void {
    let s = loadPreviewSave(gameStorage());
    const babies: Baby[] = [];
    for (let out = hatchNext(s, Math.random()); out; out = hatchNext(s, Math.random())) {
      s = out.save;
      babies.push(out.baby);
    }
    updatePreviewSave(gameStorage(), () => s);
    const box = this.newStage();
    this.settled = true;
    box.add(this.add.text(CX, 70, "Welcome home, everyone!", { fontFamily: FONT, fontSize: "52px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 9 }).setOrigin(0.5));

    // Group photo: up to 9 per row, 3 rows (more would run into the button); the rest get a "+N more!" tag.
    const shown = babies.slice(0, PHOTO_MAX);
    const perRow = Math.min(9, shown.length);
    const cell = 128;
    if (babies.length > shown.length) {
      box.add(this.add.text(CX, 122, `+${babies.length - shown.length} more!`, { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 6 }).setOrigin(0.5));
    }
    shown.forEach((b, i) => {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const inRow = Math.min(perRow, shown.length - row * perRow);
      const x = CX + (col - (inRow - 1) / 2) * cell;
      const y = 250 + row * 150;
      const img = this.add.image(x, y, babyKey(b.id)).setOrigin(0.5, 1).setScale(0);
      const name = this.add.text(x, y + 6, b.name, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 4 }).setOrigin(0.5, 0).setAlpha(0);
      box.add([img, name]);
      this.later(150 * i, () => {
        this.tweens.add({ targets: img, scale: 96 / BABY_LOAD_SIZE, duration: 300, ease: "Back.out" });
        this.tweens.add({ targets: name, alpha: 1, duration: 300 });
        sound(this).play(i % 3 === 0 ? "eggPop" : CHIRPS[b.species], i % 3 === 0 ? undefined : b.voice);
      });
    });
    this.later(150 * shown.length + 300, () => sound(this).play("hatchFanfare"));
    this.addButtons(box, [{ label: "Back to the World Hub", go: () => this.close() }], VIEW_HEIGHT - 90);
  }

  /** Back to the World Hub, which redraws the nest with everyone who hatched. */
  private close(): void {
    if (this.closing) return;
    this.closing = true;
    this.clearTimers();
    // Phaser keeps a scene's data between launches: leave no end-screen eggs or tour step for the next one.
    this.sys.settings.data = {};
    if (this.queue) {
      // Back to the end screen, which shows who hatched.
      this.scene.get("victory").events.emit("hatch-done");
      this.scene.stop();
      return;
    }
    this.scene.stop("hud");
    this.scene.stop("level");
    this.scene.start("level", { hub: { atNest: true } } satisfies LevelStartData);
  }
}
