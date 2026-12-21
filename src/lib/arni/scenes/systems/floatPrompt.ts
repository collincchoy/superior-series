import type Phaser from "phaser";
import type { LevelContext } from "../context.js";

/** Show the prompt `text` at (`x`, `y`: its bottom middle), bobbing and kept on screen, or take it down (`on` false). Returns the text to pass back next frame. */
export function floatPrompt(ctx: LevelContext, t: Phaser.GameObjects.Text | null, on: boolean, text: string, x: number, y: number): Phaser.GameObjects.Text | null {
  if (!on) {
    t?.destroy();
    return null;
  }
  const { host: scene } = ctx;
  const out =
    t ??
    scene.add
      .text(0, 0, text, { fontFamily: "system-ui, sans-serif", fontSize: "30px", fontStyle: "bold", color: "#bfeaff", stroke: "#271f40", strokeThickness: 6 })
      .setOrigin(0.5, 1)
      .setDepth(26);
  const view = scene.cameras.main.worldView;
  const half = out.width / 2 + 12;
  return out.setPosition(Math.max(view.x + half, Math.min(view.right - half, x)), y - 4 * Math.sin(scene.time.now / 120));
}
