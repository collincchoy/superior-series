/**
 * The baby dino art the game loads (Arni 2 preview only): each baby's sprite
 * and the egg shells for the hatch, for the areas whose worlds exist. The SVGs
 * are generated (scripts/arni/build-babies.ts) into assets/babies/.
 *
 * They're rasterized big (babies 192px, shells 3×) for the hatch close-up;
 * the hub draws babies at a third of that.
 */
import { AREA_SPECIES, babiesIn, type BabyArea, type Rarity } from "./babies.js";

export interface BabyAsset {
  key: string;
  /** Path under the asset dir. */
  file: string;
  width: number;
  height: number;
}

/** Loaded size of a baby sprite (the art is 64×64). */
export const BABY_LOAD_SIZE = 192;
/** Shells are 44×52 art, loaded at 3×. */
export const SHELL_SCALE = 3;

export const babyKey = (id: string): string => `baby-${id}`;

export interface ShellKeys {
  whole: string;
  top: string;
  bottom: string;
}

function shellFile(area: BabyArea, rarity: Rarity): string {
  return rarity === "rare" || rarity === "super" ? `egg-${area}-${rarity}` : `egg-${area}`;
}

/** The shell (and its two halves) for a baby of this area and rarity. */
export function shellKeys(area: BabyArea, rarity: Rarity): ShellKeys {
  const f = shellFile(area, rarity);
  return { whole: `shell-${f}`, top: `shell-${f}-top`, bottom: `shell-${f}-bottom` };
}

export const CRACK_KEYS = ["shell-egg-crack-1", "shell-egg-crack-2"] as const;

export function babyAssetList(areas: readonly BabyArea[]): BabyAsset[] {
  const out: BabyAsset[] = [];
  const shell = (name: string) => out.push({ key: `shell-${name}`, file: `babies/${name}.svg`, width: 44 * SHELL_SCALE, height: 52 * SHELL_SCALE });
  for (const area of areas) {
    for (const b of babiesIn(area)) out.push({ key: babyKey(b.id), file: `babies/${b.id}.svg`, width: BABY_LOAD_SIZE, height: BABY_LOAD_SIZE });
    for (const r of ["common", "rare", "super"] as const) {
      const f = shellFile(area, r);
      shell(f);
      shell(`${f}-top`);
      shell(`${f}-bottom`);
    }
    // Buddy Book: an unhatched baby's slot
    const sp = AREA_SPECIES[area];
    out.push({ key: `silhouette-${sp}`, file: `babies/silhouette-${sp}.svg`, width: BABY_LOAD_SIZE, height: BABY_LOAD_SIZE });
  }
  shell("egg-crack-1");
  shell("egg-crack-2");
  return out;
}
