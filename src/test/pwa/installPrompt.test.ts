import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  getInstallState,
  listenForInstallPrompt,
  promptInstall,
  resetInstallPromptForTests,
  subscribeInstallState,
} from "../../lib/pwa/installPrompt.js";

interface FakePromptEvent extends Event {
  prompt: ReturnType<typeof vi.fn<() => Promise<void>>>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function fireBeforeInstallPrompt(target: EventTarget, outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as FakePromptEvent;
  event.prompt = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome });
  target.dispatchEvent(event);
  return event;
}

describe("install prompt store", () => {
  let target: EventTarget;
  let stop: () => void;

  beforeEach(() => {
    resetInstallPromptForTests(false);
    target = new EventTarget();
    stop = listenForInstallPrompt(target);
  });

  afterEach(() => stop());

  it("can't prompt natively until the browser offers it", () => {
    expect(getInstallState()).toEqual({ canPromptNatively: false, installed: false });
  });

  it("captures beforeinstallprompt, suppressing Chrome's own mini-infobar", () => {
    const event = fireBeforeInstallPrompt(target);
    expect(event.defaultPrevented).toBe(true);
    expect(getInstallState().canPromptNatively).toBe(true);
  });

  it("notifies subscribers, and stops after unsubscribing", () => {
    const seen = vi.fn();
    const unsubscribe = subscribeInstallState(seen);
    fireBeforeInstallPrompt(target);
    expect(seen).toHaveBeenCalledTimes(1);
    unsubscribe();
    target.dispatchEvent(new Event("appinstalled"));
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it("shows the native prompt once and marks installed when accepted", async () => {
    const event = fireBeforeInstallPrompt(target, "accepted");
    await promptInstall();
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(getInstallState()).toEqual({ canPromptNatively: false, installed: true });
  });

  it("doesn't mark installed when the native prompt is dismissed", async () => {
    fireBeforeInstallPrompt(target, "dismissed");
    await promptInstall();
    expect(getInstallState().installed).toBe(false);
  });

  it("does nothing without a captured prompt", async () => {
    await expect(promptInstall()).resolves.toBeUndefined();
  });

  it("marks installed when the browser reports appinstalled (installed from the menu)", () => {
    fireBeforeInstallPrompt(target);
    target.dispatchEvent(new Event("appinstalled"));
    expect(getInstallState()).toEqual({ canPromptNatively: false, installed: true });
  });

  it("listens only once even if several pages' scripts ask", () => {
    const again = listenForInstallPrompt(target);
    const seen = vi.fn();
    subscribeInstallState(seen);
    fireBeforeInstallPrompt(target);
    expect(seen).toHaveBeenCalledTimes(1);
    again();
  });
});
