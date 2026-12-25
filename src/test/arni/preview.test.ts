import { describe, it, expect } from "vitest";
import { PREVIEW_KEY, isPreview, resolvePreview } from "../../lib/arni/preview.js";

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

describe("the Arni 2 switch", () => {
  it("is on for everyone by default, and boots leave nothing behind", () => {
    const store = new FakeStorage();
    expect(resolvePreview("", store)).toBe(true);
    expect(store.getItem(PREVIEW_KEY)).toBeNull();
  });

  it("stays on for devices that turned the preview on before release", () => {
    const store = new FakeStorage();
    store.setItem(PREVIEW_KEY, "on");
    expect(resolvePreview("", store)).toBe(true);
  });

  it("?preview=off brings back classic Arni 1, remembered on this device", () => {
    const store = new FakeStorage();
    expect(resolvePreview("?preview=off", store)).toBe(false);
    expect(store.getItem(PREVIEW_KEY)).toBe("off");
    expect(resolvePreview("", store)).toBe(false);
  });

  it("?preview=on goes back to Arni 2", () => {
    const store = new FakeStorage();
    resolvePreview("?preview=off", store);
    expect(resolvePreview("?preview=on", store)).toBe(true);
    expect(resolvePreview("", store)).toBe(true);
  });

  it("ignores other values and other params", () => {
    const store = new FakeStorage();
    expect(resolvePreview("?preview=no&level=3", store)).toBe(true);
    expect(resolvePreview("?level=3&preview=off", store)).toBe(false);
  });

  it("is on when storage is blocked, but ?preview=off still works for that visit", () => {
    const denied = () => {
      throw new Error("denied");
    };
    const broken = { getItem: denied, setItem: denied, removeItem: denied };
    expect(resolvePreview("", broken)).toBe(true);
    expect(resolvePreview("?preview=off", broken)).toBe(false);
  });

  it("isPreview reads the value resolved at boot", () => {
    resolvePreview("?preview=on", new FakeStorage());
    expect(isPreview()).toBe(true);
    resolvePreview("?preview=off", new FakeStorage());
    expect(isPreview()).toBe(false);
  });
});
