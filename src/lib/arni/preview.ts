/**
 * The Arni 2 switch. Arni 2 (hub, shop, new worlds, goat mode) is on for
 * everyone; a device can go back to classic Arni 1, which keeps its own save:
 *
 *   /arni/?preview=off  classic Arni 1 (remembered on this device)
 *   /arni/?preview=on   back to Arni 2
 *
 * or with the dev panel's switch (devPanel.ts), which an installed app can reach.
 *
 * It was the preview flag, off by default, until release, so the code still
 * says "preview" for Arni 2. Deleting the classic code paths is a later cleanup.
 */
export const PREVIEW_KEY = "arni-preview";

export interface FlagStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

let current = false;

/** Read ?preview=on/off (remembering it) or the saved switch. Called once at boot. */
export function resolvePreview(search: string, storage: FlagStorage): boolean {
  const match = /[?&]preview=(on|off)(?:&|$)/.exec(search);
  const param = match ? match[1] : null;
  if (param) setPreview(storage, param === "on");
  try {
    current = param ? param === "on" : storage.getItem(PREVIEW_KEY) !== "off";
  } catch {
    current = true; // Storage blocked: Arni 2, like everyone.
  }
  return current;
}

/** Is Arni 2 on (not classic Arni 1)? */
export function isPreview(): boolean {
  return current;
}

/** Switch this device to Arni 2 or back to classic Arni 1. Takes effect at the next boot. */
export function setPreview(storage: FlagStorage, on: boolean): void {
  try {
    if (on) storage.removeItem(PREVIEW_KEY);
    else storage.setItem(PREVIEW_KEY, "off");
  } catch {
    // Storage blocked: nothing to remember it in.
  }
}
