/**
 * Art for Arni 2's new tiles and gadgets (keys, locked doors, switches,
 * gates, snow and sand; preview only):
 * loaded from mechanismAssetList, never the live manifest. Kept apart from
 * mechanisms.ts so assets.ts can name the textures without a cycle.
 */
export const MECH_ART = {
  key: "mech-key",
  switchOff: "mech-switch-off",
  switchOn: "mech-switch-on",
  lockedDoor: "mech-locked-door",
  switchGate: "mech-gate",
  switchGateOpen: "mech-gate-open",
  snow: "tile-snow",
  sand: "tile-sand",
} as const;
export type MechArtKey = (typeof MECH_ART)[keyof typeof MECH_ART];
