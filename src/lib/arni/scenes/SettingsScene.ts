import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { needsReskin } from "../goatArt.js";
import { isPreview } from "../preview.js";
import { hasSave, resetSave } from "../save.js";
import { loadPreviewSave } from "../saveStore.js";
import { CONFIRM_OPTIONS, settingsRows, type ConfirmId, type SettingsId } from "../startMenu.js";
import { gameStorage } from "../storage.js";
import { otherTouchStyle, storeTouchStyle } from "../touchSettings.js";
import { goatSkinLoaded, reloadSkins } from "./BootScene.js";
import { isTouchMode, touchStyle, TOUCH_STYLE_KEY } from "./HudScene.js";
import { sound, soundBank } from "./sound.js";
import { menuBackdrop, menuButtons } from "./systems/MenuButtons.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
const PANEL_W = 760;
const W = 440;
const H = 64;
const ROW_TOP = 180;
const ROW_STEP = 84;
/** Reset sits apart at the bottom; nothing in the confirm step is under it, so a double tap can't erase. */
const RESET_Y = 630;
const CONFIRM_Y: Record<ConfirmId, number> = { keep: 370, erase: 480 };

/** Passed to scene.start("settings", …). */
export interface SettingsData {
  /** Show the reset's "are you sure?" step. */
  confirm?: boolean;
}

/** The start menu's Settings (Arni 2 preview only): the same switches as the pause menu, plus Reset Progress. */
export class SettingsScene extends Phaser.Scene {
  constructor() {
    super("settings");
  }

  create(data: SettingsData = {}): void {
    menuBackdrop(this, VIEW_WIDTH, VIEW_HEIGHT);
    this.add.rectangle(CX, VIEW_HEIGHT / 2, PANEL_W, 680, 0x3a2f66, 0.95).setStrokeStyle(6, 0xffd36a);
    if (data.confirm) this.showConfirm();
    else this.showSettings();
  }

  private title(text: string, y: number): void {
    this.add.text(CX, y, text, { fontFamily: FONT, fontSize: "52px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 8 }).setOrigin(0.5);
  }

  private showSettings(): void {
    this.title("Settings", 60);
    // Top left, like the shop and the hub's boards. The padding makes it easier to tap.
    const back = () => {
      sound(this).play("menuSelect");
      this.scene.start("startMenu");
    };
    this.add
      .text(CX - PANEL_W / 2 + 16, 60, "◀ Back", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffffff", padding: { x: 14, y: 14 } })
      .setOrigin(0, 0.5)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", back);
    const rows = settingsRows({ touch: isTouchMode(this.registry), hasSave: hasSave(gameStorage()) });
    const list = menuButtons(
      this,
      rows.map((o, i) => ({ ...o, label: this.label(o.id, o.label), x: CX, y: o.id === "reset" ? RESET_Y : ROW_TOP + i * ROW_STEP, w: W, h: H })),
      (id) => {
        if (id === "music" || id === "sfx") soundBank(this)?.toggle(id);
        if (id === "controls") {
          const next = otherTouchStyle(touchStyle(this.registry));
          this.registry.set(TOUCH_STYLE_KEY, next);
          storeTouchStyle(gameStorage(), next);
        }
        sound(this).play("menuSelect");
        if (id === "reset") this.scene.restart({ confirm: true } satisfies SettingsData);
        else list.setLabel(id, this.label(id, ""));
      },
      back,
    );
  }

  private label(id: SettingsId, plain: string): string {
    if (id === "controls") return `Controls: ${touchStyle(this.registry) === "pad" ? "Pad" : "Buttons"}`;
    if (id !== "music" && id !== "sfx") return plain;
    const on = soundBank(this)?.settings[id] !== false;
    return `${id === "music" ? "♪ Music" : "Sounds"}: ${on ? "On" : "Off"}`;
  }

  private showConfirm(): void {
    this.title("Reset Progress?", 130);
    this.add
      .text(CX, 240, "This erases all your levels, eggs and coins.\nIt can't be undone.", { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#ffffff", align: "center" })
      .setOrigin(0.5);
    const back = () => this.scene.restart({} satisfies SettingsData);
    menuButtons(
      this,
      CONFIRM_OPTIONS.map((o) => ({ ...o, x: CX, y: CONFIRM_Y[o.id], w: W, h: H })),
      (id) => {
        sound(this).play("menuSelect");
        if (id === "keep") back();
        else this.erase();
      },
      back,
    );
  }

  private erase(): void {
    resetSave(gameStorage());
    // A reset save is out of goat mode: reload the dino skin if goat mode was showing.
    if (needsReskin(goatSkinLoaded(this), loadPreviewSave(gameStorage()), isPreview())) reloadSkins(this, { to: "menu" });
    else this.scene.start("startMenu");
  }
}
