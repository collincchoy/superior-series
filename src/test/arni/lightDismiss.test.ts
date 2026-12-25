import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { lightDismiss } from "../../lib/arni/scenes/systems/lightDismiss.js";

interface FakePointer {
  id: number;
  wasTouch: boolean;
  downTime: number;
  upTime: number;
  wasCanceled: boolean;
  x: number;
  y: number;
  downX: number;
  downY: number;
}
type Handler = (p: FakePointer) => void;

function emitter() {
  const handlers: Record<string, Handler[]> = {};
  const obj = {
    interactive: false,
    setInteractive() {
      obj.interactive = true;
      return obj;
    },
    on(event: string, fn: Handler) {
      (handlers[event] = handlers[event] || []).push(fn);
      return obj;
    },
    send(event: string, p: Partial<FakePointer> = {}) {
      (handlers[event] || []).forEach((fn) => fn({ id: 1, wasTouch: true, downTime: 0, upTime: 0, wasCanceled: false, x: -50, y: 300, downX: -50, downY: 300, ...p }));
    },
  };
  return obj;
}

function dialog() {
  const input = emitter();
  const backdrop = emitter();
  const panel = emitter();
  let closed = 0;
  lightDismiss({ input }, backdrop, [panel], () => closed++);
  return { input, backdrop, panel, closed: () => closed };
}

describe("lightDismiss (tap outside a dialog to close it)", () => {
  it("closes on a tap on the backdrop", () => {
    const d = dialog();
    d.backdrop.send("pointerdown");
    expect(d.closed()).toBe(0);
    d.backdrop.send("pointerup");
    expect(d.closed()).toBe(1);
  });

  it("makes the backdrop and the panel take presses, so a tap inside the panel never reaches the backdrop", () => {
    const d = dialog();
    expect(d.backdrop.interactive).toBe(true);
    expect(d.panel.interactive).toBe(true);
    d.panel.send("pointerdown");
    d.panel.send("pointerup");
    expect(d.closed()).toBe(0);
  });

  it("ignores the release of the press that opened the dialog, and a press that slid off", () => {
    const d = dialog();
    d.backdrop.send("pointerup");
    d.input.send("pointerupoutside");
    d.backdrop.send("pointerdown");
    d.backdrop.send("pointerout");
    d.backdrop.send("pointerup");
    expect(d.closed()).toBe(0);
  });

  it("closes on a tap on the bars around the picture", () => {
    const d = dialog();
    d.input.send("pointerdownoutside");
    d.input.send("pointerupoutside");
    expect(d.closed()).toBe(1);
  });

  it("ignores a press on the game that ends on the bars", () => {
    const d = dialog();
    d.panel.send("pointerdown");
    d.input.send("pointerupoutside");
    expect(d.closed()).toBe(0);
  });

  it("counts a touch on the bars once: Safari sends a mouse press after it", () => {
    const d = dialog();
    d.input.send("pointerdownoutside", { downTime: 1000 });
    d.input.send("pointerupoutside", { downTime: 1000, upTime: 1080 });
    const mouse = { id: 0, wasTouch: false, downTime: 1090, upTime: 1091 };
    d.input.send("pointerdownoutside", mouse);
    d.input.send("pointerupoutside", mouse);
    expect(d.closed()).toBe(1);
    // A real mouse press later still counts.
    const later = { id: 0, wasTouch: false, downTime: 5000, upTime: 5080 };
    d.input.send("pointerdownoutside", later);
    d.input.send("pointerupoutside", later);
    expect(d.closed()).toBe(2);
  });

  it("ignores a swipe that starts on the bars, wherever it ends", () => {
    const d = dialog();
    d.input.send("pointerdownoutside");
    d.input.send("pointerupoutside", { x: 600 });
    d.input.send("pointerdownoutside");
    d.input.send("pointerupoutside", { y: 500 });
    expect(d.closed()).toBe(0);
    d.input.send("pointerdownoutside");
    d.input.send("pointerupoutside", { x: -48 });
    expect(d.closed()).toBe(1);
  });

  it("ignores a touch the system took over (a swipe to leave the app)", () => {
    const d = dialog();
    d.input.send("pointerdownoutside");
    d.input.send("pointerupoutside", { wasCanceled: true });
    d.backdrop.send("pointerdown");
    d.backdrop.send("pointerup", { wasCanceled: true });
    expect(d.closed()).toBe(0);
  });

  it("is on every menu that only needs closing", () => {
    for (const name of ["Pause", "Shop", "Board", "Times", "Photo", "WishBook", "Book"]) {
      const src = readFileSync(resolve(__dirname, `../../lib/arni/scenes/${name}Scene.ts`), "utf8");
      expect(src, name).toMatch(/\blightDismiss\(\s*this,/);
    }
  });
});
