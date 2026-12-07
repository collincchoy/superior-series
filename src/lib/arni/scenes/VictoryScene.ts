import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import type { Score } from "../pickups.js";
import { COIN_TROPHY, victoryText, type FoeCount, type Trophies } from "../victory.js";
import { isPreview } from "../preview.js";
import type { Goal } from "../goal.js";
import type { BossId } from "../bossDef.js";
import { LIVE_LEVEL_COUNT, LEVEL_IDS, LEVELS, nextLevelIndex } from "../level/levels/index.js";
import type { DevLevel, LevelScene, LevelStartData } from "./LevelScene.js";
import type { SelectStartData } from "./LevelSelectScene.js";
import { sound } from "./sound.js";

export interface VictoryData {
  score: Score;
  timeMs: number;
  trophies: Trophies;
  foes: FoeCount;
  /** -1 for a dev sandbox level. */
  levelIndex: number;
  devLevel: DevLevel;
  goal: Goal;
  /** Out through the level's secret exit (`@`) … */
  secret?: boolean;
  /** … which leads on to this level (Goat Keep's first). */
  secretTo?: string;
  /** Who was beaten, on a boss level (Rex when not given). */
  boss?: BossId;
}

const FONT = "system-ui, sans-serif";

/** "You beat Rex!" / "Nest reached!" — results, three trophies, Next Level / Play Again / Level Map. */
export class VictoryScene extends Phaser.Scene {
  private devLevel: DevLevel = "test";

  constructor() {
    super("victory");
  }

  create(data: VictoryData): void {
    this.devLevel = data.devLevel;
    const cx = VIEW_WIDTH / 2;
    const cy = VIEW_HEIGHT / 2;
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.65).setOrigin(0).setInteractive();
    const panel = this.add.container(cx, cy);
    panel.add(this.add.rectangle(0, 0, 640, 520, 0x3a2f66, 0.97).setStrokeStyle(6, 0xffd36a));
    // Beating Rex on his throne (v1's last level) is the big finale.
    const finale = data.levelIndex === LIVE_LEVEL_COUNT - 1;
    const { title, blurb, goalTrophy, goalIcon } = victoryText({ goal: data.goal, finale, secret: data.secret, boss: data.boss });
    panel.add(
      this.add
        .text(0, -210, title, { fontFamily: FONT, fontSize: data.secret ? "40px" : finale ? "44px" : "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 9 })
        .setOrigin(0.5),
    );
    panel.add(this.add.image(-150, -110, "arni-idle").setScale(1.2));
    panel.add(this.add.image(150, -100, data.goal === "nest" ? "goal-nest" : data.boss && data.boss !== "rex" ? goalIcon : "rex-defeated").setScale(data.goal === "nest" ? 1 : data.boss && data.boss !== "rex" ? 0.55 : 0.75));
    panel.add(
      this.add
        .text(0, -100, blurb, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffffff", align: "center" })
        .setOrigin(0.5),
    );

    // Trophies
    const t = data.trophies;
    const items: { key: string; label: string; got: boolean }[] = [
      { key: "goal", label: goalTrophy, got: t.goal },
      { key: "egg", label: `All Eggs (${data.score.eggs}/${data.score.eggsTotal})`, got: t.eggs },
      // Arni 2 swaps the (rarely reachable) coin trophy for beating every baddie.
      isPreview()
        ? { key: "foes", label: `All Baddies (${data.foes.total - data.foes.left}/${data.foes.total})`, got: t.foes }
        : { key: "coin", label: `${COIN_TROPHY}+ Coins (${data.score.coins})`, got: t.coins },
    ];
    items.forEach((it, i) => {
      const x = (i - 1) * 190;
      const ring = this.add.circle(x, 40, 48, it.got ? 0xffd36a : 0x271f40, it.got ? 1 : 0.6).setStrokeStyle(5, 0xffffff, it.got ? 1 : 0.4);
      const iconScale = it.key === "goal" ? (data.goal === "nest" ? 0.42 : 0.45) : it.key === "foes" ? 0.9 : 1.3;
      const iconKey = it.key === "goal" ? goalIcon : it.key === "egg" ? "egg" : it.key === "foes" ? "banana-bunchling" : "coin";
      const icon = this.add.image(x, 40, iconKey).setOrigin(0.5).setScale(iconScale);
      if (!it.got) icon.setAlpha(0.35);
      const label = this.add
        .text(x, 104, it.label, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: it.got ? "#ffffff" : "#a99fcc", align: "center", wordWrap: { width: 170 } })
        .setOrigin(0.5, 0);
      panel.add([ring, icon, label]);
      if (it.got) {
        ring.setScale(0);
        icon.setScale(0);
        this.tweens.add({ targets: [ring], scale: 1, delay: 300 + i * 250, duration: 400, ease: "Back.out" });
        this.tweens.add({ targets: [icon], scale: iconScale, delay: 300 + i * 250, duration: 400, ease: "Back.out" });
      }
    });

    const secs = Math.round(data.timeMs / 1000);
    panel.add(
      this.add
        .text(0, 170, `Time: ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`, { fontFamily: FONT, fontSize: "22px", color: "#d6ccff" })
        .setOrigin(0.5),
    );

    // Buttons: Next Level (main), Play Again, Level Map.
    // A secret exit leads on to its own level (Goat Keep); otherwise the next in play order.
    const secretNext = data.secretTo ? LEVEL_IDS.indexOf(data.secretTo) : -1;
    const next = secretNext >= 0 ? secretNext : nextLevelIndex(data.levelIndex, isPreview());
    const hasNext = next !== null;
    const buttons: { label: string; go: () => void; main?: boolean }[] = [
      ...(next !== null ? [{ label: secretNext >= 0 ? "Follow it ▶" : "Next Level ▶", go: () => this.goTo(next), main: true }] : []),
      { label: "Play Again", go: () => this.goTo(data.levelIndex), main: !hasNext },
      { label: "Level Map", go: () => this.toMap(data.levelIndex) },
    ];
    const w = 190;
    buttons.forEach((b, i) => {
      const x = (i - (buttons.length - 1) / 2) * (w + 14);
      const rect = this.add
        .rectangle(x, 222, w, 60, b.main ? 0xffd36a : 0x4b3e74)
        .setStrokeStyle(4, 0xffffff)
        .setInteractive({ useHandCursor: true });
      const label = this.add
        .text(x, 222, b.label, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: b.main ? "#271f40" : "#ffffff" })
        .setOrigin(0.5);
      panel.add([rect, label]);
      rect.on("pointerover", () => rect.setScale(1.05));
      rect.on("pointerout", () => rect.setScale(1));
      rect.on("pointerdown", () => {
        sound(this).play("menuSelect");
        b.go();
      });
    });
    const main = buttons.find((b) => b.main) ?? buttons[0];
    const kb = this.input.keyboard;
    kb?.once("keydown-ENTER", main.go);
    kb?.once("keydown-SPACE", main.go);

    panel.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 450, ease: "Back.out" });
  }

  private goTo(levelIndex: number): void {
    const level = this.scene.get("level") as LevelScene;
    this.scene.stop();
    this.scene.stop("hud");
    level.scene.restart({ levelIndex, devLevel: this.devLevel } satisfies LevelStartData);
  }

  /** The level map (in Nest Valley: this level's world list). */
  private toMap(levelIndex: number): void {
    this.scene.stop();
    this.scene.stop("hud");
    this.scene.stop("level");
    this.scene.start("select", { world: levelIndex >= 0 ? LEVELS[levelIndex].world : undefined } satisfies SelectStartData);
  }
}
