import Phaser from "phaser";
import { ASSETS } from "../assets.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { introCards, type IntroCard } from "../intro.js";
import { waitingEggs } from "../nest.js";
import { freshPress } from "../input.js";
import { loadPreviewSave, updatePreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";
import { sound } from "./sound.js";

const FONT = "system-ui, sans-serif";

/**
 * The "Rex escaped!" title cards (Arni 2 preview), played once when Arni
 * moves into Nest Valley. Tap, Enter or Space for the next card; Skip ends it.
 * Then Nest Valley opens and the save remembers the intro was seen.
 */
export class IntroScene extends Phaser.Scene {
  private index = 0;
  private card: Phaser.GameObjects.Container | null = null;
  private done = false;
  private cards: IntroCard[] = [];

  constructor() {
    super("intro");
  }

  create(): void {
    this.index = 0;
    this.card = null;
    this.done = false;
    // The eggs Arni held onto when moving in (hub.ts moveIn), all still to hatch.
    this.cards = introCards(waitingEggs(loadPreviewSave(gameStorage())).length);
    sound(this).playMusic("volcano");
    this.show(this.cards[0]);

    const next = () => this.next();
    this.input.on("pointerdown", next);
    const kb = this.input.keyboard;
    kb?.on("keydown-ENTER", freshPress(next));
    kb?.on("keydown-SPACE", freshPress(next));
    kb?.on("keydown-ESC", freshPress(() => this.finish()));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off("pointerdown", next);
      kb?.removeAllListeners();
    });

    const skip = this.add.text(VIEW_WIDTH - 30, 30, "Skip ▶▶", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 5 }).setOrigin(1, 0).setDepth(20);
    skip.setInteractive({ useHandCursor: true });
    skip.on("pointerdown", (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.finish();
    });
  }

  private show(c: IntroCard): void {
    const old = this.card;
    if (old) {
      this.tweens.add({
        targets: old,
        alpha: 0,
        duration: 250,
        onComplete: () => {
          this.tweens.killTweensOf(old.list); // the props' endless bobs
          old.destroy();
        },
      });
    }

    const box = this.add.container(0, 0).setAlpha(0);
    box.add(this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, c.sky).setOrigin(0));
    box.add(this.add.rectangle(0, 560, VIEW_WIDTH, VIEW_HEIGHT - 560, 0x271f40, 0.5).setOrigin(0));
    for (const p of c.props) {
      const a = ASSETS[p.key];
      const img = this.add.image(p.x, p.y, p.key).setOrigin(a.originX, a.originY).setScale(p.scale).setFlipX(!!p.flipX);
      box.add(img);
      if (p.bob) this.tweens.add({ targets: img, y: p.y - 14, duration: 500, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    }
    box.add(
      this.add
        .text(VIEW_WIDTH / 2, 110, c.title, { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 10, align: "center" })
        .setOrigin(0.5),
    );
    box.add(
      this.add
        .text(VIEW_WIDTH / 2, 625, c.text, { fontFamily: FONT, fontSize: "32px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 6, align: "center", wordWrap: { width: 1100 } })
        .setOrigin(0.5),
    );
    const last = this.index === this.cards.length - 1;
    box.add(
      this.add
        .text(VIEW_WIDTH - 30, VIEW_HEIGHT - 20, last ? "Tap to go home ▶" : "Tap to continue ▶", { fontFamily: FONT, fontSize: "20px", color: "#d6ccff" })
        .setOrigin(1, 1),
    );
    this.tweens.add({ targets: box, alpha: 1, duration: 300 });
    this.card = box;
  }

  private next(): void {
    if (this.done) return;
    if (this.index >= this.cards.length - 1) {
      this.finish();
      return;
    }
    this.index++;
    sound(this).play("menuMove");
    this.show(this.cards[this.index]);
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    sound(this).play("menuSelect");
    updatePreviewSave(gameStorage(), (s) => ({ ...s, introSeen: true }));
    this.cameras.main.fadeOut(300, 27, 20, 51);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start("level", { hub: {} } satisfies LevelStartData);
    });
  }
}
