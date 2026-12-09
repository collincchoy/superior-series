import { describe, it, expect } from "vitest";
import {
  INVITE_HANDOFF_SKIPPED_KEY,
  hasSkippedInviteHandoff,
  markInviteHandoffSkipped,
  showsInviteHandoff,
} from "../../lib/catan/inviteHandoff.js";

/** Issue #12: an invite link opened in a phone's browser, not the installed app. */
describe("showsInviteHandoff", () => {
  const base = { roomCode: "K7QM", installed: false, platform: "ios-safari" as const, skipped: false };

  it("shows when a phone opens an invite link in the browser", () => {
    expect(showsInviteHandoff(base)).toBe(true);
    expect(showsInviteHandoff({ ...base, platform: "android" })).toBe(true);
    expect(showsInviteHandoff({ ...base, platform: "in-app" })).toBe(true);
  });

  it("never shows inside the installed app", () => {
    expect(showsInviteHandoff({ ...base, installed: true })).toBe(false);
  });

  it("only shows for a short code someone can type into the app", () => {
    expect(showsInviteHandoff({ ...base, roomCode: "hello" })).toBe(false);
    expect(showsInviteHandoff({ ...base, roomCode: "3f2a9c1e-1b2c-4d5e-8f90-123456789abc" })).toBe(false);
  });

  it("doesn't show without a room code, on desktop, or after choosing the browser", () => {
    expect(showsInviteHandoff({ ...base, roomCode: null })).toBe(false);
    expect(showsInviteHandoff({ ...base, platform: "desktop" })).toBe(false);
    expect(showsInviteHandoff({ ...base, skipped: true })).toBe(false);
  });
});

describe("invite handoff skip memory", () => {
  function memory() {
    const data: Record<string, string> = {};
    return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
  }

  it("remembers choosing to play in the browser", () => {
    const s = memory();
    expect(hasSkippedInviteHandoff(s)).toBe(false);
    markInviteHandoffSkipped(s);
    expect(hasSkippedInviteHandoff(s)).toBe(true);
    expect(s.data[INVITE_HANDOFF_SKIPPED_KEY]).toBe("true");
  });

  it("shows the handoff when storage is missing or blocked", () => {
    expect(hasSkippedInviteHandoff(null)).toBe(false);
    const blocked = {
      getItem: (): string | null => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(hasSkippedInviteHandoff(blocked)).toBe(false);
    expect(() => markInviteHandoffSkipped(blocked)).not.toThrow();
  });
});
