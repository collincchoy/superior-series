import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "./constants.js";
import { SoundBank } from "./audio/SoundBank.js";
import { PHYSICS_FPS } from "./frameTiming.js";
import { resolvePreview } from "./preview.js";
import { carryOverV1 } from "./carryOver.js";
import { applyDevAction, devAction, withoutDevAction } from "./hub.js";
import { updatePreviewSave } from "./saveStore.js";
import { IntroScene } from "./scenes/IntroScene.js";
import { HatchScene } from "./scenes/HatchScene.js";
import { EndingScene } from "./scenes/EndingScene.js";
import { ConcertScene } from "./scenes/ConcertScene.js";
import { PaintingSpinScene } from "./scenes/systems/PaintingSpin.js";
import { BookScene } from "./scenes/BookScene.js";
import { ShopScene } from "./scenes/ShopScene.js";
import { BoardScene } from "./scenes/BoardScene.js";
import { TimesScene } from "./scenes/TimesScene.js";
import { PhotoScene } from "./scenes/PhotoScene.js";
import { WishBookScene } from "./scenes/WishBookScene.js";
import { gameStorage, sessionStore } from "./storage.js";
import { installDevPanel } from "./devPanel.js";
import { installPageUiGuard } from "./pageUiGuard.js";
import { takeLevelJump } from "./devTools.js";
import { BootScene } from "./scenes/BootScene.js";
import { HudScene, TOUCH_MODE_KEY, TOUCH_STYLE_KEY } from "./scenes/HudScene.js";
import { bootTouchStyle } from "./touchSettings.js";
import { LevelScene } from "./scenes/LevelScene.js";
import { LevelSelectScene } from "./scenes/LevelSelectScene.js";
import { HatchPartyScene } from "./scenes/HatchPartyScene.js";
import { CodeScene } from "./scenes/CodeScene.js";
import { StartMenuScene } from "./scenes/StartMenuScene.js";
import { SettingsScene } from "./scenes/SettingsScene.js";
import { PauseScene } from "./scenes/PauseScene.js";
import { SOUND_KEY } from "./scenes/sound.js";
import { VictoryScene } from "./scenes/VictoryScene.js";

/** Boot the Arni game into `parent`. `baseUrl` is the site's BASE_URL. */
export function createGame(parent: HTMLElement, baseUrl: string): Phaser.Game {
  // Unreleased Arni 2 content shows only with the preview on (see preview.ts).
  const preview = resolvePreview(location.search, gameStorage());
  // A player from Arni 1: their Arni 2 save is made from their progress, once (before anything reads it).
  if (preview) carryOverV1(gameStorage());
  // QA shortcuts live in the dev panel (devPanel.ts: hold the top-left corner, or press `).
  // The old ?dev= params still work, in the *preview* save: beat10 / goat / nogoat / keep / nokeep / goatking.
  const dev = preview ? devAction(location.search) : null;
  if (dev) {
    updatePreviewSave(gameStorage(), (s) => applyDevAction(s, dev));
    // Once only: drop it from the URL so a reload (or "Reset preview save") doesn't redo it.
    history.replaceState(null, "", location.pathname + withoutDevAction(location.search) + location.hash);
  }
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: VIEW_WIDTH,
    height: VIEW_HEIGHT,
    backgroundColor: "#5ec8ff",
    // We synthesize our own audio (audio/SoundBank.ts). Phaser's sound manager
    // stays off: it opened a second AudioContext whose focus/blur handlers threw
    // "closed AudioContext" errors around navigation.
    audio: { noAudio: true },
    fps: {
      // Phaser's delta smoothing clamps every frame to 16.7ms while the window
      // is unfocused and for 120 frames after it regains focus. Below 60fps
      // that turns into slow motion right when the player starts moving.
      // Use real frame time instead; our own logic caps dt at 50ms.
      smoothStep: false,
    },
    physics: {
      default: "arcade",
      // Step at least as often as a 120Hz screen redraws (see frameTiming.ts).
      arcade: { debug: false, fps: PHYSICS_FPS },
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [new BootScene(baseUrl, levelJump()), StartMenuScene, SettingsScene, CodeScene, LevelSelectScene, IntroScene, LevelScene, HudScene, PauseScene, VictoryScene, HatchScene, HatchPartyScene, EndingScene, ConcertScene, PaintingSpinScene, BookScene, ShopScene, BoardScene, TimesScene, PhotoScene, WishBookScene],
  });

  // Touch devices (phones/tablets) get on-screen controls from the start;
  // anything else switches them on at its first real touch (see HudScene).
  game.registry.set(TOUCH_MODE_KEY, window.matchMedia?.("(pointer: coarse)").matches ?? false);
  // Move pad or ◀ ▶ ▼ buttons for the left thumb (pause menu → Controls). The pad is preview only.
  game.registry.set(TOUCH_STYLE_KEY, bootTouchStyle(gameStorage(), preview));

  // Our own synthesized audio (Phaser's is off). Closed with the game.
  const sounds = new SoundBank(gameStorage());
  game.registry.set(SOUND_KEY, sounds);
  game.events.once(Phaser.Core.Events.DESTROY, () => sounds.destroy());

  installDevPanel(game, parent);
  installPageUiGuard(parent);

  if (import.meta.env.DEV) {
    // Dev-only handle for poking at the game from the browser console:
    //   __arni.level().debugState()  /  __arni.level().debugTeleport(tx, ty)
    (window as unknown as Record<string, unknown>).__arni = {
      game,
      level: () => game.scene.getScene("level") as LevelScene,
    };
  }
  return game;
}

/** Where to start instead of the start screen: the dev panel's jump, or ?level= on the dev server. */
function levelJump(): string | null {
  return takeLevelJump(sessionStore()) ?? (import.meta.env.DEV ? new URLSearchParams(location.search).get("level") : null);
}
