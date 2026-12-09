/**
 * How this device installs a PWA to the home screen, which decides what the
 * install guide says. Ported from nats-hunt (PR #52):
 * - `android`: Chrome/Edge/Samsung can install natively (`beforeinstallprompt`);
 *   others (e.g. Firefox) via the browser menu.
 * - `ios-safari` / `ios-other`: no install API on iOS, only the Share sheet's
 *   "Add to Home Screen" (third-party iOS browsers only since iOS 16.4).
 * - `in-app`: an app's embedded browser (Instagram, Messenger, Android WebView),
 *   which can't install at all; the link has to be opened in a real browser.
 * - `desktop`: anything else; no auto-prompt there.
 *
 * Plain code only: Arni's page loads this on Safari 12 (see buildTarget.test.ts).
 */
export type InstallPlatform = "ios-safari" | "ios-other" | "android" | "in-app" | "desktop";

/** The installable apps on this site. They share one origin, so dismissals are kept per app. */
export type InstallAppId = "catan" | "arni";

const IN_APP_BROWSER =
  /FBAN|FBAV|FB_IAB|Instagram|\bLine\/|Snapchat|TikTok|musical_ly|MicroMessenger|; wv\)/i;
const IOS_DEVICE = /iPhone|iPad|iPod/;
const IOS_THIRD_PARTY_BROWSER = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA\//;

export function detectInstallPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  if (IN_APP_BROWSER.test(userAgent)) return "in-app";

  // iPadOS 13+ Safari requests the desktop site by default and reports a Mac UA;
  // touch support is what gives it away (Macs report 0 touch points).
  const isIOS = IOS_DEVICE.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  if (isIOS) {
    if (IOS_THIRD_PARTY_BROWSER.test(userAgent)) return "ios-other";
    // Safari (and Chrome/Firefox/Google on iOS) send a "Safari/" token; app web views
    // without a marker of their own (Gmail, Slack, LinkedIn) don't, and can't install.
    // A home-screen app lacks it too, but the guide never shows there (isStandalone).
    return /Safari\//.test(userAgent) ? "ios-safari" : "in-app";
  }

  if (/Android/.test(userAgent)) return "android";
  return "desktop";
}

/** The current browser's platform, read from `navigator`. */
export function currentInstallPlatform(): InstallPlatform {
  if (typeof navigator === "undefined") return "desktop";
  return detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints || 0);
}

/** The bits of `window` that standalone detection reads (injectable for tests). */
export interface DisplayEnv {
  matchMedia?: (query: string) => { matches: boolean };
  /** iOS Safari's non-standard `navigator.standalone`. */
  navigator?: Navigator | { standalone?: boolean };
  /** Tells a Fullscreen-API session (which also matches `display-mode: fullscreen`) from an installed app. */
  document?: { fullscreenElement?: unknown };
}

// Catan installs as `standalone`; Arni as `fullscreen` (with standalone as its fallback).
// `fullscreen` also matches a tab in Fullscreen-API fullscreen, so it only counts outside one.

/** Whether the page is running as an installed app (launched from the home screen). */
export function isStandalone(
  env: DisplayEnv | undefined = typeof window === "undefined" ? undefined : window,
): boolean {
  if (!env) return false;
  // Older iOS predates the display-mode media query and only exposes this.
  const nav = env.navigator;
  if (nav && "standalone" in nav && nav.standalone === true) return true;
  const matchMedia = env.matchMedia;
  if (!matchMedia) return false;
  if (matchMedia("(display-mode: standalone)").matches) return true;
  const inFullscreenApi = !!(env.document && env.document.fullscreenElement);
  return !inFullscreenApi && matchMedia("(display-mode: fullscreen)").matches;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

// Reading window.localStorage itself throws when storage is blocked, so it's read lazily inside try.
const defaultStorage = (): StorageLike => window.localStorage;

export function dismissalKey(appId: InstallAppId): string {
  return `superior-series:install-dismissed:${appId}`;
}

/** Whether this browser has dismissed the app's auto-opening install guide (a per-device preference). */
export function hasDismissedInstall(appId: InstallAppId, storage: () => StorageLike = defaultStorage): boolean {
  try {
    return storage().getItem(dismissalKey(appId)) === "true";
  } catch {
    // Storage unavailable: treat as dismissed so the guide doesn't reopen on every load.
    return true;
  }
}

export function markInstallDismissed(appId: InstallAppId, storage: () => StorageLike = defaultStorage): void {
  try {
    storage().setItem(dismissalKey(appId), "true");
  } catch {
    // Storage unavailable (private mode, blocked site data): it just won't be remembered.
  }
}
