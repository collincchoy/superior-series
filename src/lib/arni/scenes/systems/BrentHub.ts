import type Phaser from "phaser";
import { BRENT_ART, BRENT_SIZE, brentHubBubble, brentHubSpot, brentHubTalk, brentReach, type BrentHubTalk } from "../../brent.js";
import { spawnPoint } from "../../level/parseLevel.js";
import type { LevelContext } from "../context.js";
import { gameStorage } from "../../storage.js";
import { loadPreviewSave } from "../../saveStore.js";

const FONT = "system-ui, sans-serif";

/**
 * Brent Smith in the World Hub (the Encore bonus world, docs/arni-encore-spec.md):
 * once Arni has met him on the ship he waits between the World 4 and World 5
 * doors. WHIP by him: "Okay, ready to rock?" (or, once found, "Back for an
 * encore?"; he sings). WHIP again: "Let's rock!" and `onEncore` takes Arni to
 * Starry Encore. Walking away puts it all back.
 */
export class BrentHub {
  private img: Phaser.GameObjects.Image;
  private prompt: Phaser.GameObjects.Text;
  private bubble: Phaser.GameObjects.Text;
  private talk: BrentHubTalk = "none";
  private near = false;
  private wasPressed = true; // ignore a button still held from before
  private readonly foot: { x: number; y: number };
  /** The second WHIP: off to Starry Encore (LevelScene decides how). */
  onEncore: () => void = () => undefined;

  constructor(private ctx: LevelContext) {
    const scene = ctx.host;
    const spot = brentHubSpot();
    this.foot = spawnPoint(spot.tx, spot.ty);
    this.img = scene.add.image(this.foot.x, this.foot.y, BRENT_ART.idle).setOrigin(0.5, 1).setDepth(5);
    const top = this.foot.y - BRENT_SIZE.height;
    this.prompt = scene.add
      .text(this.foot.x, top - 52, "WHIP to talk", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6, align: "center" })
      .setOrigin(0.5)
      .setDepth(30)
      .setVisible(false);
    this.bubble = scene.add
      .text(this.foot.x, top - 52, "", { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#271f40", backgroundColor: "#fff6e0", padding: { x: 12, y: 6 }, align: "center", wordWrap: { width: 300 } })
      .setOrigin(0.5, 1)
      .setDepth(31)
      .setVisible(false);
  }

  /** `pressed`: WHIP held this frame. True when it was used on him. */
  update(pressed: boolean): boolean {
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    const r = brentReach(this.foot);
    const a = this.ctx.arniRect();
    const here = a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top;
    if (!here && this.talk !== "none") this.setTalk(brentHubTalk(this.talk, false));
    if (here !== this.near) {
      this.near = here;
      this.render();
    }
    if (!here || !fresh) return false;
    this.setTalk(brentHubTalk(this.talk, true));
    if (this.talk === "go") this.onEncore();
    return true;
  }

  private setTalk(t: BrentHubTalk): void {
    this.talk = t;
    const text = brentHubBubble(t, loadPreviewSave(gameStorage()));
    if (text) this.bubble.setText(text);
    this.render();
  }

  private render(): void {
    this.img.setTexture(this.talk === "none" ? BRENT_ART.idle : BRENT_ART.sing);
    this.bubble.setVisible(this.talk !== "none");
    this.prompt.setVisible(this.near && this.talk === "none");
  }
}
