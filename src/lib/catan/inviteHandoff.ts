import type { InstallPlatform } from "../pwa/installPlatform.js";
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from "./roomCode.js";

const SHORT_CODE = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);

/**
 * Issue #12: on iOS an invite link or QR scan always opens Safari, never the
 * installed home-screen app, and the two don't share storage. So when a phone
 * opens an invite in the browser, tell them to open the app and enter the
 * room code there (or install it first) before joining here.
 */
export function showsInviteHandoff(opts: {
  /** The invite's parsed code. Only a short code is worth typing into the app (not a legacy UUID). */
  roomCode: string | null;
  installed: boolean;
  platform: InstallPlatform;
  /** The player chose "Continue in browser" before. */
  skipped: boolean;
}): boolean {
  return (
    opts.roomCode !== null &&
    SHORT_CODE.test(opts.roomCode) &&
    !opts.installed &&
    opts.platform !== "desktop" &&
    !opts.skipped
  );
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
