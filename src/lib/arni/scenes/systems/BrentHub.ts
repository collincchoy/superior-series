import type Phaser from "phaser";
import { BRENT_ART, BRENT_SIZE, brentHubSpot, brentReach } from "../../brent.js";
import { spawnPoint } from "../../level/parseLevel.js";
import type { LevelContext } from "../context.js";

const FONT = "system-ui, sans-serif";

/**
 * Brent Smith in the World Hub (the Encore bonus world, docs/arni-encore-spec.md):
 * once Arni has met him on the ship he waits between the World 4 and World 5
 * doors. WHIP by him and he sings while the scene runs his talk (`onTalk`),
 * which ends on Starry Encore's level map.
 */
export class BrentHub {
  private img: Phaser.GameObjects.Image;
  private prompt: Phaser.GameObjects.Text;
  private near = false;
  private wasPressed = true; // ignore a button still held from before
  private readonly foot: { x: number; y: number };
  /** Arni pressed WHIP in reach. */
  onTalk: () => void = () => undefined;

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
  }

  /** `pressed`: WHIP held this frame. True when it was used on him. */
  update(pressed: boolean): boolean {
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    const r = brentReach(this.foot);
    const a = this.ctx.arniRect();
    const here = a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top;
    if (here !== this.near) {
      this.near = here;
      this.prompt.setVisible(here);
    }
    if (!here || !fresh) return false;
    this.prompt.setVisible(false);
    this.img.setTexture(BRENT_ART.sing);
    this.onTalk();
    return true;
  }
}
