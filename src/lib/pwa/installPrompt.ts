import { isStandalone } from "./installPlatform.js";

/** Chromium's non-standard install event (Android Chrome/Edge/Samsung, desktop Chrome). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface InstallState {
  /** The browser offered its one-tap install dialog, which `promptInstall()` can show. */
  canPromptNatively: boolean;
  /** Running as the installed app, or installed during this visit. */
  installed: boolean;
}

// Module-level store: `beforeinstallprompt` can fire soon after load, before
// whatever shows the install UI exists, so it's captured once per page and
// read by any UI through getInstallState/subscribeInstallState.
let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
let listening: EventTarget | null = null;
const subscribers: Array<() => void> = [];

function notify() {
  subscribers.slice().forEach((fn) => fn());
}

export function getInstallState(): InstallState {
  return { canPromptNatively: deferred !== null, installed };
}

export function subscribeInstallState(fn: () => void): () => void {
  subscribers.push(fn);
  return () => {
    const i = subscribers.indexOf(fn);
    if (i >= 0) subscribers.splice(i, 1);
  };
}

function onBeforeInstallPrompt(event: Event) {
  // Suppress Chrome's own mini-infobar; the guide replays this event from its Install button.
  event.preventDefault();
  deferred = event as BeforeInstallPromptEvent;
  notify();
}

function onAppInstalled() {
  deferred = null;
  installed = true;
  notify();
}

/**
 * Starts capturing the browser's install events (once per page; later calls
 * are no-ops). Returns a cleanup that stops listening.
 */
export function listenForInstallPrompt(target: EventTarget = window): () => void {
  if (listening) return () => {};
  if (!installed) installed = isStandalone();
  listening = target;
  target.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  target.addEventListener("appinstalled", onAppInstalled);
  return () => {
    target.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    target.removeEventListener("appinstalled", onAppInstalled);
    if (listening === target) listening = null;
  };
}

/** Shows the browser's native install dialog, if it offered one. */
export async function promptInstall(): Promise<void> {
  const prompt = deferred;
  if (!prompt) return;
  // The deferred event is single-use.
  deferred = null;
  notify();
  await prompt.prompt();
  const choice = await prompt.userChoice;
  if (choice.outcome === "accepted") {
    installed = true;
    notify();
  }
}

export function resetInstallPromptForTests(isInstalled: boolean) {
  deferred = null;
  installed = isInstalled;
  subscribers.length = 0;
}
