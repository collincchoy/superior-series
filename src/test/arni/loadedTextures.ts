/** The texture keys the credits can use: the live manifest plus the preview lists they draw from. */
import { ASSETS } from "../../lib/arni/assets.js";
import { roccoAssetList } from "../../lib/arni/ending.js";
import { familyAssetList } from "../../lib/arni/familyArt.js";
import { keepAssetList } from "../../lib/arni/keepArt.js";
import { lagoonAssetList } from "../../lib/arni/lagoonArt.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { plantainAssetList } from "../../lib/arni/plantainArt.js";
import { skyMinionAssetList } from "../../lib/arni/skyMinionArt.js";
import { skyRexAssetList } from "../../lib/arni/skyRexArt.js";

export function loadedTextures(): Set<string> {
  const lists: { key: string }[][] = [roccoAssetList(), familyAssetList(), keepAssetList(), lagoonAssetList(), peaksAssetList(), plantainAssetList(), skyMinionAssetList(), skyRexAssetList()];
  const keys: string[] = Object.keys(ASSETS);
  for (const l of lists) for (const a of l) keys.push(a.key);
  return new Set(keys);
}
