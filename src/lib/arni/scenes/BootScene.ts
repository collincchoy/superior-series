import Phaser from "phaser";
import { ASSETS, ASSET_DIR, ASSET_KEYS, goatSkinned } from "../assets.js";
import { GOAT_SKINS, plainArniAssetList } from "../goatArt.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { WORLDS, levelsInPlay } from "../level/levels/index.js";
import { babyAssetList } from "../babyAssets.js";
import { accessoryAssetList } from "../buddyAccessories.js";
import { furnitureAssetList } from "../hubFurniture.js";
import { treatAssetList } from "../treats.js";
import { cosmeticAssetList } from "../cosmetics.js";
import { decorAssetList } from "../decorations.js";
import { powerAssetList } from "../powerups.js";
import { mechanismAssetList } from "../mechanisms.js";
import { poundAssetList } from "../poundArt.js";
import { peaksAssetList } from "../peaksArt.js";
import { exitAssetList } from "../exitArt.js";
import { peaksExtraAssetList } from "../peaksExtraArt.js";
import { peaksTerrainAssetList } from "../peaksTerrainArt.js";
import { oldPiecesAssetList } from "../oldPiecesArt.js";
import { keepAssetList } from "../keepArt.js";
import { babyArniAssetList } from "../babyArni.js";
import { megaArniAssetList } from "../megaArni.js";
import { lagoonAssetList } from "../lagoonArt.js";
import { skyAssetList } from "../skyArt.js";
import { skyMinionAssetList } from "../skyMinionArt.js";
import { plantainAssetList } from "../plantainArt.js";
import { skyRexAssetList } from "../skyRexArt.js";
import { deckAssetList } from "../airshipDeckArt.js";
import { roofAssetList } from "../airshipRoofArt.js";
import { keepExtraAssetList } from "../keepExtraArt.js";
import { scatterAssetList } from "../intro.js";
import { roccoAssetList } from "../ending.js";
import { familyAssetList } from "../familyArt.js";
import { nestKeeperAssetList } from "../nestKeeper.js";
import { brentAssetList } from "../brent.js";
import { concertAssetList } from "../concertArt.js";
import { galleryAssetList } from "../galleryArt.js";
import { perkAssetList } from "../perkArt.js";
import { hubDoorAssetList } from "../hubDoorArt.js";
import { WORLD_AREA } from "../nest.js";
import { bootLanding, landingArrival, type Landing } from "../startMenu.js";
import { goHome } from "./home.js";
import { isPreview } from "../preview.js";
import { PREVIEW_SANDBOXES, isConcertJump, isEndingJump, parseLevelJump } from "../devTools.js";
import { loadPreviewSave } from "../saveStore.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";
import { soundBank } from "./sound.js";

/** Loads every asset in the manifest, then starts the level. */
export class BootScene extends Phaser.Scene {
  /** `jump`: start in this level or sandbox instead (the dev panel, or `?level=` on the dev server). */
  constructor(
    private readonly baseUrl: string,
    private readonly jump: string | null = null,
  ) {
    super("boot");
  }

  /** Goat mode (Arni 2 preview): textures with a goat load the goat's file under their own key. */
  private goat = false;
  private reskin: ReskinData | null = null;

  init(data?: ReskinData): void {
    // reloadSkins(): drop the textures that have a goat, so preload loads them again in the new skin.
    this.reskin = data && data.reskin ? data : null;
    if (this.reskin) for (const key of Object.keys(GOAT_SKINS)) if (this.textures.exists(key)) this.textures.remove(key);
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
      for (const a of poundAssetList()) svg(a);
      for (const a of peaksAssetList()) svg(a);
      for (const a of exitAssetList()) svg(a);
      for (const a of peaksExtraAssetList()) svg(a);
      for (const a of peaksTerrainAssetList()) svg(a);
      for (const a of oldPiecesAssetList()) svg(a);
      for (const a of keepAssetList()) svg(a);
      for (const a of lagoonAssetList()) svg(a);
      for (const a of skyAssetList()) svg(a);
      for (const a of skyMinionAssetList()) svg(a);
      for (const a of plantainAssetList()) svg(a);
      for (const a of skyRexAssetList()) svg(a);
      for (const a of deckAssetList()) svg(a);
      for (const a of roofAssetList()) svg(a);
      for (const a of babyArniAssetList()) svg(a);
      for (const a of megaArniAssetList()) svg(a);
      for (const a of keepExtraAssetList()) svg(a);
      for (const a of nestKeeperAssetList()) svg(a);
      for (const a of brentAssetList()) svg(a);
      for (const a of galleryAssetList()) svg(a);
      for (const a of concertAssetList()) svg(a);
      for (const a of perkAssetList()) svg(a);
      for (const a of hubDoorAssetList()) svg(a);
      for (const a of accessoryAssetList()) svg(a);
      for (const a of furnitureAssetList()) svg(a);
      for (const a of treatAssetList()) svg(a);
      for (const a of roccoAssetList()) svg(a);
      for (const a of familyAssetList()) svg(a);
      for (const a of scatterAssetList()) if (!this.textures.exists(a.key)) svg(a);
      // Goat mode: the colours' own dino art, for the shop's colour cards.
      if (this.goat) for (const a of plainArniAssetList()) svg(a);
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
    this.registry.set(GOAT_SKIN_KEY, this.goat);
    // Dev panel: "Beat Sky Rex (play the ending)". Preview only (the ending's art only loads with it).
    if (isPreview() && !this.reskin && isEndingJump(this.jump)) {
      this.scene.start("ending", {}); // explicit: with none, a scene keeps its old data (a rewatch)
      return;
    }
    // Dev panel: "Play the concert". Preview only (its art only loads with it).
    if (isPreview() && !this.reskin && isConcertJump(this.jump)) {
      this.scene.start("concert");
      return;
    }
    // Dev jump (devTools.parseLevelJump): "3" into level 3 (Goat Keep's too, found or not), "ice" into a sandbox.
    const jump = this.jump && !this.reskin ? parseLevelJump(this.jump, levelsInPlay(isPreview(), true, true).length) : null;
    if (jump && jump.devLevel && PREVIEW_SANDBOXES.indexOf(jump.devLevel) >= 0 && !isPreview()) {
      // Its art only loads with the preview on; start normally rather than show missing textures.
      console.warn(`The ${jump.devLevel} sandbox is Arni 2's: turn the preview on`);
    } else if (jump) {
      this.scene.start("level", jump satisfies LevelStartData);
      return;
    }
    // Arni 2 preview: a launch opens the start menu. An art reload mid-visit goes where it was asked to.
    const landing = bootLanding(isPreview(), this.reskin ?? undefined);
    const hub = landingArrival(landing);
    if (hub) this.scene.start("level", { hub } satisfies LevelStartData);
    else if (landing === "menu") this.scene.start("startMenu");
    else goHome(this);
  }
}

/** Registry key: is the goat skin loaded right now (BootScene sets it)? */
export const GOAT_SKIN_KEY = "goatSkin";

/** Is the game showing goat mode's skin right now? */
export function goatSkinLoaded(scene: Phaser.Scene): boolean {
  return scene.registry.get(GOAT_SKIN_KEY) === true;
}

interface ReskinData {
  reskin: true;
  /** Where to go once reloaded. */
  to: Landing;
}

/**
 * After goat mode is switched (the hub's goat statue, a reset save): stop
 * every scene and boot again, which reloads just the textures that have a
 * goat in the new skin (everything else is still loaded) and goes to the
 * player's home screen, or where `to` says (never a dev jump). Use goatArt.needsReskin to
 * decide; whatever changes goatModeOn must end with the skin matching the save.
 */
export function reloadSkins(scene: Phaser.Scene, opts: { to?: Landing } = {}): void {
  for (const s of scene.game.scene.getScenes(false)) {
    if (s !== scene && (s.sys.isActive() || s.sys.isPaused() || s.sys.isSleeping())) scene.scene.stop(s.scene.key);
  }
  scene.scene.start("boot", { reskin: true, to: opts.to ?? "home" } satisfies ReskinData);
}
