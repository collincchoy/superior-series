import type Phaser from "phaser";
import { ASSETS } from "../../assets.js";
import type { Rect } from "../../combat.js";
import { isPreview } from "../../preview.js";
import { GOLDEN_NEST, hasGoldenNest } from "../../hubFurniture.js";
import { spawnPoint } from "../../level/parseLevel.js";
import { NEST_KEEPER_ART, NEST_KEEPER_NAME, NEST_KEEPER_SIZE, keeperAction, keeperBubbleShows, keeperSpot, keeperTalks, nearestZone } from "../../nestKeeper.js";
import { BOOK_TITLE } from "../../bookLayout.js";
import { keeperLine } from "../../hubLines.js";
import { waitingEggs } from "../../nest.js";
import type { SaveData } from "../../save.js";
import type { TourStep } from "../../tour.js";
import type { LevelContext } from "../context.js";

const FONT = "system-ui, sans-serif";

/**
 * The babies' nest in the World Hub, with the nest keeper beside it. Rescued eggs
 * wait here (a bouncing "3 eggs!" bubble); stand at the nest or by her and
 * press WHIP to hatch them. With nothing to hatch, the nest opens the Buddy
 * Book and she explains buddies (her guide). (The hatched babies roam the
 * whole valley: HubBabies.) She chats (a one-line bubble) when Arni walks up.
 */
export class BabyNest {
  private rect: Rect | null = null;
  /** Just around Nana Tess: WHIP here talks to her (preview only). */
  private keeperRect: Rect | null = null;
  private keeperPrompt: Phaser.GameObjects.Text | null = null;
  private prompt: Phaser.GameObjects.Text | null = null;
  private wasPressed = true; // ignore a button still held from the screen before
  private readonly waiting: number;
  /** Arni pressed WHIP at the nest with eggs waiting. */
  onHatch: (() => void) | null = null;
  /** …or with none waiting: open the Buddy Book. */
  onBook: (() => void) | null = null;
  /** WHIP by Nana Tess with nothing to hatch: her buddy guide. */
  onTalk: (() => void) | null = null;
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
    // The golden nest from Barnaby's shop (preview) is the same size, so it drops straight in.
    const golden = isPreview() && hasGoldenNest(save) && scene.textures.exists(GOLDEN_NEST.asset);
    scene.add.image(x, y, golden ? GOLDEN_NEST.asset : "hub-nest").setOrigin(a.originX, a.originY).setDepth(4);
    this.rect = { left: x - a.width / 2, right: x + a.width / 2, top: y - a.height - 40, bottom: y };
    this.hasBabies = Object.keys(save.hatched).length > 0;
    if (isPreview()) {
      // The keeper stands in her own spot: she hatches eggs too, and otherwise she talks about buddies.
      const k = keeperSpot({ x, y });
      this.keeper = scene.add.image(k.x, k.y, NEST_KEEPER_ART.idle).setOrigin(0.5, 1).setDepth(5);
      const half = NEST_KEEPER_SIZE.width / 2;
      // A little wider on her right, where Arni walks up from (his hitbox is narrower than his sprite).
      this.keeperRect = { left: k.x - half, right: k.x + half + 56, top: k.y - NEST_KEEPER_SIZE.height, bottom: k.y };
      this.keeperPrompt = scene.add
        .text(k.x, k.y - NEST_KEEPER_SIZE.height - 24, this.waiting > 0 ? "WHIP to hatch!" : "WHIP to talk", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6, align: "center" })
        .setOrigin(0.5)
        .setDepth(30)
        .setVisible(false);
      this.keeperBubble = scene.add
        .text(k.x, k.y - NEST_KEEPER_SIZE.height - 70, `${NEST_KEEPER_NAME}: ${keeperLine(save, this.waiting, this.hasBabies)}`, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#271f40", backgroundColor: "#fff6e0", padding: { x: 12, y: 6 }, align: "center", wordWrap: { width: 300 } })
        .setOrigin(0.5, 1)
        .setDepth(31)
        .setVisible(false);
    }

    if (this.waiting > 0) {
      const bubble = scene.add
        .text(x, y - a.height - 50, this.waiting === 1 ? "1 egg!" : `${this.waiting} eggs!`, { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#271f40", backgroundColor: "#fff6e0", padding: { x: 14, y: 6 } })
        .setOrigin(0.5)
        .setDepth(20);
      scene.tweens.add({ targets: bubble, y: bubble.y - 12, duration: 450, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    }
    const hint = this.waiting > 0 ? "WHIP to hatch!" : this.hasBabies ? `WHIP for the ${BOOK_TITLE}` : "Rescue eggs in the worlds\nand they'll hatch here!";
    this.prompt = scene.add
      .text(x, y - a.height - (this.waiting > 0 ? 100 : 70), hint, { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6, align: "center" })
      .setOrigin(0.5)
      .setDepth(30)
      .setVisible(false);
  }

  /** `pressed`: WHIP held this frame. Hatches on the press, not the hold. */
  update(pressed: boolean): boolean {
    if (!this.rect) return false;
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    const arni = this.ctx.arniRect();
    const zone = nearestZone(arni, this.rect, this.keeperRect);
    const atNest = zone === "nest";
    const atKeeper = zone === "keeper";
    this.prompt?.setVisible(atNest);
    this.keeperPrompt?.setVisible(atKeeper);
    this.chat(atNest || atKeeper);
    if (!fresh) return false;
    const act = keeperAction({ atNest, atKeeper, waiting: this.waiting, hasBabies: this.hasBabies });
    // Outside the preview there's no Nana Tess, and the empty nest just shows its hint.
    if (act === "hatch") this.onHatch?.();
    else if (act === "book") this.onBook?.();
    else if (act === "talk" && this.keeper) this.onTalk?.();
    else return false;
    return true;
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
