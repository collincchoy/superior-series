import type Phaser from "phaser";
import { ASSETS } from "../../assets.js";
import { BABY_LOAD_SIZE, babyKey } from "../../babyAssets.js";
import { overlaps, type Rect } from "../../combat.js";
import { isPreview } from "../../preview.js";
import { TILE_SIZE } from "../../constants.js";
import { spawnPoint } from "../../level/parseLevel.js";
import { NEST_KEEPER_ART, NEST_KEEPER_NAME, NEST_KEEPER_SIZE, keeperBubbleShows, keeperGreeting, keeperSpot, keeperTalks } from "../../nestKeeper.js";
import { nestCrowd, waitingEggs } from "../../nest.js";
import type { SaveData } from "../../save.js";
import type { TourStep } from "../../tour.js";
import type { LevelContext } from "../context.js";

const FONT = "system-ui, sans-serif";
/** Babies on screen at once (old iPads). */
const MAX_BABIES = 12;
/** In the hub a baby is 64px, like the art. */
const BABY_SCALE = 64 / BABY_LOAD_SIZE;
/** How far babies wander either side of the nest. */
const ROAM = 4 * TILE_SIZE;

/**
 * The babies' nest in the World Hub, with the nest keeper beside it. Rescued eggs
 * wait here (a bouncing "3 eggs!" bubble); stand at the nest or by her and
 * press WHIP (or ↑) to hatch them, or to open the Nest Book. Hatched babies
 * wander and hop around it. She chats (a one-line bubble) when Arni walks up.
 */
export class BabyNest {
  private rect: Rect | null = null;
  private prompt: Phaser.GameObjects.Text | null = null;
  private wasPressed = true; // ignore a button still held from the screen before
  private readonly waiting: number;
  /** Arni pressed WHIP at the nest with eggs waiting. */
  onHatch: (() => void) | null = null;
  /** …or with none waiting: open the Nest Book. */
  onBook: (() => void) | null = null;
  private hasBabies = false;
  private keeper: Phaser.GameObjects.Image | null = null;
  private keeperBubble: Phaser.GameObjects.Text | null = null;
  private keeperTalking = false;
  private nearKeeper = false;
  /** Who's chatting this frame (Arni near her, or the walkthrough is on). */
  private readonly step: TourStep | null;

  constructor(
    private ctx: LevelContext,
    save: SaveData,
    step: TourStep | null = null,
  ) {
    this.step = step;
    this.waiting = waitingEggs(save).length;
    const spot = ctx.level.spawns.filter((s) => s.kind === "babyNest")[0];
    if (!spot) return;
    const scene = ctx.host;
    const { x, y } = spawnPoint(spot.tx, spot.ty);
    const a = ASSETS["hub-nest"];
    scene.add.image(x, y, "hub-nest").setOrigin(a.originX, a.originY).setDepth(4);
    this.rect = { left: x - a.width / 2, right: x + a.width / 2, top: y - a.height - 40, bottom: y };
    this.hasBabies = Object.keys(save.hatched).length > 0;
    if (isPreview()) {
      // The keeper: talking to her is the same as using the nest.
      const k = keeperSpot({ x, y });
      this.keeper = scene.add.image(k.x, k.y, NEST_KEEPER_ART.idle).setOrigin(0.5, 1).setDepth(5);
      this.rect = { ...this.rect, right: k.x + NEST_KEEPER_SIZE.width / 2 };
      this.keeperBubble = scene.add
        .text(k.x, k.y - NEST_KEEPER_SIZE.height - 70, `${NEST_KEEPER_NAME}: ${keeperGreeting(this.waiting, this.hasBabies)}`, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#271f40", backgroundColor: "#fff6e0", padding: { x: 12, y: 6 }, align: "center", wordWrap: { width: 300 } })
        .setOrigin(0.5, 1)
        .setDepth(31)
        .setVisible(false);
    }

    const crowd = nestCrowd(save, MAX_BABIES, Math.random);
    for (const b of crowd) this.addBaby(babyKey(b.id), x, y);

    if (this.waiting > 0) {
      const bubble = scene.add
        .text(x, y - a.height - 50, this.waiting === 1 ? "1 egg!" : `${this.waiting} eggs!`, { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#271f40", backgroundColor: "#fff6e0", padding: { x: 14, y: 6 } })
        .setOrigin(0.5)
        .setDepth(20);
      scene.tweens.add({ targets: bubble, y: bubble.y - 12, duration: 450, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    }
    const hint = this.waiting > 0 ? "WHIP to hatch!" : this.hasBabies ? "WHIP for the Nest Book" : "Rescue eggs in the worlds\nand they'll hatch here!";
    this.prompt = scene.add
      .text(x, y - a.height - (this.waiting > 0 ? 100 : 70), hint, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6, align: "center" })
      .setOrigin(0.5)
      .setDepth(30)
      .setVisible(false);
  }

  /** A baby that wanders left and right around the nest, hopping now and then. */
  private addBaby(key: string, nestX: number, groundY: number): void {
    const scene = this.ctx.host;
    if (!scene.textures.exists(key)) return;
    const startX = nestX + (Math.random() * 2 - 1) * ROAM;
    const img = scene.add.image(startX, groundY, key).setOrigin(0.5, 1).setScale(BABY_SCALE).setDepth(6);
    const wander = () => {
      if (!img.active) return;
      const to = nestX + (Math.random() * 2 - 1) * ROAM;
      img.setFlipX(to < img.x);
      const ms = Math.max(400, Math.abs(to - img.x) * 12);
      scene.tweens.add({ targets: img, x: to, duration: ms, ease: "Sine.inOut", onComplete: () => scene.time.delayedCall(600 + Math.random() * 2400, wander) });
      // little hops while walking
      scene.tweens.add({ targets: img, y: groundY - 10, duration: 140, yoyo: true, repeat: Math.max(0, Math.floor(ms / 280) - 1) });
    };
    scene.time.delayedCall(Math.random() * 1500, wander);
  }

  /** `pressed`: WHIP or ↑ held this frame. Hatches on the press, not the hold. */
  update(pressed: boolean): void {
    if (!this.rect) return;
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    const here = overlaps(this.ctx.arniRect(), this.rect);
    this.prompt?.setVisible(here);
    this.chat(here);
    if (!here || !fresh) return;
    if (this.waiting > 0) this.onHatch?.();
    else if (this.hasBabies) this.onBook?.();
  }

  /** The keeper's bubble and pose; only touches the scene when something changes. */
  private chat(here: boolean): void {
    if (!this.keeper || !this.keeperBubble) return;
    if (here !== this.nearKeeper) {
      this.nearKeeper = here;
      // The walkthrough's own bubble (pinned to the top) does the talking while it's on.
      this.keeperBubble.setVisible(keeperBubbleShows(this.step, here));
    }
    const talks = keeperTalks(this.step, here);
    if (talks !== this.keeperTalking) {
      this.keeperTalking = talks;
      this.keeper.setTexture(talks ? NEST_KEEPER_ART.talk : NEST_KEEPER_ART.idle);
    }
  }
}
