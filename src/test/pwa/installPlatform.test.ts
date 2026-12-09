import { describe, it, expect } from "vitest";
import {
  detectInstallPlatform,
  dismissalKey,
  hasDismissedInstall,
  isStandalone,
  markInstallDismissed,
  type StorageLike,
} from "../../lib/pwa/installPlatform.js";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1",
  iphoneFirefox:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15",
  iphoneInstagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 339.0.3.12.91 (iPhone15,2; iOS 17_5; en_US; en; scale=3.00; 1179x2556; 624578034)",
  iphoneMessenger:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/466.0.0.36.109;FBBV/612345678]",
  // The old family iPad: iPadOS 12 still sends an iPad UA.
  ipadSafari12:
    "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1",
  ipadDesktopMode:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  androidWebView:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36",
  // Gmail/Slack/LinkedIn's iOS in-app browsers: a WKWebView with no "Safari/" token and no app marker.
  iphoneGmail:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  macChrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
};

describe("detectInstallPlatform", () => {
  it("recognizes Safari on iPhone and on the old iPadOS 12 iPad", () => {
    expect(detectInstallPlatform(UA.iphoneSafari)).toBe("ios-safari");
    expect(detectInstallPlatform(UA.ipadSafari12)).toBe("ios-safari");
  });

  it("recognizes other iOS browsers (Chrome, Firefox) as ios-other", () => {
    expect(detectInstallPlatform(UA.iphoneChrome)).toBe("ios-other");
    expect(detectInstallPlatform(UA.iphoneFirefox)).toBe("ios-other");
  });

  it("recognizes in-app browsers, which can't install at all", () => {
    expect(detectInstallPlatform(UA.iphoneInstagram)).toBe("in-app");
    expect(detectInstallPlatform(UA.iphoneMessenger)).toBe("in-app");
    expect(detectInstallPlatform(UA.androidWebView)).toBe("in-app");
  });

  it("treats an iOS web view without Safari's token (Gmail, Slack) as in-app", () => {
    expect(detectInstallPlatform(UA.iphoneGmail)).toBe("in-app");
  });

  it("recognizes Android browsers", () => {
    expect(detectInstallPlatform(UA.androidChrome)).toBe("android");
  });

  it("treats an iPad requesting the desktop site (Mac UA + touch) as iOS Safari", () => {
    expect(detectInstallPlatform(UA.ipadDesktopMode, 5)).toBe("ios-safari");
  });

  it("treats a real Mac (no touch) as desktop", () => {
    expect(detectInstallPlatform(UA.ipadDesktopMode, 0)).toBe("desktop");
    expect(detectInstallPlatform(UA.macChrome)).toBe("desktop");
  });
});

describe("isStandalone", () => {
  const displayMode = (mode: string | null) => (query: string) => ({
    matches: mode !== null && query === `(display-mode: ${mode})`,
  });

  it("is false in a regular browser tab", () => {
    expect(isStandalone({ matchMedia: displayMode(null), navigator: {} })).toBe(false);
  });

  it("is true when launched from the home screen (Catan: display standalone)", () => {
    expect(isStandalone({ matchMedia: displayMode("standalone"), navigator: {} })).toBe(true);
  });

  it("is true for an app installed with display fullscreen (Arni on Android)", () => {
    expect(isStandalone({ matchMedia: displayMode("fullscreen"), navigator: {} })).toBe(true);
  });

  it("is false for a tab in Fullscreen-API fullscreen, and for minimal-ui", () => {
    expect(
      isStandalone({ matchMedia: displayMode("fullscreen"), navigator: {}, document: { fullscreenElement: {} } }),
    ).toBe(false);
    expect(isStandalone({ matchMedia: displayMode("minimal-ui"), navigator: {} })).toBe(false);
  });

  it("is true on older iOS, which only reports navigator.standalone", () => {
    expect(isStandalone({ navigator: { standalone: true } })).toBe(true);
  });

  it("is false without a window (server render)", () => {
    expect(isStandalone(undefined)).toBe(false);
  });
});

function memory(): StorageLike & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

describe("install dismissal", () => {
  it("defaults to not dismissed and remembers dismissal", () => {
    const s = memory();
    expect(hasDismissedInstall("catan", () => s)).toBe(false);
    markInstallDismissed("catan", () => s);
    expect(hasDismissedInstall("catan", () => s)).toBe(true);
  });

  it("keeps each app's dismissal separate (Catan and Arni share one origin)", () => {
    const s = memory();
    markInstallDismissed("catan", () => s);
    expect(hasDismissedInstall("arni", () => s)).toBe(false);
    expect(dismissalKey("catan")).not.toBe(dismissalKey("arni"));
  });

  it("fails closed (reports dismissed) if storage throws, so the prompt can't nag every load", () => {
    const blocked = () => {
      throw new Error("SecurityError");
    };
    expect(hasDismissedInstall("arni", blocked)).toBe(true);
    expect(() => markInstallDismissed("arni", blocked)).not.toThrow();
  });
});
