/**
 * One-run treats from Barnaby's shop (Arni 2 Milestone 7.6, preview only): a
 * feather that catches one fall, and a heart snack that adds a heart. Bought,
 * held (at most one of each, saved in the preview save), then spent on the next
 * level entered, win or lose. Pure: LevelScene applies them.
 */
import { catchFall, type PerkState } from "./buddy.js";
import type { SaveData, Treats } from "./save.js";

/** What a level run has from its treats. */
export interface RunTreats {
  /** A feather is ready to catch a fall. */
  feather: boolean;
  /** The heart snack's extra heart (applied by startHealth). */
  snack: boolean;
}

export const NO_RUN_TREATS: RunTreats = { feather: false, snack: false };

/** Enter a level: the held treats go to the run and leave the save. The same save object when none were held. */
export function enterLevel(s: SaveData): { run: RunTreats; save: SaveData } {
  const t: Treats = s.treats;
  if (!t.feather && !t.heart) return { run: NO_RUN_TREATS, save: s };
  return { run: { feather: t.feather, snack: t.heart }, save: { ...s, treats: { feather: false, heart: false } } };
}

export type CatchBy = "buddy" | "feather";

/**
 * Arni fell out of the world: a pterodactyl buddy's catch goes first (it can
 * come back at a checkpoint), then the feather. A catch is only spent when it
 * really puts him back (`spot` is the safe spot, or null for none).
 */
export function catchWithTreat(
  st: PerkState,
  feather: boolean,
  spot: { tx: number; ty: number } | null,
): { state: PerkState; feather: boolean; spot: { tx: number; ty: number } | null; by: CatchBy | null } {
  const c = catchFall(st, spot);
  if (c.spot) return { state: c.state, feather, spot: c.spot, by: "buddy" };
  if (feather && spot) return { state: st, feather: false, spot, by: "feather" };
  return { state: st, feather, spot: null, by: null };
}

export interface TreatAsset {
  key: string;
  file: string;
  width: number;
  height: number;
}

/** The shop cards' pictures of the treats (preview only). */
export function treatAssetList(): TreatAsset[] {
  return [
    { key: "shop-treat-feather", file: "treats/feather.svg", width: 64, height: 64 },
    { key: "shop-treat-heart", file: "treats/heart.svg", width: 64, height: 64 },
  ];
}
