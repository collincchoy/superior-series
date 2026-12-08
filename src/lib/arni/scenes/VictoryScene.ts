import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import type { Score } from "../pickups.js";
import { COIN_TROPHY, victoryText, type FoeCount, type Trophies } from "../victory.js";
import { isPreview } from "../preview.js";
import { ACCOLADES, awardsEggs, type Accolade } from "../accolades.js";
import { BABY_LOAD_SIZE, babyKey } from "../babyAssets.js";
import { eggsToHatch, endSlots, type EndSlot } from "../endHatch.js";
import { loadPreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import { waitingEggs } from "../nest.js";
import type { HatchStartData } from "./HatchScene.js";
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
  /** Preview: the accolades earned for the first time this run; they hatch here. */
  newAccolades?: Accolade[];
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
    this.holdKeys = false;
    this.armKeys = () => {
      const kb = this.input.keyboard;
      kb?.once("keydown-ENTER", this.mainGo);
      kb?.once("keydown-SPACE", this.mainGo);
    };
    const cx = VIEW_WIDTH / 2;
    const cy = VIEW_HEIGHT / 2;
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.65).setOrigin(0).setInteractive();
    const panel = this.add.container(cx, cy);
    panel.add(this.add.rectangle(0, 0, 640, 520, 0x3a2f66, 0.97).setStrokeStyle(6, 0xffd36a));
    // Beating Rex on his throne (v1's last level) is the big finale.
    const finale = data.levelIndex === LIVE_LEVEL_COUNT - 1;
    const { title, blurb, goalTrophy, goalIcon, art } = victoryText({ goal: data.goal, finale, secret: data.secret, boss: data.boss });
    panel.add(
      this.add
        .text(0, -210, title, { fontFamily: FONT, fontSize: data.secret ? "40px" : finale ? "44px" : "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 9 })
        .setOrigin(0.5),
    );
    panel.add(this.add.image(-150, -110, "arni-idle").setScale(1.2));
    panel.add(this.add.image(150, -100, art.texture).setScale(art.scale));
    panel.add(
      this.add
        .text(0, -100, blurb, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffffff", align: "center" })
        .setOrigin(0.5),
    );

    // Trophies. Preview, on a level that awards eggs: 3 accolade egg slots, newly earned ones hatch right here.
    const levelId = data.levelIndex >= 0 ? LEVELS[data.levelIndex].id : undefined;
    const eggSlots = isPreview() && levelId !== undefined && awardsEggs(levelId);
    if (eggSlots) this.drawEggSlots(panel, data, levelId, goalTrophy);
    else this.drawTrophies(panel, data, goalTrophy, goalIcon);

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
    this.mainGo = main.go;
    // With eggs hatching on the end screen, Enter and Space wait for it to finish (drawEggSlots arms them then).
    if (!this.holdKeys) this.armKeys();

    panel.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 450, ease: "Back.out" });
  }

  /** The live trophies row (and the preview's, on levels that award no eggs). */
  private drawTrophies(panel: Phaser.GameObjects.Container, data: VictoryData, goalTrophy: string, goalIcon: string): void {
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
  }

  private slotLayer: Phaser.GameObjects.Container | null = null;

  /** Preview: goal, clutch and enemies as egg slots. New eggs hatch on a HatchScene overlay, one by one. */
  private drawEggSlots(panel: Phaser.GameObjects.Container, data: VictoryData, levelId: string, goalTrophy: string): void {
    const newly = data.newAccolades ?? [];
    const eggs = eggsToHatch(loadPreviewSave(gameStorage()), levelId, newly);
    const hatching = ACCOLADES.filter((a) => eggs.indexOf(`${levelId}#${a}`) >= 0);
    const run = { eggs: data.score.eggs, eggsTotal: data.score.eggsTotal, foesLeft: data.foes.left };
    const labels: Record<Accolade, string> = { goal: goalTrophy, clutch: `All Eggs (${data.score.eggs}/${data.score.eggsTotal})`, enemies: `All Baddies (${data.foes.total - data.foes.left}/${data.foes.total})` };
    const layer = this.add.container(0, 0);
    panel.add(layer);
    this.slotLayer = layer;
    const draw = (fresh: boolean) => {
      layer.removeAll(true);
      const slots = endSlots(loadPreviewSave(gameStorage()), levelId, hatching, run);
      slots.forEach((slot, i) => this.drawSlot(layer, slot, (i - 1) * 190, labels[slot.accolade], fresh && hatching.indexOf(slot.accolade) >= 0 && slot.state === "baby", i));
      const waiting = waitingEggs(loadPreviewSave(gameStorage())).length;
      if (waiting > 0 && hatching.length > 0 && slots.some((s) => s.state === "egg")) {
        layer.add(this.add.text(0, 144, "Eggs waiting at the nest!", { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#ffd36a" }).setOrigin(0.5, 0));
      }
    };
    draw(false);
    if (eggs.length === 0) return;
    this.holdKeys = true;
    this.events.once("hatch-done", () => {
      this.holdKeys = false;
      draw(true);
      this.armKeys();
    });
    this.time.delayedCall(1100, () => this.scene.launch("hatch", { eggs } satisfies HatchStartData));
  }

  private armKeys: () => void = () => undefined;
  private holdKeys = false;
  private mainGo: () => void = () => undefined;

  private drawSlot(layer: Phaser.GameObjects.Container, slot: EndSlot, x: number, label: string, pop: boolean, i: number): void {
    const got = slot.state !== "missing";
    const ring = this.add.circle(x, 40, 48, got ? 0xffd36a : 0x271f40, got ? 1 : 0.6).setStrokeStyle(5, 0xffffff, got ? 1 : 0.4);
    const art = slot.state === "baby" && slot.baby ? this.add.image(x, 40, babyKey(slot.baby.id)).setScale(84 / BABY_LOAD_SIZE) : this.add.image(x, 40, "egg").setScale(1.3).setAlpha(slot.state === "egg" ? 1 : 0.3);
    const text = this.add
      .text(x, 96, label, { fontFamily: FONT, fontSize: "19px", fontStyle: "bold", color: got ? "#ffffff" : "#a99fcc", align: "center", wordWrap: { width: 175 } })
      .setOrigin(0.5, 0);
    layer.add([ring, art, text]);
    if (slot.state === "baby" && slot.baby) {
      layer.add(this.add.text(x, 118, slot.baby.name, { fontFamily: FONT, fontSize: "17px", fontStyle: "bold", color: "#ffd36a" }).setOrigin(0.5, 0));
    } else if (slot.state === "egg") {
      layer.add(this.add.text(x, 118, "Egg waits at the nest", { fontFamily: FONT, fontSize: "16px", fontStyle: "bold", color: "#ffd36a", wordWrap: { width: 175 }, align: "center" }).setOrigin(0.5, 0));
    } else if (slot.hint) {
      layer.add(this.add.text(x, 118, slot.hint, { fontFamily: FONT, fontSize: "16px", color: "#c9bfee", wordWrap: { width: 175 }, align: "center" }).setOrigin(0.5, 0));
    }
    if (pop) {
      art.setScale(0);
      this.tweens.add({ targets: art, scale: 84 / BABY_LOAD_SIZE, duration: 450, delay: i * 200, ease: "Back.out" });
    }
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
