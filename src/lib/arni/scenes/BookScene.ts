import Phaser from "phaser";
import { AREA_LABEL, BABIES, SPECIES_LABEL, SPECIES_PERK, type Baby, type BabyArea, type Rarity } from "../babies.js";
import { BABY_LOAD_SIZE, babyKey } from "../babyAssets.js";
import { CHIRPS } from "../audio/sfx.js";
import { bookPages, canBeBuddy, setBuddy, toUnlock, type BookPage } from "../buddy.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { doorState } from "../hub.js";
import { WORLDS } from "../level/levels/index.js";
import { WORLD_AREA, hatchedBabies } from "../nest.js";
import type { SaveData } from "../save.js";
import { loadPreviewSave, updatePreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";
import { freshPress } from "../input.js";
import { sound } from "./sound.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
const COLS = 5;
const CELL_W = 150;
const CELL_H = 140;
const GRID_TOP = 250;
/** Slot frames: plain wood, silver, gold (so kids know a gold one is still out there). */
const FRAME: Record<Rarity, number> = { common: 0x8a5a2a, rare: 0xc8d0e8, super: 0xffd36a, legendary: 0xff8ab8 };
const RARITY_NAME: Record<Rarity, string> = { common: "Common", rare: "Rare", super: "Super-rare", legendary: "Legendary" };

/**
 * The Nest Book (Arni 2 preview), opened at the nest: a page per area whose
 * door has opened, with a slot for every baby. Hatched babies open a card
 * with "Make buddy"; the rest show their species' silhouette in a frame of
 * their rarity. ← → ↑ ↓ choose, Enter opens, Tab / Q / E change page, Esc closes.
 */
export class BookScene extends Phaser.Scene {
  private save!: SaveData;
  private pages: BookPage[] = [];
  private page = 0;
  private selected = 0;
  private grid: Phaser.GameObjects.Container | null = null;
  private card: Phaser.GameObjects.Container | null = null;
  /** What Enter does on the open card: Make buddy when allowed (else it closes the card). */
  private cardAction: (() => void) | null = null;
  private frames: Phaser.GameObjects.Rectangle[] = [];
  private closing = false;

  constructor() {
    super("book");
  }

  create(): void {
    this.closing = false;
    this.card = null;
    this.cardAction = null;
    this.grid = null;
    this.save = loadPreviewSave(gameStorage());
    const areas = WORLDS.filter((w) => doorState(this.save, w.id) === "open").map((w) => WORLD_AREA[w.id]);
    this.pages = bookPages(this.save, areas.length ? areas : ["jungle"]);
    this.page = 0;
    this.selected = 0;

    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.85).setOrigin(0).setInteractive();
    this.add.rectangle(CX, VIEW_HEIGHT / 2, 1000, 680, 0xf3e3bf).setStrokeStyle(8, 0x8a5a2a);
    this.add.text(CX, 52, "Nest Book", { fontFamily: FONT, fontSize: "44px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5);
    this.add
      .text(CX + 470, 52, `${hatchedBabies(this.save).length}/${BABIES.length} babies rescued`, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#8a5a2a" })
      .setOrigin(1, 0.5);
    const close = this.add.text(CX - 470, 52, "◀ Back", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0, 0.5);
    close.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.close());

    this.drawPage();

    const kb = this.input.keyboard;
    if (kb) {
      kb.on("keydown-LEFT", () => this.move(-1));
      kb.on("keydown-RIGHT", () => this.move(1));
      kb.on("keydown-UP", () => this.move(-COLS));
      kb.on("keydown-DOWN", () => this.move(COLS));
      const open = () => (this.card ? (this.cardAction ? this.cardAction() : this.closeCard()) : this.openCard(this.selected));
      // Fresh presses only: JUMP held from the nest mustn't open a card straight away.
      kb.on("keydown-ENTER", freshPress(open));
      kb.on("keydown-SPACE", freshPress(open));
      kb.addCapture("TAB"); // or the browser moves focus off the game (and Enter would press whatever it lands on)
      kb.on("keydown-TAB", freshPress(() => this.turnTo(this.page + 1)));
      kb.on("keydown-E", freshPress(() => this.turnTo(this.page + 1)));
      kb.on("keydown-Q", freshPress(() => this.turnTo(this.page - 1)));
      kb.on("keydown-ESC", freshPress(() => (this.card ? this.closeCard() : this.close())));
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        kb.removeAllListeners();
        kb.removeCapture("TAB");
      });
    }
  }

  private drawPage(): void {
    this.grid?.destroy();
    this.frames = [];
    const box = this.add.container(0, 0);
    this.grid = box;
    const page = this.pages[this.page];

    // Tabs
    this.pages.forEach((p, i) => {
      const x = CX + (i - (this.pages.length - 1) / 2) * 260;
      const on = i === this.page;
      const tab = this.add.rectangle(x, 110, 240, 46, on ? 0xffd36a : 0xe2cfa0).setStrokeStyle(3, 0x8a5a2a);
      tab.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.turnTo(i));
      box.add([tab, this.add.text(x, 110, p.label, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5)]);
    });

    const species = page.slots[0].baby.species;
    const left = toUnlock(this.save, species);
    box.add(this.add.text(CX, 166, page.counter, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5));
    const note = left > 0 ? `Hatch ${left} more to pick a ${SPECIES_LABEL[species]} buddy` : `${SPECIES_LABEL[species]} buddies: ${SPECIES_PERK[species]}`;
    box.add(this.add.text(CX, 198, note, { fontFamily: FONT, fontSize: "18px", color: "#8a5a2a", align: "center", wordWrap: { width: 900 } }).setOrigin(0.5));

    page.slots.forEach((slot, i) => {
      const { x, y } = this.cellPos(i);
      const frame = this.add.rectangle(x, y, CELL_W - 14, CELL_H - 12, slot.hatched ? 0xfff6e0 : 0xd9c49a).setStrokeStyle(5, FRAME[slot.baby.rarity]);
      frame.setInteractive({ useHandCursor: true });
      frame.on("pointerover", () => this.select(i));
      frame.on("pointerdown", () => this.openCard(i));
      this.frames.push(frame);
      box.add(frame);
      if (slot.hatched) {
        box.add(this.add.image(x, y + 22, babyKey(slot.baby.id)).setOrigin(0.5, 1).setScale(88 / BABY_LOAD_SIZE));
        box.add(this.add.text(x, y + 30, slot.baby.name, { fontFamily: FONT, fontSize: "16px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5, 0));
        if (this.save.buddy === slot.baby.id) {
          box.add(this.add.text(x + 58, y - 56, "★", { fontFamily: FONT, fontSize: "28px", color: "#ff8a00", stroke: "#5c3a1a", strokeThickness: 4 }).setOrigin(0.5));
        }
      } else {
        box.add(this.add.image(x, y + 22, `silhouette-${slot.baby.species}`).setOrigin(0.5, 1).setScale(88 / BABY_LOAD_SIZE).setAlpha(0.55));
        box.add(this.add.text(x, y - 20, "?", { fontFamily: FONT, fontSize: "34px", fontStyle: "bold", color: "#ffffff", stroke: "#5c3a1a", strokeThickness: 5 }).setOrigin(0.5));
      }
    });
    this.select(Math.min(this.selected, page.slots.length - 1), false);
  }

  private cellPos(i: number): { x: number; y: number } {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    return { x: CX + (col - (COLS - 1) / 2) * CELL_W, y: GRID_TOP + 70 + row * CELL_H };
  }

  private select(i: number, blip = true): void {
    if (blip && i !== this.selected) sound(this).play("menuMove");
    this.selected = i;
    this.frames.forEach((f, j) => f.setScale(j === i ? 1.08 : 1).setDepth(j === i ? 1 : 0));
  }

  private move(d: number): void {
    if (this.card) return;
    const n = this.pages[this.page].slots.length;
    const next = this.selected + d;
    if (next >= 0 && next < n) this.select(next);
  }

  private turnTo(i: number): void {
    if (this.card || this.pages.length < 2) return;
    this.page = (i + this.pages.length) % this.pages.length;
    sound(this).play("menuMove");
    this.drawPage();
  }

  /** A hatched baby's card: big picture, who they are, and Make buddy. */
  private openCard(i: number): void {
    const slot = this.pages[this.page].slots[i];
    if (!slot || !slot.hatched || this.card) return;
    this.select(i, false);
    const b = slot.baby;
    sound(this).play(CHIRPS[b.species], b.voice);
    const card = this.add.container(CX, VIEW_HEIGHT / 2).setDepth(10);
    this.card = card;
    card.add(this.add.rectangle(0, 0, 820, 560, 0x3a2f66, 0.98).setStrokeStyle(6, 0xffd36a).setInteractive());
    const pic = this.add.image(-250, 40, babyKey(b.id)).setOrigin(0.5, 1).setScale(1);
    card.add(pic);
    this.tweens.add({ targets: pic, y: 20, duration: 300, yoyo: true, repeat: 1, ease: "Quad.out" });
    const tx = -100;
    card.add(this.add.text(tx, -220, b.name, { fontFamily: FONT, fontSize: "50px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 8 }).setOrigin(0, 0.5));
    card.add(this.add.text(tx, -160, `${RARITY_NAME[b.rarity]} ${SPECIES_LABEL[b.species]} · ${AREA_LABEL[b.area as BabyArea]}`, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#d6ccff" }).setOrigin(0, 0.5));
    const body = (y: number, text: string, color = "#ffffff") =>
      card.add(this.add.text(tx, y, text, { fontFamily: FONT, fontSize: "21px", color, wordWrap: { width: 480 } }).setOrigin(0, 0));
    body(-120, b.personality);
    body(-30, `Quirk: ${b.quirk}`, "#fff6e0");
    body(60, `Buddy perk: ${SPECIES_PERK[b.species]}`, "#7df9ff");

    this.addBuddyButton(card, b);
    const back = this.add.text(-390, -255, "✕", { fontFamily: FONT, fontSize: "34px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);
    back.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.closeCard());
    card.add(back);
    card.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 250, ease: "Back.out" });
  }

  private addBuddyButton(card: Phaser.GameObjects.Container, b: Baby): void {
    const y = 210;
    const isBuddy = this.save.buddy === b.id;
    const can = canBeBuddy(this.save, b.id);
    const left = toUnlock(this.save, b.species);
    const label = isBuddy ? `${b.name} is your buddy ★` : can ? "Make buddy" : `Hatch ${left} more to unlock`;
    const rect = this.add.rectangle(0, y, 420, 64, isBuddy ? 0x6fbf4a : can ? 0xffd36a : 0x4b3e74).setStrokeStyle(4, 0xffffff);
    const text = this.add.text(0, y, label, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: can && !isBuddy ? "#271f40" : "#ffffff" }).setOrigin(0.5);
    card.add([rect, text]);
    if (!can || isBuddy) return;
    const make = () => {
      this.cardAction = null;
      this.save = updatePreviewSave(gameStorage(), (s) => setBuddy(s, b.id));
      sound(this).play("hatchFanfare");
      rect.disableInteractive().setFillStyle(0x6fbf4a);
      text.setText(`${b.name} is your buddy ★`).setColor("#ffffff");
      this.drawPage();
    };
    rect.setInteractive({ useHandCursor: true }).on("pointerdown", make);
    this.cardAction = make;
  }

  private closeCard(): void {
    this.card?.destroy();
    this.card = null;
    this.cardAction = null;
  }

  /** Back to Nest Valley at the nest (so a new buddy is there to follow). */
  private close(): void {
    if (this.closing) return;
    this.closing = true;
    sound(this).play("menuSelect");
    this.scene.stop("hud");
    this.scene.stop("level");
    this.scene.start("level", { hub: { atNest: true } } satisfies LevelStartData);
  }
}
