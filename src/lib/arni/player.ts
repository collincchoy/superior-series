/**
 * Arni's movement state machine — pure, framework-free, unit-tested.
 *
 * Each frame the scene passes the physics body's post-collision velocity
 * and contact info (`PlayerEnv`); stepPlayer returns the new velocity and
 * pose. Gravity lives here (the body has Arcade gravity disabled) so jump
 * arcs are fully controlled and testable.
 */
import { SWIRL, rideStep, swirlLaunch, type SwirlPull } from "./swirl.js";
import { SLAM_MIN_AIR_PX } from "./slam.js";
import type { PlayerInput } from "./input.js";
import { BABY, CURRENT, MEGA, SWIM, TUNING as T } from "./tuning.js";

export type Pose = "stand" | "crouch" | "slide";
export type Facing = 1 | -1;

export interface PlayerState {
  pose: Pose;
  facing: Facing;
  vx: number;
  /** Positive is down (screen coordinates). */
  vy: number;
  grounded: boolean;
  coyoteMs: number;
  jumpBufferMs: number;
  chargeMs: number;
  slideMs: number;
  /** Jump button held last frame (for press detection). */
  jumpHeld: boolean;
  /** In the rising part of a jump that can still be cut short. */
  rising: boolean;
  /** Remaining time the tail-whip hitbox is active. */
  attackMs: number;
  attackCooldownMs: number;
  attackHeld: boolean;
  /** Remaining knockback stun (no control). */
  stunMs: number;
  /** Slamming down in a ground pound. */
  pounding: boolean;
  downHeld: boolean;
  /** ↓ held in a way that can pound (with `straightDownPounds`, only straight ↓): its press starts a pound. */
  poundDownHeld: boolean;
  /** Wings: falling slowly with JUMP held. */
  gliding: boolean;
  /** Claws: holding the wall on this side (-1 left, 1 right), or 0. */
  clinging: Facing | 0;
  /** Time spent climbing since the claws last rested (TUNING.climbTireMs). */
  climbMs: number;
  /** The side of the last wall grabbed since landing (0: none yet). */
  wallSide: Facing | 0;
  /** Just kicked off a wall: steering is ignored until this runs out. */
  kickLockMs: number;
  /** Riding a swirl current: how long so far (0: not in one, or on the ground). */
  swirlRideMs: number;
  /** Just thrown out of a swirl by JUMP: it leaves him alone until this runs out or he is clear of it. */
  swirlLockMs: number;
  /** Which swirl threw him (SwirlPull.id): any other may catch him while the lock runs. */
  swirlLockId: number;
  /** Flying on the jet pack's thrust. */
  jetting: boolean;
  /** Swimming: enough of Arni is under water (see SWIM). */
  swimming: boolean;
  /** In the water at all (swimming, or thrusting through it): drives the splashes. */
  wet: boolean;
  /** Wait before the next paddle stroke (or fin kick). */
  strokeMs: number;
}

export interface PlayerEnv {
  grounded: boolean;
  /** Is there head room to stand up from crouch/slide? */
  canStand: boolean;
  /** Standing in goo: sluggish to start, slow to stop. */
  slippery?: boolean;
  /** Standing on ice: slipperier still (see TUNING.ice*). Wins over goo. */
  icy?: boolean;
  /** May ↓ in mid-air slam (live: Arni holds the pound power-up; preview: always, see slam.ts). */
  canPound?: boolean;
  /**
   * Preview's base slam, with stricter gates than the live power-up: only in genuine mid-air (not in
   * the coyote window after leaving a ledge), never while the jet pack thrusts, and never touching
   * water (↓ there swims down). Left off in the live game so its pound is exactly as it was.
   */
  baseSlam?: boolean;
  /** Preview: Arni holds the pound power (it slams at any height; the base slam needs `airBelow`). */
  poundPower?: boolean;
  /** Preview move pad: a diagonal ↓ in the air only steers; only a straight ↓ pounds. Keyboard and buttons leave it off. */
  straightDownPounds?: boolean;
  /** Preview: px of open air under his feet (only measured on the frame ↓ is pressed). Unset = plenty. */
  airBelow?: number;
  /** Has wings: hold JUMP while falling to glide. */
  canGlide?: boolean;
  /** Has claws: push into a wall to cling and climb. */
  canClimb?: boolean;
  /** A climbable wall right beside Arni on that side. */
  wallLeft?: boolean;
  wallRight?: boolean;
  /** Has the jet pack with fuel left: hold JUMP in the air to fly (see `jetFires`). */
  canJet?: boolean;
  /** Wind where Arni is, scaled by the gust (x: -1…1 sideways, y: -1…0 up). */
  wind?: { x: number; y: number };
  /** The swirl current where Arni is (Starry Encore; see swirl.ts): on the ground a tailwind that lifts him on its rising side, in the air a ride round it. */
  swirl?: SwirlPull;
  /** Has swim fins: fast swimming in any direction. */
  canSwim?: boolean;
  /** How Arni sits in water (preview only; none when dry): the fraction of him under, and the surface's own vertical speed (px/s, negative = rising). */
  water?: { submerged: number; surfaceVy?: number };
  /** Baby Arni: a smaller body and a floaty jump (BABY). */
  baby?: boolean;
  /** The water current where Arni is (a unit vector; Lagoon, preview only): pushes a swimmer, scaled by CURRENT.push. */
  current?: { x: number; y: number };
  vx: number;
  vy: number;
}

export type PlayerEvent =
  | "jump"
  | "chargedJump"
  | "chargeReady"
  | "land"
  | "crouch"
  | "stand"
  | "slideStart"
  | "slideEnd"
  | "whip"
  | "poundStart"
  | "poundLand"
  | "glideStart"
  | "glideEnd"
  | "cling"
  | "wallKick"
  | "ledgePop"
  | "clawsTired"
  | "jetStart"
  | "jetEnd"
  | "splashIn"
  | "splashOut"
  | "stroke"
  | "finKick"
  | "surfaceHop";

export interface StepResult {
  state: PlayerState;
  events: PlayerEvent[];
}

const BODIES: Record<Pose, { width: number; height: number }> = {
  stand: { width: 44, height: 78 },
  crouch: { width: 60, height: 44 },
  slide: { width: 60, height: 40 },
};

/** Collision box for a pose (Baby Arni's, if `baby`; Mega Arni's, if `mega`). Feet stay at the bottom of the sprite. */
export function bodyFor(pose: Pose, baby = false, mega = false): { width: number; height: number } {
  if (mega) return MEGA.bodies[pose];
  return baby ? BABY.bodies[pose] : BODIES[pose];
}

const LAUNCH_SCALE = Math.sqrt(BABY.gravity / T.gravity);

type Tuning = { readonly [K in keyof typeof T]: number };

/** TUNING with Baby Arni's own run, jump and fall (what stepPlayer uses while `env.baby`). */
const BABY_TUNING: Tuning = {
  ...T,
  // Launches (wall kick, ledge hop, springs, stomp bounces) are scaled by √(gravity ratio), so he rises exactly as high as Arni does, just slower.
  wallKickY: T.wallKickY * LAUNCH_SCALE,
  ledgePop: T.ledgePop * LAUNCH_SCALE,
  springVelocity: T.springVelocity * LAUNCH_SCALE,
  springVelocityHigh: T.springVelocityHigh * LAUNCH_SCALE,
  stompBounce: T.stompBounce * LAUNCH_SCALE,
  stompBounceHigh: T.stompBounceHigh * LAUNCH_SCALE,
  runSpeed: BABY.runSpeed,
  crawlSpeed: BABY.crawlSpeed,
  jumpVelocity: BABY.jumpVelocity,
  chargedJumpVelocity: BABY.chargedJumpVelocity,
  gravity: BABY.gravity,
  fallGravityMult: BABY.fallGravityMult,
  maxFallSpeed: BABY.maxFallSpeed,
};

export function initialPlayer(): PlayerState {
  return {
    pose: "stand",
    facing: 1,
    vx: 0,
    vy: 0,
    grounded: false,
    coyoteMs: 0,
    jumpBufferMs: 0,
    chargeMs: 0,
    slideMs: 0,
    jumpHeld: false,
    rising: false,
    attackMs: 0,
    attackCooldownMs: 0,
    attackHeld: false,
    stunMs: 0,
    pounding: false,
    downHeld: false,
    poundDownHeld: false,
    gliding: false,
    clinging: 0,
    climbMs: 0,
    wallSide: 0,
    kickLockMs: 0,
    swirlRideMs: 0,
    swirlLockMs: 0,
    swirlLockId: -1,
    jetting: false,
    swimming: false,
    wet: false,
    strokeMs: 0,
  };
}

export function isWhipping(s: PlayerState): boolean {
  return s.attackMs > 0;
}

/**
 * Knock Arni away from a hit. `fromDir` is the side the hit came from (+1 right, -1 left, 0 below).
 * `knock` scales the sideways fling (a charging Billy Ram hits much harder), with a bit more lift.
 */
export function applyHurt(s: PlayerState, fromDir: -1 | 0 | 1, knock = 1): PlayerState {
  return {
    ...s,
    vx: -fromDir * T.hurtKnockbackX * knock,
    vy: -T.hurtKnockbackY * Math.min(knock, 1.25),
    stunMs: T.hurtStunMs,
    grounded: false,
    rising: false,
    attackMs: 0,
    slideMs: 0,
    chargeMs: 0,
    pounding: false,
    gliding: false,
    clinging: 0,
    climbMs: 0,
    wallSide: 0,
    kickLockMs: 0,
    swirlRideMs: 0,
    swirlLockMs: 0,
    swirlLockId: -1,
    jetting: false,
    pose: s.pose === "slide" ? "crouch" : s.pose,
  };
}

/**
 * Shoved by a shockwave toward `dir`: no damage, but no steering for a moment. Crouching on the ground braces.
 * `power` scales it (the Goat King's scream shoves harder than a Screamer's); at 0 (a super-rare goat kid buddy) nothing happens: no stun, no hop.
 */
export function applyShove(s: PlayerState, dir: -1 | 1, power = 1): PlayerState {
  if (power <= 0) return s;
  if (s.grounded && s.pose === "crouch") return { ...s, vx: dir * T.shoveX * T.shoveBraceMult * power };
  return {
    ...s,
    vx: dir * T.shoveX * power,
    vy: Math.min(s.vy, -T.shoveY * power),
    stunMs: Math.max(s.stunMs, T.shoveStunMs),
    grounded: false,
    rising: false,
    slideMs: 0,
    chargeMs: 0,
    gliding: false,
    clinging: 0,
    kickLockMs: 0,
    swirlRideMs: 0,
    swirlLockMs: 0,
    swirlLockId: -1,
    jetting: false,
    pose: s.pose === "slide" ? "crouch" : s.pose,
  };
}

/** Launch off a bounce mushroom. Holding jump goes even higher. */
export function applySpring(s: PlayerState, jumpHeld: boolean, baby = false): PlayerState {
  const tune: Tuning = baby ? BABY_TUNING : T;
  return {
    ...s,
    vy: -(jumpHeld ? tune.springVelocityHigh : tune.springVelocity),
    grounded: false,
    rising: false, // springs can't be cut short — the fun is the big launch
    clinging: 0,
    climbMs: 0,
    wallSide: 0,
    coyoteMs: 0,
    jumpBufferMs: 0,
    chargeMs: 0,
  };
}

/** Bounce off a stomped enemy. Holding jump bounces higher (and can still be cut short). */
export function applyBounce(s: PlayerState, jumpHeld: boolean, baby = false): PlayerState {
  const tune: Tuning = baby ? BABY_TUNING : T;
  return {
    ...s,
    vy: -(jumpHeld ? tune.stompBounceHigh : tune.stompBounce),
    grounded: false,
    rising: jumpHeld,
    clinging: 0,
    climbMs: 0,
    wallSide: 0,
    coyoteMs: 0,
    jumpBufferMs: 0,
  };
}

function approach(value: number, target: number, delta: number): number {
  return value < target
    ? Math.min(value + delta, target)
    : Math.max(value - delta, target);
}

/**
 * Swimming (SWIM): water takes over from gravity and the ground moves. No
 * fins: a slow paddle, gentle sinking, and a weak JUMP stroke that repeats
 * (a hop out at the surface), so Arni can always get out. Fins: fast, any
 * direction, hovering when nothing is pressed. A tide carries a swimmer
 * when nothing is pressed. Mutates `s`.
 */
function swimStep(
  s: PlayerState,
  prev: PlayerState,
  input: PlayerInput,
  env: PlayerEnv,
  dtMs: number,
  ctx: { stunned: boolean; dir: number; events: PlayerEvent[] },
): void {
  const dt = dtMs / 1000;
  const { stunned, dir, events } = ctx;
  const fins = !!env.canSwim;
  const up = !stunned && (input.up || input.jump);
  const down = !stunned && input.down;
  const surfaceVy = env.water?.surfaceVy ?? 0;
  const atSurface = (env.water?.submerged ?? 1) < SWIM.surfaceFraction;

  // Swimming isn't a pose: no crouch, slide, charge, glide or climb.
  if (prev.gliding) events.push("glideEnd");
  s.gliding = false;
  s.rising = false;
  s.chargeMs = 0;
  s.jetting = false;
  if (s.pose !== "stand") {
    if (s.pose === "slide") events.push("slideEnd");
    s.slideMs = 0;
    if (env.canStand) {
      s.pose = "stand";
      events.push("stand");
    } else s.pose = "crouch";
  }
  s.strokeMs = Math.max(0, prev.strokeMs - dtMs);

  // Sideways
  const topSpeed = fins ? SWIM.finSpeed : SWIM.paddleSpeed;
  const flowX = env.current ? env.current.x * CURRENT.push : 0;
  const flowY = env.current ? env.current.y * CURRENT.push : 0;
  s.vx = approach(s.vx, dir * topSpeed + flowX, (fins ? SWIM.finAccel : SWIM.paddleAccel) * dt);

  // Up and down
  // A tide carries him with it either way (a falling one can outrun the sinking drift).
  const drift = surfaceVy < 0 ? surfaceVy : Math.max(surfaceVy, fins ? 0 : SWIM.sinkSpeed);
  let target = drift;
  if (fins) target = up ? -SWIM.finVertSpeed : down ? SWIM.finVertSpeed : drift;
  else if (down) target = SWIM.diveSpeed;
  target += flowY; // a current carries him on top of whatever he does
  // Water brakes a fall hard (a dive in, a ground pound); everything else eases.
  const accel = fins ? SWIM.finAccel : s.vy > target ? SWIM.fallBrake : SWIM.vertAccel;
  s.vy = approach(s.vy, target, accel * dt);

  // A press (or JUMP held, once the last stroke is done) swims up: a stroke, or at the surface a hop out.
  const wantsUp = !stunned && (s.jumpBufferMs > 0 || (s.jumpHeld && s.strokeMs === 0));
  if (wantsUp && atSurface) {
    // Out of the water onto the ledge.
    s.vy = -SWIM.hopSpeed;
    s.rising = true;
    s.strokeMs = SWIM.strokeRepeatMs;
    events.push("surfaceHop");
  } else if (wantsUp && !fins) {
    s.vy = -SWIM.strokeSpeed;
    s.strokeMs = SWIM.strokeRepeatMs;
    s.jumpBufferMs = 0;
    events.push("stroke");
  } else if (fins && s.strokeMs === 0 && (dir !== 0 || up || down)) {
    s.strokeMs = SWIM.finKickMs;
    events.push("finKick");
  }
  s.jumpBufferMs = 0;
}

/** The base slam's extra gates (preview): the coyote window is over, no thrust, and no water touching him. */
function slamAirborne(s: PlayerState, env: PlayerEnv, jet: boolean): boolean {
  if (env.airBelow !== undefined && !env.poundPower && env.airBelow < SLAM_MIN_AIR_PX) return false;
  return s.coyoteMs <= 0 && !jet && !(env.water && env.water.submerged > 0);
}

/**
 * Jet pack: JUMP held in the air flies. Not while a jump is still rising (a tap stays a hop; holding
 * it takes off at the top), nor faster up than the jet climbs (a spring's launch isn't cut short),
 * nor in the coyote window (that's a jump), on a wall (JUMP kicks off) or swimming (JUMP swims up).
 */
function jetFires(prev: PlayerState, s: PlayerState, env: PlayerEnv, jumpNow: boolean, stunned: boolean, tune: Tuning): boolean {
  if (!env.canJet || !jumpNow || stunned || s.grounded) return false;
  if (prev.rising || s.vy < -tune.jetMaxRise || s.coyoteMs > 0) return false;
  return prev.clinging === 0 && !prev.swimming;
}

export function stepPlayer(
  prev: PlayerState,
  input: PlayerInput,
  env: PlayerEnv,
  dtMs: number,
): StepResult {
  const tune: Tuning = env.baby ? BABY_TUNING : T;
  const dt = dtMs / 1000;
  const events: PlayerEvent[] = [];
  const s: PlayerState = { ...prev, vx: env.vx, vy: env.vy, grounded: env.grounded };

  // Contact
  if (s.grounded && !prev.grounded) {
    events.push("land");
    s.rising = false;
  }
  if (s.grounded || !env.canClimb) s.clinging = 0;
  if (s.grounded) {
    s.climbMs = 0;
    s.wallSide = 0;
  }
  s.kickLockMs = Math.max(0, s.kickLockMs - dtMs);
  s.swirlLockMs = env.swirl && !s.grounded && env.swirl.id === s.swirlLockId ? Math.max(0, s.swirlLockMs - dtMs) : 0;
  s.coyoteMs = s.grounded ? tune.coyoteMs : Math.max(0, s.coyoteMs - dtMs);

  // Knockback stun: no steering, jumping or attacking
  const stunned = prev.stunMs > 0;
  s.stunMs = Math.max(0, s.stunMs - dtMs);

  // Jump press + buffer
  const jumpNow = input.jump || input.up;
  const jumpPressed = jumpNow && !prev.jumpHeld && !stunned;
  s.jumpBufferMs = jumpPressed ? tune.jumpBufferMs : Math.max(0, s.jumpBufferMs - dtMs);
  s.jumpHeld = jumpNow;

  // Tail whip
  s.attackMs = Math.max(0, s.attackMs - dtMs);
  s.attackCooldownMs = Math.max(0, s.attackCooldownMs - dtMs);
  const attackPressed = input.attack && !prev.attackHeld;
  s.attackHeld = input.attack;
  if (attackPressed && !stunned && s.attackCooldownMs === 0 && s.pose !== "slide") {
    s.attackMs = tune.whipMs;
    s.attackCooldownMs = tune.whipCooldownMs;
    events.push("whip");
  }

  // Ground pound (power-up): Down in mid-air slams straight down until landing.
  const poundDown = input.down && !(env.straightDownPounds && (input.left || input.right));
  const downPressed = poundDown && !prev.poundDownHeld;
  s.downHeld = input.down;
  s.poundDownHeld = poundDown;
  // Swimming (water.ts): enters at `enterFraction` under, and stays until under `leaveFraction`.
  const under = env.water ? env.water.submerged : 0;
  // `wet` is whether he's in the water (it fires the splashes); thrust only turns the swim physics off.
  const wet = under >= (prev.wet ? SWIM.leaveFraction : SWIM.enterFraction);
  const jet = jetFires(prev, s, env, jumpNow, stunned, tune);
  const swimming = wet && !jet;
  if (wet && !prev.wet) events.push("splashIn");
  else if (!wet && prev.wet) events.push("splashOut");
  s.wet = wet;
  s.swimming = swimming;
  if (swimming) s.pounding = false; // a slam ends in the water, and can't start there
  if (prev.pounding && s.grounded && !swimming) {
    s.pounding = false;
    events.push("poundLand");
  } else if (!s.pounding && !s.grounded && !swimming && downPressed && env.canPound && !stunned && s.clinging === 0 && (!env.baseSlam || slamAirborne(s, env, jet))) {
    s.pounding = true;
    s.rising = false;
    s.chargeMs = 0;
    events.push("poundStart");
  }
  if (s.pounding) {
    if (prev.gliding) events.push("glideEnd");
    s.gliding = false;
    s.vx = 0;
    s.vy = tune.poundSpeed;
    s.jumpBufferMs = 0;
    return { state: s, events };
  }

  const dir = stunned ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (stunned || swimming) s.clinging = 0;

  // Claws (power-up): cling to a wall, climb, slide down, or kick off.
  const wallOn = (side: Facing): boolean => (side < 0 ? !!env.wallLeft : !!env.wallRight);
  if (s.clinging !== 0) {
    const side = s.clinging;
    if (jumpPressed) {
      s.clinging = 0;
      s.facing = -side as Facing;
      s.vx = -side * tune.wallKickX;
      s.vy = -tune.wallKickY;
      s.rising = true;
      s.kickLockMs = tune.wallKickLockMs;
      s.jumpBufferMs = 0;
      s.coyoteMs = 0;
      events.push("wallKick");
      return { state: s, events };
    }
    if (dir === -side) {
      s.clinging = 0; // pushing away lets go
    } else if (!wallOn(side)) {
      s.clinging = 0;
      if (dir === side && prev.vy < 0) {
        // Climbed over the top: hop up onto the ledge.
        s.vx = side * tune.crawlSpeed;
        s.vy = -tune.ledgePop;
        events.push("ledgePop");
        return { state: s, events };
      }
    } else {
      s.facing = side;
      s.vx = 0;
      const wasTired = s.climbMs >= tune.climbTireMs;
      if (!wasTired && dir === side && !input.down) s.climbMs += dtMs;
      const tired = s.climbMs >= tune.climbTireMs;
      if (tired && !wasTired) events.push("clawsTired");
      s.vy = input.down ? tune.wallSlideSpeed : tired ? tune.tiredSlideSpeed : dir === side ? -tune.climbSpeed : 0;
      s.jumpBufferMs = 0;
      return { state: s, events };
    }
  } else if (!s.grounded && env.canClimb && dir !== 0 && wallOn(dir as Facing) && s.kickLockMs === 0 && !stunned && !jet && !swimming) {
    // A wall on the other side rests the claws (zig-zag up a shaft); the same wall again doesn't.
    if (s.wallSide !== dir) s.climbMs = 0;
    s.wallSide = dir as Facing;
    s.clinging = dir as Facing;
    s.facing = dir as Facing;
    s.vx = 0;
    s.vy = 0;
    s.rising = false;
    s.jumpBufferMs = 0;
    if (s.gliding) events.push("glideEnd");
    s.gliding = false;
    events.push("cling");
    return { state: s, events };
  }

  if (dir !== 0 && s.pose !== "slide") s.facing = dir as Facing;

  if (swimming) {
    swimStep(s, prev, input, env, dtMs, { stunned, dir, events });
    return { state: s, events };
  }
  s.strokeMs = 0;

  // Pose transitions
  if (s.pose === "slide") {
    s.slideMs -= dtMs;
    if (s.slideMs <= 0 || Math.abs(s.vx) < tune.crawlSpeed) {
      s.pose = input.down || !env.canStand ? "crouch" : "stand";
      s.slideMs = 0;
      events.push("slideEnd");
    }
  } else if (s.pose === "stand" && s.grounded && input.down) {
    if (Math.abs(s.vx) >= tune.slideMinSpeed) {
      s.pose = "slide";
      s.slideMs = tune.slideMs;
      s.vx = s.facing * tune.slideSpeed;
      events.push("slideStart");
    } else {
      s.pose = "crouch";
      events.push("crouch");
    }
  } else if (s.pose === "crouch" && !input.down && env.canStand) {
    s.pose = "stand";
    events.push("stand");
  }

  // Charge (crouched, grounded). Crawling doesn't cancel it, so a super jump can start with a heading.
  if (s.pose === "crouch" && s.grounded) {
    const before = s.chargeMs;
    s.chargeMs = Math.min(tune.chargeMaxMs, s.chargeMs + dtMs);
    if (before < tune.chargeMinMs && s.chargeMs >= tune.chargeMinMs) events.push("chargeReady");
  } else if (!(s.pose === "crouch" && s.grounded && s.jumpBufferMs > 0)) {
    s.chargeMs = 0;
  }

  // Riding a swirl current: it holds him up and carries him round, and JUMP throws him out. A jump still on its way up goes through.
  const jumpingIn = s.rising && jumpNow && s.vy < -SWIRL.rideSpeed;
  const jumpingOff = s.coyoteMs > 0 && s.jumpBufferMs > 0;
  if (env.swirl && !s.grounded && !jumpingOff && !stunned && !jet && s.kickLockMs === 0 && s.swirlLockMs === 0 && !jumpingIn) {
    s.rising = false;
    if (s.gliding) events.push("glideEnd");
    s.gliding = false;
    if (prev.jetting) events.push("jetEnd");
    s.jetting = false;
    s.swirlRideMs += dtMs;
    if (s.jumpBufferMs > 0 && s.swirlRideMs >= SWIRL.launchAfterMs) {
      Object.assign(s, swirlLaunch(s.vx, s.vy));
      s.jumpBufferMs = 0;
      s.swirlRideMs = 0;
      s.swirlLockMs = SWIRL.launchLockMs;
      s.swirlLockId = env.swirl.id;
      events.push("jump");
    } else {
      Object.assign(s, rideStep(env.swirl, s.vx, s.vy, dir, tune.gravity, dt));
    }
    return { state: s, events };
  }
  s.swirlRideMs = 0;

  // Horizontal
  if (s.pose === "slide") {
    s.vx = approach(s.vx, 0, tune.slideFriction * dt);
  } else if (stunned) {
    s.vx = approach(s.vx, 0, tune.airDecel * dt);
  } else if (s.kickLockMs > 0) {
    // Kicked off a wall: keep flying away from it for a moment.
  } else if (s.swirlLockMs > 0 && (dir === 0 || dir * s.vx > tune.runSpeed)) {
    // Thrown out of a swirl: keep the speed it gave him, unless he steers.
  } else {
    const max = s.pose === "crouch" ? tune.crawlSpeed : tune.runSpeed;
    const icy = s.grounded && !!env.icy;
    const target = dir * max * (icy ? tune.iceSpeedMult : 1) + (env.wind ? env.wind.x * tune.windSpeed : 0) + (env.swirl && s.grounded ? env.swirl.x * SWIRL.speed : 0);
    let accel = s.grounded
      ? dir !== 0 ? tune.groundAccel : tune.groundDecel
      : dir !== 0 ? tune.airAccel : tune.airDecel;
    if (dir !== 0 && s.vx !== 0 && Math.sign(s.vx) !== dir) accel *= tune.turnMult;
    if (icy) accel *= dir !== 0 ? tune.iceAccelMult : tune.iceDecelMult;
    else if (s.grounded && env.slippery) accel *= dir !== 0 ? tune.gooAccelMult : tune.gooDecelMult;
    s.vx = approach(s.vx, target, accel * dt);
  }

  // Jump
  let jumped = false;
  if (s.jumpBufferMs > 0 && (s.grounded || s.coyoteMs > 0)) {
    const charged = s.pose === "crouch" && s.chargeMs >= tune.chargeMinMs;
    if (charged) {
      const t = (s.chargeMs - tune.chargeMinMs) / (tune.chargeMaxMs - tune.chargeMinMs);
      s.vy = -(tune.jumpVelocity + (tune.chargedJumpVelocity - tune.jumpVelocity) * t);
      events.push("chargedJump");
    } else {
      s.vy = -tune.jumpVelocity;
      events.push("jump");
    }
    if (s.pose !== "stand" && env.canStand) s.pose = "stand";
    s.slideMs = 0;
    s.chargeMs = 0;
    s.jumpBufferMs = 0;
    s.coyoteMs = 0;
    s.grounded = false;
    s.rising = true;
    jumped = true;
  }

  // Jet pack: thrust instead of gravity, climbing up to a top speed.
  if (jet) {
    if (!prev.jetting) events.push("jetStart");
    s.jetting = true;
    s.grounded = false;
    s.rising = false;
    s.vy = Math.max(-tune.jetMaxRise, s.vy - tune.jetAccel * dt);
    if (s.gliding) events.push("glideEnd");
    s.gliding = false;
    return { state: s, events };
  }
  if (prev.jetting) events.push("jetEnd");
  s.jetting = false;

  // Variable jump height
  if (s.rising && !jumped) {
    if (s.vy >= 0) {
      s.rising = false;
    } else if (!jumpNow) {
      s.vy *= tune.jumpCutMult;
      s.rising = false;
    }
  }

  // Gravity
  if (!jumped) {
    if (s.grounded) {
      s.vy = tune.groundStick;
    } else {
      const g = s.vy > 0 ? tune.gravity * tune.fallGravityMult : tune.gravity;
      s.vy = Math.min(tune.maxFallSpeed, s.vy + g * dt);
    }
  }

  // Updraft: lifts Arni (off the ground, too) up to a top speed.
  if (env.wind && env.wind.y < 0) {
    const from = s.grounded ? 0 : s.vy; // no "stick to the ground" pull against the lift
    s.vy = Math.max(-tune.windMaxRise, from + env.wind.y * tune.windLift * dt);
    if (s.vy < 0) s.grounded = false;
  }

  // Swirl current: its rising side takes him off his feet (the ride itself is above).
  if (env.swirl && s.grounded && !jumped && env.swirl.y < -SWIRL.liftFrom) {
    s.vy = env.swirl.y * SWIRL.lift * dt;
    s.grounded = false;
  }

  // Wings (power-up): holding JUMP on the way down glides.
  const glide = !!env.canGlide && !s.grounded && jumpNow && s.vy > 0 && !s.rising && !stunned;
  if (glide) {
    s.vy = s.vy > tune.glideFallSpeed ? approach(s.vy, tune.glideFallSpeed, tune.glideBrake * dt) : s.vy;
    if (!prev.gliding) events.push("glideStart");
  } else if (prev.gliding) {
    events.push("glideEnd");
  }
  s.gliding = glide;

  return { state: s, events };
}
