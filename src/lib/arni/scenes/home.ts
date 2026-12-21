import type Phaser from "phaser";
import { moveIn, startScreen } from "../hub.js";
import { isPreview } from "../preview.js";
import { updatePreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";

/** Go to the player's home screen: the level map (live game), or in the preview the World Hub (after the story, once). */
export function goHome(scene: Phaser.Scene): void {
  const screen = isPreview() ? startScreen(updatePreviewSave(gameStorage(), moveIn), true) : "select";
  if (screen === "hub") scene.scene.start("level", { hub: {} } satisfies LevelStartData);
  else scene.scene.start(screen);
}
