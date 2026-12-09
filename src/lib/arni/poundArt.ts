/**
 * Art for the pound switch tile (Arni 2 preview): loaded from poundAssetList, never the live manifest.
 * Files live in public/arni/assets/pound/. Keys are all `pound-*`.
 */
export const POUND_ART = {
  /** A floor button standing proud, ready to be slammed (gates shut). */
  switchUp: "pound-switch-up",
  /** The same button pressed flat (gates open). */
  switchDown: "pound-switch-down",
} as const;
export type PoundArtKey = (typeof POUND_ART)[keyof typeof POUND_ART];

export interface PoundAsset {
  key: PoundArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every pound-switch texture with its file and size, ready for a loader (preview only). */
export function poundAssetList(): PoundAsset[] {
  return [
    { key: POUND_ART.switchUp, file: "pound/switch-up.svg", width: 64, height: 64 },
    { key: POUND_ART.switchDown, file: "pound/switch-down.svg", width: 64, height: 64 },
  ];
}
