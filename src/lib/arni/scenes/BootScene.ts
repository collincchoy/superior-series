import Phaser from "phaser";
import { ASSETS, ASSET_DIR, ASSET_KEYS } from "../assets.js";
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

/** Loads every asset in the manifest, then starts the level. */
/** Dev sandboxes for Arni 2 mechanics (?level=…): they need the preview flag for their art. */
const PREVIEW_SANDBOXES = ["powers", "tall", "keys", "special", "ice", "wind", "breath", "frost", "chase", "goats"];

export class BootScene extends Phaser.Scene {
  constructor(private readonly baseUrl: string) {
    super("boot");
  }

  preload(): void {
    this.load.setBaseURL(`${this.baseUrl.replace(/\/$/, "")}/${ASSET_DIR}/`);
    for (const key of ASSET_KEYS) {
      const a = ASSETS[key];
      if (a.file.endsWith(".svg")) {
        this.load.svg(key, a.file, { width: a.width, height: a.height });
      } else {
        this.load.image(key, a.file);
      }
    }
    // Arni 2 preview: baby dinos and egg shells for the hatch, for the worlds that exist.
    if (isPreview()) {
      for (const a of babyAssetList(WORLDS.map((w) => WORLD_AREA[w.id]))) this.load.svg(a.key, a.file, { width: a.width, height: a.height });
      for (const a of cosmeticAssetList()) this.load.svg(a.key, a.file, { width: a.width, height: a.height });
      for (const a of decorAssetList()) this.load.svg(a.key, a.file, { width: a.width, height: a.height });
      for (const a of powerAssetList()) this.load.svg(a.key, a.file, { width: a.width, height: a.height });
      for (const a of mechanismAssetList()) this.load.svg(a.key, a.file, { width: a.width, height: a.height });
      for (const a of peaksAssetList()) this.load.svg(a.key, a.file, { width: a.width, height: a.height });
      for (const a of exitAssetList()) this.load.svg(a.key, a.file, { width: a.width, height: a.height });
      for (const a of peaksExtraAssetList()) this.load.svg(a.key, a.file, { width: a.width, height: a.height });
      for (const a of peaksTerrainAssetList()) this.load.svg(a.key, a.file, { width: a.width, height: a.height });
      for (const a of keepAssetList()) this.load.svg(a.key, a.file, { width: a.width, height: a.height });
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
