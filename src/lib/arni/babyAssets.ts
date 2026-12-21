/**
 * The baby dino art the game loads (Arni 2 preview only): each baby's sprite
 * and the egg shells for the hatch, for the areas whose worlds exist. The SVGs
 * are generated (scripts/arni/build-babies.ts) into assets/babies/.
 *
 * They're rasterized big (babies 192px, shells 3×) for the hatch close-up;
 * the hub draws babies at a third of that.
 */
import { AREA_SPECIES, babiesIn, type BabyArea, type Rarity, type SpecialBabyId } from "./babies.js";
import { FAMILY_ART, type FamilyArtKey } from "./familyArt.js";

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

/** The special-edition buddies wear the credits' pixel people, which are loaded already: standing, and two walking frames. */
const SPECIAL_ART: Record<SpecialBabyId, { stand: FamilyArtKey; walk: readonly FamilyArtKey[] }> = {
  madi: { stand: FAMILY_ART.madiStand, walk: [FAMILY_ART.madiWalk1, FAMILY_ART.madiWalk2] },
  ella: { stand: FAMILY_ART.ellaStand, walk: [FAMILY_ART.ellaWalk1, FAMILY_ART.ellaWalk2] },
  makayla: { stand: FAMILY_ART.makaylaStand, walk: [FAMILY_ART.makaylaWalk1, FAMILY_ART.makaylaWalk2] },
};
/** A pixel person drawn 1:1 with a baby this many px across is as tall as the baby (their canvas is mostly empty above). */
const SPECIAL_LOAD_SIZE = 256;

const special = (id: string) => (Object.prototype.hasOwnProperty.call(SPECIAL_ART, id) ? SPECIAL_ART[id as SpecialBabyId] : null);

/** A buddy's standing sprite. */
export function babyKey(id: string): string {
  const s = special(id);
  return s ? s.stand : `baby-${id}`;
}

/** Its walking frames, or null: the babies glide and hop on their one sprite. */
export function walkKeys(id: string): readonly string[] | null {
  const s = special(id);
  return s ? s.walk : null;
}

/** The scale that draws this buddy's sprite `px` tall (a pixel person as tall as a baby would be). Feet are at the bottom edge either way. */
export function babyScale(id: string, px: number): number {
  return px / (special(id) ? SPECIAL_LOAD_SIZE : BABY_LOAD_SIZE);
}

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
