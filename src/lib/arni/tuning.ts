/**
 * Arni's movement feel. Units: pixels, px/s, px/s², milliseconds.
 * Tweak freely — tests check relationships (e.g. "charged jump is much
 * higher than normal"), not exact numbers.
 */
export const TUNING = {
  // Running
  runSpeed: 340,
  groundAccel: 2400,
  groundDecel: 2800,
  airAccel: 1600,
  airDecel: 700,
  /** Extra acceleration when reversing direction, for snappy turns. */
  turnMult: 1.6,

  // Crouch / crawl
  crawlSpeed: 150,

  // Gravity
  gravity: 2000,
  /** Falling uses heavier gravity: floaty rise, snappy fall. */
  fallGravityMult: 1.7,
  maxFallSpeed: 1100,
  /** Small downward push while grounded so ground contact never flickers. */
  groundStick: 60,

  // Jumping
  jumpVelocity: 860, // ≈ 2.9 tiles high
  /** Releasing jump while rising multiplies upward speed by this. */
  jumpCutMult: 0.4,
  coyoteMs: 100,
  jumpBufferMs: 120,

  // Crouch-charged jump
  chargedJumpVelocity: 1060, // ≈ 4.4 tiles high at full charge
  chargeMinMs: 250,
  chargeMaxMs: 600,

  // Slide
  slideMinSpeed: 260,
  slideSpeed: 560,
  slideMs: 450,
  slideFriction: 500,

  // Tail whip (spin attack — hits both sides)
  whipMs: 180,
  whipCooldownMs: 380,
  /** How far the tail reaches past Arni's body on each side. */
  whipReach: 52,

  // Stomp
  stompBounce: 620,
  stompBounceHigh: 900,
  /** How far below an enemy's top Arni's feet can be (last frame) and still count as a stomp. */
  stompTolerance: 14,
  /** After a stomp, a foe that survived it (a Bruiser, a Billy Ram) can't hurt Arni for this long: he's still inside its head on the bounce. */
  stompGraceMs: 250,

  // Ground pound (power-up)
  poundSpeed: 1300,
  /** Radius (px) around the landing spot that hits minions. */
  poundRadius: 150,

  // Wings (power-up): hold JUMP while falling
  glideFallSpeed: 150,
  /** How fast a fall slows to gliding speed. */
  glideBrake: 6000,

  // Claws (power-up): cling to walls
  climbSpeed: 230,
  wallSlideSpeed: 280,
  /** Claws tire after this much climbing on one wall (rested by landing or a wall on the other side). */
  climbTireMs: 2500,
  /** Tired claws can't hold: a slow slide down the wall. */
  tiredSlideSpeed: 110,
  wallKickX: 420,
  wallKickY: 760,
  /** After a wall kick, steering is ignored this long so Arni leaves the wall. */
  wallKickLockMs: 170,
  /** Climbing over the top of a wall hops Arni up onto the ledge. */
  ledgePop: 560,

  // Jet pack (power-up): hold JUMP in the air for thrust
  jetAccel: 3800,
  /** Top climbing speed under thrust. */
  jetMaxRise: 520,

  // Bounce mushroom
  springVelocity: 1250, // ≈ 6 tiles
  springVelocityHigh: 1420,

  // Wind (World 3 and Sky): a side gust shifts the speed Arni runs at; an updraft lifts him
  windSpeed: 220,
  windLift: 3600,
  /** Top rising speed in an updraft. */
  windMaxRise: 480,

  // Goo (left by Mush): slippery footing
  gooAccelMult: 0.2,
  gooDecelMult: 0.05,

  // Ice (World 3): slipperier than goo. Slow to get going, very slow to stop,
  // a long skid to turn, and a running slide a bit faster than a run.
  iceAccelMult: 0.15,
  iceDecelMult: 0.025,
  iceSpeedMult: 1.25,

  // Getting hurt
  maxHearts: 3,
  invulnMs: 1200,
  hurtStunMs: 300,
  hurtKnockbackX: 300,
  hurtKnockbackY: 520,

  // A Screamer's shockwave ring: a shove, no damage (and no steering until it's spent)
  shoveX: 520,
  shoveY: 260,
  shoveStunMs: 260,
  /** Crouched on the ground, Arni braces: the shove is this much of a full one. */
  shoveBraceMult: 0.25,
} as const;

/**
 * Swimming (World 4: Lagoon; Arni 2 preview only). Doggy-paddling without
 * fins: slow, gently sinking, with a weak JUMP stroke that can repeat, so
 * Arni can always reach the surface. Swim fins: fast, any direction.
 * `submerged` is the fraction of Arni's body below the water line.
 */
export const SWIM = {
  /** Swimming starts when this much of Arni is under; he stays swimming until it drops below `leaveFraction`. */
  enterFraction: 0.55,
  leaveFraction: 0.35,
  /** Less than this much under (his head is out): JUMP hops out onto the ledge instead of a stroke. */
  surfaceFraction: 0.75,
  // Doggy-paddle (no fins)
  paddleSpeed: 170,
  paddleAccel: 1100,
  /** Gentle sinking when nothing is pressed, and the slow dive of holding ↓. */
  sinkSpeed: 55,
  diveSpeed: 150,
  /** How fast water slows a fall or a stroke down to those speeds. */
  vertAccel: 1200,
  /** Water brakes a fall (diving in, a ground pound) much harder than that. */
  fallBrake: 3600,
  /** JUMP strokes upward this fast; holding it strokes again every `strokeRepeatMs`. */
  strokeSpeed: 340,
  strokeRepeatMs: 380,
  /** The hop out of the water at the surface (a bit over 2 tiles of rise, less the body still under). */
  hopSpeed: 780,
  // Swim fins
  finSpeed: 420,
  finVertSpeed: 380,
  finAccel: 2600,
  /** Fins kick (and sound) at most this often. */
  finKickMs: 420,
} as const;

/**
 * Water currents (`}` `{` `]` `[`; World 4: Lagoon; Arni 2 preview only). A
 * current adds this much speed (px/s) to a swimmer's own, in the way it
 * flows, and does nothing out of the water. It's weaker than every swim
 * speed that can fight it (fins, the stroke), and about as strong as the
 * doggy-paddle: the paddle just barely holds its own against it.
 */
export const CURRENT = {
  push: 160,
} as const;

/**
 * Baby Arni (a transform; Arni 2 preview only): tiny Arni in a diaper. A
 * smaller body that fits mouse holes, a slower run, and a floaty jump: about
 * as high as Arni's (never higher: the level lint counts on it) but in a long
 * lazy arc, with a gentle fall. Everything not named here is TUNING's.
 */
export const BABY = {
  /** Hitbox per pose (px). The sprites keep Arni's 96×96 frame; the art sits in the bottom part. */
  bodies: {
    stand: { width: 30, height: 48 },
    crouch: { width: 40, height: 30 },
    slide: { width: 40, height: 28 },
  },
  runSpeed: 300,
  crawlSpeed: 120,
  /** Floaty: lower gravity, so the same height takes much longer. */
  jumpVelocity: 600, // ≈ 2.8 tiles high at gravity 1000
  chargedJumpVelocity: 740,
  gravity: 1000,
  fallGravityMult: 1.25,
  maxFallSpeed: 560,
  /** The blink after a hit pops him back to normal Arni (no heart is lost). Shorter than a real hit's. */
  popInvulnMs: 800,
  /** How far (px) a pop looks to find room for normal Arni. */
  pushOutMaxPx: 10 * 64,
  /** Gear (wings, jet pack, fins…) is drawn at this size on him; hats are bigger, because his head is nearly as wide as Arni's. */
  gearScale: 0.62,
  hatScale: 0.85,
} as const;

/**
 * Mega Arni (a timed transform; Arni 2 preview only): twice his size, for
 * 10 s, invincible, smashing minions and breakable blocks as he goes. He
 * runs and jumps as normal Arni (TUNING); only his body is bigger.
 */
export const MEGA = {
  /** Base duration (ms); the plesiosaur perk stretches it (megaArni.megaDuration). */
  durationMs: 10000,
  /** Hitbox per pose (px): exactly twice normal Arni's (player.ts BODIES). */
  bodies: {
    stand: { width: 88, height: 156 },
    crouch: { width: 120, height: 88 },
    slide: { width: 120, height: 80 },
  },
  /** Gear (wings, jet pack, fins…) and hats are drawn at this size on him. */
  gearScale: 2,
  /** How far past his body (px) he smashes blocks he's pressed against. */
  smashReach: 8,
  /** Overlap (px) with a wall that physics leaves behind and isn't "too tight". */
  tightSlop: 6,
} as const;
