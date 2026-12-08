import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { LEVELS, WORLDS, levelsInPlay, worldLabel, type WorldId } from "../level/levels/index.js";
import { canMoveIn, levelListFor, moveIn } from "../hub.js";
import { freshPress } from "../input.js";
import { needsReskin } from "../goatArt.js";
import { loadLevelMap, loadPreviewSave, updatePreviewSave, type MapEntry } from "../saveStore.js";
import { isPreview } from "../preview.js";
import { levelBadges } from "../levelMap.js";
import { levelSlots, slotSummary, type LevelSlot } from "../levelSlots.js";
import { babyKey, BABY_LOAD_SIZE } from "../babyAssets.js";
import type { Rarity } from "../babies.js";
import { PEAKS_ART } from "../peaksArt.js";
import { KEEP_ART } from "../keepArt.js";
import { emptySave, resetSave } from "../save.js";
import { gameStorage } from "../storage.js";
import { goatSkinLoaded, reloadSkins } from "./BootScene.js";
import type { LevelStartData } from "./LevelScene.js";
import { sound, soundBank } from "./sound.js";

const FONT = "system-ui, sans-serif";
const NODE_R = 46;
/** Vertical position of each row of level stops (volcano, factory). */
const ROW_Y = [290, 556];

/** Egg slot frames: plain wood, silver (rare), gold (super-rare), as in the Nest Book. */
const SLOT_FRAME: Record<Rarity, number> = { common: 0x8a5a2a, rare: 0xc8d0e8, super: 0xffd36a, legendary: 0xff8ab8 };
const SLOT_W = 40;
const SLOT_GAP = 6;

/** A trophy badge's background: warm when earned, dark when not. */
const got = (yes: boolean): number => (yes ? 0x4a3a7a : 0x2a2148);

/** Passed to scene.start("select", …). */
export interface SelectStartData {
  notice?: string;
  /**
   * One world's levels, opened through its Nest Valley door (preview only).
   * Ignored until the player has moved into Nest Valley.
   */
  world?: WorldId;
}

interface Node {
  /** Place on this screen (selection order). */
  slot: number;
  /** Index into LEVELS. */
  index: number;
  x: number;
  y: number;
  circle: Phaser.GameObjects.Arc;
}

/**
 * The level map: Volcanic Jungle (1–5) then Rex's Banana Factory (6–10).
 * After moving into Nest Valley (Arni 2 preview) it only shows one world's
 * levels, opened from that world's hub door.
 */
export class LevelSelectScene extends Phaser.Scene {
  private map: MapEntry[] = [];
  /** Indexes into LEVELS shown here, in order. */
  private shown: number[] = [];
  /** The world whose door this list was opened from (Nest Valley), or null for the whole map. */
  private world: WorldId | null = null;
  private nodes: Node[] = [];
  /** Arni 2 preview: the selected level's trophies spelled out along the bottom. */
  private summary: Phaser.GameObjects.Text | null = null;
  private selected = 0;
  /** The preview save as this visit began (the egg slots read it). */
  private previewSave = emptySave("");
  private marker!: Phaser.GameObjects.Image;

  constructor() {
    super("select");
  }

  create(data: SelectStartData = {}): void {
    const preview = isPreview();
    const movedIn = preview && loadPreviewSave(gameStorage()).movedIn;
    if (movedIn && (!data.world || levelListFor(data.world).length === 0)) {
      // The old map is gone once you've moved in: Nest Valley is home.
      this.scene.start("level", { hub: {} } satisfies LevelStartData);
      return;
    }
    this.world = movedIn && data.world ? data.world : null;
    const keepFound = preview && loadPreviewSave(gameStorage()).goatKeepFound;
    this.shown = this.world ? levelListFor(this.world) : levelsInPlay(preview, keepFound).map((_, i) => i);
    this.map = loadLevelMap(gameStorage(), preview);
    if (preview) this.previewSave = loadPreviewSave(gameStorage());
    this.nodes = [];
    // Phaser reuses this scene object: the last visit's text was destroyed with it.
    this.summary = null;
    // Start on the furthest unlocked level.
    this.selected = 0;
    this.shown.forEach((i, slot) => {
      if (this.open(i)) this.selected = slot;
    });

    this.add.image(0, 0, "bg-sky").setOrigin(0).setDisplaySize(VIEW_WIDTH, VIEW_HEIGHT);
    const theme = this.world ? LEVELS[this.shown[0]].theme : null;
    if (theme === "volcano") this.add.image(0, VIEW_HEIGHT, "bg-jungle").setOrigin(0, 1);
    else if (theme === "factory") this.add.image(0, VIEW_HEIGHT, "bg-factory").setOrigin(0, 1);
    else if (theme === "peaks") this.add.image(0, VIEW_HEIGHT, PEAKS_ART.bgMountains).setOrigin(0, 1);
    else if (theme === "keep") this.add.image(0, VIEW_HEIGHT, KEEP_ART.bgWalls).setOrigin(0, 1);
    else this.add.image(0, 400, "bg-factory-wall").setOrigin(0, 0).setDisplaySize(VIEW_WIDTH, VIEW_HEIGHT - 400).setAlpha(0.95);
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.25).setOrigin(0);

    this.add
      .text(VIEW_WIDTH / 2, 58, "Arni vs. Rex", { fontFamily: FONT, fontSize: "64px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 10 })
      .setOrigin(0.5);
    this.add.image(VIEW_WIDTH / 2 - 270, 64, "arni-idle").setScale(0.9);
    this.add.image(VIEW_WIDTH / 2 + 280, 76, "rex").setScale(0.45).setFlipX(false);

    const regionStyle = { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 6 };
    if (this.world) {
      const w = WORLDS.filter((x) => x.id === this.world)[0];
      this.add.text(60, this.pos(0).y - 140, `World ${worldLabel(this.world)}: ${w ? w.name : ""}`, regionStyle).setOrigin(0, 0.5);
    } else {
      const rowY = [ROW_Y[0] - 140, ROW_Y[1] - 140];
      const regions = ["Volcanic Jungle", "Rex's Banana Factory"];
      regions.forEach((label, r) => this.add.text(60, rowY[r], label, regionStyle).setOrigin(0, 0.5));
    }

    // Path dots between stops
    const g = this.add.graphics();
    this.shown.forEach((i, slot) => {
      if (slot === this.shown.length - 1) return;
      const a = this.pos(slot);
      const b = this.pos(slot + 1);
      const steps = 8;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        g.fillStyle(0xffffff, this.open(this.shown[slot + 1]) ? 0.9 : 0.35);
        g.fillCircle(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 4);
      }
    });

    this.shown.forEach((i, slot) => this.makeNode(slot, i));

    sound(this).playMusic("volcano");
    this.addSoundToggles();
    if (preview) this.addPreviewBadge();
    if (this.world) this.addBackButton();
    else if (preview && canMoveIn(loadPreviewSave(gameStorage()))) this.addMoveInButton();
    if (data.notice) this.showNotice(data.notice);
    this.marker = this.add.image(0, 0, "arni-idle").setScale(0.6).setDepth(10);
    this.tweens.add({ targets: this.marker, y: "-=10", duration: 450, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.select(this.selected, false);

    this.add
      .text(VIEW_WIDTH / 2, VIEW_HEIGHT - 22, this.world ? "← → choose · Enter / Space to play · Esc: back to Nest Valley" : "← → choose · Enter / Space to play · or tap a level", { fontFamily: FONT, fontSize: "20px", color: "#ffffff", stroke: "#271f40", strokeThickness: 4 })
      .setOrigin(0.5);

    const kb = this.input.keyboard;
    if (kb) {
      const step = (d: number) => this.step(d);
      kb.on("keydown-LEFT", () => step(-1));
      kb.on("keydown-A", () => step(-1));
      kb.on("keydown-RIGHT", () => step(1));
      kb.on("keydown-D", () => step(1));
      // ↑ ↓ switch rows on the full map; a world's list is a single row.
      if (!this.world) {
        kb.on("keydown-UP", () => step(-5));
        kb.on("keydown-DOWN", () => step(5));
      }
      // Fresh presses only: a key held from the screen before mustn't start a level or leave.
      kb.on("keydown-ENTER", freshPress(() => this.play(this.selected)));
      kb.on("keydown-SPACE", freshPress(() => this.play(this.selected)));
      if (this.world) kb.on("keydown-ESC", freshPress(() => this.backToHub()));
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    }
  }

  /** Where the stop in this slot goes (one world: a single row, lower down). */
  private pos(slot: number): { x: number; y: number } {
    const row = Math.floor(slot / 5);
    const col = slot % 5;
    const y = this.world ? 420 : ROW_Y[row];
    return { x: 180 + col * 230, y: y + (col % 2) * 30 };
  }

  private makeNode(slot: number, i: number): void {
    const { x, y } = this.pos(slot);
    const def = LEVELS[i];
    const name = def.name;
    const open = this.open(i);
    const colour = def.theme === "factory" ? 0x3f7fa6 : def.theme === "peaks" ? 0x5fa8c9 : def.theme === "keep" ? 0x8a6a4a : 0xd06a3c;
    const circle = this.add
      .circle(x, y, NODE_R, open ? colour : 0x3a2f66)
      .setStrokeStyle(6, open ? 0xffd36a : 0x6b5b9a);
    if (open) {
      circle.setInteractive({ useHandCursor: true });
      circle.on("pointerover", () => this.select(slot));
      circle.on("pointerdown", () => this.play(slot));
      this.add.text(x, y, String(def.number), { fontFamily: FONT, fontSize: "40px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 6 }).setOrigin(0.5);
    } else {
      // padlock
      const lock = this.add.graphics();
      lock.lineStyle(6, 0xa99fcc).strokeRoundedRect(x - 12, y - 24, 24, 26, 10);
      lock.fillStyle(0xa99fcc).fillRoundedRect(x - 18, y - 6, 36, 28, 6);
    }
    this.add
      .text(x, y + NODE_R + 18, name, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: open ? "#ffffff" : "#a99fcc", stroke: "#271f40", strokeThickness: 4 })
      .setOrigin(0.5);

    // Arni 2 preview: each egg, then a badge per trophy (the end-of-level screen's icons).
    const entry = this.map[i];
    const slots = isPreview() ? levelSlots(this.previewSave, def.id) : null;
    const shown = isPreview() && entry && !slots ? levelBadges(def, entry) : null;
    if (slots) this.drawSlots(slots, x, y - NODE_R - 30);
    if (shown) {
      // One line above the stop: goal badge · eggs · baddies badge.
      const rowY = y - NODE_R - 22;
      const eggsW = shown.eggs.length * 24;
      shown.eggs.forEach((found, k) => {
        this.add
          .image(x - eggsW / 2 + 12 + k * 24, rowY + 12, "egg")
          .setOrigin(0.5, 1)
          .setScale(0.46)
          .setAlpha(found ? 1 : 0.35)
          .setTint(found ? 0xffffff : 0x6b5b9a);
      });
      shown.badges.forEach((b, k) => {
        const bx = x + (k === 0 ? -1 : 1) * (eggsW / 2 + 24);
        this.add.circle(bx, rowY, 17, got(b.got), 1).setStrokeStyle(3, b.got ? 0xffd36a : 0x6b5b9a);
        const icon = this.add.image(bx, rowY, b.icon).setAlpha(b.got ? 1 : 0.35);
        icon.setScale(26 / Math.max(icon.width, icon.height));
      });
    }

    // Trophies earned: Rex, eggs, then coins (live game)
    const best = this.map[i]?.trophies;
    if (best && !shown && !slots) {
      const marks: [boolean, string][] = [
        [best.goal, "#ffd36a"],
        [best.eggs, "#fff6e0"],
        isPreview() ? [best.foes, "#ff7a9c"] : [best.coins, "#3ee0c4"],
      ];
      marks.forEach(([got, color], k) => {
        const dot = this.add.circle(x - 22 + k * 22, y - NODE_R - 4, 8, Phaser.Display.Color.HexStringToColor(color).color, got ? 1 : 0.2);
        dot.setStrokeStyle(2, 0x271f40);
      });
    }
    this.nodes.push({ slot, index: i, x, y, circle });
  }

  /** Arni 2 preview: a level's 3 egg slots (goal, clutch, enemies) in a row centred on `cx`. */
  private drawSlots(slots: LevelSlot[], cx: number, cy: number): void {
    slots.forEach((slot, k) => {
      const x = cx + (k - 1) * (SLOT_W + SLOT_GAP);
      const rarity: Rarity = slot.silhouette ? slot.silhouette.rarity : "common";
      const earned = slot.state !== "empty";
      this.add.rectangle(x, cy, SLOT_W, SLOT_W + 6, earned ? 0xfff6e0 : 0x3a2f66, earned ? 1 : 0.85).setStrokeStyle(4, SLOT_FRAME[rarity]);
      if (slot.state === "baby" && slot.baby) {
        this.add.image(x, cy + 17, babyKey(slot.baby.id)).setOrigin(0.5, 1).setScale(34 / BABY_LOAD_SIZE);
      } else if (slot.state === "egg") {
        this.add.image(x, cy + 14, "egg").setOrigin(0.5, 1).setScale(0.42);
      } else if (slot.silhouette) {
        this.add.image(x, cy + 17, `silhouette-${slot.silhouette.species}`).setOrigin(0.5, 1).setScale(34 / BABY_LOAD_SIZE).setAlpha(0.6);
      }
    });
  }

  /**
   * Arni 2 preview, all 10 levels beaten: move into Nest Valley. The
   * "Rex escaped!" intro plays, then the hub becomes the start screen.
   */
  private addMoveInButton(): void {
    const x = VIEW_WIDTH / 2;
    const y = 150;
    const bg = this.add.rectangle(x, y, 400, 64, 0xffd36a).setStrokeStyle(5, 0xffffff).setInteractive({ useHandCursor: true }).setDepth(15);
    const label = this.add.text(x, y, "Move into Nest Valley ▶", { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#271f40" }).setOrigin(0.5).setDepth(15);
    this.tweens.add({ targets: [bg, label], scale: 1.06, duration: 600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    let going = false;
    const go = () => {
      if (going) return;
      going = true;
      sound(this).play("menuSelect");
      updatePreviewSave(gameStorage(), moveIn);
      this.scene.start("intro");
    };
    bg.on("pointerdown", go);
    this.input.keyboard?.on("keydown-N", freshPress(go));
  }

  /** One world's list: back out to Nest Valley, in front of this world's door. */
  private addBackButton(): void {
    const x = 160;
    const y = VIEW_HEIGHT - 80;
    const bg = this.add.rectangle(x, y, 260, 56, 0x3a2f66, 0.95).setStrokeStyle(4, 0xffd36a).setInteractive({ useHandCursor: true });
    this.add.text(x, y, "◀ Nest Valley", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);
    bg.on("pointerdown", () => this.backToHub());
  }

  private backToHub(): void {
    sound(this).play("menuSelect");
    this.scene.start("level", { hub: { door: this.world ?? undefined } } satisfies LevelStartData);
  }

  /**
   * Tells grown-ups the unreleased Arni 2 preview is on (?preview=off turns it
   * off), with a button to wipe the preview save. It takes two taps (no
   * browser confirm dialog: that would freeze the game).
   */
  private addPreviewBadge(): void {
    const x = VIEW_WIDTH - 90;
    this.add.rectangle(x, 34, 140, 44, 0xff4f7b, 0.95).setStrokeStyle(3, 0xffffff);
    this.add.text(x, 34, "PREVIEW", { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);

    const idle = "Reset preview save";
    const bx = VIEW_WIDTH - 130;
    const bg = this.add.rectangle(bx, 86, 220, 40, 0x3a2f66, 0.9).setStrokeStyle(3, 0xff4f7b).setInteractive({ useHandCursor: true });
    const label = this.add.text(bx, 86, idle, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);
    let armed = false;
    let disarm: Phaser.Time.TimerEvent | null = null;
    bg.on("pointerdown", () => {
      if (!armed) {
        armed = true;
        sound(this).play("menuMove");
        bg.setFillStyle(0xff4f7b, 0.95);
        label.setText("Tap again to reset");
        disarm = this.time.delayedCall(3000, () => {
          armed = false;
          bg.setFillStyle(0x3a2f66, 0.9);
          label.setText(idle);
        });
        return;
      }
      disarm?.remove();
      resetSave(gameStorage());
      sound(this).play("menuSelect");
      // A reset save is out of goat mode: reload the dino skin if goat mode was showing.
      if (needsReskin(goatSkinLoaded(this), loadPreviewSave(gameStorage()), isPreview())) reloadSkins(this, "Preview save reset");
      else this.scene.restart({ notice: "Preview save reset" } satisfies SelectStartData);
    });
  }

  private showNotice(text: string): void {
    const t = this.add
      .text(VIEW_WIDTH / 2, 130, text, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({ targets: t, alpha: 0, delay: 1500, duration: 600, onComplete: () => t.destroy() });
  }

  /** Small Music / Sounds switches in the top-left corner. */
  private addSoundToggles(): void {
    const bank = soundBank(this);
    if (!bank) return;
    const make = (which: "music" | "sfx", x: number) => {
      const text = () => `${which === "music" ? "♪ Music" : "Sounds"}: ${bank.settings[which] ? "On" : "Off"}`;
      const bg = this.add.rectangle(x, 34, 150, 44, 0x3a2f66, 0.9).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true });
      const label = this.add.text(x, 34, text(), { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);
      bg.on("pointerdown", () => {
        bank.toggle(which);
        sound(this).play("menuSelect");
        label.setText(text());
      });
    };
    make("music", 95);
    make("sfx", 255);
  }

  private step(delta: number): void {
    const target = Phaser.Math.Clamp(this.selected + delta, 0, this.shown.length - 1);
    if (this.open(this.shown[target])) this.select(target);
  }

  private select(slot: number, animate = true): void {
    if (animate && slot !== this.selected) sound(this).play("menuMove");
    this.selected = slot;
    const n = this.nodes[slot];
    this.showSummary(n.index);
    for (const other of this.nodes) other.circle.setScale(other.slot === slot ? 1.15 : 1);
    if (animate) {
      this.tweens.killTweensOf(this.marker);
      this.tweens.add({ targets: this.marker, x: n.x, y: n.y - NODE_R - 52, duration: 180, ease: "Quad.out" });
      this.tweens.add({ targets: this.marker, y: `-=10`, delay: 180, duration: 450, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    } else {
      this.marker.setPosition(n.x, n.y - NODE_R - 52);
    }
  }

  /** Level at this index exists and is unlocked. */
  private open(i: number): boolean {
    return !!this.map[i]?.unlocked;
  }

  private play(slot: number): void {
    const i = this.shown[slot];
    if (!this.open(i)) return;
    sound(this).play("menuSelect");
    this.scene.start("level", { levelIndex: i } satisfies LevelStartData);
  }

  /** Arni 2 preview: the selected level's name and trophies along the bottom of the map. */
  private showSummary(i: number): void {
    if (!isPreview()) return;
    const entry = this.map[i];
    // Levels with egg slots word it from the slots; the throne keeps its old badges.
    const slotted = slotSummary(this.previewSave, LEVELS[i].id);
    const shown = !slotted && entry ? levelBadges(LEVELS[i], entry) : null;
    const line = slotted ?? (shown ? shown.summary : null);
    const text = line ? `${LEVELS[i].name}:  ${line}` : entry?.unlocked ? `${LEVELS[i].name}: not beaten yet` : "";
    if (!this.summary) {
      this.summary = this.add
        .text(VIEW_WIDTH / 2, 118, "", { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 5 })
        .setOrigin(0.5);
    }
    this.summary.setText(text);
  }
}
