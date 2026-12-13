import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import type { Score } from "../pickups.js";
import { COIN_TROPHY, ENDCARD, endButtonW, endButtons, endCardLayout, timeRowLayout, victoryText, type EndButtonId, type FoeCount, type Trophies } from "../victory.js";
import { isPreview } from "../preview.js";
import { exitsToGoatStatue } from "../goatStatue.js";
import { awardsEggs, type Accolade } from "../accolades.js";
import { endSlots, nextEgg, slotNote, type EndSlot } from "../endHatch.js";
import { freshPress } from "../input.js";
import { loadPreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { HatchStartData } from "./HatchScene.js";
import type { Goal } from "../goal.js";
import type { BossId } from "../bossDef.js";
import { LIVE_LEVEL_COUNT, LEVEL_IDS, LEVELS, nextLevelIndex } from "../level/levels/index.js";
import type { DevLevel, LevelScene, LevelStartData } from "./LevelScene.js";
import type { SelectStartData } from "./LevelSelectScene.js";
import { sound } from "./sound.js";
import { endCaption, levelTrophies } from "../trophyRow.js";
import { stopwatchMedal, trophyMedal } from "./systems/TrophyMedal.js";
import { endTimeLine, formatTime, stopwatch } from "../levelTimes.js";
import { autoRecordTarget, recordTarget, recordingNow, targetsInPlay } from "../targetRecorder.js";
import { TARGET_TIMES } from "../targetTimes.js";
import { isLevelId, type LevelId } from "../levelId.js";

export interface VictoryData {
  score: Score;
  timeMs: number;
  /** Preview: the level's best time from before this run (null on a first finish). */
  prevBestMs?: number | null;
  trophies: Trophies;
  foes: FoeCount;
  /** Preview: the accolades earned for the first time this run. */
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
  /** Preview: beating this level plays the ending (Sky Rex's); its button replaces the usual ones. */
  ending?: boolean;
}

const FONT = "system-ui, sans-serif";

/** "You beat Rex!" / "Nest reached!" — results, three trophies, Map / Retry (preview, a trophy still missing) / Next. */
export class VictoryScene extends Phaser.Scene {
  private devLevel: DevLevel = "test";

  constructor() {
    super("victory");
  }

  create(data: VictoryData): void {
    this.devLevel = data.devLevel;
    this.hatchOpen = false;
    this.leaving = false;
    this.hatchNext = () => false;
    const cx = VIEW_WIDTH / 2;
    const cy = VIEW_HEIGHT / 2;
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.65).setOrigin(0).setInteractive();
    const panel = this.add.container(cx, cy);
    const L = ENDCARD;
    const card = this.add.rectangle(0, 0, L.width, 400, 0x3a2f66, 0.97).setStrokeStyle(6, 0xffd36a);
    panel.add(card);
    // Beating Rex on his throne (v1's last level) is the big finale.
    const finale = data.levelIndex === LIVE_LEVEL_COUNT - 1;
    const movedIn = isPreview() && loadPreviewSave(gameStorage()).movedIn;
    const { title, blurb, goalTrophy, goalIcon, art } = victoryText({ goal: data.goal, finale, secret: data.secret, boss: data.boss, movedIn });
    const heading = this.add
      .text(0, 0, title, { fontFamily: FONT, fontSize: data.secret ? "40px" : finale ? "44px" : "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 9 })
      .setOrigin(0.5);
    // Arni and the level's picture, each fitted in its box, with the blurb wrapped (and shrunk if it must) between them.
    const arni = this.fitArt(this.add.image(0, 0, "arni-idle"), 1.2);
    const pic = this.fitArt(this.add.image(0, 0, art.texture), art.scale);
    const words = this.add
      .text(0, 0, blurb, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffffff", align: "center", wordWrap: { width: L.blurbW } })
      .setOrigin(0.5);
    for (let size = 24; words.height > L.blurbMaxH && size > 16; size -= 2) words.setFontSize(size);
    // Trophy notes ("Tap to hatch!") only take room when an earned egg waits to hatch.
    const levelId = data.levelIndex >= 0 ? LEVELS[data.levelIndex].id : undefined;
    const eggSlots = isPreview() && levelId !== undefined && awardsEggs(levelId);
    const run = { eggs: data.score.eggs, eggsTotal: data.score.eggsTotal, foesLeft: data.foes.left };
    const notes = eggSlots && endSlots(loadPreviewSave(gameStorage()), levelId, run).some((sl) => !!slotNote(sl));
    // The card is as tall as its middle row needs, and the pictures sit just beside the blurb.
    const lay = endCardLayout({ notes,  blurbW: words.width, blurbH: words.height, leftHalfW: arni.displayWidth / 2, rightHalfW: pic.displayWidth / 2, artH: Math.max(arni.displayHeight, pic.displayHeight) });
    this.trophyY = lay.trophyY;
    card.setSize(L.width, lay.height);
    card.setPosition(0, 0);
    heading.setY(lay.titleY);
    arni.setPosition(lay.leftX, lay.rowY);
    pic.setPosition(lay.rightX, lay.rowY);
    words.setY(lay.rowY);
    panel.add([heading, arni, pic, words]);

    // Trophies. Preview, on a level that awards eggs: 3 trophy medals; tap an egg to hatch it right here.
    if (eggSlots) this.drawEggSlots(panel, data, levelId);
    else this.drawTrophies(panel, data, goalTrophy, goalIcon);

    this.drawTimeRow(panel, data, levelId, lay.timeY);
    // Recording target times (dev), under the card: a faster run (or a level's first) is kept as its target by itself
    // (after the time row, so the badge above is judged against the target this run had to beat); a slower one can be kept on purpose.
    if (recordingNow() && levelId !== undefined && isLevelId(levelId)) {
      const auto = autoRecordTarget(gameStorage(), levelId, data.timeMs, TARGET_TIMES);
      const y = lay.height / 2 + 30;
      if (auto.saved) this.drawRecordNote(panel, `⏱ New target for ${levelId}: ${formatTime(data.timeMs)}${auto.previousMs !== null ? ` (was ${formatTime(auto.previousMs)})` : ""} ✓`, y);
      else this.drawRecordButton(panel, levelId, data.timeMs, auto.previousMs, y);
    }

    // Buttons: Map on the left, the main action on the right.
    // A secret exit leads on to its own level (Goat Keep); otherwise the next in play order.
    const secretNext = data.secretTo ? LEVEL_IDS.indexOf(data.secretTo) : -1;
    const next = secretNext >= 0 ? secretNext : nextLevelIndex(data.levelIndex, isPreview(), movedIn);
    // Out of Goat Keep after the Goat King: straight to the hub's statue, which has something to say.
    const toStatue = isPreview() && exitsToGoatStatue(levelId);
    const go: Record<EndButtonId, () => void> = {
      map: () => this.toMap(data.levelIndex),
      retry: () => this.goTo(data.levelIndex),
      next: () => {
        if (next !== null) this.goTo(next);
      },
      keepExit: () => this.toGoatStatue(),
      ending: () => this.toEnding(),
    };
    // Preview: Retry while the level still has a trophy missing in the save (this run included).
    const trophyRow = isPreview() && levelId !== undefined && data.levelIndex >= 0 ? levelTrophies(loadPreviewSave(gameStorage()), levelId) : null;
    const missing = !!trophyRow && trophyRow.some((t) => !t.earned);
    const buttons = endButtons({ next: next !== null, secret: secretNext >= 0, toStatue, ending: !!data.ending, missing }).map((b) => ({ ...b, go: go[b.id] }));
    const w = endButtonW(buttons.length);
    buttons.forEach((b, i) => {
      const x = (i - (buttons.length - 1) / 2) * (w + L.buttonGap);
      const rect = this.add
        .rectangle(x, lay.buttonY, w, L.buttonH, b.main ? 0xffd36a : 0x4b3e74)
        .setStrokeStyle(4, 0xffffff)
        .setInteractive({ useHandCursor: true });
      const label = this.add
        .text(x, lay.buttonY, b.label, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: b.main ? "#271f40" : "#ffffff" })
        .setOrigin(0.5);
      panel.add([rect, label]);
      rect.on("pointerover", () => rect.setScale(1.05));
      rect.on("pointerout", () => rect.setScale(1));
      rect.on("pointerdown", () => {
        if (this.hatchOpen || this.leaving) return;
        this.leaving = true;
        sound(this).play("menuSelect");
        b.go();
      });
    });
    const main = buttons.find((b) => b.main) ?? buttons[0];
    // Enter and Space hatch the next waiting egg first, then take the main button. Ignored while a hatch plays over the card.
    const confirm = freshPress(() => {
      if (this.hatchOpen || this.leaving || this.hatchNext()) return;
      this.leaving = true;
      main.go();
    });
    const kb = this.input.keyboard;
    kb?.on("keydown-ENTER", confirm);
    kb?.on("keydown-SPACE", confirm);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb?.off("keydown-ENTER", confirm);
      kb?.off("keydown-SPACE", confirm);
    });

    panel.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 450, ease: "Back.out" });
  }

  /**
   * "Time: 0:57", and in the preview "· Best: 0:49" (the best from before this
   * run), a "New best!" when it was beaten, and the stopwatch badge with its
   * target when the level has one (lit once the best time is under it).
   */
  private drawTimeRow(panel: Phaser.GameObjects.Container, data: VictoryData, levelId: string | undefined, y: number): void {
    const preview = isPreview() && levelId !== undefined;
    const line = preview ? endTimeLine(data.timeMs, data.prevBestMs ?? null) : { text: `Time: ${formatTime(data.timeMs)}`, newBest: false };
    const time = this.add.text(0, y, line.text, { fontFamily: FONT, fontSize: "22px", color: "#d6ccff" }).setOrigin(0.5);
    const tag = line.newBest ? this.add.text(0, y, "New best!", { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#ffd36a" }).setOrigin(0.5) : null;
    const sw = preview ? stopwatch(loadPreviewSave(gameStorage()), levelId, targetsInPlay()) : null;
    const R = ENDCARD.stopwatchR;
    const target = sw ? this.add.text(0, y, `Under ${formatTime(sw.targetMs)}`, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: sw.earned ? "#ffffff" : "#a99fcc" }).setOrigin(0, 0.5) : null;
    const badgeW = target ? 2 * R + 6 + target.width : 0;
    const row = timeRowLayout({ timeW: time.width, tagW: tag ? tag.width : 0, badgeW });
    time.setX(row.timeX);
    panel.add(time);
    if (tag && row.tagX !== null) {
      tag.setX(row.tagX);
      panel.add(tag);
      tag.setScale(0);
      this.tweens.add({ targets: tag, scale: 1, delay: 500, duration: 420, ease: "Back.out" });
    }
    if (sw && target && row.badgeX !== null) {
      const left = row.badgeX - badgeW / 2;
      const medal = stopwatchMedal(this, left + R, y, sw.earned, R);
      target.setX(left + 2 * R + 6);
      panel.add([medal, target]);
      // Won on this very run: it pops in.
      const prevBest = data.prevBestMs ?? null;
      const wonNow = sw.earned && data.timeMs <= sw.targetMs && (prevBest === null || prevBest > sw.targetMs);
      if (wonNow) {
        medal.setScale(0);
        this.tweens.add({ targets: medal, scale: 1, delay: 900, duration: 450, ease: "Back.out" });
      }
    }
  }

  /** Dev (recording target times): this run was kept as the level's target. */
  private drawRecordNote(panel: Phaser.GameObjects.Container, text: string, y: number): void {
    panel.add(this.add.text(0, y, text, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#271f40", backgroundColor: "#b6f5a8", padding: { x: 14, y: 8 } }).setOrigin(0.5));
  }

  /** Dev (recording target times): a run no faster than the target can still be kept, on purpose (to loosen it), with a tap. */
  private drawRecordButton(panel: Phaser.GameObjects.Container, levelId: LevelId, timeMs: number, currentMs: number | null, y: number): void {
    const now = currentMs !== null ? ` (now ${formatTime(currentMs)})` : "";
    const btn = this.add
      .text(0, y, `⏱ Save ${formatTime(timeMs)} as ${levelId}'s target${now}`, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#271f40", backgroundColor: "#7df9ff", padding: { x: 14, y: 8 } })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    let saved = false;
    btn.on("pointerdown", () => {
      if (saved || this.hatchOpen || this.leaving) return;
      saved = true;
      const all = recordTarget(gameStorage(), levelId, timeMs);
      sound(this).play("menuSelect");
      btn.setText(`Target saved ✓ (${Object.keys(all).length} recorded: see the dev panel)`).setBackgroundColor("#b6f5a8");
    });
    panel.add(btn);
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
      const ring = this.add.circle(x, this.trophyY, 48, it.got ? 0xffd36a : 0x271f40, it.got ? 1 : 0.6).setStrokeStyle(5, 0xffffff, it.got ? 1 : 0.4);
      const iconScale = it.key === "goal" ? (data.goal === "nest" ? 0.42 : 0.45) : it.key === "foes" ? 0.9 : 1.3;
      const iconKey = it.key === "goal" ? goalIcon : it.key === "egg" ? "egg" : it.key === "foes" ? "banana-bunchling" : "coin";
      const icon = this.add.image(x, this.trophyY, iconKey).setOrigin(0.5).setScale(iconScale);
      if (!it.got) icon.setAlpha(0.35);
      const label = this.add
        .text(x, this.trophyY + 64, it.label, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: it.got ? "#ffffff" : "#a99fcc", align: "center", wordWrap: { width: 170 } })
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

  /** Preview: goal, clutch and enemies as trophy medals. An egg waits on its medal, wobbling, until it's tapped; it hatches on a HatchScene overlay. */
  private drawEggSlots(panel: Phaser.GameObjects.Container, data: VictoryData, levelId: string): void {
    const count = { eggs: data.score.eggs, eggsTotal: data.score.eggsTotal, foesLeft: data.foes.left, foesTotal: data.foes.total };
    const layer = this.add.container(0, 0);
    panel.add(layer);
    const hatch = (slot: EndSlot) => {
      if (this.hatchOpen || this.leaving) return;
      this.hatchOpen = true;
      sound(this).play("menuSelect");
      this.events.once("hatch-done", () => {
        this.hatchOpen = false;
        draw(slot.accolade);
      });
      this.scene.launch("hatch", { eggs: [slot.key] } satisfies HatchStartData);
    };
    // `popped`: the accolade whose baby just hatched, which pops in.
    const draw = (popped?: Accolade) => {
      layer.removeAll(true);
      const slots = endSlots(loadPreviewSave(gameStorage()), levelId, count);
      slots.forEach((slot, i) => this.drawSlot(layer, slot, (i - 1) * 190, endCaption(slot.accolade, count, slot.state !== "missing"), popped === slot.accolade && slot.state === "baby", hatch));
      this.hatchNext = () => {
        const egg = nextEgg(slots);
        if (egg) hatch(egg);
        return !!egg;
      };
    };
    draw();
  }

  /** A hatch is playing over the card: the card's buttons and keys wait. */
  private hatchOpen = false;
  /** A button was taken: no more presses. */
  private leaving = false;
  /** Hatch the first waiting egg on the card; false when none is left. */
  private hatchNext: () => boolean = () => false;

  private drawSlot(layer: Phaser.GameObjects.Container, slot: EndSlot, x: number, label: string, pop: boolean, hatch: (slot: EndSlot) => void): void {
    const got = slot.state !== "missing";
    // The level map's trophy medal, bigger.
    const art = trophyMedal(this, x, this.trophyY, slot.accolade, got, 44);
    const text = this.add
      .text(x, this.trophyY + 56, label, { fontFamily: FONT, fontSize: "19px", fontStyle: "bold", color: got ? "#ffffff" : "#a99fcc", align: "center", wordWrap: { width: 175 } })
      .setOrigin(0.5, 0);
    layer.add([art, text]);
    // Only an egg still to hatch gets a note; no baby names or hints, to keep the card calm.
    const note = slotNote(slot);
    if (note) layer.add(this.add.text(x, this.trophyY + 80, note, { fontFamily: FONT, fontSize: "17px", fontStyle: "bold", color: "#ffd36a" }).setOrigin(0.5, 0));
    if (slot.state === "egg") {
      // The medal is the button: it wobbles to say so, and a tap hatches its egg.
      art.setSize(100, 100).setInteractive({ useHandCursor: true });
      art.on("pointerover", () => art.setScale(1.08));
      art.on("pointerout", () => art.setScale(1));
      art.on("pointerdown", () => hatch(slot));
      this.tweens.add({ targets: art, angle: { from: -6, to: 6 }, duration: 260, yoyo: true, repeat: -1, repeatDelay: 900, ease: "Sine.inOut" });
    }
    if (pop) {
      art.setScale(0);
      this.tweens.add({ targets: art, scale: 1, duration: 450, ease: "Back.out" });
    }
  }

  /** The trophy medals' centre on the card (from endCardLayout). */
  private trophyY = 0;

  /** Scale a picture as asked, but never past its box (ENDCARD.artHalfW each side), so long blurbs keep clear of it. */
  private fitArt(img: Phaser.GameObjects.Image, scale: number): Phaser.GameObjects.Image {
    const box = 2 * ENDCARD.artHalfW;
    return img.setScale(Math.min(scale, box / img.width, box / img.height));
  }

  private goTo(levelIndex: number): void {
    const level = this.scene.get("level") as LevelScene;
    this.scene.stop();
    this.scene.stop("hud");
    level.scene.restart({ levelIndex, devLevel: this.devLevel } satisfies LevelStartData);
  }

  /** Out of the Keep: the hub, in front of the goat statue (LevelScene has it taunt Arni). */
  private toGoatStatue(): void {
    const level = this.scene.get("level") as LevelScene;
    this.scene.stop();
    this.scene.stop("hud");
    level.scene.restart({ hub: { atGoatStatue: true } } satisfies LevelStartData);
  }

  /** Sky Rex is beaten: on to the ending (it ends back in the hub). */
  private toEnding(): void {
    this.scene.stop();
    this.scene.stop("hud");
    this.scene.stop("level");
    this.scene.start("ending");
  }

  /** The level map (in the World Hub: this level's world list). */
  private toMap(levelIndex: number): void {
    this.scene.stop();
    this.scene.stop("hud");
    this.scene.stop("level");
    this.scene.start("select", { world: levelIndex >= 0 ? LEVELS[levelIndex].world : undefined } satisfies SelectStartData);
  }
}
