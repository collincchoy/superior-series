import { ASSETS, type Theme } from "./assets.js";
import { PEAKS_ART, peaksAssetList } from "./peaksArt.js";
import { PEAKS_EXTRA_ART, peaksExtraAssetList } from "./peaksExtraArt.js";
import { KEEP_ART, keepAssetList } from "./keepArt.js";
import { LAGOON_ART, lagoonAssetList } from "./lagoonArt.js";
import { PLANTAIN_ART, plantainAssetList } from "./plantainArt.js";
import { SKY_ART, skyAssetList } from "./skyArt.js";
import { SKY_REX_ART, skyRexAssetList } from "./skyRexArt.js";
import { GALLERY_ART, galleryAssetList } from "./galleryArt.js";

/** A level's own backdrop, in place of its theme's (Arni 2 preview levels only). */
export type BackdropId = "climb" | "cave" | "skyTall";

export interface Backdrop {
  /** Full-screen, fixed behind everything (origin 0,0). */
  sky: string;
  /** The far strip that scrolls slowly (origin 0,1), tiling sideways. */
  far: string;
  farHeight: number;
  /** The far strip is a screen-high layer that tiles vertically and scrolls with the camera (tall sky levels). */
  tileY?: boolean;
}

function heightOf(key: string): number {
  for (const a of [...peaksAssetList(), ...peaksExtraAssetList(), ...keepAssetList(), ...lagoonAssetList(), ...plantainAssetList(), ...skyAssetList()]) if (a.key === key) return a.height;
  for (const a of skyRexAssetList()) if (a.key === key) return a.height;
  for (const a of galleryAssetList()) if (a.key === key) return a.height;
  return key in ASSETS ? ASSETS[key as keyof typeof ASSETS].height : 0;
}

const make = (sky: string, far: string): Backdrop => ({ sky, far, farHeight: heightOf(far) });

/** What's behind a level: its theme's sky and hills, or its own (a climb's cliff, a cave). */
export function backdropFor(theme: Theme, own?: BackdropId): Backdrop {
  if (theme === "factory") return make("bg-factory-wall", "bg-factory");
  if (theme === "volcano") return make("bg-sky", "bg-jungle");
  if (theme === "keep") return make(KEEP_ART.bgSky, KEEP_ART.bgWalls);
  if (theme === "lagoon") return make(LAGOON_ART.bgSky, LAGOON_ART.bgReef);
  if (theme === "ship") return make(PLANTAIN_ART.bgSky, PLANTAIN_ART.bgShips);
  if (theme === "sky") return own === "skyTall" ? { ...make(SKY_ART.bgSky, SKY_ART.bgCloudsTall), tileY: true } : make(SKY_ART.bgSky, SKY_ART.bgClouds);
  if (theme === "airship") return make(SKY_REX_ART.bgSky, SKY_REX_ART.bgClouds);
  if (theme === "sunflowers") return make(GALLERY_ART.bgSunSky, GALLERY_ART.bgSunFlowers);
  if (theme === "starry") return make(GALLERY_ART.bgNightSky, GALLERY_ART.bgNightVillage);
  if (own === "climb") return make(PEAKS_ART.bgSky, PEAKS_EXTRA_ART.bgClimb);
  if (own === "cave") return make(PEAKS_EXTRA_ART.bgCave, PEAKS_EXTRA_ART.bgCaveFar);
  return make(PEAKS_ART.bgSky, PEAKS_ART.bgMountains);
}
