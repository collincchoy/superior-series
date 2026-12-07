import Phaser from "phaser";
import { ASSETS, ASSET_DIR, ASSET_KEYS, goatSkinned } from "../assets.js";
import { GOAT_SKINS } from "../goatArt.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { WORLDS, levelsInPlay } from "../level/levels/index.js";
import { babyAssetList } from "../babyAssets.js";
import { cosmeticAssetList } from "../cosmetics.js";
import { decorAssetList } from "../decorations.js";
import { powerAssetList } from "../powerups.js";
import { mechanismAssetList } from "../mechanisms.js";
import { peaksAssetList } from "../peaksArt.js";
import { exitAssetList } from "../exitArt.js";
import { peaksExtraAssetList } from "../peaksExtraArt.js";
import { peaksTerrainAssetList } from "../peaksTerrainArt.js";
import { keepAssetList } from "../keepArt.js";
import { WORLD_AREA } from "../nest.js";
import { startScreen } from "../hub.js";
import { isPreview } from "../preview.js";
import { loadPreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";
import { soundBank } from "./sound.js";

/** Loads every asset in the manifest, then starts the level. */
/** Dev sandboxes for Arni 2 mechanics (?level=…): they need the preview flag for their art. */
const PREVIEW_SANDBOXES = ["powers", "tall", "keys", "special", "ice", "wind", "breath", "frost", "chase", "goats"];

export class BootScene extends Phaser.Scene {
  constructor(private readonly baseUrl: string) {
    super("boot");
  }

  /** Goat mode (Arni 2 preview): textures with a goat load the goat's file under their own key. */
  private goat = false;

  init(data?: { reskin?: boolean }): void {
    // reloadSkins(): drop the textures that have a goat, so preload loads them again in the new skin.
    if (data && data.reskin) for (const key of Object.keys(GOAT_SKINS)) if (this.textures.exists(key)) this.textures.remove(key);
  }

  preload(): void {
    this.goat = isPreview() && loadPreviewSave(gameStorage()).goatModeOn;
    const svg = (a: { key: string; file: string; width: number; height: number }) => {
      const s = goatSkinned(a, this.goat);
      this.load.svg(s.key, s.file, { width: s.width, height: s.height });
    };
    this.load.setBaseURL(`${this.baseUrl.replace(/\/$/, "")}/${ASSET_DIR}/`);
    for (const key of ASSET_KEYS) {
      const a = ASSETS[key];
      if (a.file.endsWith(".svg")) {
        svg({ key, file: a.file, width: a.width, height: a.height });
      } else {
        this.load.image(key, a.file);
      }
    }
    // Arni 2 preview: baby dinos and egg shells for the hatch, for the worlds that exist.
    if (isPreview()) {
      for (const a of babyAssetList(WORLDS.map((w) => WORLD_AREA[w.id]))) svg(a);
      for (const a of cosmeticAssetList()) svg(a);
      for (const a of decorAssetList()) svg(a);
      for (const a of powerAssetList()) svg(a);
      for (const a of mechanismAssetList()) svg(a);
      for (const a of peaksAssetList()) svg(a);
      for (const a of exitAssetList()) svg(a);
      for (const a of peaksExtraAssetList()) svg(a);
      for (const a of peaksTerrainAssetList()) svg(a);
      for (const a of keepAssetList()) svg(a);
    }

    const bar = this.add.rectangle(VIEW_WIDTH / 2 - 200, VIEW_HEIGHT / 2, 0, 24, 0xffc93c).setOrigin(0, 0.5);
    this.add
      .text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 50, "Loading Arni…", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "32px",
        color: "#ffffff",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    this.load.on("progress", (p: number) => {
      bar.width = 400 * p;
    });
  }

  create(): void {
    const bank = soundBank(this);
    if (bank) bank.goat = this.goat;
    // Dev shortcut: ?level=3 jumps straight into level 3; ?level=test / nest / powers / tall / keys / special / ice / wind / breath / frost / chase / goats into a sandbox level.
    const param = import.meta.env.DEV ? new URLSearchParams(location.search).get("level") : null;
    if (param && PREVIEW_SANDBOXES.indexOf(param) >= 0 && !isPreview()) {
      // Its art only loads with the preview on; start normally rather than show missing textures.
      console.warn(`?level=${param} is an Arni 2 sandbox: add ?preview=on`);
    } else if (param) {
      if (param === "test" || param === "nest" || param === "powers" || param === "tall" || param === "keys" || param === "special" || param === "ice" || param === "wind" || param === "breath" || param === "frost" || param === "chase" || param === "goats") {
        this.scene.start("level", { levelIndex: -1, devLevel: param } satisfies LevelStartData);
        return;
      }
      const levelIndex = Phaser.Math.Clamp(Number(param) - 1, 0, levelsInPlay(isPreview()).length - 1);
      this.scene.start("level", { levelIndex } satisfies LevelStartData);
      return;
    }
    // Arni 2 preview: once moved into Nest Valley, the hub is home (after the intro, once).
    const screen = isPreview() ? startScreen(loadPreviewSave(gameStorage()), true) : "select";
    if (screen === "hub") this.scene.start("level", { hub: {} } satisfies LevelStartData);
    else this.scene.start(screen);
  }
}

/**
 * After goat mode is switched (the hub's goat statue): stop every scene and
 * boot again, which reloads just the textures that have a goat in the new
 * skin (everything else is still loaded) and returns to the start screen.
 */
export function reloadSkins(scene: Phaser.Scene): void {
  for (const s of scene.game.scene.getScenes(false)) {
    if (s !== scene && (s.sys.isActive() || s.sys.isPaused() || s.sys.isSleeping())) scene.scene.stop(s.scene.key);
  }
  scene.scene.start("boot", { reskin: true });
}
