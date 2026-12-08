/**
 * The Arni 2 preview flag. Unreleased content (hub, shop, new worlds, goat
 * mode) is merged to main but only shown when this is on, so the live game
 * stays exactly as the kids know it until release.
 *
 *   /arni/?preview=on   turn it on (remembered on this device)
 *   /arni/?preview=off  turn it off again
 *
 * or with the dev panel's switch (devPanel.ts), which an installed app can reach.
 *
 * At release: make it default to on, then delete the checks.
 */
export const PREVIEW_KEY = "arni-preview";

export interface FlagStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

let current = false;

/** Read ?preview=on/off (remembering it) or the saved flag. Called once at boot. */
export function resolvePreview(search: string, storage: FlagStorage): boolean {
  const match = /[?&]preview=(on|off)(?:&|$)/.exec(search);
  const param = match ? match[1] : null;
  try {
    if (param === "on") storage.setItem(PREVIEW_KEY, "on");
    else if (param === "off") storage.removeItem(PREVIEW_KEY);
    current = param ? param === "on" : storage.getItem(PREVIEW_KEY) === "on";
  } catch {
    // Storage blocked: honor the URL for this visit, otherwise stay off.
    current = param === "on";
  }
  return current;
}

/** Is unreleased Arni 2 content visible? */
export function isPreview(): boolean {
  return current;
}

/** Turn the preview on or off on this device (the dev panel). Takes effect at the next boot. */
export function setPreview(storage: FlagStorage, on: boolean): void {
  try {
    if (on) storage.setItem(PREVIEW_KEY, "on");
    else storage.removeItem(PREVIEW_KEY);
  } catch {
    // Storage blocked: nothing to remember it in.
  }
}
