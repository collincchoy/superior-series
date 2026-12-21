import type Phaser from "phaser";
import { startScreen } from "../hub.js";
import { isPreview } from "../preview.js";
import { loadPreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";
import type { SelectStartData } from "./LevelSelectScene.js";

/** Go to the player's home screen: the level map, or once moved in the World Hub (after the intro, once). */
export function goHome(scene: Phaser.Scene, notice?: string): void {
  const screen = isPreview() ? startScreen(loadPreviewSave(gameStorage()), true) : "select";
  if (screen === "hub") scene.scene.start("level", { hub: {} } satisfies LevelStartData);
  else if (screen === "select" && notice) scene.scene.start("select", { notice } satisfies SelectStartData);
  else scene.scene.start(screen);
}
