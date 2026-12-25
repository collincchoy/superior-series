import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { onTap } from "../../lib/arni/scenes/systems/tap.js";

type Handler = (p: { id: number; wasCanceled?: boolean }) => void;

function button() {
  const handlers: Record<string, Handler[]> = {};
  const obj = {
    on(event: string, fn: Handler) {
      (handlers[event] = handlers[event] || []).push(fn);
      return obj;
    },
  };
  let taps = 0;
  onTap(obj, () => taps++);
  return { send: (event: string, id = 1, wasCanceled = false) => (handlers[event] || []).forEach((fn) => fn({ id, wasCanceled })), taps: () => taps };
}

describe("onTap (a button in a menu that opens under a finger)", () => {
  it("fires on a press and release", () => {
    const b = button();
    b.send("pointerdown");
    expect(b.taps()).toBe(0);
    b.send("pointerup");
    expect(b.taps()).toBe(1);
  });

  it("ignores the release of the press that opened the menu", () => {
    const b = button();
    b.send("pointerup");
    expect(b.taps()).toBe(0);
  });

  it("ignores another finger's release", () => {
    const b = button();
    b.send("pointerdown", 1);
    b.send("pointerup", 2);
    expect(b.taps()).toBe(0);
    b.send("pointerup", 1);
    expect(b.taps()).toBe(1);
  });

  it("keeps a press when another finger slides off the button", () => {
    const b = button();
    b.send("pointerdown", 1);
    b.send("pointerout", 2);
    b.send("pointerup", 1);
    expect(b.taps()).toBe(1);
  });

  it("keeps a press when another finger also presses the button, then slides off", () => {
    const b = button();
    b.send("pointerdown", 1);
    b.send("pointerdown", 2);
    b.send("pointerout", 2);
    b.send("pointerup", 1);
    expect(b.taps()).toBe(1);
  });

  it("ignores a press that slid off, and needs a new press each time", () => {
    const b = button();
    b.send("pointerdown");
    b.send("pointerout");
    b.send("pointerup");
    expect(b.taps()).toBe(0);
    b.send("pointerdown");
    b.send("pointerup");
    b.send("pointerup");
    expect(b.taps()).toBe(1);
  });

  it("ignores a press the system cancelled, and forgets it", () => {
    const b = button();
    b.send("pointerdown");
    b.send("pointerup", 1, true);
    b.send("pointerup");
    expect(b.taps()).toBe(0);
  });

  it("is what menus use: no screen acts on a bare release", () => {
    const dir = resolve(__dirname, "../../lib/arni/scenes");
    // These two only undo their own press: a key's colour, the ending's held tape.
    const undoOnly = ["CodeScene.ts", "EndingScene.ts"];
    const bare = readdirSync(dir)
      .filter((f) => f.endsWith(".ts") && undoOnly.indexOf(f) < 0)
      .filter((f) => /\.on\("pointerup"/.test(readFileSync(resolve(dir, f), "utf8")));
    expect(bare).toEqual([]);
  });
});
