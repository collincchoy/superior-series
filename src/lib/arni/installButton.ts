/**
 * Arni's "Add to home screen" button (the shared <install-guide>) sits over the
 * game as page markup, so it must only show on a menu screen, never mid-level.
 * Typed structurally so tests can pass a fake Phaser game.
 */
interface Emitter {
  on(event: string, fn: () => void): unknown;
  once(event: string, fn: () => void): unknown;
}

export interface SceneHost {
  events: Emitter;
  scene: { getScene(key: string): { events: Emitter } | null };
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
