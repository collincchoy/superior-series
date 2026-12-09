import { describe, it, expect } from "vitest";
import {
  installGuideContent,
  shouldAutoOpen,
  showsInstallButton,
  type Segment,
} from "../../lib/pwa/installGuideContent.js";
import type { InstallPlatform } from "../../lib/pwa/installPlatform.js";

const PLATFORMS: InstallPlatform[] = ["ios-safari", "ios-other", "android", "in-app", "desktop"];

function text(segments: Segment[]): string {
  return segments.map((s) => (typeof s === "string" ? s : "b" in s ? s.b : `[${s.glyph}]`)).join("");
}

describe("installGuideContent", () => {
  it("offers a single native Install button whenever the browser can prompt", () => {
    for (const p of PLATFORMS) expect(installGuideContent(p, true).kind).toBe("native");
  });

  it("walks iOS Safari through Share → Add to Home Screen → Add", () => {
    const c = installGuideContent("ios-safari", false);
    if (c.kind !== "steps") throw new Error("expected steps");
    expect(c.steps.map(text)).toEqual([
      expect.stringContaining("[share]"),
      expect.stringContaining("Add to Home Screen"),
      expect.stringContaining("Add"),
    ]);
    // iOS 26/27 hide Share behind ••• or the page menu.
    expect(text(c.steps[0])).toContain("[more-h]");
    expect(text(c.steps[0])).toContain("[page-menu]");
    expect(c.copyLink).toBe(false);
  });

  it("gives iOS Chrome/Firefox the address-bar Share steps plus a Safari fallback and copy link", () => {
    const c = installGuideContent("ios-other", false);
    if (c.kind !== "steps") throw new Error("expected steps");
    expect(text(c.steps[0])).toContain("[share]");
    expect(c.note).toMatch(/Safari/);
    expect(c.copyLink).toBe(true);
  });

  it("tells in-app browsers to open the page in a real browser", () => {
    const c = installGuideContent("in-app", false);
    if (c.kind !== "steps") throw new Error("expected steps");
    expect(c.lead).toMatch(/inside another app/);
    expect(c.steps.map(text).join(" ")).toContain("Open in browser");
    expect(c.copyLink).toBe(true);
  });

  it("uses the ⋮ menu on Android browsers without a native prompt", () => {
    const c = installGuideContent("android", false);
    if (c.kind !== "steps") throw new Error("expected steps");
    expect(text(c.steps[0])).toContain("[more-v]");
  });

  it("sends desktop visitors to their phone", () => {
    const c = installGuideContent("desktop", false);
    if (c.kind !== "steps") throw new Error("expected steps");
    expect(c.steps).toEqual([]);
    expect(c.lead).toMatch(/phone/);
    expect(c.copyLink).toBe(true);
  });
});

describe("shouldAutoOpen", () => {
  const base = { autoOpen: true, installed: false, platform: "ios-safari" as const, dismissed: false };

  it("opens once on a phone that hasn't installed or dismissed", () => {
    expect(shouldAutoOpen(base)).toBe(true);
  });

  it("never opens by itself when installed, dismissed, on desktop, or not asked to", () => {
    expect(shouldAutoOpen({ ...base, installed: true })).toBe(false);
    expect(shouldAutoOpen({ ...base, dismissed: true })).toBe(false);
    expect(shouldAutoOpen({ ...base, platform: "desktop" })).toBe(false);
    expect(shouldAutoOpen({ ...base, autoOpen: false })).toBe(false);
  });
});

describe("showsInstallButton", () => {
  it("hides once installed", () => {
    expect(showsInstallButton({ installed: true, platform: "android", canPromptNatively: true })).toBe(false);
  });

  it("shows on phones and tablets", () => {
    for (const p of ["ios-safari", "ios-other", "android", "in-app"] as const) {
      expect(showsInstallButton({ installed: false, platform: p, canPromptNatively: false })).toBe(true);
    }
  });

  it("shows on desktop only when the browser offers its native dialog", () => {
    expect(showsInstallButton({ installed: false, platform: "desktop", canPromptNatively: false })).toBe(false);
    expect(showsInstallButton({ installed: false, platform: "desktop", canPromptNatively: true })).toBe(true);
  });
});
