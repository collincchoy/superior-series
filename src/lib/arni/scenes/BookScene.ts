import Phaser from "phaser";
import { AREA_LABEL, AREA_SPECIES, BABIES, SPECIES_LABEL, type Baby, type BabyArea, type BabySpecies } from "../babies.js";
import { BABY_LOAD_SIZE, babyKey, babyScale } from "../babyAssets.js";
import { CHIRPS } from "../audio/sfx.js";
import { BOOK_TITLE, TAB_MIN_LABEL_W, bookTabLabel, firstSelection, tabLayout } from "../bookLayout.js";
import { bookPages, canBeBuddy, currentBuddy, perkAbility, perkIcon, perkLadder, perkSummary, setBuddy, speciesPerkName, type BookPage } from "../buddy.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { worldEntered } from "../hub.js";
import { WORLDS } from "../level/levels/index.js";
import { NEST_KEEPER_ART, NEST_KEEPER_NAME, buddyGuide, type GuidePage } from "../nestKeeper.js";
import { SPECIES_PLURAL, WORLD_AREA, hatchedBabies } from "../nest.js";
import { RARITY_ORDER, RARITY_STYLE, hexColor } from "../rarity.js";
import type { SaveData } from "../save.js";
import { loadPreviewSave, updatePreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { LevelScene, LevelStartData } from "./LevelScene.js";
import { freshPress } from "../input.js";
import { sound } from "./sound.js";
import { trophyMedal } from "./systems/TrophyMedal.js";
import type { Accolade } from "../accolades.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
const INK = "#5c3a1a";
const WOOD = 0x8a5a2a;

// Panel and columns (game px; the canvas scales to fit, so everything stays big enough to tap on a phone).
const PANEL = { left: 20, right: VIEW_WIDTH - 20, top: 12, bottom: VIEW_HEIGHT - 12 };
const TAB_Y = 132;
const TAB_H = 58;
const LEFT = { x0: 40, x1: 770 };
const DETAIL = { x0: 790, x1: 1240, top: 172, bottom: 700 };
const BANNER_TOP = 172;
const BANNER_H = 146;
const COLS = 5;
const CELL_W = (LEFT.x1 - LEFT.x0) / COLS;
const CELL_H = 124;
const GRID_TOP = BANNER_TOP + BANNER_H + 8;
const SELECT_RING = 0x2f6bff;

/** How the book was opened: at the nest (or from pause), or by talking to Nana Tess (her guide first). */
export interface BookStartData {
  guide?: boolean;
}

/**
 * The Buddy Book (Arni 2 preview): one screen, no nested dialogs. A tab per
 * area whose door has opened; each page leads with its species' power and how
 * it grows with rarity, then a grid of babies on the left and the chosen
 * baby's details (with Make buddy) on the right. Tap or ← → ↑ ↓ choose, Enter
 * makes the chosen baby your buddy, Tab / Q / E change page, Esc or a tap
 * outside the panel closes. Nana Tess's guide ("?") sits on top as the only
 * other layer, and closing it only closes the guide.
 */
export class BookScene extends Phaser.Scene {
  private save!: SaveData;
  private buddyAtOpen: string | null = null;
  private pages: BookPage[] = [];
  private openAreas: BabyArea[] = [];
  private page = 0;
  private selected = 0;
  private bookLayer: Phaser.GameObjects.Container | null = null;
  private pageLayer: Phaser.GameObjects.Container | null = null;
  private detailLayer: Phaser.GameObjects.Container | null = null;
  private buddyStrip: Phaser.GameObjects.Container | null = null;
  private ring: Phaser.GameObjects.Rectangle | null = null;
  private guideLayer: Phaser.GameObjects.Container | null = null;
  private guidePages: GuidePage[] = [];
  private guidePage = 0;
  /** Opened by talking to Nana Tess: her guide is the first layer and the book waits behind "Open the Buddy Book". */
  private talkMode = false;
  private closing = false;
  private makeBuddy: (() => void) | null = null;

  constructor() {
    super("book");
  }

  init(data?: BookStartData): void {
    this.talkMode = !!data?.guide;
  }

  create(): void {
    this.closing = false;
    this.bookLayer = this.pageLayer = this.detailLayer = this.buddyStrip = this.guideLayer = null;
    this.ring = null;
    this.makeBuddy = null;
    this.save = loadPreviewSave(gameStorage());
    this.buddyAtOpen = this.save.buddy;
    this.openAreas = WORLDS.filter((w) => worldEntered(this.save, w.id)).map((w) => WORLD_AREA[w.id]);
    if (!this.openAreas.length) this.openAreas = ["jungle"];
    this.pages = bookPages(this.save, this.openAreas);
    this.guidePages = buddyGuide(this.save, this.openAreas);
    this.page = Math.max(0, this.pages.findIndex((p) => p.slots.some((s) => s.baby.id === this.save.buddy)));
    this.selected = firstSelection(this.pages[this.page].slots, this.save.buddy);

    this.lightDismiss(this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.85).setOrigin(0), () => this.close());

    if (this.talkMode) this.openGuide();
    else this.drawBook();

    const kb = this.input.keyboard;
    if (kb) {
      const inGuide = () => !!this.guideLayer;
      kb.on("keydown-LEFT", () => (inGuide() ? this.turnGuide(-1) : this.move(-1)));
      kb.on("keydown-RIGHT", () => (inGuide() ? this.turnGuide(1) : this.move(1)));
      kb.on("keydown-UP", () => !inGuide() && this.move(-COLS));
      kb.on("keydown-DOWN", () => !inGuide() && this.move(COLS));
      // Fresh presses only: JUMP held from the nest mustn't make a buddy straight away.
      const confirm = () => (inGuide() ? this.turnGuide(1) : this.makeBuddy?.());
      kb.on("keydown-ENTER", freshPress(confirm));
      kb.on("keydown-SPACE", freshPress(confirm));
      kb.addCapture("TAB"); // or the browser moves focus off the game (and Enter would press whatever it lands on)
      const turn = (d: number) => !inGuide() && this.turnTo(this.page + d);
      kb.on("keydown-TAB", freshPress(() => turn(1)));
      kb.on("keydown-E", freshPress(() => turn(1)));
      kb.on("keydown-Q", freshPress(() => turn(-1)));
      // Esc closes the top layer only: the guide first, then the book.
      kb.on("keydown-ESC", freshPress(() => (inGuide() ? this.closeGuide() : this.close())));
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        kb.removeAllListeners();
        kb.removeCapture("TAB");
      });
    }
  }

  /**
   * Tap outside to close: a press that starts AND ends on this backdrop. (So the
   * tap that opened the book, or a drag that wanders off a button, never closes it.)
   */
  private lightDismiss(backdrop: Phaser.GameObjects.Rectangle, fn: () => void): Phaser.GameObjects.Rectangle {
    let down = false;
    backdrop.setInteractive();
    backdrop.on("pointerdown", () => (down = true));
    backdrop.on("pointerout", () => (down = false));
    backdrop.on("pointerup", () => {
      if (down) fn();
      down = false;
    });
    return backdrop;
  }

  // ── The book ───────────────────────────────────────────────────────

  private drawBook(): void {
    if (this.bookLayer) return;
    const box = this.add.container(0, 0);
    this.bookLayer = box;
    const w = PANEL.right - PANEL.left;
    const h = PANEL.bottom - PANEL.top;
    // The panel swallows taps, so only the margin around it light-dismisses.
    box.add(this.add.rectangle(PANEL.left + w / 2, PANEL.top + h / 2, w, h, 0xf3e3bf).setStrokeStyle(8, WOOD).setInteractive());
    box.add(this.add.text(50, 46, BOOK_TITLE, { fontFamily: FONT, fontSize: "40px", fontStyle: "bold", color: INK }).setOrigin(0, 0.5));
    box.add(this.add.text(52, 84, `${hatchedBabies(this.save).length}/${BABIES.length} babies rescued`, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#8a5a2a" }).setOrigin(0, 0.5));

    // Ask Nana Tess (her guide) and close.
    // Big enough to tap on a phone (the canvas is about half size there).
    this.button(box, 1072, 60, 132, 88, 0xe2cfa0, () => this.openGuide());
    box.add(this.add.image(1040, 100, NEST_KEEPER_ART.idle).setOrigin(0.5, 1).setScale(0.48));
    box.add(this.add.text(1102, 60, "?", { fontFamily: FONT, fontSize: "44px", fontStyle: "bold", color: INK }).setOrigin(0.5));
    this.button(box, 1192, 60, 88, 88, 0xe2cfa0, () => this.close());
    box.add(this.add.text(1192, 60, "✕", { fontFamily: FONT, fontSize: "42px", fontStyle: "bold", color: INK }).setOrigin(0.5));

    this.drawBuddyStrip();
    this.drawPage();
  }

  /** A tappable plate (the label is drawn on top by the caller). */
  private button(box: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, fill: number, go: () => void): Phaser.GameObjects.Rectangle {
    const r = this.add.rectangle(x, y, w, h, fill).setStrokeStyle(4, WOOD).setInteractive({ useHandCursor: true });
    r.on("pointerdown", () => r.setScale(0.95));
    r.on("pointerout", () => r.setScale(1));
    r.on("pointerup", () => {
      r.setScale(1);
      go();
    });
    box.add(r);
    return r;
  }

  /** "Your buddy: Patch · Tough powers" (with its icon), always in view, so you know what you have before you swap. */
  private drawBuddyStrip(): void {
    this.buddyStrip?.destroy();
    const strip = this.add.container(0, 0);
    this.buddyStrip = strip;
    this.bookLayer?.add(strip);
    const x0 = 380;
    strip.add(this.add.rectangle(x0 + 280, 60, 560, 76, 0xe9d7ab).setStrokeStyle(3, 0xc9b48a));
    const b = currentBuddy(this.save);
    if (!b) {
      strip.add(this.add.text(x0 + 280, 60, "No buddy yet: tap a baby,\nthen Make buddy", { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: INK, align: "center" }).setOrigin(0.5));
      return;
    }
    strip.add(this.add.image(x0 + 44, 96, babyKey(b.id)).setOrigin(0.5, 1).setScale(babyScale(b.id, 68)));
    strip.add(this.add.text(x0 + 88, 42, `Your buddy: ${b.name} ★`, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: INK }).setOrigin(0, 0.5));
    strip.add(this.add.image(x0 + 100, 76, perkIcon(b.species)).setDisplaySize(26, 26));
    strip.add(this.add.text(x0 + 118, 76, `${speciesPerkName(b.species)} · ${RARITY_STYLE[b.rarity].label}`, { fontFamily: FONT, fontSize: "19px", color: "#8a5a2a" }).setOrigin(0, 0.5));
  }

  private drawPage(): void {
    this.pageLayer?.destroy();
    this.tweens.killAll();
    const box = this.add.container(0, 0);
    this.pageLayer = box;
    this.bookLayer?.add(box);
    const page = this.pages[this.page];

    // Tabs: sized to fit however many pages there are.
    const tabs = tabLayout(this.pages.length, LEFT.x0, DETAIL.x1, 8);
    this.pages.forEach((p, i) => {
      const { x, w } = tabs[i];
      const on = i === this.page;
      const tab = this.add.rectangle(x, TAB_Y, w, TAB_H, on ? 0xffd36a : 0xe2cfa0).setStrokeStyle(3, WOOD).setInteractive({ useHandCursor: true });
      tab.on("pointerup", () => this.turnTo(i));
      box.add(tab);
      const hatched = p.slots.filter((s) => s.hatched).length;
      const count = `${hatched}/${p.slots.length}`;
      const species = p.slots[0].baby.species;
      // Rocco and the special-edition buddies have no silhouette: their tab shows one of them.
      const shown = species === "golden" || species === "friend" ? p.slots[0].baby.id : null;
      const icon = this.add.image(x - w / 2 + 26, TAB_Y + 22, shown ? babyKey(shown) : `silhouette-${species}`).setOrigin(0.5, 1).setScale(shown ? babyScale(shown, 40) : 40 / BABY_LOAD_SIZE).setAlpha(on ? 1 : 0.7);
      box.add(icon);
      if (w >= TAB_MIN_LABEL_W) {
        box.add(this.add.text(x - w / 2 + 50, TAB_Y - 11, bookTabLabel(p.area), { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: INK }).setOrigin(0, 0.5));
        box.add(this.add.text(x - w / 2 + 50, TAB_Y + 14, count, { fontFamily: FONT, fontSize: "17px", color: hatched === p.slots.length ? "#3a8a3f" : "#8a5a2a", fontStyle: "bold" }).setOrigin(0, 0.5));
      } else {
        box.add(this.add.text(x + 12, TAB_Y, count, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: INK }).setOrigin(0.5));
      }
    });

    this.drawBanner(box, page);

    // The grid.
    this.ring = null;
    page.slots.forEach((slot, i) => {
      const { x, y } = this.cellPos(i);
      const style = RARITY_STYLE[slot.baby.rarity];
      const frame = this.add.rectangle(x, y, CELL_W - 12, CELL_H - 10, slot.hatched ? 0xfff6e0 : 0xd9c49a).setStrokeStyle(style.frameWidth, style.frame);
      frame.setInteractive({ useHandCursor: true }).on("pointerup", () => this.select(i));
      box.add(frame);
      this.shine(box, frame, slot.baby.rarity, x, y);
      if (slot.hatched) {
        box.add(this.add.image(x, y + 26, babyKey(slot.baby.id)).setOrigin(0.5, 1).setScale(babyScale(slot.baby.id, 84)));
        box.add(this.add.text(x, y + 32, slot.baby.name, { fontFamily: FONT, fontSize: "19px", fontStyle: "bold", color: INK }).setOrigin(0.5, 0));
        if (this.save.buddy === slot.baby.id) {
          box.add(this.add.text(x - CELL_W / 2 + 18, y - CELL_H / 2 + 16, "★", { fontFamily: FONT, fontSize: "30px", color: "#ff8a00", stroke: INK, strokeThickness: 4 }).setOrigin(0.5));
        }
      } else {
        box.add(this.add.image(x, y + 26, `silhouette-${slot.baby.species}`).setOrigin(0.5, 1).setScale(84 / BABY_LOAD_SIZE).setAlpha(0.5));
        box.add(this.add.text(x, y - 16, "?", { fontFamily: FONT, fontSize: "36px", fontStyle: "bold", color: "#ffffff", stroke: INK, strokeThickness: 5 }).setOrigin(0.5));
      }
    });
    this.select(Math.min(this.selected, page.slots.length - 1), false);
  }

  /** Common is plain, rare green, super-rare shimmers gold with a twinkle, legendary cycles a rainbow. */
  private shine(box: Phaser.GameObjects.Container, frame: Phaser.GameObjects.Rectangle, rarity: Baby["rarity"], x: number, y: number): void {
    const style = RARITY_STYLE[rarity];
    if (!style.shiny) return;
    const spark = this.add.text(x + CELL_W / 2 - 22, y - CELL_H / 2 + 18, "✦", { fontFamily: FONT, fontSize: "24px", color: "#fff3a0", stroke: "#b07d00", strokeThickness: 3 }).setOrigin(0.5);
    box.add(spark);
    this.tweens.add({ targets: spark, scale: { from: 0.6, to: 1.25 }, alpha: { from: 0.5, to: 1 }, angle: 45, duration: 700, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    const from = Phaser.Display.Color.ValueToColor(style.frame);
    const to = Phaser.Display.Color.ValueToColor(0xfff1a8);
    this.tweens.addCounter({
      from: 0,
      to: 100,
      duration: style.rainbow ? 2400 : 900,
      yoyo: !style.rainbow,
      repeat: -1,
      onUpdate: (t) => {
        const v = t.getValue() ?? 0;
        let c: { r: number; g: number; b: number };
        if (style.rainbow) {
          const hsv = Phaser.Display.Color.HSVToRGB(v / 100, 0.6, 1);
          c = hsv instanceof Phaser.Display.Color ? { r: hsv.red, g: hsv.green, b: hsv.blue } : hsv;
        } else {
          c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 100, v);
        }
        frame.setStrokeStyle(style.frameWidth, Phaser.Display.Color.GetColor(c.r, c.g, c.b));
      },
    });
  }

  /** The page's power in plain words, and a rung per rarity that doubles as the colour legend. */
  private drawBanner(box: Phaser.GameObjects.Container, page: BookPage): void {
    const species = page.slots[0].baby.species;
    const w = LEFT.x1 - LEFT.x0;
    box.add(this.add.rectangle(LEFT.x0 + w / 2, BANNER_TOP + BANNER_H / 2, w, BANNER_H, 0xead9b0).setStrokeStyle(3, 0xc9b48a));
    box.add(this.add.image(LEFT.x0 + 30, BANNER_TOP + 32, perkIcon(species)).setDisplaySize(46, 46));
    const title = `${page.area === "finale" ? "Rocco" : SPECIES_PLURAL[species]}: ${speciesPerkName(species)}`;
    box.add(this.add.text(LEFT.x0 + 58, BANNER_TOP + 18, title, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: INK }).setOrigin(0, 0.5));
    box.add(this.add.text(LEFT.x0 + 58, BANNER_TOP + 46, perkSummary(species), { fontFamily: FONT, fontSize: "19px", color: "#6b4520", wordWrap: { width: w - 76 } }).setOrigin(0, 0.5));

    const ladder = perkLadder(species);
    const chipW = (w - 16 - 2 * 8) / 3;
    ladder.forEach((rung, i) => {
      const style = RARITY_STYLE[rung.tier];
      const cx = LEFT.x0 + 8 + chipW / 2 + i * (chipW + 8);
      const cy = BANNER_TOP + 108;
      const chip = this.add.rectangle(cx, cy, chipW, 66, 0xfff6e0).setStrokeStyle(style.frameWidth - 1, style.frame);
      box.add(chip);
      box.add(this.add.text(cx - chipW / 2 + 10, cy - 20, `${style.shiny ? "✦ " : ""}${style.label}`, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: rung.tier === "common" ? "#8a5a2a" : hexColor(rung.tier === "super" ? 0xb07d00 : style.frame) }).setOrigin(0, 0.5));
      box.add(this.add.text(cx - chipW / 2 + 10, cy + 10, rung.text, { fontFamily: FONT, fontSize: "19px", color: INK, lineSpacing: -3 }).setOrigin(0, 0.5));
    });
    if (!ladder.length) {
      box.add(this.add.text(LEFT.x0 + 58, BANNER_TOP + 100, page.area === "special" ? "Unlocked with a secret code. Only a few exist!" : "Rocco is the one and only Legendary baby.", { fontFamily: FONT, fontSize: "19px", fontStyle: "bold", color: "#b07d00" }).setOrigin(0, 0.5));
    }
  }

  private cellPos(i: number): { x: number; y: number } {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    return { x: LEFT.x0 + CELL_W / 2 + col * CELL_W, y: GRID_TOP + CELL_H / 2 + row * CELL_H };
  }

  private select(i: number, fromUser = true): void {
    const slots = this.pages[this.page].slots;
    if (i < 0 || i >= slots.length) return;
    if (fromUser && i !== this.selected) sound(this).play("menuMove");
    this.selected = i;
    const { x, y } = this.cellPos(i);
    if (!this.ring) {
      this.ring = this.add.rectangle(x, y, CELL_W - 2, CELL_H, 0, 0).setStrokeStyle(5, SELECT_RING);
      this.pageLayer?.add(this.ring);
    }
    this.ring.setPosition(x, y);
    this.drawDetail(slots[i].baby, slots[i].hatched, fromUser);
  }

  private move(d: number): void {
    const n = this.pages[this.page].slots.length;
    const next = this.selected + d;
    if (next >= 0 && next < n) this.select(next);
  }

  private turnTo(i: number): void {
    if (this.pages.length < 2) return;
    const next = (i + this.pages.length) % this.pages.length;
    if (next === this.page) return;
    this.page = next;
    this.selected = firstSelection(this.pages[next].slots, this.save.buddy);
    sound(this).play("menuMove");
    this.drawPage();
  }

  // ── The chosen baby, on the right ─────────────────────────────────

  private drawDetail(b: Baby, hatched: boolean, fromUser: boolean): void {
    this.detailLayer?.destroy();
    this.makeBuddy = null;
    const d = this.add.container(0, 0);
    this.detailLayer = d;
    this.bookLayer?.add(d);
    const cx = (DETAIL.x0 + DETAIL.x1) / 2;
    const w = DETAIL.x1 - DETAIL.x0;
    const style = RARITY_STYLE[b.rarity];
    d.add(this.add.rectangle(cx, (DETAIL.top + DETAIL.bottom) / 2, w, DETAIL.bottom - DETAIL.top, 0x3a2f66).setStrokeStyle(6, style.highlight ? style.frame : 0xc9b48a).setInteractive());
    const tx = DETAIL.x0 + 22;
    const wrap = w - 44;

    if (!hatched) {
      d.add(this.add.image(cx, DETAIL.top + 190, `silhouette-${b.species}`).setOrigin(0.5, 1).setScale(150 / BABY_LOAD_SIZE).setTint(0xb8aee0).setAlpha(0.7));
      d.add(this.add.text(cx, DETAIL.top + 110, "?", { fontFamily: FONT, fontSize: "64px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 8 }).setOrigin(0.5));
      this.badge(d, cx, DETAIL.top + 222, b);
      const area = b.area as BabyArea;
      const where = AREA_LABEL[area] ?? "the worlds";
      d.add(this.add.text(cx, DETAIL.top + 268, `Still out there!`, { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#ffd36a" }).setOrigin(0.5, 0));
      d.add(this.add.text(tx, DETAIL.top + 318, `Earn trophies in ${where} for eggs. Each egg could hatch this ${style.label.toLowerCase()} ${SPECIES_LABEL[b.species].toLowerCase()}.`, { fontFamily: FONT, fontSize: "20px", color: "#ffffff", wordWrap: { width: wrap } }));
      const rung = perkLadder(b.species).find((r) => r.tier === (b.rarity === "common" ? "common" : b.rarity === "rare" ? "rare" : "super"));
      if (rung) {
        d.add(this.add.image(tx + 18, DETAIL.top + 426, perkIcon(b.species)).setDisplaySize(36, 36));
        d.add(this.add.text(tx + 46, DETAIL.top + 410, `Its ${speciesPerkName(b.species)}:\n${rung.text.replace("\n", ", ")}`, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#7df9ff", wordWrap: { width: wrap - 46 } }));
      }
      return;
    }

    if (fromUser) sound(this).play(CHIRPS[b.species], b.voice);
    const pic = this.add.image(cx, DETAIL.top + 176, babyKey(b.id)).setOrigin(0.5, 1).setScale(babyScale(b.id, 150));
    d.add(pic);
    if (fromUser) this.tweens.add({ targets: pic, y: pic.y - 18, duration: 160, yoyo: true, ease: "Quad.out" });
    d.add(this.add.text(cx, DETAIL.top + 200, b.name, { fontFamily: FONT, fontSize: "36px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6 }).setOrigin(0.5));
    this.badge(d, cx, DETAIL.top + 244, b);

    d.add(this.add.image(tx + 16, DETAIL.top + 284, perkIcon(b.species)).setDisplaySize(32, 32));
    d.add(this.add.text(tx + 40, DETAIL.top + 284, speciesPerkName(b.species), { fontFamily: FONT, fontSize: "23px", fontStyle: "bold", color: "#7df9ff" }).setOrigin(0, 0.5));
    const ability = b.species === "golden" || b.species === "friend" ? perkSummary(b.species) : perkAbility(b);
    d.add(this.add.text(tx, DETAIL.top + 302, ability.charAt(0).toUpperCase() + ability.slice(1) + (ability.endsWith(".") ? "" : "."), { fontFamily: FONT, fontSize: "19px", color: "#ffffff", wordWrap: { width: wrap } }));
    d.add(this.add.text(tx, DETAIL.top + 392, b.personality, { fontFamily: FONT, fontSize: "18px", fontStyle: "italic", color: "#d6ccff", wordWrap: { width: wrap } }));

    this.addBuddyButton(d, cx, DETAIL.bottom - 52, b);
  }

  /** "RARE · Plesiosaur · Lagoon", the rarity in its own colour. */
  private badge(d: Phaser.GameObjects.Container, cx: number, y: number, b: Baby): void {
    const style = RARITY_STYLE[b.rarity];
    const pill = this.add.text(0, y, style.label.toUpperCase(), { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: style.badgeText, backgroundColor: style.badgeBg, padding: { x: 10, y: 4 } }).setOrigin(0, 0.5);
    const where = b.species === "golden" ? "The Golden Egg" : b.area === "special" ? "Secret code" : AREA_LABEL[b.area as BabyArea];
    const rest = this.add.text(0, y, `${SPECIES_LABEL[b.species]} · ${where}`, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#d6ccff" }).setOrigin(0, 0.5);
    const total = pill.width + 10 + rest.width;
    pill.setX(cx - total / 2);
    rest.setX(cx - total / 2 + pill.width + 10);
    d.add([pill, rest]);
  }

  private addBuddyButton(d: Phaser.GameObjects.Container, x: number, y: number, b: Baby): void {
    const isBuddy = this.save.buddy === b.id;
    const can = canBeBuddy(this.save, b.id);
    const label = isBuddy ? `${b.name} is your buddy ★` : can ? "Make buddy" : "Not hatched yet";
    const rect = this.add.rectangle(x, y, 400, 76, isBuddy ? 0x6fbf4a : can ? 0xffd36a : 0x4b3e74).setStrokeStyle(4, 0xffffff);
    const text = this.add.text(x, y, label, { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: can && !isBuddy ? "#271f40" : "#ffffff" }).setOrigin(0.5);
    d.add([rect, text]);
    if (!can || isBuddy) return;
    const make = () => {
      this.makeBuddy = null;
      this.save = updatePreviewSave(gameStorage(), (s) => setBuddy(s, b.id));
      sound(this).play("hatchFanfare");
      this.drawBuddyStrip();
      this.drawPage();
    };
    rect.setInteractive({ useHandCursor: true }).on("pointerup", make);
    this.tweens.add({ targets: [rect, text], scale: { from: 1, to: 1.04 }, duration: 600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.makeBuddy = make;
  }

  // ── Nana Tess's guide ─────────────────────────────────────────────

  private openGuide(page = 0): void {
    this.guideLayer?.destroy();
    this.guidePage = Math.max(0, Math.min(page, this.guidePages.length - 1));
    const g = this.add.container(0, 0).setDepth(50);
    this.guideLayer = g;
    // In talk mode the guide sits straight on the dim backdrop; over the book it gets its own, which closes just the guide.
    if (this.bookLayer) g.add(this.lightDismiss(this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.6).setOrigin(0), () => this.closeGuide()));
    this.drawGuidePage();
    sound(this).play("menuSelect");
  }

  private drawGuidePage(): void {
    const g = this.guideLayer;
    if (!g) return;
    g.list.slice(this.bookLayer ? 1 : 0).forEach((o) => o.destroy());
    const p = this.guidePages[this.guidePage];
    const W = 1000;
    const H = 560;
    const top = (VIEW_HEIGHT - H) / 2;
    const left = CX - W / 2;
    g.add(this.add.rectangle(CX, VIEW_HEIGHT / 2, W, H, 0xfff6e0).setStrokeStyle(8, WOOD).setInteractive());
    const tess = this.add.image(left + 110, top + 330, NEST_KEEPER_ART.talk).setOrigin(0.5, 1).setScale(1.3);
    g.add(tess);
    g.add(this.add.text(left + 110, top + 350, NEST_KEEPER_NAME, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: INK }).setOrigin(0.5, 0));
    this.tweens.add({ targets: tess, y: tess.y - 6, duration: 300, yoyo: true, ease: "Sine.inOut" });

    const tx = left + 230;
    const wrap = W - 270;
    g.add(this.add.text(tx, top + 40, p.title, { fontFamily: FONT, fontSize: "32px", fontStyle: "bold", color: INK }));
    const body = this.add.text(tx, top + 90, p.text, { fontFamily: FONT, fontSize: "22px", color: "#4a3018", wordWrap: { width: wrap }, lineSpacing: 4 });
    g.add(body);
    const y0 = top + 100 + body.height;
    if (p.kind === "intro") this.guideIntro(g, tx, y0 + 20);
    if (p.kind === "species" && p.species) this.guideSpecies(g, tx, y0, wrap, p);
    if (p.kind === "rarity") this.guideRarity(g, tx, y0 + 10);
    if (p.kind === "eggs") this.guideEggs(g, tx, y0 + 10);

    // ✕, page dots, Back / Next.
    const close = this.add.rectangle(left + W - 50, top + 50, 84, 84, 0xe2cfa0).setStrokeStyle(4, WOOD).setInteractive({ useHandCursor: true });
    close.on("pointerup", () => this.closeGuide());
    g.add([close, this.add.text(left + W - 50, top + 50, "✕", { fontFamily: FONT, fontSize: "34px", fontStyle: "bold", color: INK }).setOrigin(0.5)]);
    const by = top + H - 52;
    const n = this.guidePages.length;
    for (let i = 0; i < n; i++) g.add(this.add.circle(CX - ((n - 1) * 26) / 2 + i * 26, by, 8, i === this.guidePage ? WOOD : 0xd9c49a));
    if (this.guidePage > 0) this.guideButton(g, left + 140, by, 200, "◀ Back", false, () => this.turnGuide(-1));
    const last = this.guidePage === n - 1;
    const opensBook = last && !this.bookLayer && hatchedBabies(this.save).length > 0;
    const nextLabel = !last ? "Next ▶" : opensBook ? `Open the ${BOOK_TITLE}` : "Got it!";
    this.guideButton(g, left + W - (opensBook ? 190 : 160), by, opensBook ? 320 : 240, nextLabel, true, () => this.turnGuide(1));
  }

  private guideButton(g: Phaser.GameObjects.Container, x: number, y: number, w: number, label: string, main: boolean, go: () => void): void {
    const r = this.add.rectangle(x, y, w, 68, main ? 0xffd36a : 0xe2cfa0).setStrokeStyle(4, WOOD).setInteractive({ useHandCursor: true });
    r.on("pointerup", go);
    g.add([r, this.add.text(x, y, label, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: INK }).setOrigin(0.5)]);
  }

  /** Your buddy (with a star) and a few more of your babies, or a hopeful row of eggs before any have hatched. */
  private guideIntro(g: Phaser.GameObjects.Container, x: number, y: number): void {
    const buddy = currentBuddy(this.save);
    const others = hatchedBabies(this.save).filter((b) => b.id !== buddy?.id);
    const shown = (buddy ? [buddy, ...others] : others).slice(0, 5);
    if (!shown.length) {
      for (let i = 0; i < 3; i++) g.add(this.add.image(x + 60 + i * 130, y + 120, "egg").setOrigin(0.5, 1).setScale(1.6));
      return;
    }
    shown.forEach((b, i) => {
      const cx = x + 64 + i * 140;
      g.add(this.add.image(cx, y + 130, babyKey(b.id)).setOrigin(0.5, 1).setScale(babyScale(b.id, 120)));
      g.add(this.add.text(cx, y + 138, b.name, { fontFamily: FONT, fontSize: "19px", fontStyle: "bold", color: INK }).setOrigin(0.5, 0));
      if (i === 0 && buddy) g.add(this.add.text(cx - 46, y + 18, "★", { fontFamily: FONT, fontSize: "32px", color: "#ff8a00", stroke: INK, strokeThickness: 4 }).setOrigin(0.5));
    });
  }

  private guideSpecies(g: Phaser.GameObjects.Container, x: number, y: number, w: number, p: GuidePage): void {
    (p.species ?? []).forEach((s, i) => {
      const row = y + i * 48; // seven kinds end just above the buttons
      g.add(this.add.image(x + 20, row + 42, `silhouette-${s.species}`).setOrigin(0.5, 1).setScale(42 / BABY_LOAD_SIZE).setAlpha(s.known ? 1 : 0.35));
      if (s.icon) g.add(this.add.image(x + 64, row + 12, s.icon).setDisplaySize(26, 26));
      g.add(this.add.text(x + (s.icon ? 82 : 52), row, `${s.label}: ${s.perk}`, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: s.known ? INK : "#a08a68" }));
      g.add(this.add.text(x + 52, row + 23, s.summary, { fontFamily: FONT, fontSize: "18px", color: s.known ? "#6b4520" : "#a08a68", wordWrap: { width: w - 60 } }));
    });
  }

  /** A sample frame per tier, with a baby from an open world, so the colours mean something. */
  private guideRarity(g: Phaser.GameObjects.Container, x: number, y: number): void {
    const species: BabySpecies = AREA_SPECIES[this.openAreas[0]];
    RARITY_ORDER.filter((r) => r !== "legendary").forEach((r, i) => {
      const style = RARITY_STYLE[r];
      const cx = x + 90 + i * 220;
      const frame = this.add.rectangle(cx, y + 80, 150, 140, 0xfff6e0).setStrokeStyle(style.frameWidth, style.frame);
      g.add(frame);
      g.add(this.add.image(cx, y + 130, `silhouette-${species}`).setOrigin(0.5, 1).setScale(90 / BABY_LOAD_SIZE));
      g.add(this.add.text(cx, y + 172, style.label, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: r === "common" ? INK : hexColor(r === "super" ? 0xb07d00 : style.frame) }).setOrigin(0.5, 0));
      if (style.shiny) {
        const spark = this.add.text(cx + 58, y + 22, "✦", { fontFamily: FONT, fontSize: "28px", color: "#fff3a0", stroke: "#b07d00", strokeThickness: 3 }).setOrigin(0.5);
        g.add(spark);
        this.tweens.add({ targets: spark, scale: { from: 0.6, to: 1.25 }, angle: 45, duration: 700, yoyo: true, repeat: -1 });
      }
    });
  }

  private guideEggs(g: Phaser.GameObjects.Container, x: number, y: number): void {
    // The same trophy medals as the level map and end screen, so the kids recognise them.
    const rows: [Accolade, string][] = [
      ["goal", "Reach the goal (or beat the boss)"],
      ["clutch", "Find all 3 eggs in one run"],
      ["enemies", "Beat every baddie in one run"],
    ];
    rows.forEach(([accolade, text], i) => {
      g.add(trophyMedal(this, x + 26, y + 26 + i * 64, accolade, true, 26));
      g.add(this.add.text(x + 66, y + 26 + i * 64, text, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: INK }).setOrigin(0, 0.5));
    });
  }

  private turnGuide(d: number): void {
    const next = this.guidePage + d;
    if (next < 0) return;
    if (next >= this.guidePages.length) {
      this.closeGuide(true);
      return;
    }
    this.guidePage = next;
    sound(this).play("menuMove");
    this.drawGuidePage();
  }

  /**
   * Closes only the guide. Talking to Nana Tess, with no book behind it: the
   * last page's "Open the Buddy Book" opens it (`finished`); ✕, Esc or a tap outside closes everything.
   */
  private closeGuide(finished = false): void {
    this.guideLayer?.destroy();
    this.guideLayer = null;
    if (this.bookLayer) return;
    if (finished && hatchedBabies(this.save).length > 0) this.drawBook();
    else this.close();
  }

  /** Back to the World Hub. A new buddy restarts it where Arni stands (so the buddy is there to follow); otherwise it just carries on. */
  private close(): void {
    if (this.closing) return;
    this.closing = true;
    sound(this).play("menuSelect");
    this.sys.settings.data = {};
    if (this.save.buddy !== this.buddyAtOpen) {
      const at = (this.scene.get("level") as LevelScene).arniTile;
      this.scene.stop("hud");
      this.scene.stop("level");
      this.scene.start("level", { hub: { at } } satisfies LevelStartData);
      return;
    }
    const level = this.scene.get("level") as LevelScene;
    this.scene.stop();
    level.resumeFromPause();
  }
}
