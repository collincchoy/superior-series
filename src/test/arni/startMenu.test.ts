import { describe, it, expect } from "vitest";
import { CONFIRM_OPTIONS, START_BUTTON, bootLanding, settingsRows, startButtonY, startMenuOptions } from "../../lib/arni/startMenu.js";
import { hasSave, resetSave, SAVE_KEY, V1_SAVE_KEY } from "../../lib/arni/save.js";
import { updatePreviewSave } from "../../lib/arni/saveStore.js";
import { installRect, installScene } from "../../lib/arni/installButton.js";
import { startScreen } from "../../lib/arni/hub.js";
import { loadPreviewSave } from "../../lib/arni/saveStore.js";
import { storeSoundSettings, loadSoundSettings } from "../../lib/arni/audio/settings.js";
import { loadTouchStyle, storeTouchStyle } from "../../lib/arni/touchSettings.js";

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

const ids = (list: readonly { id: string }[]) => list.map((o) => o.id);

describe("start menu", () => {
  it("offers Continue with a save and New Game without one, never both", () => {
    expect(ids(startMenuOptions(true))).toEqual(["continue", "code", "settings"]);
    expect(ids(startMenuOptions(false))).toEqual(["newGame", "code", "settings"]);
  });

  it("opens at launch in the preview only", () => {
    expect(bootLanding(true)).toBe("menu");
    expect(bootLanding(false)).toBe("home");
  });

  it("an art reload goes home unless it asks for the menu, which the live game never has", () => {
    expect(bootLanding(true, { to: "home" })).toBe("home");
    expect(bootLanding(true, { to: "menu" })).toBe("menu");
    expect(bootLanding(false, { to: "menu" })).toBe("home");
  });

  it("carries the install button in the preview; the live game keeps it on the level map", () => {
    expect(installScene(true)).toBe("startMenu");
    expect(installScene(false)).toBe("select");
  });

  it("puts the install button in the next place under Settings, the size of the menu's own buttons", () => {
    const y = startButtonY(startMenuOptions(true).length);
    expect(y).toBeGreaterThan(startButtonY(2));
    expect(startButtonY(1) - startButtonY(0)).toBeGreaterThan(START_BUTTON.h);
    const full = installRect({ left: 0, top: 0, width: 1280, height: 720 });
    expect(full).toMatchObject({ left: 640 - START_BUTTON.w / 2, top: y - START_BUTTON.h / 2, width: START_BUTTON.w, height: START_BUTTON.h });
    expect(full.top + full.height).toBeLessThan(700);
  });

  it("scales the install button with the game picture, wherever that sits on the page", () => {
    const full = installRect({ left: 0, top: 0, width: 1280, height: 720 });
    const half = installRect({ left: 50, top: 20, width: 640, height: 360 });
    expect(half).toEqual({ left: 50 + full.left / 2, top: 20 + full.top / 2, width: full.width / 2, height: full.height / 2, fontSize: full.fontSize / 2 });
  });
});

describe("settings", () => {
  it("has music, sounds, controls, then reset at the bottom (Back is in the corner, not a row)", () => {
    expect(ids(settingsRows({ touch: true, hasSave: true }))).toEqual(["music", "sfx", "controls", "reset"]);
  });

  it("shows controls on touch screens only, and reset only when there's a save", () => {
    expect(ids(settingsRows({ touch: false, hasSave: true }))).toEqual(["music", "sfx", "reset"]);
    expect(ids(settingsRows({ touch: true, hasSave: false }))).toEqual(["music", "sfx", "controls"]);
  });

  it("only the destructive buttons are marked as danger", () => {
    const all = [...settingsRows({ touch: true, hasSave: true }), ...CONFIRM_OPTIONS];
    expect(ids(all.filter((o) => o.danger))).toEqual(["reset", "erase"]);
  });

  it("the confirm step starts on Keep My Game", () => {
    expect(ids(CONFIRM_OPTIONS)).toEqual(["keep", "erase"]);
  });
});

describe("hasSave", () => {
  it("is false for a missing, corrupt or other-version save, and ignores the live save", () => {
    const s = new FakeStorage();
    s.setItem(V1_SAVE_KEY, '{"version":1,"unlocked":3,"best":{}}');
    expect(hasSave(s)).toBe(false);
    for (const bad of ["{oops", "null", '{"version":1}']) {
      s.setItem(SAVE_KEY, bad);
      expect(hasSave(s)).toBe(false);
    }
  });

  it("is false when storage is blocked", () => {
    expect(
      hasSave({
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {},
      }),
    ).toBe(false);
  });

  it("reset erases the progress but keeps the settings and the live save", () => {
    const s = new FakeStorage();
    s.setItem(V1_SAVE_KEY, "live");
    updatePreviewSave(s, (x) => ({ ...x, movedIn: true, introSeen: true }));
    storeSoundSettings(s, { music: false, sfx: true });
    storeTouchStyle(s, "buttons");
    expect(hasSave(s)).toBe(true);
    resetSave(s);
    expect(hasSave(s)).toBe(false);
    expect(startScreen(loadPreviewSave(s), true)).toBe("intro"); // the new player's start again
    expect(s.getItem(V1_SAVE_KEY)).toBe("live");
    expect(loadSoundSettings(s)).toEqual({ music: false, sfx: true });
    expect(loadTouchStyle(s)).toBe("buttons");
  });
});
