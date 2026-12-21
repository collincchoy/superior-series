import { describe, it, expect } from "vitest";
import {
  PAD,
  TOUCH_BUTTONS,
  buttonShownInStyle,
  padButtons,
  padDirection,
  padInput,
  padSwimsUp,
  stepPad,
  touchFrame,
  type PadState,
  type TouchPoint,
} from "../../lib/arni/touch.js";
import { SWIM } from "../../lib/arni/tuning.js";
import { emptyInput } from "../../lib/arni/input.js";
import { initialPlayer, stepPlayer } from "../../lib/arni/player.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../../lib/arni/constants.js";
import {
  bootTouchStyle,
  canChooseTouchStyle,
  touchStyleFrom,
  defaultTouchStyle,
  loadTouchStyle,
  controlsLabel,
  otherTouchStyle,
  storeTouchStyle,
} from "../../lib/arni/touchSettings.js";

/** A finger that landed at (downX, downY) and is now at (x, y). */
const finger = (id: number, downX: number, downY: number, x = downX, y = downY): TouchPoint => ({ id, x, y, downX, downY });

/** Where a thumb ends up after pushing `dist` px at `deg` (0 = right, 90 = straight down) from the rest spot. */
const push = (deg: number, dist = 60, id = 1): TouchPoint => {
  const r = (deg * Math.PI) / 180;
  return finger(id, PAD.restX, PAD.restY, PAD.restX + Math.cos(r) * dist, PAD.restY + Math.sin(r) * dist);
};

const mem = () => {
  const d: Record<string, string> = {};
  return { getItem: (k: string) => d[k] ?? null, setItem: (k: string, v: string) => void (d[k] = v), removeItem: (k: string) => void delete d[k] };
};

const dirAt = (deg: number, dist = 60) => stepPad(null, [push(deg, dist)])?.dir;

describe("move pad layout", () => {
  it("rests on the left, fully on screen", () => {
    expect(PAD.restX).toBeLessThan(VIEW_WIDTH / 2);
    expect(PAD.restX - PAD.r).toBeGreaterThanOrEqual(0);
    expect(PAD.restY + PAD.r).toBeLessThanOrEqual(VIEW_HEIGHT);
  });

  it("its touch zone never reaches the action buttons", () => {
    for (const b of padButtons()) expect(b.x - b.hitR, b.id).toBeGreaterThan(PAD.zoneMaxX);
  });

  it("pad mode keeps jump, whip and special, and drops the ◀ ▶ ▼ buttons", () => {
    expect(padButtons().map((b) => b.id).sort()).toEqual(["attack", "jump", "special"]);
    expect(TOUCH_BUTTONS.length).toBe(6);
  });
});

describe("padDirection (angle → direction)", () => {
  it("sideways runs", () => {
    expect(dirAt(0)).toBe("right");
    expect(dirAt(180)).toBe("left");
    // a thumb that drifts a bit up or down still just runs
    expect(dirAt(-30)).toBe("right");
    expect(dirAt(15)).toBe("right");
    expect(dirAt(-150)).toBe("left");
  });

  it("diagonal down is move + crouch (slide, or crawl-charge for a heading super jump)", () => {
    expect(dirAt(45)).toBe("downRight");
    expect(dirAt(135)).toBe("downLeft");
  });

  it("straight down crouches", () => {
    expect(dirAt(90)).toBe("down");
    expect(dirAt(80)).toBe("down");
    expect(dirAt(100)).toBe("down");
  });

  it("straight up does nothing on land (the pad never jumps there)", () => {
    expect(dirAt(-90)).toBe("none");
  });

  it("a thumb resting near the centre does nothing", () => {
    expect(dirAt(0, PAD.deadIn - 2)).toBe("none");
    expect(dirAt(90, PAD.deadIn - 2)).toBe("none");
  });

  it("is sticky at the edges, so a wobbling thumb doesn't flicker between run and slide", () => {
    // Just past the run/slide edge going down…
    const edge = 22.5;
    expect(padDirection(edge + 4, 60, "none")).toBe("downRight");
    // …but holding a run, the same wobble keeps running
    expect(padDirection(edge + 4, 60, "right")).toBe("right");
    // and the dead zone lets go a little later than it engages
    expect(padDirection(0, PAD.deadIn - 2, "right")).toBe("right");
    expect(padDirection(0, PAD.deadOut - 1, "right")).toBe("none");
  });
});

describe("padInput", () => {
  it("never presses jump, nor up outside the swimming directions", () => {
    for (const d of ["none", "left", "right", "down", "downLeft", "downRight"] as const) {
      const i = padInput(d);
      expect(i.up || i.jump, d).toBe(false);
    }
  });

  it("diagonals press both", () => {
    expect(padInput("downRight")).toEqual({ ...emptyInput(), down: true, right: true });
    expect(padInput("downLeft")).toEqual({ ...emptyInput(), down: true, left: true });
    expect(padInput("down")).toEqual({ ...emptyInput(), down: true });
  });
});

describe("swimming: up on the pad swims up", () => {
  const swimDir = (deg: number, dist = 60) => stepPad(null, [push(deg, dist)], true)?.dir;

  it("straight up and the up diagonals are there in the water", () => {
    expect(swimDir(-90)).toBe("up");
    expect(swimDir(-45)).toBe("upRight");
    expect(swimDir(-135)).toBe("upLeft");
  });

  it("the other directions stay as they are on land, small upward drift included", () => {
    for (const deg of [0, 15, -20, 45, 90, 135, 180, -160]) expect(swimDir(deg), String(deg)).toBe(dirAt(deg));
    expect(swimDir(-90, PAD.deadIn - 2)).toBe("none");
  });

  it("presses up (plus the side on a diagonal)", () => {
    expect(padInput("up")).toEqual({ ...emptyInput(), up: true });
    expect(padInput("upLeft")).toEqual({ ...emptyInput(), up: true, left: true });
    expect(padInput("upRight")).toEqual({ ...emptyInput(), up: true, right: true });
    expect(touchFrame("pad", [push(-90)], null, { swimUp: true }).input.up).toBe(true);
    expect(touchFrame("pad", [push(-90)], null).input.up).toBe(false);
  });

  it("a thumb already held up starts swimming on entering the water, and stops back on land", () => {
    const land = stepPad(null, [push(-60)]);
    expect(land?.dir).toBe("right");
    const wet = stepPad(land, [push(-60)], true);
    expect(wet?.dir).toBe("upRight");
    expect(stepPad(wet, [push(-60)], false)?.dir).toBe("right");
    expect(stepPad(stepPad(null, [push(-90)], true), [push(-90)], false)?.dir).toBe("none");
  });

  it("padSwimsUp: while swimming, and until a hop out that up started stops rising", () => {
    const p = initialPlayer();
    expect(padSwimsUp({ ...p, swimming: true }, false)).toBe(true);
    expect(padSwimsUp(p, true)).toBe(false);
    expect(padSwimsUp({ ...p, rising: true }, true)).toBe(true);
    expect(padSwimsUp({ ...p, rising: true }, false)).toBe(false); // a normal jump on land
  });

  it("held up from deep water, Arni strokes and hops out as high as with JUMP held", () => {
    const BODY = 78;
    const run = (press: "pad" | "jump") => {
      let s = initialPlayer();
      let feet = 200; // the water line is at 0, y down
      let top = feet;
      let up = false;
      let pad: PadState | null = null;
      const events: string[] = [];
      for (let i = 0; i < 240 && !(top < 0 && s.vy > 0); i++) {
        const frame = touchFrame("pad", press === "pad" ? [push(-90)] : [jumpAt()], pad, { swimUp: padSwimsUp(s, up) });
        pad = frame.pad;
        up = frame.input.up;
        // A frame of dry input first, as the stick only learns he's swimming from the frame before.
        const r = stepPlayer(s, i === 0 ? emptyInput() : frame.input, { grounded: false, canStand: true, vx: 0, vy: s.vy, water: { submerged: Math.max(0, Math.min(1, feet / BODY)) } }, 1000 / 60);
        s = r.state;
        events.push(...r.events);
        feet += s.vy / 60;
        top = Math.min(top, feet);
      }
      return { top, events };
    };
    const jumpAt = () => {
      const b = padButtons().find((x) => x.id === "jump")!;
      return finger(1, b.x, b.y);
    };
    const pad = run("pad");
    expect(pad.events).toContain("stroke");
    expect(pad.events).toContain("surfaceHop");
    expect(pad.top).toBeLessThan(-100);
    // Bobbing back in, the pad learns he's swimming a frame after JUMP would: at most one frame of hop apart.
    expect(Math.abs(pad.top - run("jump").top)).toBeLessThan(SWIM.hopSpeed / 60);
  });
});

describe("stepPad", () => {
  it("a finger landing in the left zone takes the pad, centred where it landed", () => {
    const p = stepPad(null, [finger(3, 200, 500)]);
    expect(p).toEqual({ pointerId: 3, downX: 200, downY: 500, ax: 200, ay: 500, dir: "none" });
  });

  it("a finger landing elsewhere doesn't (the right side, or up by the hearts)", () => {
    expect(stepPad(null, [finger(1, VIEW_WIDTH - 100, 600)])).toBeNull();
    expect(stepPad(null, [finger(1, 100, PAD.zoneMinY - 10)])).toBeNull();
  });

  it("keeps the same finger; a second finger on the left doesn't steal it", () => {
    const a = stepPad(null, [finger(1, 200, 500)]);
    const b = stepPad(a, [finger(1, 200, 500, 260, 500), finger(2, 150, 450)]);
    expect(b?.pointerId).toBe(1);
    expect(b?.dir).toBe("right");
  });

  it("a quick retap that reuses the same pointer slot starts fresh, not from the old centre", () => {
    // Phaser's pointer ids are reused slots: lift and land again between two frames → same id, new touch.
    const a = stepPad(null, [finger(1, 200, 500)]);
    const b = stepPad(a, [finger(1, 260, 500)]);
    expect(b).toEqual({ pointerId: 1, downX: 260, downY: 500, ax: 260, ay: 500, dir: "none" });
  });

  it("a finger already resting on the left takes over from where it is now, not where it landed", () => {
    const a = stepPad(null, [finger(1, 200, 500), finger(2, 150, 450)]);
    expect(a?.pointerId).toBe(1);
    // Finger 2 drifted 40 px while finger 1 drove; finger 1 lifts.
    const b = stepPad(a, [finger(2, 150, 450, 190, 450)]);
    expect(b).toMatchObject({ pointerId: 2, ax: 190, ay: 450, dir: "none" });
  });

  it("lets go when that finger lifts", () => {
    const a = stepPad(null, [finger(1, 200, 500)]);
    expect(stepPad(a, [])).toBeNull();
  });

  it("dragged past its edge, the centre follows the thumb, so turning back is instant", () => {
    const a = stepPad(null, [finger(1, 200, 500)]);
    const far = stepPad(a, [finger(1, 200, 500, 200 + PAD.follow + 100, 500)]) as PadState;
    expect(far.dir).toBe("right");
    expect(far.ax).toBeCloseTo(300);
    // A short pull back the other way from there turns left right away.
    const back = stepPad(far, [finger(1, 200, 500, far.ax - 40, 500)]);
    expect(back?.dir).toBe("left");
  });

  it("the finger can roam outside the zone once it holds the pad", () => {
    const a = stepPad(null, [finger(1, 400, 500)]);
    const b = stepPad(a, [finger(1, 400, 500, PAD.zoneMaxX + 80, 500)]);
    expect(b?.dir).toBe("right");
  });
});

describe("the pad's leash (it floats, but only around its corner)", () => {
  const inHome = (p: PadState | null) => {
    expect(p).not.toBeNull();
    const s = p as PadState;
    expect(s.ax).toBeGreaterThanOrEqual(PAD.homeMinX);
    expect(s.ax).toBeLessThanOrEqual(PAD.homeMaxX);
    expect(s.ay).toBeGreaterThanOrEqual(PAD.homeMinY);
    expect(s.ay).toBeLessThanOrEqual(PAD.homeMaxY);
  };

  it("the home area holds the rest spot, keeps the drawn pad on screen at the left, and reaches the bottom edge", () => {
    expect(PAD.restX).toBeGreaterThanOrEqual(PAD.homeMinX);
    expect(PAD.restX).toBeLessThanOrEqual(PAD.homeMaxX);
    expect(PAD.restY).toBeGreaterThanOrEqual(PAD.homeMinY);
    expect(PAD.restY).toBeLessThanOrEqual(PAD.homeMaxY);
    expect(PAD.homeMinX - PAD.r).toBeGreaterThanOrEqual(0);
    expect(PAD.homeMaxY).toBe(VIEW_HEIGHT);
    expect(PAD.homeMinY).toBeGreaterThanOrEqual(PAD.zoneMinY);
  });

  it("a thumb that lands low, near the bottom edge, starts neutral: the centre sinks to it rather than reading ↓", () => {
    for (const y of [PAD.restY + 60, 680, VIEW_HEIGHT - 4]) {
      const p = stepPad(null, [finger(1, PAD.restX, y)]);
      expect(p).toMatchObject({ ay: y, dir: "none" });
    }
  });

  it("from a low landing, a push right reads right, not down-right", () => {
    const a = stepPad(null, [finger(1, PAD.restX, 690)]);
    const b = stepPad(a, [finger(1, PAD.restX, 690, PAD.restX + 50, 695)]);
    expect(b?.dir).toBe("right");
  });

  it("a touch inside the home area centres the pad right there (neutral start)", () => {
    const p = stepPad(null, [finger(1, PAD.homeMaxX - 10, PAD.homeMinY + 10)]);
    expect(p).toMatchObject({ ax: PAD.homeMaxX - 10, ay: PAD.homeMinY + 10, dir: "none" });
  });

  it("a touch that misses to the right still grabs it, centred at the home edge, moving toward the thumb", () => {
    const p = stepPad(null, [finger(1, PAD.zoneMaxX - 10, PAD.restY)]);
    inHome(p);
    expect(p?.ax).toBe(PAD.homeMaxX);
    expect(p?.dir).toBe("right");
  });

  it("dragged far right, the centre follows only to the edge of home", () => {
    const a = stepPad(null, [finger(1, PAD.restX, PAD.restY)]);
    const far = stepPad(a, [finger(1, PAD.restX, PAD.restY, VIEW_WIDTH - 200, PAD.restY)]);
    inHome(far);
    expect(far?.ax).toBe(PAD.homeMaxX);
    expect(far?.dir).toBe("right");
  });

  it("lift, replant further right, drag again, many times: the pad never creeps out of its corner", () => {
    let x: number = PAD.restX;
    for (let i = 0; i < 8; i++) {
      const a = stepPad(null, [finger(i, x, PAD.restY)]);
      inHome(a);
      const b = stepPad(a, [finger(i, x, PAD.restY, x + 200, PAD.restY)]);
      inHome(b);
      x = Math.min(PAD.zoneMaxX, (b as PadState).ax + 60);
    }
  });

  it("a resting finger taking over is held in home too", () => {
    const a = stepPad(null, [finger(1, 200, 500), finger(2, 150, 650)]);
    const b = stepPad(a, [finger(2, 150, 650, 140, 700)]);
    inHome(b);
  });
});

describe("buttonShownInStyle", () => {
  it("buttons style shows every button", () => {
    for (const b of TOUCH_BUTTONS) expect(buttonShownInStyle(b.id, "buttons"), b.id).toBe(true);
  });

  it("pad style shows exactly the buttons touchFrame reads beside the pad", () => {
    const active = padButtons().map((b) => b.id);
    for (const b of TOUCH_BUTTONS) expect(buttonShownInStyle(b.id, "pad"), b.id).toBe(active.indexOf(b.id) >= 0);
  });
});

describe("touchFrame", () => {
  const jump = padButtons().find((b) => b.id === "jump")!;
  const jumpFinger = finger(9, jump.x, jump.y);

  it("buttons style behaves like the old ◀ ▶ ▼ buttons", () => {
    const down = TOUCH_BUTTONS.find((b) => b.id === "down")!;
    const f = touchFrame("buttons", [finger(1, down.x, down.y), jumpFinger], null);
    expect(f.input.down && f.input.jump).toBe(true);
    expect(f.pad).toBeNull();
  });

  it("pad style: down-right on the pad + JUMP = a super jump with a heading", () => {
    const f = touchFrame("pad", [push(45), jumpFinger], null);
    expect(f.input).toEqual({ ...emptyInput(), down: true, right: true, jump: true });
  });

  it("pad style: the pad's finger never presses a button, even passing over one", () => {
    // Start on the pad, drag all the way onto JUMP.
    const start = touchFrame("pad", [finger(1, 200, 550)], null);
    const f = touchFrame("pad", [finger(1, 200, 550, jump.x, jump.y)], start.pad);
    expect(f.input.jump).toBe(false);
    expect(f.input.right).toBe(true);
  });

  it("pad style: SPECIAL still needs its power", () => {
    const sp = padButtons().find((b) => b.id === "special")!;
    expect(touchFrame("pad", [finger(1, sp.x, sp.y)], null).input.special).toBe(false);
    expect(touchFrame("pad", [finger(1, sp.x, sp.y)], null, { specialEnabled: true }).input.special).toBe(true);
  });
});

describe("touch style setting", () => {
  it("defaults to the pad", () => {
    expect(defaultTouchStyle()).toBe("pad");
    expect(loadTouchStyle(mem())).toBe("pad");
  });

  it("remembers buttons", () => {
    const s = mem();
    storeTouchStyle(s, "buttons");
    expect(loadTouchStyle(s)).toBe("buttons");
  });

  it("ignores junk", () => {
    const s = mem();
    s.setItem("arni-touch-style", "joystick?!");
    expect(loadTouchStyle(s)).toBe("pad");
  });

  it("toggles between the two", () => {
    expect(otherTouchStyle("pad")).toBe("buttons");
    expect(otherTouchStyle("buttons")).toBe("pad");
  });
});

describe("controlsLabel (Settings and the pause menu)", () => {
  it("calls the move pad a joystick, as the launch sheet does", () => {
    expect(controlsLabel("pad")).toBe("Controls: Joystick");
    expect(controlsLabel("buttons")).toBe("Controls: Buttons");
  });
});

describe("touch style behind the Arni 2 preview", () => {
  it("preview off: always the ◀ ▶ ▼ buttons, whatever was saved", () => {
    const s = mem();
    expect(bootTouchStyle(s, false)).toBe("buttons");
    storeTouchStyle(s, "pad");
    expect(bootTouchStyle(s, false)).toBe("buttons");
  });

  it("preview on: the saved choice, else the pad", () => {
    const s = mem();
    expect(bootTouchStyle(s, true)).toBe("pad");
    storeTouchStyle(s, "buttons");
    expect(bootTouchStyle(s, true)).toBe("buttons");
  });

  it("the pause menu offers Controls only on touch screens with the preview on", () => {
    expect(canChooseTouchStyle(true, true)).toBe(true);
    expect(canChooseTouchStyle(false, true)).toBe(false);
    expect(canChooseTouchStyle(true, false)).toBe(false);
    expect(canChooseTouchStyle(false, false)).toBe(false);
  });
});

describe("touchStyleFrom (the HUD reading the registry)", () => {
  it("reads pad and buttons", () => {
    expect(touchStyleFrom("pad")).toBe("pad");
    expect(touchStyleFrom("buttons")).toBe("buttons");
  });

  it("anything else falls back to the live game's buttons, never the preview pad", () => {
    expect(touchStyleFrom(undefined)).toBe("buttons");
    expect(touchStyleFrom(null)).toBe("buttons");
    expect(touchStyleFrom("joystick")).toBe("buttons");
  });
});
