import { describe, it, expect } from "vitest";
import {
  applyBounce,
  applyHurt,
  applySpring,
  bodyFor,
  isWhipping,
  initialPlayer,
  stepPlayer,
  type PlayerEnv,
  type PlayerEvent,
  type PlayerState,
} from "../../lib/arni/player.js";
import { emptyInput, type PlayerInput } from "../../lib/arni/input.js";
import { TUNING as T } from "../../lib/arni/tuning.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";

const DT = 1000 / 60;

function input(partial: Partial<PlayerInput> = {}): PlayerInput {
  return { ...emptyInput(), ...partial };
}

/**
 * Tiny physics stand-in: the floor is at y=0 when `floor` is true.
 * Integrates position from the velocities stepPlayer returns and reports
 * grounded/velocity back, the way Arcade physics would.
 */
class Sim {
  state: PlayerState = initialPlayer();
  y = 0; // feet height above floor (0 = on floor), positive = up
  floor = true;
  canStand = true;
  slippery = false;
  icy = false;
  canPound = false;
  events: PlayerEvent[] = [];
  maxHeight = 0;

  constructor() {
    this.state = { ...this.state, grounded: true };
  }

  step(inp: PlayerInput, frames = 1): this {
    for (let i = 0; i < frames; i++) {
      const grounded = this.floor && this.y <= 0;
      let vy = this.state.vy;
      if (grounded && vy > 0) vy = 0; // floor collision stops downward motion
      const env: PlayerEnv = {
        grounded,
        canStand: this.canStand,
        slippery: this.slippery,
        icy: this.icy,
        canPound: this.canPound,
        vx: this.state.vx,
        vy,
      };
      const r = stepPlayer(this.state, inp, env, DT);
      this.state = r.state;
      this.events.push(...r.events);
      this.y -= (this.state.vy * DT) / 1000;
      if (this.floor && this.y < 0) this.y = 0;
      this.maxHeight = Math.max(this.maxHeight, this.y);
    }
    return this;
  }
}

describe("running", () => {
  it("accelerates toward max run speed without exceeding it", () => {
    const sim = new Sim().step(input({ right: true }), 3);
    expect(sim.state.vx).toBeGreaterThan(0);
    expect(sim.state.vx).toBeLessThan(T.runSpeed);
    sim.step(input({ right: true }), 120);
    expect(sim.state.vx).toBeCloseTo(T.runSpeed, 5);
  });

  it("slows to a stop with no input", () => {
    const sim = new Sim().step(input({ right: true }), 60).step(input(), 60);
    expect(sim.state.vx).toBe(0);
  });

  it("faces the direction of input", () => {
    const sim = new Sim().step(input({ left: true }), 1);
    expect(sim.state.facing).toBe(-1);
    sim.step(input({ right: true }), 1);
    expect(sim.state.facing).toBe(1);
  });

  it("presses the body into the ground while grounded so contact persists", () => {
    const sim = new Sim().step(input(), 2);
    expect(sim.state.vy).toBeGreaterThan(0);
    expect(sim.state.vy).toBeLessThan(200);
  });
});

describe("jumping", () => {
  it("jumps on a fresh press while grounded", () => {
    const sim = new Sim().step(input({ jump: true }));
    expect(sim.state.vy).toBe(-T.jumpVelocity);
    expect(sim.events).toContain("jump");
  });

  it("up also jumps", () => {
    const sim = new Sim().step(input({ up: true }));
    expect(sim.events).toContain("jump");
  });

  it("holding jump does not re-jump on landing", () => {
    const sim = new Sim().step(input({ jump: true }), 120);
    expect(sim.events.filter((e) => e === "jump")).toHaveLength(1);
  });

  it("releasing jump early gives a lower jump than holding", () => {
    const tap = new Sim().step(input({ jump: true }), 3).step(input(), 90);
    const hold = new Sim().step(input({ jump: true }), 90);
    expect(tap.maxHeight).toBeLessThan(hold.maxHeight * 0.7);
  });

  it("full jump clears about 2.5–3.5 tiles", () => {
    const sim = new Sim().step(input({ jump: true }), 90);
    expect(sim.maxHeight).toBeGreaterThan(TILE_SIZE * 2.5);
    expect(sim.maxHeight).toBeLessThan(TILE_SIZE * 3.5);
  });

  it("falls faster than it rises (heavier fall gravity)", () => {
    const sim = new Sim();
    sim.state = { ...sim.state, vy: -100 };
    sim.floor = false;
    sim.y = 1000;
    sim.state = { ...sim.state, grounded: false };
    const before = sim.state.vy;
    sim.step(input({ jump: true }), 1);
    const riseDelta = sim.state.vy - before;
    sim.state = { ...sim.state, vy: 100 };
    sim.step(input({ jump: true }), 1);
    const fallDelta = sim.state.vy - 100;
    expect(fallDelta).toBeGreaterThan(riseDelta);
  });

  it("caps fall speed", () => {
    const sim = new Sim();
    sim.floor = false;
    sim.y = 100000;
    sim.step(input(), 300);
    expect(sim.state.vy).toBe(T.maxFallSpeed);
  });

  it("allows a jump shortly after walking off a ledge (coyote time)", () => {
    const sim = new Sim().step(input(), 2);
    sim.floor = false;
    sim.step(input(), 3); // ~50ms airborne
    sim.step(input({ jump: true }));
    expect(sim.events).toContain("jump");
  });

  it("does not allow a jump long after leaving a ledge", () => {
    const sim = new Sim().step(input(), 2);
    sim.floor = false;
    sim.step(input(), 20); // ~333ms airborne
    sim.step(input({ jump: true }));
    expect(sim.events).not.toContain("jump");
  });

  it("buffers a jump pressed just before landing", () => {
    const sim = new Sim();
    sim.floor = true;
    sim.y = 10; // slightly above the floor, falling
    sim.state = { ...sim.state, grounded: false, vy: 400, coyoteMs: 0 };
    sim.step(input({ jump: true }), 1); // press in the air
    expect(sim.events).not.toContain("jump");
    sim.step(input({ jump: true }), 4); // lands within the buffer window
    expect(sim.events).toContain("jump");
  });

  it("emits land when touching down", () => {
    const sim = new Sim().step(input({ jump: true }), 3).step(input(), 90);
    expect(sim.events).toContain("land");
  });
});

describe("crouch and crawl", () => {
  it("crouches when holding down while standing still", () => {
    const sim = new Sim().step(input({ down: true }));
    expect(sim.state.pose).toBe("crouch");
  });

  it("crawls slower than running", () => {
    const sim = new Sim().step(input({ down: true }), 2).step(input({ down: true, right: true }), 120);
    expect(sim.state.vx).toBeCloseTo(T.crawlSpeed, 5);
  });

  it("stands up when down is released", () => {
    const sim = new Sim().step(input({ down: true }), 2).step(input(), 1);
    expect(sim.state.pose).toBe("stand");
  });

  it("stays crouched under a low ceiling even when down is released", () => {
    const sim = new Sim().step(input({ down: true }), 2);
    sim.canStand = false;
    sim.step(input({ right: true }), 10);
    expect(sim.state.pose).toBe("crouch");
    sim.canStand = true;
    sim.step(input(), 1);
    expect(sim.state.pose).toBe("stand");
  });

  it("crouch hitbox fits through a one-tile gap; standing does not", () => {
    expect(bodyFor("crouch").height).toBeLessThan(TILE_SIZE);
    expect(bodyFor("slide").height).toBeLessThan(TILE_SIZE);
    expect(bodyFor("stand").height).toBeGreaterThan(TILE_SIZE);
  });
});

describe("crouch-charged jump", () => {
  it("charges while crouched and still, signalling when ready", () => {
    const sim = new Sim().step(input({ down: true }), Math.ceil(T.chargeMinMs / DT) + 1);
    expect(sim.state.chargeMs).toBeGreaterThanOrEqual(T.chargeMinMs);
    expect(sim.events).toContain("chargeReady");
  });

  it("jumps higher than a normal jump when fully charged", () => {
    const frames = Math.ceil(T.chargeMaxMs / DT) + 2;
    const charged = new Sim().step(input({ down: true }), frames).step(input({ down: true, jump: true }), 120);
    const normal = new Sim().step(input({ jump: true }), 120);
    expect(charged.events).toContain("chargedJump");
    expect(charged.maxHeight).toBeGreaterThan(normal.maxHeight * 1.4);
  });

  it("a quick crouch-jump is just a normal jump", () => {
    const sim = new Sim().step(input({ down: true }), 2).step(input({ down: true, jump: true }), 1);
    expect(sim.events).toContain("jump");
    expect(sim.events).not.toContain("chargedJump");
  });

  it("crawling keeps the charge instead of resetting it", () => {
    const sim = new Sim()
      .step(input({ down: true }), Math.ceil(T.chargeMaxMs / DT))
      .step(input({ down: true, right: true }), 1);
    expect(sim.state.chargeMs).toBe(T.chargeMaxMs);
  });

  it("a charge keeps building while crawling", () => {
    const sim = new Sim().step(input({ down: true, right: true }), Math.ceil(T.chargeMinMs / DT) + 1);
    expect(sim.state.chargeMs).toBeGreaterThanOrEqual(T.chargeMinMs);
    expect(sim.events).toContain("chargeReady");
  });

  it("jumps charged and sideways when jump is pressed while holding a direction", () => {
    const sim = new Sim()
      .step(input({ down: true }), Math.ceil(T.chargeMaxMs / DT) + 2)
      .step(input({ down: true, right: true, jump: true }), 1);
    expect(sim.events).toContain("chargedJump");
    expect(sim.state.vx).toBeGreaterThan(0);
  });
});

describe("slide", () => {
  const runUp = () => new Sim().step(input({ right: true }), 60);

  it("pressing down while running fast starts a slide with a speed boost", () => {
    const sim = runUp().step(input({ right: true, down: true }));
    expect(sim.state.pose).toBe("slide");
    expect(sim.events).toContain("slideStart");
    expect(sim.state.vx).toBeGreaterThan(T.runSpeed);
  });

  it("slide ends after its duration, into crouch if down is still held", () => {
    const sim = runUp().step(input({ down: true }), Math.ceil(T.slideMs / DT) + 2);
    expect(sim.events).toContain("slideEnd");
    expect(sim.state.pose).toBe("crouch");
  });

  it("slide ends into stand if down was released and there is room", () => {
    const sim = runUp()
      .step(input({ down: true }), 1)
      .step(input(), Math.ceil(T.slideMs / DT) + 2);
    expect(sim.state.pose).toBe("stand");
  });

  it("can jump out of a slide, keeping momentum", () => {
    const sim = runUp().step(input({ down: true }), 3);
    const vx = sim.state.vx;
    sim.step(input({ jump: true }), 1);
    expect(sim.events).toContain("jump");
    expect(sim.state.pose).toBe("stand");
    expect(sim.state.vx).toBeGreaterThan(T.runSpeed);
    expect(sim.state.vx).toBeLessThanOrEqual(vx);
  });

  it("does not start a slide from a slow walk", () => {
    const sim = new Sim().step(input({ right: true }), 2).step(input({ right: true, down: true }));
    expect(sim.state.pose).toBe("crouch");
  });
});

describe("tail whip (spin attack)", () => {
  it("a fresh attack press starts a whip", () => {
    const sim = new Sim().step(input({ attack: true }));
    expect(isWhipping(sim.state)).toBe(true);
    expect(sim.events).toContain("whip");
  });

  it("whip ends after its duration", () => {
    const sim = new Sim().step(input({ attack: true }), Math.ceil(T.whipMs / DT) + 1);
    expect(isWhipping(sim.state)).toBe(false);
  });

  it("holding attack does not repeat", () => {
    const sim = new Sim().step(input({ attack: true }), 120);
    expect(sim.events.filter((e) => e === "whip")).toHaveLength(1);
  });

  it("cooldown prevents spamming, then allows another whip", () => {
    const sim = new Sim().step(input({ attack: true })).step(input()).step(input({ attack: true }));
    expect(sim.events.filter((e) => e === "whip")).toHaveLength(1);
    sim.step(input(), Math.ceil(T.whipCooldownMs / DT)).step(input({ attack: true }));
    expect(sim.events.filter((e) => e === "whip")).toHaveLength(2);
  });

  it("works in the air", () => {
    const sim = new Sim().step(input({ jump: true }), 5).step(input({ jump: true, attack: true }));
    expect(sim.events).toContain("whip");
  });

  it("can't whip mid-slide", () => {
    const sim = new Sim().step(input({ right: true }), 60).step(input({ down: true }), 2);
    sim.step(input({ down: true, attack: true }));
    expect(sim.events).not.toContain("whip");
  });
});

describe("getting hurt", () => {
  it("knocks Arni away from the source and up", () => {
    const s = applyHurt({ ...initialPlayer(), grounded: true }, 1); // hit from the right
    expect(s.vx).toBeLessThan(0);
    expect(s.vy).toBeLessThan(0);
    expect(s.stunMs).toBeGreaterThan(0);
  });

  it("ignores movement and jump input while stunned", () => {
    const sim = new Sim();
    sim.state = applyHurt(sim.state, -1); // knocked right
    const vx = sim.state.vx;
    sim.step(input({ left: true, jump: true }));
    expect(sim.events).not.toContain("jump");
    expect(sim.state.vx).toBeGreaterThan(0);
    expect(sim.state.vx).toBeLessThanOrEqual(vx);
  });

  it("control returns after the stun", () => {
    const sim = new Sim();
    sim.state = applyHurt(sim.state, -1);
    sim.step(input(), Math.ceil(T.hurtStunMs / DT) + 1);
    sim.step(input({ left: true }), 30);
    expect(sim.state.vx).toBeLessThan(0);
  });
});

describe("stomp bounce", () => {
  it("bounces Arni up, higher when jump is held", () => {
    const air = { ...initialPlayer(), vy: 500 };
    const low = applyBounce(air, false);
    const high = applyBounce(air, true);
    expect(low.vy).toBe(-T.stompBounce);
    expect(high.vy).toBe(-T.stompBounceHigh);
    expect(high.rising).toBe(true);
    expect(high.grounded).toBe(false);
  });
});

describe("bounce mushroom", () => {
  it("springs Arni much higher than a jump, higher still holding jump", () => {
    const s = { ...initialPlayer(), grounded: true };
    expect(applySpring(s, false).vy).toBe(-T.springVelocity);
    expect(applySpring(s, true).vy).toBe(-T.springVelocityHigh);
    expect(T.springVelocity).toBeGreaterThan(T.chargedJumpVelocity);
    expect(applySpring(s, true).grounded).toBe(false);
  });
});

describe("goo (slippery ground)", () => {
  it("takes longer to get up to speed", () => {
    const dry = new Sim().step(input({ right: true }), 6);
    const goo = new Sim();
    goo.slippery = true;
    goo.step(input({ right: true }), 6);
    expect(goo.state.vx).toBeLessThan(dry.state.vx * 0.5);
  });

  it("slides on after letting go", () => {
    const dry = new Sim().step(input({ right: true }), 60).step(input(), 10);
    const goo = new Sim();
    goo.slippery = true;
    goo.step(input({ right: true }), 120).step(input(), 10);
    expect(dry.state.vx).toBe(0);
    expect(goo.state.vx).toBeGreaterThan(T.runSpeed * 0.6);
  });
});

describe("ice (World 3)", () => {
  const onIce = () => {
    const s = new Sim();
    s.icy = true;
    return s;
  };
  const stopFrames = (sim: Sim): number => {
    let n = 0;
    while (sim.state.vx > 1 && n < 2000) {
      sim.step(input());
      n++;
    }
    return n;
  };

  it("is slipperier than goo: let go and Arni glides on much further", () => {
    const goo = new Sim();
    goo.slippery = true;
    goo.step(input({ right: true }), 120);
    const ice = onIce().step(input({ right: true }), 120);
    expect(stopFrames(ice)).toBeGreaterThan(stopFrames(goo) * 2);
  });

  it("still sliding a whole second after letting go", () => {
    const ice = onIce().step(input({ right: true }), 120).step(input(), 60);
    expect(ice.state.vx).toBeGreaterThan(T.runSpeed * 0.7);
  });

  it("turning around takes a long skid", () => {
    const goo = new Sim();
    goo.slippery = true;
    goo.step(input({ right: true }), 120).step(input({ left: true }), 20);
    const ice = onIce().step(input({ right: true }), 120).step(input({ left: true }), 20);
    expect(ice.state.vx).toBeGreaterThan(goo.state.vx);
    expect(ice.state.vx).toBeGreaterThan(0);
  });

  it("a running start on ice builds up to a faster slide than a run, but not wildly faster", () => {
    const ice = onIce().step(input({ right: true }), 400);
    expect(ice.state.vx).toBeGreaterThan(T.runSpeed * 1.1);
    expect(ice.state.vx).toBeLessThanOrEqual(T.runSpeed * T.iceSpeedMult + 1e-6);
  });
});

describe("ground pound (power-up)", () => {
  const airborne = (canPound: boolean) => {
    const sim = new Sim();
    sim.canPound = canPound;
    return sim.step(input({ jump: true }), 20).step(input(), 1); // near the top of a full jump
  };

  it("pressing down in the air slams straight down", () => {
    const sim = airborne(true).step(input({ down: true, right: true }));
    expect(sim.events).toContain("poundStart");
    expect(sim.state.pounding).toBe(true);
    expect(sim.state.vy).toBe(T.poundSpeed);
    expect(sim.state.vx).toBe(0);
  });

  it("does nothing without the power-up", () => {
    const sim = airborne(false).step(input({ down: true }));
    expect(sim.events).not.toContain("poundStart");
    expect(sim.state.pounding).toBe(false);
  });

  it("ignores steering while slamming, and lands with a poundLand", () => {
    const sim = airborne(true).step(input({ down: true }));
    sim.step(input({ right: true, down: true }), 5);
    expect(sim.state.vx).toBe(0);
    sim.step(input({ down: true }), 60);
    expect(sim.events).toContain("poundLand");
    expect(sim.state.pounding).toBe(false);
  });

  it("can't start a pound on the ground (down just crouches)", () => {
    const sim = new Sim();
    sim.canPound = true;
    sim.step(input({ down: true }));
    expect(sim.events).not.toContain("poundStart");
    expect(sim.state.pose).toBe("crouch");
  });

  it("getting hurt cancels a pound", () => {
    const pounding = airborne(true).step(input({ down: true })).state;
    expect(applyHurt(pounding, 1).pounding).toBe(false);
  });
});

// ── Arni 2 movement powers ──────────────────────────────────────────

/** One step in mid-air, with the given env extras (walls, powers). */
function airStep(s: PlayerState, inp: PlayerInput, env: Partial<PlayerEnv> = {}) {
  return stepPlayer(s, inp, { grounded: false, canStand: true, vx: s.vx, vy: s.vy, ...env }, DT);
}

function falling(vy = 400): PlayerState {
  return { ...initialPlayer(), grounded: false, vy };
}

describe("wings (power-up): hold JUMP while falling to glide", () => {
  it("falls slowly while JUMP is held", () => {
    let s = falling(T.maxFallSpeed);
    const events: PlayerEvent[] = [];
    for (let i = 0; i < 30; i++) {
      const r = airStep(s, input({ jump: true }), { canGlide: true });
      s = r.state;
      events.push(...r.events);
    }
    expect(s.vy).toBeLessThanOrEqual(T.glideFallSpeed);
    expect(s.vy).toBeGreaterThan(0);
    expect(s.gliding).toBe(true);
    expect(events).toContain("glideStart");
  });

  it("without wings, holding JUMP doesn't slow the fall", () => {
    let s = falling();
    for (let i = 0; i < 30; i++) s = airStep(s, input({ jump: true })).state;
    expect(s.vy).toBeGreaterThan(T.glideFallSpeed * 3);
    expect(s.gliding).toBe(false);
  });

  it("doesn't glide on the way up, so jumps keep their height", () => {
    const s = { ...falling(), vy: -600, rising: true, jumpHeld: true };
    const r = airStep(s, input({ jump: true }), { canGlide: true });
    expect(r.state.gliding).toBe(false);
    expect(r.state.vy).toBeLessThan(0);
  });

  it("letting go of JUMP stops the glide", () => {
    let s = falling();
    for (let i = 0; i < 5; i++) s = airStep(s, input({ jump: true }), { canGlide: true }).state;
    const r = airStep(s, input(), { canGlide: true });
    expect(r.state.gliding).toBe(false);
    expect(r.events).toContain("glideEnd");
  });

  it("steers while gliding", () => {
    let s = falling();
    for (let i = 0; i < 20; i++) s = airStep(s, input({ jump: true, right: true }), { canGlide: true }).state;
    expect(s.vx).toBeGreaterThan(T.runSpeed * 0.9);
  });

  it("landing ends the glide", () => {
    let s = falling();
    for (let i = 0; i < 5; i++) s = airStep(s, input({ jump: true }), { canGlide: true }).state;
    const r = stepPlayer(s, input({ jump: true }), { grounded: true, canStand: true, canGlide: true, vx: 0, vy: 0 }, DT);
    expect(r.state.gliding).toBe(false);
  });

  it("a ground pound beats the glide", () => {
    let s = falling();
    for (let i = 0; i < 5; i++) s = airStep(s, input({ jump: true }), { canGlide: true, canPound: true }).state;
    const r = airStep(s, input({ jump: true, down: true }), { canGlide: true, canPound: true });
    expect(r.state.pounding).toBe(true);
    expect(r.state.gliding).toBe(false);
    expect(r.state.vy).toBe(T.poundSpeed);
  });
});

describe("claws (power-up): push into a wall to cling and climb", () => {
  const leftWall = { canClimb: true, wallLeft: true };

  it("pushing into a wall in mid-air grabs it and stops the fall", () => {
    const r = airStep(falling(600), input({ left: true }), leftWall);
    expect(r.state.clinging).toBe(-1);
    expect(r.events).toContain("cling");
    expect(r.state.vy).toBeLessThanOrEqual(0);
    expect(r.state.facing).toBe(-1);
  });

  it("without claws Arni just slides past the wall", () => {
    const r = airStep(falling(600), input({ left: true }), { wallLeft: true });
    expect(r.state.clinging).toBe(0);
    expect(r.state.vy).toBeGreaterThan(600);
  });

  it("only grabs a wall on the side Arni pushes toward", () => {
    expect(airStep(falling(), input({ right: true }), leftWall).state.clinging).toBe(0);
    expect(airStep(falling(), input(), leftWall).state.clinging).toBe(0);
  });

  it("keeps pushing to climb up; let go of the stick to hang still", () => {
    let s = airStep(falling(), input({ left: true }), leftWall).state;
    s = airStep(s, input({ left: true }), leftWall).state;
    expect(s.vy).toBe(-T.climbSpeed);
    s = airStep(s, input(), leftWall).state;
    expect(s.clinging).toBe(-1);
    expect(s.vy).toBe(0);
  });

  it("↓ slides down the wall", () => {
    let s = airStep(falling(), input({ left: true }), leftWall).state;
    s = airStep(s, input({ down: true }), leftWall).state;
    expect(s.clinging).toBe(-1);
    expect(s.vy).toBe(T.wallSlideSpeed);
  });

  it("JUMP kicks off, away from the wall and up", () => {
    let s = airStep(falling(), input({ left: true }), leftWall).state;
    s = airStep(s, input(), leftWall).state;
    const r = airStep(s, input({ jump: true }), leftWall);
    expect(r.events).toContain("wallKick");
    expect(r.state.clinging).toBe(0);
    expect(r.state.vx).toBeGreaterThan(0);
    expect(r.state.vy).toBeLessThan(-T.jumpVelocity * 0.7);
    expect(r.state.facing).toBe(1);
  });

  it("right after a kick, holding toward the wall doesn't pull Arni straight back", () => {
    let s = airStep(falling(), input({ left: true }), leftWall).state;
    s = airStep(s, input({ left: true, jump: true }), leftWall).state;
    s = airStep(s, input({ left: true, jump: true }), { canClimb: true }).state;
    expect(s.vx).toBeGreaterThan(0);
    expect(s.clinging).toBe(0);
  });

  it("pushing away lets go", () => {
    let s = airStep(falling(), input({ left: true }), leftWall).state;
    const r = airStep(s, input({ right: true }), leftWall);
    expect(r.state.clinging).toBe(0);
    s = r.state;
    expect(s.vy).toBeGreaterThanOrEqual(0);
  });

  it("climbing over the top of the wall pops Arni up onto the ledge", () => {
    let s = airStep(falling(), input({ left: true }), leftWall).state;
    s = airStep(s, input({ left: true }), leftWall).state;
    const r = airStep(s, input({ left: true }), { canClimb: true, wallLeft: false });
    expect(r.state.clinging).toBe(0);
    expect(r.events).toContain("ledgePop");
    expect(r.state.vy).toBe(-T.ledgePop);
    expect(r.state.vx).toBeLessThan(0);
  });

  it("hanging still at the top doesn't pop; the wall just ends", () => {
    let s = airStep(falling(), input({ left: true }), leftWall).state;
    s = airStep(s, input(), leftWall).state;
    const r = airStep(s, input(), { canClimb: true, wallLeft: false });
    expect(r.state.clinging).toBe(0);
    expect(r.events).not.toContain("ledgePop");
  });

  it("lets go on landing, when hurt, or when the claws wear off", () => {
    const s = airStep(falling(), input({ left: true }), leftWall).state;
    expect(stepPlayer(s, input({ left: true }), { grounded: true, canStand: true, ...leftWall, vx: 0, vy: 0 }, DT).state.clinging).toBe(0);
    expect(applyHurt(s, 1).clinging).toBe(0);
    expect(airStep(s, input({ left: true }), { wallLeft: true }).state.clinging).toBe(0);
  });

  describe("claws get tired", () => {
    const rightWall = { canClimb: true, wallRight: true };
    /** Grab the left wall and climb for `ms`. */
    const climb = (ms: number, from = falling()) => {
      let s = airStep(from, input({ left: true }), leftWall).state;
      const events: string[] = [];
      for (let t = 0; t < ms; t += DT) {
        const r = airStep(s, input({ left: true }), leftWall);
        s = r.state;
        events.push(...r.events);
      }
      return { s, events };
    };

    it("climbs for a couple of seconds, then slowly slides down however hard Arni pushes", () => {
      expect(T.climbTireMs).toBeGreaterThanOrEqual(2000);
      expect(T.climbTireMs).toBeLessThanOrEqual(3000);
      expect(climb(T.climbTireMs - 100).s.vy).toBe(-T.climbSpeed);
      const tired = climb(T.climbTireMs + 100);
      expect(tired.events).toContain("clawsTired");
      expect(tired.s.clinging).toBe(-1);
      expect(tired.s.vy).toBe(T.tiredSlideSpeed);
      expect(T.tiredSlideSpeed).toBeGreaterThan(0);
      expect(T.tiredSlideSpeed).toBeLessThan(T.wallSlideSpeed);
    });

    it("hanging still doesn't stop the slide once tired", () => {
      const s = airStep(climb(T.climbTireMs + 100).s, input(), leftWall).state;
      expect(s.vy).toBe(T.tiredSlideSpeed);
    });

    it("so one wall only takes Arni about nine tiles up", () => {
      expect((T.climbSpeed * T.climbTireMs) / 1000 / 64).toBeLessThan(10);
    });

    it("kicking off and grabbing the same wall again doesn't rest the claws", () => {
      let s = climb(T.climbTireMs + 100).s;
      s = airStep(s, input({ jump: true }), leftWall).state;
      for (let i = 0; i < 15; i++) s = airStep(s, input(), { canClimb: true }).state;
      s = airStep(s, input({ left: true }), leftWall).state;
      s = airStep(s, input({ left: true }), leftWall).state;
      expect(s.clinging).toBe(-1);
      expect(s.vy).toBe(T.tiredSlideSpeed);
    });

    it("grabbing a wall on the other side is fresh (zig-zag up a shaft)", () => {
      let s = climb(T.climbTireMs + 100).s;
      s = airStep(s, input({ jump: true }), leftWall).state;
      for (let i = 0; i < 15; i++) s = airStep(s, input(), { canClimb: true }).state;
      s = airStep(s, input({ right: true }), rightWall).state;
      s = airStep(s, input({ right: true }), rightWall).state;
      expect(s.clinging).toBe(1);
      expect(s.vy).toBe(-T.climbSpeed);
    });

    it("landing rests the claws", () => {
      let s = climb(T.climbTireMs + 100).s;
      s = stepPlayer(s, input(), { grounded: true, canStand: true, vx: 0, vy: 0 }, DT).state;
      expect(climb(500, { ...s, grounded: false, vy: 400 }).s.vy).toBe(-T.climbSpeed);
    });
  });

  it("doesn't grab while standing on the ground", () => {
    const r = stepPlayer(initialPlayer(), input({ left: true }), { grounded: true, canStand: true, ...leftWall, vx: 0, vy: 0 }, DT);
    expect(r.state.clinging).toBe(0);
  });

  it("no gliding while clinging", () => {
    let s = airStep(falling(), input({ left: true }), { ...leftWall, canGlide: true }).state;
    s = airStep(s, input({ down: true, jump: false }), { ...leftWall, canGlide: true }).state;
    expect(s.gliding).toBe(false);
  });
});

describe("jet pack (power-up): hold JUMP in the air to fly", () => {
  const jet = { canJet: true };

  it("a tap on the ground is still a plain jump, not a flight", () => {
    const s: PlayerState = { ...initialPlayer(), grounded: true };
    const r = stepPlayer(s, input({ jump: true }), { grounded: true, canStand: true, canJet: true, vx: 0, vy: 0 }, DT);
    expect(r.events).toContain("jump");
    expect(r.state.jetting).toBe(false);
  });

  it("holding JUMP flies once the jump stops rising, and climbs up to a top speed", () => {
    let s: PlayerState = { ...initialPlayer(), grounded: true };
    const events: PlayerEvent[] = [];
    let r = stepPlayer(s, input({ jump: true }), { grounded: true, canStand: true, canJet: true, vx: 0, vy: 0 }, DT);
    s = r.state;
    expect(s.jetting).toBe(false);
    for (let i = 0; i < 120; i++) {
      r = airStep(s, input({ jump: true }), jet);
      s = r.state;
      events.push(...r.events);
    }
    expect(s.jetting).toBe(true);
    expect(s.vy).toBe(-T.jetMaxRise);
    expect(events).toContain("jetStart");
  });

  it("pressing JUMP in mid-air flies straight away, and slows a fall", () => {
    const r = airStep(falling(900), input({ jump: true }), jet);
    expect(r.state.jetting).toBe(true);
    expect(r.state.vy).toBeLessThan(900);
  });

  it("does nothing without the jet pack (or with an empty tank)", () => {
    expect(airStep(falling(400), input({ jump: true }), {}).state.jetting).toBe(false);
  });

  it("SPECIAL no longer flies", () => {
    expect(airStep(falling(400), input({ special: true }), jet).state.jetting).toBe(false);
  });

  it("the coyote window after a ledge still jumps instead", () => {
    const r = airStep({ ...falling(0), coyoteMs: 80 }, input({ jump: true }), jet);
    expect(r.events).toContain("jump");
    expect(r.state.jetting).toBe(false);
  });

  it("doesn't cut a spring's launch short: it waits until he slows to its top speed", () => {
    const launched = { ...falling(-(T.jetMaxRise + 400)), rising: false };
    expect(airStep(launched, input({ jump: true }), jet).state.jetting).toBe(false);
    expect(airStep({ ...launched, vy: -T.jetMaxRise + 10 }, input({ jump: true }), jet).state.jetting).toBe(true);
  });

  it("stops when JUMP is let go (or the fuel runs out), and gravity takes over", () => {
    let s = airStep(falling(0), input({ jump: true }), jet).state;
    const r = airStep(s, input(), jet);
    expect(r.state.jetting).toBe(false);
    expect(r.events).toContain("jetEnd");
    s = r.state;
    expect(airStep(s, input(), jet).state.vy).toBeGreaterThan(s.vy);
    const dry = airStep(airStep(falling(0), input({ jump: true }), jet).state, input({ jump: true }), {});
    expect(dry.state.jetting).toBe(false);
  });

  it("steers in the air while flying", () => {
    let s = falling(0);
    for (let i = 0; i < 20; i++) s = airStep(s, input({ jump: true, right: true }), jet).state;
    expect(s.vx).toBeGreaterThan(T.runSpeed * 0.9);
  });

  it("on a wall, JUMP still kicks off it rather than flying", () => {
    const s = airStep(falling(), input({ left: true }), { canClimb: true, wallLeft: true }).state;
    const r = airStep(s, input({ left: true, jump: true }), { canClimb: true, wallLeft: true, ...jet });
    expect(r.events).toContain("wallKick");
    expect(r.state.jetting).toBe(false);
  });

  it("flies before it glides: with wings too, the wings take over when the tank is empty", () => {
    const r = airStep(falling(300), input({ jump: true }), { canGlide: true, ...jet });
    expect(r.state.jetting).toBe(true);
    expect(r.state.gliding).toBe(false);
    expect(airStep(falling(300), input({ jump: true }), { canGlide: true }).state.gliding).toBe(true);
  });
});
