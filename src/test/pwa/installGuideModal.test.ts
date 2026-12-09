import { describe, it, expect } from "vitest";
import { createKeyIsolation, supportsNativeDialog } from "../../lib/pwa/installGuideModal.js";

function key(k: string, repeat = false) {
  const e = { key: k, repeat, stopped: false, stopPropagation() { e.stopped = true; } };
  return e as unknown as KeyboardEvent & { stopped: boolean };
}

describe("createKeyIsolation (keys in the install dialog don't reach the game)", () => {
  it("stops keydown and calls the handler", () => {
    const seen: string[] = [];
    const k = createKeyIsolation((e) => seen.push(e.key));
    const e = key("ArrowRight");
    k.keydown(e);
    expect(e.stopped).toBe(true);
    expect(seen).toEqual(["ArrowRight"]);
  });

  it("swallows the keyup of a key pressed inside the dialog", () => {
    const k = createKeyIsolation();
    k.keydown(key("a"));
    const up = key("a");
    k.keyup(up);
    expect(up.stopped).toBe(true);
  });

  it("lets through the keyup of a key already held when the dialog opened", () => {
    const k = createKeyIsolation();
    k.keydown(key("ArrowRight", true)); // auto-repeat of an earlier press
    const up = key("ArrowRight");
    k.keyup(up);
    expect(up.stopped).toBe(false);
  });
});

describe("supportsNativeDialog", () => {
  it("is false where there is no HTMLDialogElement (Safari 12, node)", () => {
    expect(supportsNativeDialog()).toBe(false);
  });
});
