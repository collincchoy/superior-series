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
  // A taller door is a stack of pieces that read as one gate; only one piece carries the lock.
  lockedDoorTop: "mech-locked-door-top",
  lockedDoorMid: "mech-locked-door-mid",
  lockedDoorBottom: "mech-locked-door-bottom",
  lockedDoorLockMid: "mech-locked-door-lock-mid",
  lockedDoorLockBottom: "mech-locked-door-lock-bottom",
  switchGate: "mech-gate",
  switchGateOpen: "mech-gate-open",
  snow: "tile-snow",
  sand: "tile-sand",
} as const;
export type MechArtKey = (typeof MECH_ART)[keyof typeof MECH_ART];
