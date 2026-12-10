/**
 * Old pieces in new worlds (Arni 2 preview only): theme art so crumble blocks,
 * moving platforms and bounce pads, and the Spotter, Bruiser, Mush (and its
 * little splits) and Crownie, look right in `peaks`, `lagoon` and `sky`.
 *
 * A level uses them with no setup: the tileset and the minion loader pick by
 * the level's theme (`themed()` for the tiles and platforms, `minionSkin()` for
 * the minions, both in the scenes already). Put `%` (crumble), `U` (bounce),
 * `H`/`V` (moving platforms) or `s`/`b`/`m`/`c` in a World 3, 4 or 5 level's
 * rows and the right look follows. Other themes keep the live art.
 *
 * Files live in public/arni/assets/old-pieces/ and load from their own list
 * (`oldPiecesAssetList`), never the live ASSETS manifest. Each is drawn at its
 * live original's size and anchor, so physics is unchanged. Peaks' terrain
 * pieces already exist (peaksTerrainArt.ts), so they are reused, not redrawn.
 * Keys are all `old-<theme>-<piece>`.
 */
import { PEAKS_TERRAIN, type PeaksTerrainKey } from "./peaksTerrainArt.js";

export const OLD_PIECE_THEMES = ["peaks", "lagoon", "sky"] as const;
export type OldPieceTheme = (typeof OLD_PIECE_THEMES)[number];

/** Tiles and slabs: crumbly rock (`%`), the bounce pad (`U`) and the moving platform (`H`, `V`). */
export const TERRAIN_PIECES = ["crumble", "bounce", "platform"] as const;
/** Minions with a skin per theme. `miniMush` is what a beaten Mush splits into. */
export const MINION_PIECES = ["spotter", "bruiser", "mush", "miniMush", "crownie"] as const;

export type OldPiece = (typeof TERRAIN_PIECES)[number] | (typeof MINION_PIECES)[number];
export type TerrainPiece = (typeof TERRAIN_PIECES)[number];
export type MinionPiece = (typeof MINION_PIECES)[number];

/** A texture key from this module (or Peaks' terrain piece, which it reuses). */
export type OldPieceKey = `old-${OldPieceTheme}-${string}` | PeaksTerrainKey;

/** The texture for `piece` in `theme`. */
export function oldPieceArt(theme: OldPieceTheme, piece: OldPiece): OldPieceKey {
  if (theme === "peaks" && isTerrain(piece)) return PEAKS_TERRAIN[piece];
  return `old-${theme}-${piece === "miniMush" ? "minimush" : piece}`;
}

/** The drawing a piece uses: `miniMush` is the same Mush, drawn smaller. */
function fileStem(piece: OldPiece): string {
  return piece === "miniMush" ? "mush" : piece;
}

function isTerrain(piece: OldPiece): piece is TerrainPiece {
  return (TERRAIN_PIECES as readonly string[]).indexOf(piece) >= 0;
}

function isMinionPiece(kind: string): kind is MinionPiece {
  return (MINION_PIECES as readonly string[]).indexOf(kind) >= 0;
}

/** The theme's old-pieces look, or null for a theme that keeps the live art. */
export function oldPieceTheme(theme: string): OldPieceTheme | null {
  return (OLD_PIECE_THEMES as readonly string[]).indexOf(theme) >= 0 ? (theme as OldPieceTheme) : null;
}

/** The skin a minion wears in a level of `theme`, or null to keep its live look. */
export function minionSkin(kind: string, theme: string): OldPieceKey | null {
  const t = oldPieceTheme(theme);
  return t && isMinionPiece(kind) ? oldPieceArt(t, kind) : null;
}

/** The lagoon's and sky's terrain art, for `themed()`'s maps. Peaks' is in PEAKS_TERRAIN already. */
export const OLD_TERRAIN: Record<"lagoon" | "sky", Record<TerrainPiece, OldPieceKey>> = {
  lagoon: { crumble: oldPieceArt("lagoon", "crumble"), bounce: oldPieceArt("lagoon", "bounce"), platform: oldPieceArt("lagoon", "platform") },
  sky: { crumble: oldPieceArt("sky", "crumble"), bounce: oldPieceArt("sky", "bounce"), platform: oldPieceArt("sky", "platform") },
};

export interface OldPieceAsset {
  key: OldPieceKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Full sizes of the live originals (assets.ts), which every skin matches. */
const SIZE: Record<OldPiece, [number, number]> = {
  crumble: [64, 64],
  bounce: [64, 64],
  platform: [128, 28],
  spotter: [56, 72],
  bruiser: [72, 80],
  mush: [64, 56],
  miniMush: [40, 35],
  crownie: [80, 56],
};

const ALL_PIECES: readonly OldPiece[] = [...TERRAIN_PIECES, ...MINION_PIECES];

/** Every new texture with its file and size, ready for a loader (Peaks' terrain is in peaksTerrainAssetList). */
export function oldPiecesAssetList(): OldPieceAsset[] {
  const out: OldPieceAsset[] = [];
  for (const theme of OLD_PIECE_THEMES) {
    for (const piece of ALL_PIECES) {
      if (theme === "peaks" && isTerrain(piece)) continue;
      const [width, height] = SIZE[piece];
      out.push({ key: oldPieceArt(theme, piece), file: `old-pieces/${theme}-${fileStem(piece)}.svg`, width, height });
    }
  }
  return out;
}
