import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { followScene, followScenes } from "../../lib/arni/installButton.js";

type Handler = () => void;
function emitter() {
  const handlers: Record<string, Handler[]> = {};
  return {
    on(event: string, fn: Handler) {
      (handlers[event] = handlers[event] || []).push(fn);
      return this;
    },
    once(event: string, fn: Handler) {
      return this.on(event, fn);
    },
    emit(event: string) {
      (handlers[event] || []).forEach((fn) => fn());
    },
  };
}

/** Scenes only register on the game's READY event (Phaser's SceneManager.bootQueue), even after isBooted. */
function fakeGame(scenesRegistered = false) {
  const select = { events: emitter() };
  const game = {
    registered: scenesRegistered,
    events: emitter(),
    scene: { getScene: (key: string) => (game.registered && key === "select" ? select : null) },
    select,
  };
  game.events.on("ready", () => {
    game.registered = true;
  });
  return game;
}

describe("followScene (Arni's install button shows only on the level-select screen)", () => {
  it("tracks the scene once the game is ready", () => {
    const game = fakeGame();
    const seen: boolean[] = [];
    followScene(game, "select", (v) => seen.push(v));
    game.select.events.emit("create");
    expect(seen).toEqual([]); // not listening before READY
    game.events.emit("ready");
    game.select.events.emit("create");
    game.select.events.emit("sleep");
    game.select.events.emit("wake");
    game.select.events.emit("shutdown");
    expect(seen).toEqual([true, false, true, false]);
  });

  it("hooks in straight away if the scenes are already registered", () => {
    const game = fakeGame(true);
    const seen: boolean[] = [];
    followScene(game, "select", (v) => seen.push(v));
    game.select.events.emit("create");
    expect(seen).toEqual([true]);
  });
});

describe("followScenes (the update prompt shows on every menu screen)", () => {
  function menus() {
    const scenes: Record<string, { events: ReturnType<typeof emitter> }> = { startMenu: { events: emitter() }, select: { events: emitter() } };
    const seen: boolean[] = [];
    followScenes({ events: emitter(), scene: { getScene: (key: string) => scenes[key] ?? null } }, ["startMenu", "select"], (v) => seen.push(v));
    return { scenes, seen };
  }

  it("is on while any of them runs", () => {
    const { scenes, seen } = menus();
    scenes.startMenu!.events.emit("create");
    scenes.startMenu!.events.emit("shutdown");
    scenes.select!.events.emit("create");
    scenes.select!.events.emit("shutdown");
    expect(seen).toEqual([true, false, true, false]);
  });

  it("stays on when the next one opens before the last one closes", () => {
    const { scenes, seen } = menus();
    scenes.startMenu!.events.emit("create");
    scenes.select!.events.emit("create");
    scenes.startMenu!.events.emit("shutdown");
    expect(seen[seen.length - 1]).toBe(true);
  });
});

describe("arni page install guide", () => {
  const page = readFileSync(resolve(__dirname, "../../pages/arni.astro"), "utf8");

  it("mounts the shared guide for Arni, button only (no auto-open for kids)", () => {
    const tag = page.match(/<install-guide[^>]*>/);
    expect(tag).not.toBeNull();
    expect(tag![0]).toContain('app-id="arni"');
    expect(tag![0]).not.toContain("auto-open");
    expect(page).toMatch(/import "\.\.\/lib\/pwa\/installGuide\.js"/);
  });
});
