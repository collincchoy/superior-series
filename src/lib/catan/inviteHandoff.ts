import type { InstallPlatform } from "../pwa/installPlatform.js";

/**
 * Issue #12: on iOS an invite link or QR scan always opens Safari, never the
 * installed home-screen app, and the two don't share storage. So when a phone
 * opens an invite in the browser, offer to hand the room code over to the app
 * (copy it, open the app, Paste invite) before joining here.
 */
export function showsInviteHandoff(opts: {
  roomCode: string | null;
  installed: boolean;
  platform: InstallPlatform;
  /** The player chose "Continue in browser" before. */
  skipped: boolean;
}): boolean {
  return opts.roomCode !== null && !opts.installed && opts.platform !== "desktop" && !opts.skipped;
}

export const INVITE_HANDOFF_SKIPPED_KEY = "catan:invite-handoff-skipped";

interface HandoffStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStorage(): HandoffStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function hasSkippedInviteHandoff(storage: HandoffStorage | null = browserStorage()): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(INVITE_HANDOFF_SKIPPED_KEY) === "true";
  } catch {
    return false;
  }
}

export function markInviteHandoffSkipped(storage: HandoffStorage | null = browserStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(INVITE_HANDOFF_SKIPPED_KEY, "true");
  } catch {
    // Blocked storage: the handoff just shows again next time.
  }
}
