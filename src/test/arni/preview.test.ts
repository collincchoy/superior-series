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

describe("preview flag", () => {
  it("is off by default", () => {
    expect(resolvePreview("", new FakeStorage())).toBe(false);
  });

  it("?preview=on turns it on and remembers it on this device", () => {
    const store = new FakeStorage();
    expect(resolvePreview("?preview=on", store)).toBe(true);
    expect(store.getItem(PREVIEW_KEY)).toBe("on");
    expect(resolvePreview("", store)).toBe(true);
  });

  it("?preview=off turns it off and forgets it", () => {
    const store = new FakeStorage();
    resolvePreview("?preview=on", store);
    expect(resolvePreview("?preview=off", store)).toBe(false);
    expect(store.getItem(PREVIEW_KEY)).toBeNull();
    expect(resolvePreview("", store)).toBe(false);
  });

  it("ignores other values and other params", () => {
    const store = new FakeStorage();
    expect(resolvePreview("?preview=yes&level=3", store)).toBe(false);
    expect(resolvePreview("?level=3&preview=on", store)).toBe(true);
  });

  it("stays off when storage is blocked, but ?preview=on still works for that visit", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(resolvePreview("", broken)).toBe(false);
    expect(resolvePreview("?preview=on", broken)).toBe(true);
  });

  it("isPreview reads the value resolved at boot", () => {
    resolvePreview("?preview=on", new FakeStorage());
    expect(isPreview()).toBe(true);
    resolvePreview("?preview=off", new FakeStorage());
    expect(isPreview()).toBe(false);
  });
});
