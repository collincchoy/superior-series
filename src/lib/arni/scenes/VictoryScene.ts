import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import type { Score } from "../pickups.js";
import { COIN_TROPHY, ENDCARD, endButtonW, endButtons, endCardLayout, timeRowLayout, victoryText, type EndButtonId, type FoeCount, type Trophies } from "../victory.js";
import { isPreview } from "../preview.js";
import { exitsToGoatStatue } from "../goatStatue.js";
import { awardsEggs, type Accolade } from "../accolades.js";
import { endSlots, medalLook, slotNote, type EndSlot } from "../endHatch.js";
import { eggsToHatch } from "../hatchParty.js";
import { hubReturn } from "../hub.js";
import { freshPress } from "../input.js";
import { loadPreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { HatchStartData } from "./HatchScene.js";
import { PARTY_DONE, type HatchPartyData } from "./HatchPartyScene.js";
import type { Goal } from "../goal.js";
import type { BossId } from "../bossDef.js";
import { LIVE_LEVEL_COUNT, LEVEL_IDS, LEVELS, endsWorld, nextLevelIndex } from "../level/levels/index.js";
import type { DevLevel, LevelScene, LevelStartData } from "./LevelScene.js";
import type { SelectStartData } from "./LevelSelectScene.js";
import { sound } from "./sound.js";
import { endCaption, levelTrophies } from "../trophyRow.js";
import { stopwatchMedal, trophyMedal } from "./systems/TrophyMedal.js";
import { spinIntoConcert } from "./systems/PaintingSpin.js";
import { formatTime, medalRowXs, targetCaption, type EndTimes, type StopwatchIntro } from "../levelTimes.js";

export interface VictoryData {
  score: Score;
  timeMs: number;
  /** Preview: the time row (best, missed, stopwatch) and the one-time stopwatch intro (levelTimes.ts endTimes). */
  times?: EndTimes;
  trophies: Trophies;
  foes: FoeCount;
  /** Preview: the accolades earned for the first time this run. */
  newAccolades?: Accolade[];
  /** Preview: the level had been beaten before this run. */
  beaten?: boolean;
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
  /** Preview: won through a painting frame (Starry Night): its button spins into the concert. */
  concert?: boolean;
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
    this.waiting = () => [];
    this.redraw = null;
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
    // The end of a world (once moved in): home to the World Hub, not on into the next world. A secret exit still leads on.
    const toHub = movedIn && !data.secretTo && endsWorld(data.levelIndex);
    const { title, blurb, goalTrophy, goalIcon, art } = victoryText({ goal: data.goal, finale, secret: data.secret, boss: data.boss, movedIn, beaten: data.beaten, toHub });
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

    this.drawTimeRow(panel, data, lay.timeY);
    if (data.times?.intro) this.drawIntro(data.times.intro, cy - lay.height / 2);

    // Buttons: Map on the left, the main action on the right.
    // A secret exit leads on to its own level (Goat Keep); otherwise the next in play order.
    const secretNext = data.secretTo ? LEVEL_IDS.indexOf(data.secretTo) : -1;
    const next = secretNext >= 0 ? secretNext : toHub ? null : nextLevelIndex(data.levelIndex, isPreview(), movedIn);
    // Out of Goat Keep after the Goat King: straight to the hub's statue, which has something to say.
    const toStatue = isPreview() && exitsToGoatStatue(levelId);
    const go: Record<EndButtonId, () => void> = {
      map: () => this.toMap(data.levelIndex),
      retry: () => this.goTo(data.levelIndex),
      next: () => {
        if (next === null) return;
        // Preview: by way of the level map, where Arni walks to the next stop. A secret trail goes straight there.
        if (isPreview() && secretNext < 0) this.toMap(data.levelIndex, next);
        else this.goTo(next);
      },
      hub: () => this.toHub(data.levelIndex),
      keepExit: () => this.toGoatStatue(),
      ending: () => this.toEnding(),
      concert: () => spinIntoConcert(this),
    };
    // Preview: Retry while the level still has a trophy missing in the save (this run included).
    const trophyRow = isPreview() && levelId !== undefined && data.levelIndex >= 0 ? levelTrophies(loadPreviewSave(gameStorage()), levelId) : null;
    const missing = !!trophyRow && trophyRow.some((t) => !t.earned);
    const buttons = endButtons({ next: next !== null, secret: secretNext >= 0, toStatue, ending: !!data.ending, concert: !!data.concert, missing, toHub }).map((b) => ({ ...b, go: go[b.id] }));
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
        this.leave(b);
      });
    });
    const main = buttons.find((b) => b.main) ?? buttons[0];
    // Enter and Space take the main button. Ignored while a hatch plays over the card.
    const confirm = freshPress(() => {
      if (this.hatchOpen || this.leaving) return;
      this.leaving = true;
      this.leave(main);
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
   * "Time: 0:57", and in the preview (levelTimes.ts endTimes) "· Best: 0:49"
   * on a perfect run, with "New best!" when it was beaten. Collin's time is a
   * medal in the trophy row (drawEggSlots), and what a run missed shows on the
   * trophy captions.
   */
  private drawTimeRow(panel: Phaser.GameObjects.Container, data: VictoryData, y: number): void {
    const t = data.times ?? { text: `Time: ${formatTime(data.timeMs)}`, newBest: false };
    const time = this.add.text(0, y, t.text, { fontFamily: FONT, fontSize: "22px", color: "#d6ccff" }).setOrigin(0.5);
    const tag = t.newBest ? this.add.text(0, y, "New best!", { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#ffd36a" }).setOrigin(0.5) : null;
    const row = timeRowLayout({ timeW: time.width, tagW: tag ? tag.width : 0, badgeW: 0 });
    time.setX(row.timeX);
    panel.add(time);
    if (tag && row.tagX !== null) {
      tag.setX(row.tagX);
      panel.add(tag);
      tag.setScale(0);
      this.tweens.add({ targets: tag, scale: 1, delay: 500, duration: 420, ease: "Back.out" });
    }
  }

  /**
   * The one-time banner explaining Collin's time (levelTimes.ts endTimes), in
   * the space above the card, dropping in once the medals have popped. It
   * stays until the card closes.
   */
  private drawIntro(intro: StopwatchIntro, cardTop: number): void {
    const h = Math.min(80, cardTop - 16);
    const y = (cardTop - 6) / 2;
    const banner = this.add.container(VIEW_WIDTH / 2, y);
    const title = this.add.text(0, -h / 2 + 8, intro.title, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#271f40" }).setOrigin(0.5, 0);
    const line = this.add.text(0, h / 2 - 8, intro.line, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#4b3e74" }).setOrigin(0.5, 1);
    const w = Math.max(title.width, line.width) + 120;
    const bg = this.add.rectangle(0, 0, w, h, 0xffd36a).setStrokeStyle(5, 0xffffff);
    const watch = stopwatchMedal(this, -w / 2 + 40, 0, true, 26, false);
    banner.add([bg, watch, title, line]);
    title.setX(20);
    line.setX(20);
    banner.setY(-h).setAlpha(0);
    this.tweens.add({ targets: banner, y, alpha: 1, delay: 1300, duration: 500, ease: "Back.out" });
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
    // Collin's time, once unlocked, is a 4th medal: the row tightens to fit it.
    const sw = data.times?.stopwatch ?? null;
    const narrow = !!sw;
    const xs = sw ? medalRowXs(4, 150) : medalRowXs(3, 190);
    if (sw) this.drawStopwatchSlot(panel, sw, xs[3], !!data.times?.intro);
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
      slots.forEach((slot, i) => this.drawSlot(layer, slot, xs[i], endCaption(slot.accolade, count, slot.thisRun), popped === slot.accolade && slot.state === "baby", hatch, narrow));
      this.waiting = () => eggsToHatch(slots);
    };
    this.redraw = draw;
    draw();
  }

  /** A hatch is playing over the card: the card's buttons and keys wait. */
  private hatchOpen = false;
  /** A button was taken: no more presses. */
  private leaving = false;
  /** The eggs on the card still to hatch. */
  private waiting: () => string[] = () => [];
  /** Draw the medals again, from the save (null on a card without egg medals). */
  private redraw: (() => void) | null = null;

  /**
   * A button was pressed: any eggs still waiting hatch together first
   * (HatchPartyScene), then the button does its thing. Not on Retry, which
   * stays quick: they hatch on the way out for real.
   */
  private leave(b: { id: EndButtonId; go: () => void }): void {
    const eggs = b.id === "retry" ? [] : this.waiting();
    if (!eggs.length) {
      b.go();
      return;
    }
    this.events.off(PARTY_DONE); // one left from a card abandoned mid-hatch (the scene is reused)
    this.events.once(PARTY_DONE, () => {
      this.redraw?.();
      b.go();
    });
    this.scene.launch("hatchParty", { eggs } satisfies HatchPartyData);
  }

  /**
   * Collin's time as the 4th medal: lit (gold ring, full colour) when this run
   * beat it, the check once it's ever been beaten, "Collin 0:50" under it. It
   * pops in when it first shows or lights up, and pulses with the intro banner.
   */
  private drawStopwatchSlot(panel: Phaser.GameObjects.Container, sw: NonNullable<EndTimes["stopwatch"]>, x: number, intro: boolean): void {
    const art = stopwatchMedal(this, x, this.trophyY, sw.thisRun, 44, sw.earned);
    const text = this.add
      .text(x, this.trophyY + 56, targetCaption(sw.targetMs), { fontFamily: FONT, fontSize: "17px", fontStyle: "bold", color: sw.thisRun ? "#ffffff" : "#a99fcc", align: "center", wordWrap: { width: 140 } })
      .setOrigin(0.5, 0);
    panel.add([art, text]);
    if (sw.pop) {
      art.setScale(0);
      text.setAlpha(0);
      this.tweens.add({ targets: art, scale: 1, delay: 1000, duration: 450, ease: "Back.out" });
      this.tweens.add({ targets: text, alpha: 1, delay: 1000, duration: 300 });
    }
    if (intro) this.tweens.add({ targets: art, scale: 1.15, delay: 1800, duration: 260, yoyo: true, repeat: 2, ease: "Sine.inOut" });
  }

  private drawSlot(layer: Phaser.GameObjects.Container, slot: EndSlot, x: number, label: string, pop: boolean, hatch: (slot: EndSlot) => void, narrow: boolean): void {
    // Lit when this run got it; the check when it's ever been earned (endHatch.ts medalLook).
    const look = medalLook(slot);
    // The level map's trophy medal, bigger.
    const art = trophyMedal(this, x, this.trophyY, slot.accolade, look.lit, 44, look.check);
    const text = this.add
      .text(x, this.trophyY + 56, label, { fontFamily: FONT, fontSize: narrow ? "17px" : "19px", fontStyle: "bold", color: look.lit ? "#ffffff" : "#a99fcc", align: "center", wordWrap: { width: narrow ? 140 : 175 } })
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

  /** The world is done: the hub, in front of its door. */
  private toHub(levelIndex: number): void {
    const level = this.scene.get("level") as LevelScene;
    this.scene.stop();
    this.scene.stop("hud");
    level.scene.restart({ hub: hubReturn(LEVELS[levelIndex].world) } satisfies LevelStartData);
  }

  /** Out of the Keep: the hub, in front of the goat statue (LevelScene has it taunt Arni). */
  private toGoatStatue(): void {
    const level = this.scene.get("level") as LevelScene;
    this.scene.stop();
    this.scene.stop("hud");
    level.scene.restart({ hub: { atGoatStatue: true, taunt: true } } satisfies LevelStartData);
  }

  /** Sky Rex is beaten: on to the ending (it ends back in the hub). */
  private toEnding(): void {
    this.scene.stop();
    this.scene.stop("hud");
    this.scene.stop("level");
    this.scene.start("ending", {}); // explicit: with none, a scene keeps its old data (a rewatch)
  }

  /** The level map (in the World Hub: this level's world list). With `next`, Arni walks on to that level and it starts. */
  private toMap(levelIndex: number, next?: number): void {
    this.scene.stop();
    this.scene.stop("hud");
    this.scene.stop("level");
    this.scene.start("select", { world: levelIndex >= 0 ? LEVELS[levelIndex].world : undefined, advance: next === undefined ? undefined : { from: levelIndex, to: next } } satisfies SelectStartData);
  }
}
