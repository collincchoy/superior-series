import Phaser from "phaser";
import { CHIRPS } from "../audio/sfx.js";
import type { Baby } from "../babies.js";
import { babyKey, babyScale } from "../babyAssets.js";
import { BOOK_TITLE } from "../bookLayout.js";
import { setBuddy } from "../buddy.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { freshPress } from "../input.js";
import { loadPreviewSave, updatePreviewSave } from "../saveStore.js";
import type { MenuOption } from "../startMenu.js";
import { gameStorage } from "../storage.js";
import { CODE_KEYS, CODE_LENGTH, canEquipNow, codeKey, redeemCode } from "../unlockCodes.js";
import { sound } from "./sound.js";
import { menuBackdrop, menuButtons } from "./systems/MenuButtons.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
const BOX_Y = 230;
const BOX = 104;
const BOX_STEP = 124;
/** The last letter shows this long before the code is checked. */
const CHECK_MS = 350;
const CONFETTI = [0xffd36a, 0xff6f91, 0x7df9ff, 0x8be05a, 0xffffff];

/** Passed to scene.start("code", …). */
export interface CodeData {
  /** Show this buddy as unlocked instead of the keys. `made`: it was just made the buddy. */
  reward?: { baby: Baby; already: boolean; made?: boolean };
}

type RewardId = "make" | "done";

/**
 * "Got a secret code?" (Arni 2 preview only, from the start menu): four letters
 * on the big keys or a keyboard, checked as soon as the last one is in. The
 * right code shows off the special-edition buddy it unlocked (unlockCodes.ts).
 */
export class CodeScene extends Phaser.Scene {
  private typed = "";
  private checking = false;
  private boxes!: Phaser.GameObjects.Container;
  private letters: Phaser.GameObjects.Text[] = [];
  private message!: Phaser.GameObjects.Text;

  constructor() {
    super("code");
  }

  create(data: CodeData = {}): void {
    this.typed = "";
    this.checking = false;
    this.letters = [];
    menuBackdrop(this, VIEW_WIDTH, VIEW_HEIGHT);
    if (data.reward) this.showReward(data.reward.baby, data.reward.already, !!data.reward.made);
    else this.showKeys();
  }

  private leave(): void {
    sound(this).play("menuSelect");
    this.scene.start("startMenu");
  }

  // ── Typing the code ────────────────────────────────────────────────

  private showKeys(): void {
    this.add.rectangle(CX, VIEW_HEIGHT / 2, VIEW_WIDTH - 60, 696, 0x3a2f66, 0.95).setStrokeStyle(6, 0xffd36a);
    this.add
      .text(CX, 80, "Got a secret code?", { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 8 })
      .setOrigin(0.5);
    this.add
      .text(46, 66, "◀ Back", { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#ffffff", padding: { x: 18, y: 18 } })
      .setOrigin(0, 0.5)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => this.leave());

    this.boxes = this.add.container(0, 0);
    for (let i = 0; i < CODE_LENGTH; i++) {
      const x = CX + (i - (CODE_LENGTH - 1) / 2) * BOX_STEP;
      const letter = this.add.text(x, BOX_Y, "", { fontFamily: FONT, fontSize: "68px", fontStyle: "bold", color: "#271f40" }).setOrigin(0.5);
      this.boxes.add([this.add.rectangle(x, BOX_Y, BOX, BOX, 0xfff6e0).setStrokeStyle(6, 0xffd36a), letter]);
      this.letters.push(letter);
    }
    this.message = this.add.text(CX, 346, "", { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#ffffff", align: "center" }).setOrigin(0.5);
    this.say("Type the letters from your card!");

    for (const k of CODE_KEYS) {
      const bg = this.add.rectangle(k.x, k.y, k.w, k.h, 0x4b3e74).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
      this.add.text(k.x, k.y, k.label, { fontFamily: FONT, fontSize: "40px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);
      bg.on("pointerdown", () => {
        bg.setFillStyle(0x8a78c8);
        this.press(k.key);
      });
      const up = () => bg.setFillStyle(0x4b3e74);
      bg.on("pointerup", up);
      bg.on("pointerout", up);
    }

    const kb = this.input.keyboard;
    if (!kb) return;
    kb.on("keydown", (e: KeyboardEvent) => {
      if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) this.press(e.key);
    });
    kb.on("keydown-ESC", freshPress(() => this.leave()));
    this.events.once("shutdown", () => kb.removeAllListeners());
  }

  private say(text: string, color = "#ffffff"): void {
    this.message.setText(text).setColor(color);
  }

  private press(key: string): void {
    if (this.checking) return;
    const next = codeKey(this.typed, key);
    if (next === this.typed) return;
    this.typed = next;
    this.letters.forEach((l, i) => l.setText(next.charAt(i)));
    this.say("");
    sound(this).play("menuMove");
    if (next.length < CODE_LENGTH) return;
    this.checking = true;
    this.time.delayedCall(CHECK_MS, () => this.check());
  }

  private check(): void {
    const result = redeemCode(loadPreviewSave(gameStorage()), this.typed);
    if (result.kind === "unknown") {
      sound(this).play("locked");
      this.say("That's not a secret code. Check the letters and try again!", "#ffb3c1");
      this.tweens.add({
        targets: this.boxes,
        x: { from: -14, to: 14 },
        duration: 60,
        yoyo: true,
        repeat: 3,
        onComplete: () => {
          this.boxes.setX(0);
          this.typed = "";
          this.letters.forEach((l) => l.setText(""));
          this.checking = false;
        },
      });
      return;
    }
    if (result.kind === "new") updatePreviewSave(gameStorage(), () => result.save);
    this.scene.restart({ reward: { baby: result.baby, already: result.kind === "already" } } satisfies CodeData);
  }

  // ── The reward ─────────────────────────────────────────────────────

  private showReward(b: Baby, already: boolean, made: boolean): void {
    this.add.rectangle(CX, VIEW_HEIGHT / 2, 860, 690, 0x3a2f66, 0.95).setStrokeStyle(8, 0xff6f91);
    const title = made ? `${b.name} is your buddy now!` : already ? `You already have ${b.name}!` : "Code redeemed!";
    this.add
      .text(CX, 74, title, { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 8 })
      .setOrigin(0.5);

    // The buddy in a turning burst of light.
    const feet = 390;
    const rays = this.add.graphics({ x: CX, y: feet - 120 });
    rays.fillStyle(0xffc1d0, 0.28);
    for (let i = 0; i < 12; i++) rays.slice(0, 0, 165, (i * Math.PI) / 6, (i * Math.PI) / 6 + Math.PI / 12).fillPath();
    this.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });
    this.add.ellipse(CX, feet, 170, 26, 0x1b1433, 0.5);
    const scale = babyScale(b.id, 256);
    const pic = this.add.image(CX, feet, babyKey(b.id)).setOrigin(0.5, 1).setScale(scale);
    const hop = () => this.tweens.add({ targets: pic, y: feet - 22, duration: 260, yoyo: true, repeat: -1, repeatDelay: 700, ease: "Quad.out" });
    if (already || made) hop();
    else {
      pic.setScale(0);
      this.tweens.add({ targets: pic, scale, duration: 600, ease: "Back.out", onComplete: hop });
    }

    this.add
      .text(CX, 436, already || made ? b.name : `You got ${b.name}!`, { fontFamily: FONT, fontSize: "44px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 6 })
      .setOrigin(0.5);
    this.add
      .text(CX, 482, "SPECIAL EDITION BUDDY", { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#271f40", backgroundColor: "#ff6f91", padding: { x: 14, y: 5 } })
      .setOrigin(0.5);

    const save = loadPreviewSave(gameStorage());
    const canMake = canEquipNow(save, b.id);
    const hint = made || save.buddy === b.id ? "Ready to follow you into every level." : save.tourDone ? `Find ${b.name} any time in the ${BOOK_TITLE}, at the nest.` : `${b.name} will be waiting in the ${BOOK_TITLE}, at the nest.`;
    this.add.text(CX, 520, hint, { fontFamily: FONT, fontSize: "24px", color: "#d6ccff" }).setOrigin(0.5);

    const options: MenuOption<RewardId>[] = [{ id: "done", label: canMake ? "Not now" : "Back to menu" }];
    if (canMake) options.unshift({ id: "make", label: `Make ${b.name} my buddy` });
    const step = 74;
    const top = canMake ? 572 : 604;
    menuButtons(
      this,
      options.map((o, i) => ({ ...o, x: CX, y: top + i * step, w: 460, h: 64 })),
      (id) => {
        if (id === "done") return this.leave();
        updatePreviewSave(gameStorage(), (s) => setBuddy(s, b.id));
        this.scene.restart({ reward: { baby: b, already, made: true } } satisfies CodeData);
      },
      () => this.leave(),
    );

    sound(this).play(already && !made ? "menuSelect" : "hatchFanfare");
    this.time.delayedCall(500, () => sound(this).play(CHIRPS[b.species], b.voice));
    if (!already && !made) this.confetti();
  }

  private confetti(): void {
    for (let i = 0; i < 50; i++) {
      const bit = this.add.rectangle(CX, 270, 12, 8, CONFETTI[i % CONFETTI.length]).setDepth(5);
      const a = Math.random() * Math.PI * 2;
      const far = 160 + Math.random() * 380;
      this.tweens.add({ targets: bit, x: CX + Math.cos(a) * far, y: 270 + Math.sin(a) * far * 0.6 + 160, angle: Math.random() * 720, alpha: { from: 1, to: 0 }, duration: 1200 + Math.random() * 900, ease: "Quad.out", onComplete: () => bit.destroy() });
    }
  }
}
