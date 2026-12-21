import type Phaser from "phaser";
import { FAMILY_ART, FRAME_SIZE } from "../../familyArt.js";

const FONT = "system-ui, sans-serif";

/** The little brass plate on the bottom of the photo's frame. `x`, `y`: the frame's middle. */
export function framePlaque(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container {
  const plate = scene.add.rectangle(0, 0, 270, 40, 0xf0cc62).setStrokeStyle(4, 0x7d5512);
  const text = scene.add.text(0, 0, "The Maas Family", { fontFamily: "Georgia, serif", fontSize: "25px", fontStyle: "bold", color: "#5a3c0c" }).setOrigin(0.5);
  return scene.add.container(x, y + FRAME_SIZE.height / 2 - 38, [plate, text]);
}

/** The family photo in its gold frame, full size, around (`x`, `y`). */
export function framedPhoto(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container {
  return scene.add.container(0, 0, [scene.add.image(x, y, FAMILY_ART.portrait), scene.add.image(x, y, FAMILY_ART.frame), framePlaque(scene, x, y)]);
}

export const PROMPT_STYLE = { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6 } as const;
