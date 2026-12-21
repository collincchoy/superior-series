import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { canContinue } from "../save.js";
import { START_BUTTON, startButtonY, startMenuOptions, type StartMenuId } from "../startMenu.js";
import { gameStorage } from "../storage.js";
import type { CodeData } from "./CodeScene.js";
import { goHome } from "./home.js";
import type { SettingsData } from "./SettingsScene.js";
import { sound } from "./sound.js";
import { menuBackdrop, menuButtons } from "./systems/MenuButtons.js";

/**
 * The first screen at launch (Arni 2 preview only): Continue or New Game,
 * a secret code, and Settings. The page's Install App button sits under Settings (installButton.ts).
 */
export class StartMenuScene extends Phaser.Scene {
  constructor() {
    super("startMenu");
  }

  create(): void {
    const cx = VIEW_WIDTH / 2;
    menuBackdrop(this, VIEW_WIDTH, VIEW_HEIGHT);
    this.add
      .text(cx, 190, "Arni vs. Rex", { fontFamily: "system-ui, sans-serif", fontSize: "104px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 14 })
      .setOrigin(0.5);
    const arni = this.add.image(cx - 400, 470, "arni-idle").setScale(2);
    this.add.image(cx + 410, 470, "rex");
    this.tweens.add({ targets: arni, y: "-=14", duration: 500, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    sound(this).playMusic("volcano");

    let going = false;
    const choose = (id: StartMenuId) => {
      if (going) return;
      going = true;
      sound(this).play("menuSelect");
      // Always pass data: without it Phaser reuses the last visit's, which may be the reset's confirm step.
      if (id === "settings") this.scene.start("settings", {} satisfies SettingsData);
      else if (id === "code") this.scene.start("code", {} satisfies CodeData);
      else goHome(this);
    };
    menuButtons(
      this,
      startMenuOptions(canContinue(gameStorage())).map((o, i) => ({ ...o, x: cx, y: startButtonY(i), w: START_BUTTON.w, h: START_BUTTON.h })),
      choose,
    );
  }
}
