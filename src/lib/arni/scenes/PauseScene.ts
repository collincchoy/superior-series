import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { currentBuddy, perkIcon, speciesPerkName } from "../buddy.js";
import { isPreview } from "../preview.js";
import { loadPreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import { hubReturn } from "../hub.js";
import { levelTitle } from "../mapNodes.js";
import { moveSelection, pauseOptions, type PauseOptionId } from "../menu.js";
import type { ConcertScene } from "./ConcertScene.js";
import type { LevelScene, LevelStartData } from "./LevelScene.js";
import type { SelectStartData } from "./LevelSelectScene.js";
import { sound, soundBank } from "./sound.js";
import { lightDismiss } from "./systems/lightDismiss.js";
import { isTouchMode, touchStyle, TOUCH_STYLE_KEY } from "./HudScene.js";
import { controlsLabel, canChooseTouchStyle, otherTouchStyle, storeTouchStyle } from "../touchSettings.js";

const BUTTON_W = 440;
const BUTTON_H = 60;
const GAP = 12;
const FONT = "system-ui, sans-serif";
const TOGGLES: PauseOptionId[] = ["music", "sfx"];

export interface PauseStartData {
  /** Opened over the concert, not a level. */
  concert?: boolean;
}

/** Big, kid-friendly pause menu. Keyboard (↑/↓ + Enter/Space, Esc to resume) or tap. */
export class PauseScene extends Phaser.Scene {
  private selected = 0;
  private concert = false;
  /** A choice has been made: the menu goes at the end of the frame, and a second finger mustn't choose again. */
  private closing = false;
  private buttons: { id: PauseOptionId; bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text }[] = [];

  constructor() {
    super("pause");
  }

  create(data: PauseStartData = {}): void {
    this.concert = !!data.concert;
    this.closing = false;
    this.selected = 0;
    this.buttons = [];
    const cx = VIEW_WIDTH / 2;
    // Preview: who's tagging along, so the buddy's power is never more than a pause away.
    const save = isPreview() ? loadPreviewSave(gameStorage()) : null;
    const buddy = save && !this.concert ? currentBuddy(save) : null;
    const level = this.scene.get("level") as LevelScene;
    // Preview: which level this is, under the title.
    const title = this.concert ? "Encore Concert" : save ? levelTitle(level.playing, save.movedIn) : null;
    const buddyLine = buddy ? 36 : 0;
    const line = buddyLine + (title ? 42 : 0);
    const hasBabies = !!save && Object.keys(save.hatched).length > 0;
    const main = pauseOptions(this.concert ? "concert" : level.inHub ? "hub" : "level", { buddies: hasBabies, movedIn: !!save?.movedIn, controls: !this.concert && canChooseTouchStyle(isPreview(), isTouchMode(this.registry)) }).filter((o) => !TOGGLES.includes(o.id));
    // With a level's name the panel is taller, so it hugs its buttons and sits mid-screen (even with Controls and a buddy).
    const below = main.length * (BUTTON_H + GAP) + (title ? 70 : 142);
    const top = title ? (VIEW_HEIGHT - below + 130 + line) / 2 : VIEW_HEIGHT / 2 - 120 + line / 2;

    const backdrop = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.6).setOrigin(0);
    this.add
      .text(cx, top - 72 - line, "Paused", { fontFamily: FONT, fontSize: "52px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 8 })
      .setOrigin(0.5)
      .setDepth(1);

    if (title) {
      this.add
        .text(cx, top - 58 - buddyLine, title, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffffff" })
        .setOrigin(0.5)
        .setDepth(1);
    }

    // The panel fits the buttons (World Hub's menu is shorter).
    const panelTop = top - 130 - line;
    const panelBottom = top + below;
    const panel = this.add
      .rectangle(cx, (panelTop + panelBottom) / 2, BUTTON_W + 80, panelBottom - panelTop, 0x3a2f66, 0.95)
      .setStrokeStyle(6, 0xffd36a);
    lightDismiss(this, backdrop, [panel], () => this.choose("resume"));
    if (buddy) {
      const t = this.add
        .text(cx + 16, top - 50, `Buddy: ${buddy.name} · ${speciesPerkName(buddy.species)}`, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#7df9ff" })
        .setOrigin(0.5)
        .setDepth(1);
      this.add.image(t.x - t.width / 2 - 18, top - 50, perkIcon(buddy.species)).setDisplaySize(28, 28).setDepth(1);
    }
    main.forEach((opt, i) => this.addButton(opt.id, cx, top + i * (BUTTON_H + GAP), BUTTON_W, opt.id === "controls" ? controlsLabel(touchStyle(this.registry)) : opt.label));
    // Music / Sounds switches side by side under the main buttons.
    const rowY = top + main.length * (BUTTON_H + GAP) + 10;
    const half = (BUTTON_W - GAP) / 2;
    TOGGLES.forEach((id, k) => this.addButton(id, cx - half / 2 - GAP / 2 + k * (half + GAP), rowY, half, this.toggleLabel(id)));
    this.select(0, false);

    const kb = this.input.keyboard;
    if (kb) {
      const move = (d: number) => this.select(moveSelection(this.selected, d, this.buttons.length));
      kb.on("keydown-UP", () => move(-1));
      kb.on("keydown-W", () => move(-1));
      kb.on("keydown-DOWN", () => move(1));
      kb.on("keydown-S", () => move(1));
      kb.on("keydown-LEFT", () => this.selected >= main.length && move(-1));
      kb.on("keydown-RIGHT", () => this.selected >= main.length && move(1));
      const confirm = () => this.choose(this.buttons[this.selected].id);
      kb.on("keydown-ENTER", confirm);
      kb.on("keydown-SPACE", confirm);
      kb.on("keydown-Z", confirm);
      kb.on("keydown-ESC", () => this.choose("resume"));
      kb.on("keydown-P", () => this.choose("resume"));
    }
  }

  private toggleLabel(id: PauseOptionId): string {
    const settings = soundBank(this)?.settings;
    const on = id === "music" ? settings?.music !== false : settings?.sfx !== false;
    return `${id === "music" ? "♪ Music" : "Sounds"}: ${on ? "On" : "Off"}`;
  }

  private addButton(id: PauseOptionId, x: number, y: number, w: number, text: string): void {
    const i = this.buttons.length;
    const bg = this.add.rectangle(x, y, w, BUTTON_H, 0x4b3e74).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
    const label = this.add
      .text(x, y, text, { fontFamily: FONT, fontSize: w < BUTTON_W ? "24px" : "30px", fontStyle: "bold", color: "#ffffff" })
      .setOrigin(0.5);
    bg.on("pointerover", () => this.select(i));
    bg.on("pointerdown", () => this.choose(id));
    this.buttons.push({ id, bg, label });
  }

  private select(i: number, blip = true): void {
    if (blip && i !== this.selected) sound(this).play("menuMove");
    this.selected = i;
    this.buttons.forEach((b, j) => {
      const on = j === i;
      b.bg.setFillStyle(on ? 0xffd36a : 0x4b3e74);
      b.label.setColor(on ? "#271f40" : "#ffffff");
      b.bg.setScale(on ? 1.04 : 1);
      b.label.setScale(on ? 1.04 : 1);
    });
  }

  private choose(id: PauseOptionId): void {
    if (id === "music" || id === "sfx") {
      soundBank(this)?.toggle(id);
      sound(this).play("menuSelect");
      const b = this.buttons.find((x) => x.id === id);
      b?.label.setText(this.toggleLabel(id));
      return;
    }
    if (id === "controls") {
      const next = otherTouchStyle(touchStyle(this.registry));
      this.registry.set(TOUCH_STYLE_KEY, next);
      storeTouchStyle(gameStorage(), next);
      sound(this).play("menuSelect");
      this.buttons.find((x) => x.id === "controls")?.label.setText(controlsLabel(touchStyle(this.registry)));
      return;
    }
    if (this.closing) return;
    this.closing = true;
    sound(this).play("menuSelect");
    if (this.concert) {
      this.scene.stop();
      const show = this.scene.get("concert") as ConcertScene;
      if (id === "restart") show.scene.restart({});
      else if (id === "hub") {
        this.scene.stop("concert");
        this.scene.start("level", { hub: { atBrent: true } } satisfies LevelStartData);
      } else show.resumeFromPause();
      return;
    }
    const level = this.scene.get("level") as LevelScene;
    this.scene.stop();
    if (id === "restart") {
      this.scene.stop("hud");
      level.scene.restart();
      return;
    }
    if (id === "levels") {
      this.scene.stop("hud");
      this.scene.stop("level");
      this.scene.start("select", { world: level.world } satisfies SelectStartData);
      return;
    }
    if (id === "hub") {
      this.scene.stop("hud");
      level.scene.restart({ hub: hubReturn(level.world) } satisfies LevelStartData);
      return;
    }
    if (id === "buddies") {
      level.openBookFromPause();
      return;
    }
    if (id === "wishBook") {
      level.openWishBookFromPause();
      return;
    }
    if (id === "checkpoint") level.restartFromCheckpoint();
    level.resumeFromPause();
  }
}
