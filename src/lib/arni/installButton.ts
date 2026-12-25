/**
 * Arni's "Install App" button (the shared <install-guide>) sits over the
 * game as page markup, so it must only show on a menu screen, never mid-level.
 * On the start menu it takes the place under Settings (installRect).
 * Typed structurally so tests can pass a fake Phaser game.
 */
import { VIEW_HEIGHT, VIEW_WIDTH } from "./constants.js";
import { START_BUTTON, startButtonY, startMenuOptions } from "./startMenu.js";

interface Emitter {
  on(event: string, fn: () => void): unknown;
  once(event: string, fn: () => void): unknown;
}

export interface SceneHost {
  events: Emitter;
  scene: { getScene(key: string): { events: Emitter } | null };
}

/** The screen the button shows on: the start menu in the Arni 2 preview, the level map in the live game (it has no start menu). */
export function installScene(preview: boolean): "startMenu" | "select" {
  return preview ? "startMenu" : "select";
}

export interface PageRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where the button goes on the page so it reads as the start menu's last button, given where the game picture is. */
export function installRect(picture: PageRect): PageRect & { fontSize: number } {
  const sx = picture.width / VIEW_WIDTH;
  const sy = picture.height / VIEW_HEIGHT;
  const y = startButtonY(startMenuOptions(true).length);
  return {
    left: picture.left + (VIEW_WIDTH / 2 - START_BUTTON.w / 2) * sx,
    top: picture.top + (y - START_BUTTON.h / 2) * sy,
    width: START_BUTTON.w * sx,
    height: START_BUTTON.h * sy,
    fontSize: START_BUTTON.fontSize * sy,
  };
}

/** Calls `onChange(true)` while scene `key` is running and `onChange(false)` once it stops or sleeps. */
export function followScene(game: SceneHost, key: string, onChange: (active: boolean) => void): void {
  const hook = (scene: { events: Emitter }) => {
    scene.events.on("create", () => onChange(true));
    scene.events.on("wake", () => onChange(true));
    scene.events.on("sleep", () => onChange(false));
    scene.events.on("shutdown", () => onChange(false));
  };
  const now = game.scene.getScene(key);
  if (now) {
    hook(now);
    return;
  }
  // Phaser registers scenes on READY, which comes after `isBooted` (textures load first).
  game.events.once("ready", () => {
    const scene = game.scene.getScene(key);
    if (scene) hook(scene);
  });
}

/** Like followScene for several scenes: on while any of them runs. */
export function followScenes(game: SceneHost, keys: string[], onChange: (active: boolean) => void): void {
  const running = new Set<string>();
  for (const key of keys) {
    followScene(game, key, (active) => {
      if (active) running.add(key);
      else running.delete(key);
      onChange(running.size > 0);
    });
  }
}
