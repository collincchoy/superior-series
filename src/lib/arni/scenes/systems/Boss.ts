import Phaser from "phaser";
import { arenaCameraBounds, arenaTriggerX, bossFloor, bossHeldInArena, findArena, findArenas, keepInArena, type Arena } from "../../arena.js";
import { withTile } from "../../blocks.js";
import { BOSSES, BOSS_HIT_INSET, type BossId, type BossInstance, type BossPart, type HitHow } from "../../bossDef.js";
import { overlaps, resolveEnemyContact, type ContactResult, type Rect } from "../../combat.js";
import { PAN_MS, arenaOfStage, panAt, stageCameraBounds, stageCameraTarget, stageEntry, stageProblems, stageToBegin, strayedFromStage, type StageDef } from "../../bossStages.js";
import { canAimFrom, CLIMB_PROMPT, climbPromptDue, podMuzzle, rigConfig, rigPerch, rigRespawn, rigStart, rigStep, spreadTargets, type RigConfig, type RigState } from "../../rigging.js";
import { megaBossContact } from "../../megaArni.js";
import { TILE_SIZE } from "../../constants.js";
import { AI } from "../../enemyAi.js";
import { blockedByObstacle } from "../../goats.js";
import { summonSpots } from "../../bossSummons.js";
import { isSolidTile } from "../../level/collision.js";
import { spawnPoint, tileCenter } from "../../level/parseLevel.js";
import { bodyRect, centerX, type LevelContext } from "../context.js";
import { Cannonballs, type CannonStyle } from "./Cannonballs.js";
import { RexPod } from "./RexPod.js";
import { RexRocket, STUCK_DEPTH, STUCK_SINK } from "./RexRocket.js";
import { SKY_REX_ART } from "../../skyRexArt.js";
import { PLANTAIN_ART } from "../../plantainArt.js";
import { DECK_ART } from "../../airshipDeckArt.js";
import { LAGOON_ART } from "../../lagoonArt.js";
import { isPreview } from "../../preview.js";
import type { BossTuning } from "../../bossTuning.js";
import { plantainConfig, NEST_OFFSET, PLANTAIN, swingOffset } from "../../plantain.js";
import { SPEED_LINE } from "../../speedLines.js";
import { floatPrompt } from "./floatPrompt.js";
import { DudHint } from "./DudHint.js";
import { DepthBananas } from "./DepthBananas.js";
import { Swings } from "./Swings.js";
import { crewLandings, crewOnDeck } from "../../crew.js";
import type { Water } from "./Water.js";
import { sound } from "../sound.js";
import type { Blocks } from "./Blocks.js";
import type { Enemies } from "./Enemies.js";
import { BOSS_VOICES, type BossVoice, type VoiceApi } from "./bossVoices.js";
import { BananaLake } from "./BananaLake.js";
import { BraceHint } from "./BraceHint.js";
import { kickDir, thawing } from "../../iceBreath.js";
import { hasPhaseEvent, noteArniHurt, noteBossEvent, noteBossHit, noteCannonSpent, noteLine, reactAdvance, reactionLine, reactionsFor, reactReset, tryCheer, type LineSource, type ReactionKind, type ReactState } from "../../bossReactions.js";
import { STAGE_HOOKS, type StageApi, type StageHook } from "./stageHooks.js";

/** How high above his feet each speed line trails (px). */
const STREAK_Y = [28, 62, 96, 130];
const GRAVITY = 1800;

export type BossContact = "stomp" | "bounce" | "none";

/**
 * The boss arena, for any boss: a gate that rises behind Arni, the camera
 * locked to the arena, the boss's state machine (a BossDef) driving a physics
 * body, and the rule that it can only be hurt while vulnerable. What the boss
 * says and sounds like comes from its voice (bossVoices.ts).
 */
export class Boss {
  /** The arena in play: the only one, or (a staged fight) the current stage's. */
  arena: Arena | null;
  private boss: BossInstance;
  private voice: BossVoice;
  private voiceApi: VoiceApi;
  private started = false;
  private body?: Phaser.Physics.Arcade.Body;
  private view?: Phaser.GameObjects.Image;
  /** The breathing wobble of his art (paused while his body is resized, so the squash holds). */
  private idle?: Phaser.Tweens.Tween;
  /** The Goat King's "Brace!" prompt (phase 2 on). */
  private brace: BraceHint | null = null;
  /** The line floating since he last shrugged off a hit: a new one, or a hit that lands, takes it down. */
  private shrugText: Phaser.GameObjects.Text | null = null;
  private shrugging = false;
  /** The cannon fights' "Whip it!" and "Now stomp him!" prompts. */
  private dudHint: DudHint | null = null;
  private gate: Phaser.GameObjects.Image[] = [];
  private gateBodies: Phaser.Physics.Arcade.StaticBody[] = [];
  private hitThisSwing = false;
  /** Views for a boss that fights in pieces (Banana Split's halves). */
  private partViews: Phaser.GameObjects.Image[] = [];
  /** Speed lines trailing the boss during a dash (made the first time one is needed). */
  private streaks: Phaser.GameObjects.Rectangle[] = [];
  /** Where the boss started (its throne): x of its middle. */
  private homeX = 0;
  /** Banana Split's lake from round 2: thinning ice and crash icicles (preview only). */
  private lake: BananaLake | null = null;
  /** A half was just frozen: syncIce makes its block. */
  private iceDirty = false;
  /** The whole boss was drawn ice-blue last frame (frozen mid-slide). */
  private viewIced = false;
  /** Solid blocks for Banana Split's frozen halves (by part index), so Arni can stand on them. */
  private ice: ({ body: Phaser.Physics.Arcade.StaticBody; collider: Phaser.Physics.Arcade.Collider } | null)[] = [];
  /** Captain Plantain's cannonballs (only in his fight). */
  private balls: Cannonballs | null = null;
  /** Phase 3's sinking bananas. */
  private depth: DepthBananas | null = null;
  /** Phase 2's crew swinging in on ropes. */
  private swings: Swings | null = null;
  /** Called once the boss has been defeated and has flown off. */
  onDefeated: (() => void) | null = null;
  /** Called when the fight starts / the boss's hits change (for the HUD). */
  onHits: ((hitsLeft: number) => void) | null = null;
  /** Called when the fight starts, and when each later stage opens (e.g. to move the respawn point inside the arena). */
  onStart: ((arena: Arena) => void) | null = null;
  /** Is Arni in his death spin (or otherwise not playing)? A stage change waits for him. Set by the scene. */
  arniDown: () => boolean = () => false;
  /** Called with true while the camera moves between stages (the scene holds the world still), false once it has arrived. */
  onHold: ((hold: boolean) => void) | null = null;

  // A staged fight (preview only: bossStages.ts). Without stages everything below stays idle.
  private stages: readonly StageDef[] | null = null;
  private arenas: Arena[] = [];
  private stageIdx = 0;
  private panning = false;
  private floored: Arena[] = [];
  private stageHook: StageHook | undefined;
  /** Boss personality (preview only; null live): when a reaction taunt is due. */
  private reactions: ReactState | null = reactionsFor(isPreview());
  /** Who a line is for (so a reaction never talks over an announcement or his hit line). */
  private sayAs: LineSource = "announce";
  /** The reaction line that is floating now, if any (a boss line that starts takes it down). */
  private reactText: Phaser.GameObjects.Text | null = null;
  private stageApi: StageApi | null = null;
  // Stage 1 of a staged fight that starts with a climb (rigging.ts): Rex hangs above Arni, out of reach, until Arni reaches the arena.
  private climbing = false;
  /** The "Climb!" prompt: where Arni's feet were when the climb began (px), and whether he has got the idea. */
  private climbFrom: number | null = null;
  private climbLearned = false;
  private climbText: Phaser.GameObjects.Text | null = null;
  private rig: RigState | null = null;
  private rigCfg: RigConfig | null = null;
  private perch = { x: 0, bottom: 0 };
  private perchSet = false;
  private perchArni = { x: 0, top: 0 };
  private perchFeet = { x: 0, bottom: 0 };
  private climbFacing: 1 | -1 = -1;
  /** The pod he flies in over the rigging (until he hops down onto the deck). */
  private pod: RexPod | null = null;
  /** After the climb Rex glides from his perch to his spot in the arena (ms into it; -1 when not). */
  private glideMs = -1;
  /** He's flying this frame (no gravity, through the ledges): Sky Rex's roof duel. */
  private flying = false;
  private rocket: RexRocket | null = null;
  /** Where the arena's crates stand (Captain Plantain's deck), to put them back after a flood. */
  private crates: { tx: number; ty: number }[] = [];
  /** Ms until the raised cannon's next fizz of sparks. */
  private fizzMs = 0;
  /** Captain Plantain's rope swing across the deck, while he's on the rope. */
  private rope: { fromX: number; fromY: number; dx: number; rise: number; arc: number; ms: number; t: number; pivotX: number; pivotY: number; img: Phaser.GameObjects.Image } | null = null;
  private glideFrom = { x: 0, y: 0 };
  private glideTo = { x: 0, y: 0 };
  private glidePos = { x: 0, y: 0 };

  constructor(
    private ctx: LevelContext,
    private blocks: Blocks,
    private enemies: Enemies,
    private bossId: BossId = "rex",
    /** How tough the boss is in this level: difficulty 1–15 and the hard-mode flag. */
    private tuning: BossTuning = { difficulty: 3, hard: false },
    /** The boss starts on a throne behind the arena's guards. */
    throne = false,
    /** The level's water, for a boss that floods it (Captain Plantain). */
    private water: Water | null = null,
    /** A staged fight: an arena per stage. Ignored with the preview off. */
    stages: readonly StageDef[] | null = null,
  ) {
    this.boss = BOSSES[bossId](tuning, { throne });
    // Preview: Rex only shouts for minions in a fight that summons some.
    this.voice = BOSS_VOICES[bossId](isPreview() ? { difficulty: tuning.difficulty } : undefined);
    this.voiceApi = this.makeVoiceApi();
    if (stages && isPreview()) {
      this.stages = stages;
      this.arenas = findArenas(ctx.level);
      const problems = stageProblems(stages, this.arenas.length, [this.boss.maxHits()]);
      if (problems.length > 0) throw new Error(`Bad boss stages: ${problems.join("; ")}`);
      this.arena = this.arenas[arenaOfStage(stages, 0)];
      this.climbing = stages[0].endsOnReach === true;
    } else {
      this.arena = findArena(ctx.level);
    }
    const a = this.arena;
    if (!a) return;
    const { host: scene } = ctx;
    const { x, y } = spawnPoint(a.rex.tx, a.rex.ty);
    this.homeX = x;
    const { width, height, artScale } = this.boss;
    this.body = scene.physics.add.body(x - width / 2, y - height, width, height);
    this.body.setGravityY(GRAVITY).setMaxVelocityY(1200);
    blocks.addWalkerColliders(this.body);
    this.addFloor(a);
    if (this.climbing) {
      // He hangs in the air, out of everything's way, until Arni is on the deck.
      this.rigCfg = rigConfig(tuning);
      this.rig = rigStart(this.rigCfg);
      this.body.setAllowGravity(false);
      this.body.checkCollision.none = true;
    }
    if (throne) {
      // The boss lounges in front of the golden throne (or its own) until the guards are beaten.
      const own = this.boss.throne;
      scene.add.image(x + (own ? own.dx : 6), y, own ? own.texture : "throne").setOrigin(0.5, 1).setDepth(7);
    }
    this.view = scene.add.image(x, y, this.boss.texture()).setOrigin(0.5, 1).setDepth(8).setScale(artScale);
    this.idle = scene.tweens.add({ targets: this.view, scaleY: 0.96 * artScale, duration: 600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    if (this.boss.bracePrompt && isPreview()) this.brace = new BraceHint(ctx);
    if (this.climbing && bossId === "skyRex") this.pod = new RexPod(scene, x, y);
    enemies.extraFireTarget = (r) => this.fireHit(r);
    if (this.boss.icyLake && isPreview()) {
      this.lake = new BananaLake(ctx, blocks, a, tuning, (text) => this.say(text, "#bfeaff", 1400));
      enemies.extraBreathTarget = (r) => this.breathHit(r);
    }
    if (bossId === "plantain") {
      this.depth = new DepthBananas(ctx);
      this.swings = new Swings(ctx, enemies);
      for (let tx = a.leftTx; tx <= a.rightTx; tx++) if (ctx.level.tiles[a.floorTy][tx] === "crate") this.crates.push({ tx, ty: a.floorTy });
      // The mast the crow's nest is on, with its stays, behind the tiles.
      const mastX = x + NEST_OFFSET.dx;
      const mastFoot = (a.floorTy + 1) * TILE_SIZE;
      scene.add.image(mastX, mastFoot, DECK_ART.mast).setOrigin(0.5, 1).setDepth(-6);
      for (const flip of [false, true]) scene.add.image(mastX, mastFoot, DECK_ART.rigging).setOrigin(flip ? 1 : 0, 1).setFlipX(flip).setDepth(-6);
    }
    // Sky Rex's balls are his own: smoky, and over the rigging some are bombs.
    const style: CannonStyle =
      bossId === "skyRex"
        ? { ball: SKY_REX_ART.ball, spiked: SKY_REX_ART.spiked, bomb: SKY_REX_ART.bomb, bombLit: SKY_REX_ART.bombLit, shard: SKY_REX_ART.shard, puff: SKY_REX_ART.puff }
        : // Captain Plantain's: smoke in the air, bubbles in his flood.
          { ball: PLANTAIN_ART.cannonball, dud: PLANTAIN_ART.dud, spiked: PLANTAIN_ART.spiked, puff: SKY_REX_ART.puff, bubble: LAGOON_ART.bubble };
    if (this.boss.cannonballs) this.balls = new Cannonballs(ctx, () => (this.active && this.body ? this.bossRect() : null), () => void this.tryHit(undefined, "reflect"), this.reactions ? { hurt: () => this.reactHurt(), spent: () => (this.climbing || this.arniDown() ? undefined : noteCannonSpent(this.reactions!)) } : undefined, style);
    if (this.balls) {
      this.balls.rollBounds = { left: a.leftTx * TILE_SIZE, right: (a.rightTx + 1) * TILE_SIZE };
      // Captain Plantain's misses stay as duds. Sky Rex's don't: his dashes and dives open him up already.
      this.balls.duds = () => {
        const at = this.arena;
        if (bossId !== "plantain" || !this.active || !at) return null;
        return { left: at.leftTx * TILE_SIZE, right: (at.rightTx + 1) * TILE_SIZE, floorTop: (at.floorTy + 1) * TILE_SIZE };
      };
      this.dudHint = new DudHint(ctx, bossId, this.balls);
      this.balls.onCrate = (tx, ty, smash) => blocks.knockCrate(tx, ty, smash);
    }

    this.buildGate(a);
  }

  /** A floor only the boss stands on, wall to wall in this arena. */
  private addFloor(a: Arena): void {
    if (this.floored.indexOf(a) >= 0) return;
    this.floored.push(a);
    const { host: scene } = this.ctx;
    const floor = bossFloor(a);
    const floorBody = scene.physics.add.staticBody(floor.left, floor.top, floor.right - floor.left, floor.bottom - floor.top);
    scene.physics.add.collider(this.body!, floorBody);
  }

  /** The gate: a column of carved blocks, hidden below the floor until the fight starts. */
  private buildGate(a: Arena): void {
    const { host: scene } = this.ctx;
    this.gate = [];
    for (let ty = 0; ty <= a.floorTy; ty++) {
      const c = tileCenter(a.gateTx, ty);
      const img = scene.add.image(c.x, c.y + TILE_SIZE * (a.floorTy + 1), "gate").setDepth(6).setVisible(false);
      this.gate.push(img);
    }
  }

  /** Arni was set down at a checkpoint again: in the rigging Rex holds his fire for CALM_MS (rigging.ts), and a ball already in the air is popped. The deck and the roof are not touched. */
  respawned(): void {
    if (!this.climbing || !this.rig || !this.rigCfg) return;
    rigRespawn(this.rig, this.rigCfg);
    this.balls?.clear();
  }

  /** Captain Plantain's crew: ropes in the air and pirates on deck all go (the flood, his defeat, Arni's respawn). */
  crewOverboard(): void {
    this.swings?.clear();
    this.enemies.washAway("pirate");
  }

  /** The boss has been beaten (its level's enemies accolade counts it). */
  get beaten(): boolean {
    return this.boss.defeated();
  }

  get active(): boolean {
    return this.started && !this.boss.defeated() && !this.panning;
  }

  /** Total hits needed to beat the boss in this level. */
  get maxHits(): number {
    return this.boss.maxHits();
  }

  get hitsLeft(): number {
    return this.boss.hitsLeft();
  }

  /** For the dev hooks (window.__arni): what the boss is up to. */
  debug(): { mode: string; hitsLeft: number; tx: number; stage?: number } | null {
    if (!this.body) return null;
    const out = { mode: this.boss.mode(), hitsLeft: this.boss.hitsLeft(), tx: Math.floor(this.body.center.x / TILE_SIZE) };
    return this.stages ? { ...out, stage: this.stageIdx } : out;
  }

  /**
   * Has Arni (top edge at `arniTop`) fallen out of the bottom of the stage he is in (a staged fight only)? The scene
   * treats that as a fall: a heart, and back to the stage's entry (never a drop to the stage below).
   */
  strayed(arniTop: number): boolean {
    return this.stages !== null && this.started && !this.climbing && !this.panning && this.arena !== null && strayedFromStage(this.arena, arniTop);
  }

  /** Where the fight starts (Arni's x), until it has; null if there is no arena or it already did. */
  get triggerX(): number | null {
    return this.arena && !this.started ? arenaTriggerX(this.arena) : null;
  }

  /** The gate's right edge (open or closed), or null if there is no arena. */
  get gateRightX(): number | null {
    return this.arena ? (this.arena.gateTx + 1) * TILE_SIZE : null;
  }

  /** The closed gate's right edge, or null while it's open. */
  get closedGateRightX(): number | null {
    return this.arena && this.started ? (this.arena.gateTx + 1) * TILE_SIZE : null;
  }

  // ── Per-frame ──────────────────────────────────────────────────

  update(dtMs: number): void {
    const a = this.arena;
    if (!a || !this.body || !this.view) return;
    const arni = this.ctx.arniRect();
    if (!this.started) {
      if (this.climbing) {
        this.climbUpdate(dtMs, arni, a);
        if (!this.started) return;
      } else if (centerX(arni) > arenaTriggerX(a)) this.start();
      else return;
    }
    const boss = this.boss;
    // The stage's scenery keeps moving through the boss's defeat (the clouds don't stop for the victory).
    if (this.stageApi) this.stageHook?.update?.(this.stageApi, dtMs);
    this.checkStageChange();
    if (boss.defeated()) {
      // Balls still in the air pop (they would otherwise hang frozen through the victory).
      this.balls?.clear();
      this.depth?.clear();
      this.endRope();
      this.crewOverboard();
      this.lake?.clear();
      this.brace?.clear();
      this.dudHint?.clear();
      return;
    }

    if (this.glideMs >= 0) {
      this.glideMs += dtMs;
      if (this.glideMs >= PAN_MS) this.endGlide();
      else {
        const g = panAt(this.glideFrom, this.glideTo, this.glideMs, this.glidePos);
        this.body.reset(g.x, g.y);
      }
      return;
    }

    // Throne: once every guard in the arena is beaten, the boss joins the fight.
    if (boss.waitingForGuards() && this.enemies.aliveBetween(a.leftTx * TILE_SIZE, (a.rightTx + 1) * TILE_SIZE) === 0) {
      boss.guardsBeaten();
    }

    const b = this.body;
    const floorTop = (a.floorTy + 1) * TILE_SIZE;
    // Flying, nothing but this stops him at the floor (a long frame can carry him a little past it).
    if (this.flying && b.bottom > floorTop) b.y = floorTop - b.height;
    const altitude = floorTop - b.bottom < 1 ? 0 : floorTop - b.bottom;
    const facing = boss.facing();
    const edgeLeft = a.leftTx * TILE_SIZE;
    const edgeRight = (a.rightTx + 1) * TILE_SIZE;
    const atWall = facing < 0 ? b.left <= edgeLeft + 6 || b.blocked.left : b.right >= edgeRight - 6 || b.blocked.right;
    // Pirates still on their ropes count with those on deck (the crew's cap).
    const standing = this.enemies.countsBetween(edgeLeft, edgeRight);
    // Pirates on Arni's deck (and ropes still in the air) count toward the crew's cap (crew.ts).
    if (this.swings) standing.pirate = crewOnDeck(this.ctx.level, a, centerX(arni), this.enemies.standingX("pirate"), this.swings.pending);
    const out = boss.step(
      {
        arniDx: centerX(arni) - b.center.x,
        arniDy: arni.bottom - b.bottom,
        wallAhead: atWall,
        grounded: b.blocked.down,
        altitude,
        // What's in front (a fainted goat stops a charge), what's about, where the throne is.
        obstacleAhead: blockedByObstacle(this.bossRect(), facing, this.enemies.goatBlockRects()),
        minions: standing,
        homeDx: this.homeX - b.center.x,
        ledgeAt: (dx) => this.ledgeRise(b.center.x + dx),
        // Where a part's middle is kept inside the arena (partX), relative to the boss's.
        partBounds: { left: edgeLeft + 50 - b.center.x, right: edgeRight - 50 - b.center.x },
      },
      dtMs,
    );
    if (out.events.includes("curl") || out.events.includes("curlWall")) this.curled(out.events.includes("curl"));
    // A boss held in the arena never gets carried past a wall, however long the frame (a fast dash tunnelled out through the gate).
    const held = bossHeldInArena(boss.staysInArena, isPreview());
    const kept = held ? keepInArena(b.left, b.width, out.vx, dtMs, edgeLeft, edgeRight) : null;
    if (kept) b.x = kept.left;
    b.setVelocityX(kept ? kept.vx : out.vx);
    if (out.jump) b.setVelocityY(out.jump);
    this.setFlying(out.fly !== undefined);
    // Coming down, never faster than lands him exactly on the floor.
    if (out.fly) b.setVelocityY(Math.min(out.fly.vy, (altitude * 1000) / Math.max(dtMs, 1)));
    this.fitBody();
    // A hop back after a hit never carries the boss out through the gate (its tiles stop only Arni).
    if (held) {
      if (b.left < edgeLeft) b.x = edgeLeft;
      else if (b.right > edgeRight) b.x = edgeRight - b.width;
    }
    for (const act of out.actions) {
      if (act.kind === "lob") {
        // Lob from the boss's raised hand toward Arni's middle.
        const hx = b.center.x + boss.facing() * 30;
        const hy = b.top + 20;
        // act.dx is relative to the boss (Arni's position plus a little spread).
        this.enemies.lobPeel(hx, hy, b.center.x + act.dx - hx, arni.top + 20 - hy);
      } else if (act.kind === "scream") {
        // From the King's mouth: rings across the arena, and every standing fainter startled.
        this.enemies.bossScream(b.center.x + boss.facing() * b.width * 0.4, b.top + b.height * 0.3, act.reachTiles * TILE_SIZE, act.power);
        if (act.startleAll) this.enemies.startleBetween(edgeLeft, edgeRight);
      } else if (act.kind === "barge") {
        this.enemies.barge(this.bossRect(), boss.facing());
      } else if (act.kind === "cannon") {
        const muzzle = { x: b.center.x + boss.facing() * 60, y: b.bottom - 44 };
        // A roller drops from low on his cannon and rolls along the deck; a skipper is aimed at the water.
        if (act.shot === "roll") this.balls?.roll({ x: muzzle.x, y: b.bottom - 24 }, act.dx < 0 ? -1 : 1, act.speed);
        else if (act.shot === "skip") this.balls?.skip(muzzle, { x: b.center.x + act.dx, y: this.water ? this.water.surfaceY() : b.bottom }, act.speed, PLANTAIN.skips);
        else if (act.shot === "lob") {
          const x = Phaser.Math.Clamp(b.center.x + act.dx, edgeLeft + 20, edgeRight - 20);
          this.balls?.lobShot(muzzle, x, this.floorUnder(x, b.bottom + act.dy), act.ms ?? 1200);
        }
        // From his cannon, straight at Arni's middle (relative to his feet).
        else this.balls?.straight(muzzle, { x: b.center.x + act.dx, y: b.bottom + act.dy }, act.speed);
      } else if (act.kind === "bomb") {
        // Let go from under him: it falls straight down and bursts just off the floor.
        this.balls?.lob({ x: b.center.x, y: b.bottom - 10 }, { x: b.center.x, y: floorTop - 22 }, act.fuseMs, { n: act.n, speed: act.speed, lifeMs: act.lifeMs });
      } else if (act.kind === "ropeSwing") {
        this.startRope(act.dx, act.rise, act.arc, act.ms);
      } else if (act.kind === "restock") {
        for (const c of this.crates) this.blocks.restoreCrate(c.tx, c.ty, () => (this.body ? bodyRect(this.body) : null));
      } else if (act.kind === "flood") {
        if (act.step === "warn") this.water?.warn();
        else this.water?.advance();
      } else if (act.kind === "depthBanana") {
        const cfg = plantainConfig(this.tuning);
        if (this.water) this.depth?.drop(this.water.surfaceY(), a.leftTx * TILE_SIZE, (a.rightTx + 1) * TILE_SIZE, cfg.depthSink, cfg.depthMax);
      } else if (act.kind === "swingIn") {
        // His crew: ropes drop in from the rigging, each pirate lands somewhere clear of Arni and the Captain.
        this.swings?.call(crewLandings(this.ctx.level, a, centerX(arni), b.center.x, act.count, Math.random), a);
      } else if (act.kind === "washCrew") {
        this.crewOverboard();
      } else if (act.kind === "perch") {
        b.x += act.dx;
        b.y -= act.rise;
        b.setVelocity(0, 0);
        this.ctx.sparks(b.center.x, b.center.y, 20);
      } else {
        // Minions dropped in where the boss calls them (a kid herd comes in side by side, rippling).
        summonSpots(this.ctx.level, a, act.at, act.count, isPreview()).forEach((p, i) => {
          this.enemies.summon(act.enemy, p.x, p.landY - act.dropTiles * TILE_SIZE, p.facing, act.enemy === "kid" ? i * AI.kid.waveStepMs : 0, undefined, act.fainted);
        });
      }
    }
    // A phase shout holds the roof's cheer; a move callout ("SKY CHARGE!") doesn't.
    this.sayAs = this.reactions && hasPhaseEvent(out.events) ? "phase" : "announce";
    this.voice.onEvents(out.events, this.voiceApi);
    this.sayAs = "announce";
    if (this.brace) {
      this.brace.onEvents(out.events);
      this.brace.update(dtMs, boss.mode());
    }
    if (this.reactions && !this.arniDown()) this.reactStep(out.events, dtMs);
    if (this.lake) {
      this.lake.update(dtMs, out.events, boss.round(), boss.facing());
      // The halves are only asked about while one is (or just got) frozen: boss.parts() allocates.
      if (this.iceDirty || this.ice.some((b) => b !== null)) {
        this.iceDirty = false;
        this.syncIce();
      }
    }
    if (this.rope) this.stepRope(dtMs);
    // The raised cannon fizzes: the shot is coming.
    if (this.balls && boss.mode() === "aim") {
      this.fizzMs -= dtMs;
      if (this.fizzMs <= 0) {
        this.fizzMs = 120;
        this.balls.fizz(b.center.x + boss.facing() * 60, b.bottom - 44);
      }
    }
    this.dudHint?.update(dtMs, boss.mode(), b.center.x, b.top);
    this.balls?.update(dtMs);
    this.depth?.update(dtMs);
    this.swings?.update(dtMs);
  }

  /** His body as tall as the boss says it is now (on his knees: shorter), feet planted. Same width, so never into a wall. */
  private fitBody(): void {
    const b = this.body!;
    const h = this.boss.bodyHeight();
    if (b.height === h) return;
    const bottom = b.bottom;
    b.setSize(b.width, h);
    b.y = bottom - h;
    // Squash the art to match (the breathing wobble rests while he's low).
    const { artScale } = this.boss;
    const low = h < this.boss.height;
    if (low) this.idle?.pause();
    else this.idle?.resume();
    this.view?.setScale(low ? artScale * 1.08 : artScale, artScale * (h / this.boss.height));
  }

  /** The top of the floor (or a crate) under world x, looking down from `y` (px); the arena's floor if there's nothing. */
  private floorUnder(x: number, y: number): number {
    const a = this.arena!;
    const tx = Math.floor(x / TILE_SIZE);
    for (let ty = Math.max(0, Math.floor((y - 2) / TILE_SIZE)); ty <= a.floorTy; ty++) if (isSolidTile(this.ctx.level, tx, ty)) return ty * TILE_SIZE;
    return (a.floorTy + 1) * TILE_SIZE;
  }

  /** Captain Plantain grabs a rope from the rigging and swings `dx` px across, to a deck `rise` px higher (or lower). */
  private startRope(dx: number, rise: number, arc: number, ms: number): void {
    const b = this.body!;
    this.endRope();
    // The rope hangs from the rigging over the middle of the swing, well above his hands.
    const pivotX = b.center.x + dx / 2;
    const pivotY = b.top - 4 * TILE_SIZE;
    const img = this.ctx.host.add.image(pivotX, pivotY, PLANTAIN_ART.rope).setOrigin(0.5, 0).setDepth(7);
    this.rope = { fromX: b.x, fromY: b.y, dx, rise, arc, ms, t: 0, pivotX, pivotY, img };
    b.setAllowGravity(false);
    sound(this.ctx.host).play("ropeSwing");
    this.stepRope(0);
  }

  /** Along the rope's arc; at the end he lets go at the other post. */
  private stepRope(dtMs: number): void {
    const r = this.rope!;
    const b = this.body!;
    r.t += dtMs;
    const o = swingOffset(r.dx, r.arc, r.t / r.ms, r.rise);
    b.reset(r.fromX + o.dx, r.fromY - o.lift);
    b.setVelocity(0, 0);
    // The rope runs from its pivot to his hands (the art's 64 px stretched to fit, turned to point at them).
    const hx = b.center.x - this.boss.facing() * 18;
    const hy = b.top + 26;
    const len = Math.max(8, Math.hypot(hx - r.pivotX, hy - r.pivotY));
    r.img.setScale(1, len / 64).setRotation(Math.atan2(-(hx - r.pivotX), hy - r.pivotY));
    if (r.t >= r.ms) this.endRope();
  }

  private endRope(): void {
    const r = this.rope;
    if (!r) return;
    this.rope = null;
    this.body?.setAllowGravity(true);
    const img = r.img;
    this.ctx.host.tweens.add({ targets: img, y: img.y - 160, alpha: 0, duration: 320, ease: "Quad.out", onComplete: () => img.destroy() });
  }

  /** On or off his rocket pack: in the air only his own speed moves him, and nothing is in his way. */
  private setFlying(on: boolean): void {
    if (on === this.flying) return;
    this.flying = on;
    const b = this.body!;
    b.setAllowGravity(!on);
    b.checkCollision.none = on;
    b.setVelocityY(0);
  }

  syncView(): void {
    if (!this.body || !this.view || this.boss.defeated()) return;
    const parts = this.boss.parts();
    this.view.setVisible(parts.length === 0);
    this.syncParts(parts);
    this.view.setPosition(this.body.center.x, this.body.bottom);
    this.view.setFlipX((this.climbing ? this.climbFacing : this.boss.facing()) > 0);
    this.pod?.place(this.body.center.x, this.body.bottom, this.climbing ? this.climbFacing : this.boss.facing());
    this.view.setTexture(this.boss.texture());
    const flight = this.boss.flight();
    this.view.setFlipY(flight !== null && flight.upsideDown);
    if (flight) {
      if (!this.rocket) this.rocket = new RexRocket(this.ctx.host);
      const stuck = flight.upsideDown && !flight.thrust;
      const feetY = this.body.bottom + (stuck ? STUCK_SINK : 0);
      this.view.setY(feetY).setDepth(stuck ? STUCK_DEPTH : 8);
      this.rocket.place(this.body.center.x, feetY, this.boss.height, this.boss.facing(), flight, (this.arena!.floorTy + 1) * TILE_SIZE);
    }
    // Frozen to the lake by ice breath: ice-blue until he's hit or slides again.
    const iced = this.boss.frozen();
    if (iced) this.view.setTint(0x9fdcff);
    else if (this.viewIced) this.view.clearTint();
    this.viewIced = iced;
    this.syncStreaks();
  }

  /** Speed lines streaming out behind a dashing boss: a few thin bars that flicker in length. */
  private syncStreaks(): void {
    const on = this.boss.speedLines();
    if (!on && this.streaks.length === 0) return;
    const { host: scene } = this.ctx;
    if (on && this.streaks.length === 0) {
      for (let i = 0; i < STREAK_Y.length; i++) this.streaks.push(scene.add.rectangle(0, 0, 90, SPEED_LINE.thickness, SPEED_LINE.color, SPEED_LINE.alpha).setStrokeStyle(SPEED_LINE.edgeWidth, SPEED_LINE.edgeColor).setDepth(7).setVisible(false));
    }
    const b = this.body!;
    const dir = this.boss.facing();
    const tick = Math.floor(scene.time.now / 60);
    this.streaks.forEach((r, i) => {
      r.setVisible(on);
      if (!on) return;
      const len = 70 + ((tick + i * 2) % 3) * 40;
      r.setSize(len, SPEED_LINE.thickness);
      // trail behind him (opposite the way he faces); origin at the boss's back
      r.setOrigin(dir > 0 ? 1 : 0, 0.5);
      r.setPosition(b.center.x - dir * (this.boss.width / 2 + 6), b.bottom - STREAK_Y[i]);
    });
  }

  private start(): void {
    const a = this.arena!;
    const { host: scene } = this.ctx;
    this.started = true;
    // Whatever was counted before the fight proper (the rigging's cannonballs) doesn't carry into it.
    if (this.reactions) reactReset(this.reactions);
    this.raiseGate(a);
    scene.cameras.main.shake(300, 0.006);
    sound(scene).play("gateClose");
    sound(scene).playMusic(this.voice.music ?? "boss");
    this.lockCamera(a);
    this.onHits?.(this.boss.hitsLeft());
    this.onStart?.(a);
    this.openStage();
  }

  /** Raise the gate and make it solid (in the grid too, for senses & standing checks). */
  private raiseGate(a: Arena): void {
    const { host: scene } = this.ctx;
    this.gate.forEach((img, i) => {
      const ty = i;
      const c = tileCenter(a.gateTx, ty);
      img.setVisible(true);
      scene.tweens.add({ targets: img, y: c.y, duration: 500, delay: (a.floorTy - ty) * 40, ease: "Back.out" });
      const body = scene.physics.add.staticBody(c.x - TILE_SIZE / 2, c.y - TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
      this.gateBodies.push(body);
      scene.physics.add.collider(this.ctx.arniBody, body);
      this.ctx.level = withTile(this.ctx.level, a.gateTx, ty, "ground");
    });
  }

  /** Lock the camera to the arena. */
  private lockCamera(a: Arena): void {
    const b = this.stages ? stageCameraBounds(a, this.ctx.level.height, this.stages[this.stageIdx]) : arenaCameraBounds(a, this.ctx.level.height);
    this.ctx.host.cameras.main.setBounds(b.x, b.y, b.width, b.height);
  }

  // ── The rigging: stage 1 of the finale (a staged fight that starts with a climb) ──

  /**
   * Every frame of the climb: Rex hangs above Arni, taunts and fires down at him (rigging.ts), and
   * the stage ends the moment Arni reaches the deck: the fight starts as it always has, the boss
   * back on his spot in the arena with his health full.
   */
  private climbUpdate(dtMs: number, arni: Rect, a: Arena): void {
    const stages = this.stages!;
    const cfg = this.rigCfg!;
    const b = this.body!;
    const next = stageToBegin(stages, this.stageIdx, 0, this.boss.maxHits(), { arniDown: this.arniDown(), panning: false, reached: centerX(arni) > arenaTriggerX(a) });
    if (next !== null) {
      this.climbing = false;
      this.stageIdx = next;
      this.rig = null;
      this.balls?.clear();
      this.climbText = floatPrompt(this.ctx, this.climbText, false, "", 0, 0);
      // He stays afloat and glides to his spot while the gate rises (the intro starts when he lands).
      const { x, y } = spawnPoint(a.rex.tx, a.rex.ty);
      this.glideFrom.x = b.x;
      this.glideFrom.y = b.y;
      this.glideTo.x = x - b.width / 2;
      this.glideTo.y = y - b.height;
      this.glideMs = 0;
      this.start();
      return;
    }
    // "Climb!" over Arni until he has made some height.
    this.climbFrom ??= arni.bottom;
    if (!climbPromptDue(this.climbFrom, arni.bottom)) this.climbLearned = true;
    this.climbText = floatPrompt(this.ctx, this.climbText, !this.climbLearned && !this.arniDown(), CLIMB_PROMPT, centerX(arni), arni.top - 18);
    const p = this.perch;
    if (!this.perchSet) {
      // First frame: he is already above Arni, not flying in from the arena.
      this.perchSet = true;
      p.x = centerX(arni);
      p.bottom = arni.top - cfg.aboveGap;
    }
    const at = this.perchArni;
    at.x = centerX(arni);
    at.top = arni.top;
    // never above the top of what the camera shows, so he is always on screen to be seen taunting
    rigPerch(p, at, cfg, dtMs, this.ctx.level.width * TILE_SIZE, p, this.ctx.host.cameras.main.worldView.y + b.height + 40);
    // a gentle bob, so he reads as floating
    const bob = Math.sin(this.ctx.host.time.now / 420) * 6;
    b.reset(p.x - b.width / 2, p.bottom + bob - b.height);
    this.climbFacing = centerX(arni) < p.x ? -1 : 1;
    const feet = this.perchFeet;
    feet.x = at.x;
    feet.bottom = arni.bottom;
    const aimable = canAimFrom(p, feet, cfg);
    const rig = this.rig!;
    for (const e of rigStep(rig, cfg, dtMs, { arniDown: this.arniDown(), aimable })) {
      if (e === "taunt") this.voice.onEvents(["climbTaunt"], this.voiceApi);
      else if (e === "aim") {
        this.voice.onEvents([rig.shot === "bomb" ? "climbBomb" : "climbSpikes"], this.voiceApi);
        this.pod?.aim();
        // A bomb fizzes as he lights it.
        if (rig.shot === "bomb") sound(this.ctx.host).play("fireball");
      } else this.rigFire(rig, cfg, arni);
    }
    this.balls?.update(dtMs);
  }

  /** A rigging shot from the pod's cannon (or from his feet, without a pod): a spiked ball, a spread of three, or a bomb (nothing that looks like a ball to whip back). */
  private rigFire(rig: RigState, cfg: RigConfig, arni: Rect): void {
    const b = this.body!;
    const from = this.pod ? podMuzzle({ x: b.center.x, bottom: b.bottom }, this.climbFacing) : { x: b.center.x + this.climbFacing * 40, y: b.bottom - 44 };
    const to = { x: centerX(arni), y: arni.top + 24 };
    sound(this.ctx.host).play("cannon");
    this.pod?.recoil();
    if (rig.shot === "spread") spreadTargets(to, cfg).forEach((t, i) => this.balls?.fireSpiked(from, t, cfg.ballSpeed, i === 0));
    else if (rig.shot === "bomb") this.balls?.lob(from, { x: to.x, y: arni.top - cfg.bombAbove }, cfg.bombFuseMs, { n: cfg.pellets, speed: cfg.pelletSpeed, lifeMs: cfg.pelletLifeMs });
    else this.balls?.fireSpiked(from, to, cfg.ballSpeed);
  }

  /** Rex has landed on his spot: back to normal physics. */
  private endGlide(): void {
    const b = this.body!;
    this.pod?.flyAway(this.boss.facing());
    this.pod = null;
    this.glideMs = -1;
    b.checkCollision.none = false;
    b.setAllowGravity(true);
    b.reset(this.glideTo.x, this.glideTo.y);
  }

  // ── Stages (a staged fight only) ───────────────────────────────

  /** A stage has opened (the first when the fight starts): its title, and its hook. */
  private openStage(): void {
    if (!this.stages || !this.arena) return;
    const stage = this.stages[this.stageIdx];
    this.stageHook = stage.hook !== undefined ? STAGE_HOOKS[stage.hook] : undefined;
    this.stageApi = { ctx: this.ctx, stage, index: this.stageIdx, arena: this.arena };
    if (stage.title) {
      this.sayAs = "phase";
      this.say(stage.title, "#fff6e0", 1400);
      this.sayAs = "announce";
    }
    this.stageHook?.enter?.(this.stageApi);
  }

  /**
   * Every frame: has the current stage's last hit landed? Then hand the fight over, but never while
   * Arni is dying (the change waits until he is back; a game over puts the hits back and cancels it).
   */
  private checkStageChange(): void {
    const stages = this.stages;
    if (!stages) return;
    const maxHits = this.boss.maxHits();
    const next = stageToBegin(stages, this.stageIdx, maxHits - this.boss.hitsLeft(), maxHits, { arniDown: this.arniDown(), panning: this.panning });
    if (next !== null) this.beginPan(next);
  }

  /**
   * The camera moves to the next stage's arena while the world holds still: the boss (health and
   * phase carried over) goes to that arena's spot and Arni is set down just inside its gate.
   */
  private beginPan(next: number): void {
    const stages = this.stages!;
    const { host: scene } = this.ctx;
    const b = this.body!;
    if (this.stageApi) this.stageHook?.exit?.(this.stageApi);
    this.balls?.clear();
    this.depth?.clear();
    this.lake?.clear();
    this.dudHint?.clear();
    this.boss.carry();
    this.stageIdx = next;
    const a = this.arenas[arenaOfStage(stages, next)];
    this.arena = a;
    this.panning = true;
    // Arni's respawn point is the new stage's from now on, so a respawn or restart never sends him back to the old arena.
    this.onStart?.(a);
    this.onHold?.(true);
    // The next stage's scenery goes up now, so the camera's move travels through it.
    const upcoming = stages[next];
    if (upcoming.hook !== undefined) STAGE_HOOKS[upcoming.hook]?.approach?.({ ctx: this.ctx, stage: upcoming, index: next, arena: a });
    this.addFloor(a);
    this.buildGate(a);
    const { x, y } = spawnPoint(a.rex.tx, a.rex.ty);
    this.homeX = x;
    b.reset(x - b.width / 2, y - b.height);
    const e = stageEntry(a);
    this.ctx.moveArni(e.x, e.bottom);
    const cam = scene.cameras.main;
    cam.stopFollow();
    cam.removeBounds();
    const from = { x: cam.scrollX, y: cam.scrollY };
    const to = stageCameraTarget(a, this.ctx.level.height);
    const pos = { x: 0, y: 0 };
    scene.tweens.addCounter({
      from: 0,
      to: PAN_MS,
      duration: PAN_MS,
      onUpdate: (tw) => {
        const p = panAt(from, to, tw.getValue() ?? PAN_MS, pos);
        cam.setScroll(p.x, p.y);
      },
      onComplete: () => this.endPan(a),
    });
  }

  private endPan(a: Arena): void {
    const { host: scene } = this.ctx;
    this.panning = false;
    this.raiseGate(a);
    scene.cameras.main.shake(300, 0.006);
    sound(scene).play("gateClose");
    this.lockCamera(a);
    this.onHits?.(this.boss.hitsLeft());
    this.onHold?.(false);
    this.openStage();
  }

  /**
   * Arni ran out of hearts (a staged fight only): the stage he is in starts over, with the boss's
   * health and phase back to where the stage began. Arni comes back at the stage's checkpoint.
   */
  restartStage(): void {
    // Every boss: nothing pending or counted carries over a game over.
    if (this.reactions) reactReset(this.reactions);
    if (this.climbing && this.rigCfg) {
      // The rigging starts over: his clock too (no hits were taken here, so his health is full).
      this.rig = rigStart(this.rigCfg);
      rigRespawn(this.rig, this.rigCfg);
      this.balls?.clear();
      return;
    }
    const a = this.arena;
    const b = this.body;
    if (this.glideMs >= 0) this.endGlide();
    if (!this.stages || !a || !b || !this.started || this.boss.defeated()) return;
    this.boss.restartStage();
    const { x, y } = spawnPoint(a.rex.tx, a.rex.ty);
    b.reset(x - b.width / 2, y - b.height);
    this.balls?.clear();
    this.depth?.clear();
    this.lake?.clear();
    this.hitThisSwing = false;
    this.onHits?.(this.boss.hitsLeft());
    if (this.stageApi) this.stageHook?.restart?.(this.stageApi);
  }

  // ── Contact with Arni ──────────────────────────────────────────

  newSwing(): void {
    this.hitThisSwing = false;
  }

  /** Mega Arni isn't hurt by touching a boss: a stomp or a whip is the normal hit, nothing more. */
  private forArni(result: ContactResult): ContactResult {
    return this.ctx.isMega() ? megaBossContact(result) : result;
  }

  /** Resolve Arni vs the boss this frame. Stomping it while it's not vulnerable just bounces Arni off — no damage. */
  contact(whip: Rect | null, prevBottom: number): BossContact {
    if (!this.active || !this.body) return "none";
    this.balls?.whip(whip);
    const parts = this.boss.parts();
    if (parts.length) return this.partsContact(parts, whip, prevBottom);
    const foe = this.bossRect();
    // A flying boss comes to Arni: if he's just standing there (on a cloud step, say), that is no stomp.
    const standing = this.flying && this.ctx.player.grounded;
    const result = this.forArni(
      resolveEnemyContact({
        arni: this.ctx.arniRect(),
        arniPrevBottom: prevBottom,
        arniVy: standing ? 0 : this.ctx.arniBody.velocity.y,
        whip: whip && !this.hitThisSwing ? whip : null,
        enemy: foe,
      }),
    );
    if (result === "whip") {
      this.hitThisSwing = true;
      this.tryHit(undefined, "whip");
      return "none";
    }
    if (result === "stomp") {
      const wasOpen = this.boss.vulnerable();
      this.tryHit(undefined, "stomp");
      return wasOpen ? "stomp" : "bounce";
    }
    if (result === "hurt" && !this.boss.harmless()) {
      if (this.ctx.hurtArni((Math.sign(centerX(foe) - centerX(this.ctx.arniRect())) || 1) as -1 | 1)) this.reactHurt();
    }
    return "none";
  }

  /** Ground-pound shockwave. */
  poundShock(x: number, feetY: number, radius: number): void {
    if (!this.active || !this.body) return;
    const parts = this.boss.parts();
    if (parts.length) {
      parts.forEach((p, i) => {
        const r = this.partRect(p);
        // A frozen half is stood on: a pound from its top counts too.
        const near = Math.abs(r.bottom - feetY) <= TILE_SIZE || (!!p.frozen && Math.abs(r.top - feetY) <= TILE_SIZE);
        if (!p.down && Math.abs(centerX(r) - x) <= radius + p.width / 2 && near) this.tryHit(i);
      });
      return;
    }
    if (Math.abs(this.body.center.x - x) <= radius + this.boss.width / 2 && Math.abs(this.body.bottom - feetY) <= TILE_SIZE) {
      this.tryHit(undefined, "pound");
    }
  }

  private fireHit(r: Rect): boolean {
    if (!this.active || !this.body) return false;
    const parts = this.boss.parts();
    if (parts.length) {
      const i = parts.findIndex((p) => !p.down && overlaps(r, this.partRect(p)));
      if (i < 0) return false;
      this.tryHit(i);
      return true;
    }
    if (!overlaps(r, this.bossRect())) return false;
    this.tryHit(undefined, "fire");
    return true;
  }

  /** A puff of ice breath: it freezes a half that has landed, and stops on the banana either way. */
  private breathHit(r: Rect): boolean {
    if (!this.active || !this.body) return false;
    const parts = this.boss.parts();
    if (parts.length) {
      const i = parts.findIndex((p) => !p.down && overlaps(r, this.partRect(p)));
      if (i < 0) return false;
      if (this.boss.freezePart(i, this.ctx.freezeMs) === "frozen") {
        const { host: scene } = this.ctx;
        const rect = this.partRect(parts[i]);
        this.iceDirty = true;
        sound(scene).play("freeze");
        this.ctx.sparks((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2, 8);
        this.say("Brrr! My own trick!", "#bfeaff", 900);
      }
      return true;
    }
    if (!overlaps(r, this.bossRect())) return false;
    // Mid-slide, the puff freezes him to the lake: he stops right there, dizzy (no crash into the wall).
    if (this.boss.freeze() === "frozen") {
      const { host: scene } = this.ctx;
      const b = this.body;
      b.setVelocityX(0);
      sound(scene).play("freeze");
      this.ctx.sparks(b.center.x, b.center.y, 14);
      this.say("Brrr! Stuck to the lake!", "#bfeaff", 1000);
    }
    return true;
  }

  /** Every frame: a frozen half is a solid block Arni can stand on (made when it freezes, gone when it thaws or is hit). */
  private syncIce(): void {
    const parts = this.boss.parts();
    const n = Math.max(parts.length, this.ice.length);
    for (let i = 0; i < n; i++) {
      const p: BossPart | undefined = parts[i];
      const block = this.ice[i] ?? null;
      if (p && p.frozen && !p.sliding) {
        if (!block) {
          const r = this.partRect(p);
          const body = this.ctx.host.physics.add.staticBody(r.left, r.top, r.right - r.left, r.bottom - r.top);
          this.ice[i] = { body, collider: this.ctx.host.physics.add.collider(this.ctx.arniBody, body) };
        }
      } else if (block) {
        block.collider.destroy();
        block.body.destroy();
        this.ice[i] = null;
        // A hit's white flash clears itself; a thaw clears the ice tint.
        if (p && !p.down) this.partViews[i]?.clearTint();
      }
    }
  }

  /** A slightly slimmer box than the art, so hits feel fair. */
  private bossRect(): Rect {
    const r = bodyRect(this.body!);
    const i = BOSS_HIT_INSET;
    return { left: r.left + i.side, right: r.right - i.side, top: r.top + i.top, bottom: r.bottom };
  }

  /** How far above the arena floor a ledge (a one-way branch) stands at world x, in px; 0 if none. */
  private ledgeRise(x: number): number {
    const a = this.arena;
    if (!a) return 0;
    const tx = Math.floor(x / TILE_SIZE);
    if (tx < a.leftTx || tx > a.rightTx) return 0;
    for (let ty = 0; ty <= a.floorTy; ty++) {
      if (this.ctx.level.tiles[ty][tx] === "branch") return (a.floorTy + 1 - ty) * TILE_SIZE;
    }
    return 0;
  }

  // ── A boss in pieces ──────────────────────────────────────────

  /** A part's x, kept inside the arena. */
  private partX(x: number): number {
    const a = this.arena!;
    return Phaser.Math.Clamp(x, a.leftTx * TILE_SIZE + 50, (a.rightTx + 1) * TILE_SIZE - 50);
  }

  private partRect(p: BossPart): Rect {
    const b = this.body!;
    const x = this.partX(b.center.x + p.dx);
    const bottom = b.bottom + p.dy;
    return { left: x - p.width / 2 + 8, right: x + p.width / 2 - 8, top: bottom - p.height + 10, bottom };
  }

  private syncParts(parts: BossPart[]): void {
    const { host: scene } = this.ctx;
    const b = this.body!;
    parts.forEach((p, i) => {
      if (!this.partViews[i]) this.partViews[i] = scene.add.image(0, 0, p.texture).setOrigin(0.5, 1).setDepth(8);
      const v = this.partViews[i];
      v.setVisible(true).setTexture(p.texture).setPosition(this.partX(b.center.x + p.dx), b.bottom + p.dy).setAlpha(p.down ? 0.45 : 1);
      if (p.frozen) {
        // Ice-blue, and about to thaw it flickers like a frozen minion.
        const left = p.frozenLeftMs ?? Infinity;
        v.setTint(0x9fdcff).setAlpha(thawing(left) ? 0.55 + 0.4 * Math.sin(left / 60) : 1);
      }
      v.setAngle(p.vulnerable && !p.frozen ? Math.sin(scene.time.now / 60) * 6 : 0);
    });
    for (let i = parts.length; i < this.partViews.length; i++) this.partViews[i].setVisible(false);
  }

  private partsContact(parts: BossPart[], whip: Rect | null, prevBottom: number): BossContact {
    const arni = this.ctx.arniRect();
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.down) continue;
      const foe = this.partRect(p);
      if (p.frozen) {
        // Sliding across the lake: nothing to stand on or hit.
        if (p.sliding) continue;
        // A block of ice: Arni stands on it. Mega Arni's touch takes it down like a stomp; the tail whip kicks it sliding (curling).
        if (this.ctx.isMega() && overlaps(arni, foe)) {
          sound(this.ctx.host).play("icicleShatter");
          this.tryHit(i);
        } else if (whip && !this.hitThisSwing && overlaps(whip, foe)) {
          this.hitThisSwing = true;
          this.kickPart(i, foe, arni);
        }
        continue;
      }
      const result = this.forArni(
        resolveEnemyContact({
          arni,
          arniPrevBottom: prevBottom,
          arniVy: this.ctx.arniBody.velocity.y,
          whip: whip && !this.hitThisSwing ? whip : null,
          enemy: foe,
        }),
      );
      if (result === "whip") {
        this.hitThisSwing = true;
        this.tryHit(i);
        return "none";
      }
      if (result === "stomp") {
        this.tryHit(i);
        return p.vulnerable ? "stomp" : "bounce";
      }
      if (result === "hurt" && !p.harmless) {
        if (this.ctx.hurtArni((Math.sign(centerX(foe) - centerX(arni)) || 1) as -1 | 1)) this.reactHurt();
        return "none";
      }
    }
    return "none";
  }

  /** Curling: the whip sends a frozen half sliding away from Arni across the lake. */
  private kickPart(i: number, foe: Rect, arni: Rect): void {
    if (this.boss.kickPart(i, kickDir(centerX(foe), centerX(arni), this.ctx.player.facing)) !== "kicked") return;
    const { host: scene } = this.ctx;
    this.iceDirty = true;
    sound(scene).play("icicleShatter");
    scene.cameras.main.shake(90, 0.004);
    this.ctx.sparks(centerX(foe), foe.bottom - 20, 10);
  }

  /** A kicked half met the other one (`both`) or shattered on the wall: the halves it took are down. */
  private curled(both: boolean): void {
    const { host: scene } = this.ctx;
    const hitsLeft = this.boss.hitsLeft();
    this.iceDirty = true;
    this.onHits?.(hitsLeft);
    sound(scene).play("icicleShatter");
    scene.cameras.main.shake(both ? 260 : 160, both ? 0.014 : 0.008);
    const b = this.body!;
    this.boss.parts().forEach((p) => {
      if (p.down) this.ctx.sparks(this.partX(b.center.x + p.dx), b.bottom + p.dy - p.height / 2, both ? 24 : 14);
    });
    if (this.boss.defeated()) {
      this.defeat();
      return;
    }
    sound(scene).play(this.voice.hitSound);
    if (both) this.say("STRIKE! Both of me?!", "#bfeaff", 1100);
    else {
      this.sayAs = "hit";
      this.voice.onHit(hitsLeft, this.voiceApi);
      this.sayAs = "announce";
    }
  }

  /** Hit the boss, or one of its parts. */
  private tryHit(part?: number, how?: HitHow): "hit" | "immune" | "defeated" {
    const wasMode = this.boss.mode();
    const hitsBefore = this.boss.hitsLeft();
    const result = part === undefined ? this.boss.hit(how) : this.boss.hitPart(part);
    const { host: scene } = this.ctx;
    const v = part === undefined ? this.view! : this.partViews[part];
    if (result === "immune") {
      this.sayAs = "hit";
      this.shrugging = true;
      this.voice.onImmune(wasMode, this.voiceApi);
      this.shrugging = false;
      this.sayAs = "announce";
      return result;
    }
    this.takeDownShrug();
    // Knocked off his rope: down he comes.
    if (this.rope && this.boss.mode() !== "swing") this.endRope();
    const hitsLeft = this.boss.hitsLeft();
    if (hitsLeft < hitsBefore) this.dudHint?.landedHit();
    this.onHits?.(hitsLeft);
    this.ctx.sparks(v.x, v.y - v.displayHeight / 2, 30);
    scene.cameras.main.shake(200, 0.01);
    v.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    scene.time.delayedCall(120, () => v.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    if (result === "hit") {
      sound(scene).play(this.voice.hitSound);
      if (this.reactions && !this.climbing) {
        noteBossHit(this.reactions);
        // The stage's crowd (the roof's babies and egg) cheers, unless the boss is mid-announcement.
        if (this.stageApi && this.stageHook?.cheer && tryCheer(this.reactions)) this.stageHook.cheer(this.stageApi);
      }
      this.sayAs = "hit";
      this.voice.onHit(hitsLeft, this.voiceApi, how, wasMode);
      this.sayAs = "announce";
      return result;
    }
    this.defeat();
    return result;
  }

  private defeat(): void {
    sound(this.ctx.host).stopMusic();
    sound(this.ctx.host).play(this.voice.defeatSound);
    const { host: scene } = this.ctx;
    const v = this.view!;
    const b = this.body!;
    b.enable = false;
    for (const p of this.partViews) p.setVisible(false);
    this.ice.forEach((blk, i) => {
      if (!blk) return;
      blk.collider.destroy();
      blk.body.destroy();
      this.ice[i] = null;
    });
    for (const r of this.streaks) r.setVisible(false);
    v.setVisible(true).setPosition(b.center.x, b.bottom);
    scene.tweens.killTweensOf(v);
    v.setTexture(this.boss.defeatedTexture).setScale(this.boss.artScale);
    this.say(this.voice.defeatLine, "#fff6e0", 1600);
    if (this.rocket) {
      this.crash(v, this.rocket);
      return;
    }
    this.lastBlow();
    scene.tweens.add({ targets: v, y: v.y - 40, duration: 300, yoyo: true, ease: "Quad.out" });
    this.flyOff(v, 900);
  }

  /** The flash of the last blow; a staged fight's last stage can pop its own balloon (the finale's roof). */
  private lastBlow(): void {
    if (this.stageApi) this.stageHook?.defeat?.(this.stageApi);
    this.ctx.host.cameras.main.flash(400, 255, 246, 214);
  }

  /** Spinning away into the sky, beaten. */
  private flyOff(v: Phaser.GameObjects.Image, delay: number): void {
    this.ctx.host.tweens.add({
      targets: v,
      delay,
      y: v.y - 900,
      angle: 720,
      scale: 0.3,
      duration: 1200,
      ease: "Quad.in",
      onComplete: () => this.onDefeated?.(),
    });
  }

  /** The roof duel's end: his rocket pack sputters, drags him up over the balloon, cuts out, and he crashes into it. */
  private crash(v: Phaser.GameObjects.Image, rocket: RexRocket): void {
    const { host: scene } = this.ctx;
    const a = this.arena!;
    const floorTop = (a.floorTy + 1) * TILE_SIZE;
    const middle = ((a.leftTx + a.rightTx + 1) / 2) * TILE_SIZE;
    const facing = this.boss.facing();
    v.setFlipY(false).setDepth(8);
    sound(scene).play("jet");
    let puffAt = 0;
    const follow = () => {
      rocket.sputter(v.x, v.y, this.boss.height, facing, v.angle);
      if (scene.time.now < puffAt) return;
      puffAt = scene.time.now + 110;
      this.ctx.dust(v.x - facing * 40, v.y - 30, 4);
    };
    scene.tweens.add({ targets: v, angle: { from: -14, to: 14 }, duration: 130, yoyo: true, repeat: 3 });
    scene.tweens.add({
      targets: v,
      x: middle,
      y: floorTop - 330,
      duration: 1100,
      ease: "Sine.inOut",
      onUpdate: follow,
      onComplete: () => {
        rocket.destroy();
        this.rocket = null;
        scene.tweens.add({
          targets: v,
          y: floorTop - 60,
          angle: 180,
          duration: 340,
          ease: "Quad.in",
          onComplete: () => {
            sound(scene).play("rexSlam");
            scene.cameras.main.shake(400, 0.016);
            this.lastBlow();
            this.flyOff(v, 250);
          },
        });
      },
    });
  }

  // ── Personality ────────────────────────────────────────────────

  private makeVoiceApi(): VoiceApi {
    const scene = this.ctx.host;
    return {
      say: (text, color, ms) => this.say(text, color, ms),
      play: (id) => sound(scene).play(id),
      shake: (ms, intensity) => scene.cameras.main.shake(ms, intensity),
      dust: (forward, up, count) => {
        const b = this.body!;
        this.ctx.dust(b.center.x + this.boss.facing() * forward, b.bottom - up, count);
      },
      wobble: () => {
        scene.tweens.add({ targets: this.view, angle: { from: -8, to: 8 }, duration: 200, yoyo: true, repeat: 5, onComplete: () => this.view?.setAngle(0) });
      },
    };
  }

  /** Every frame the fight runs (preview): feed the boss's events to the tracker and say the reaction that is due, if any. */
  private reactStep(events: readonly string[], dtMs: number): void {
    const r = this.reactions!;
    for (let i = 0; i < events.length; i++) noteBossEvent(r, this.bossId, events[i]);
    const kind: ReactionKind | null = reactAdvance(r, dtMs);
    if (kind === null) return;
    const line = reactionLine(this.bossId, kind, r.fired);
    sound(this.ctx.host).play(line.sound);
    this.sayAs = "reaction";
    this.say(line.text, line.color, 1400);
    this.sayAs = "announce";
  }

  /** The boss really hurt Arni (a heart was lost): the tracker counts it (not in the rigging). */
  private reactHurt(): void {
    if (this.reactions && !this.climbing) noteArniHurt(this.reactions);
  }

  /** A boss line starts over a reaction that is still floating: the reaction goes, so two texts never share the spot. */
  private takeDownReaction(): void {
    const t = this.reactText;
    this.reactText = null;
    if (!t || !t.active) return;
    this.ctx.host.tweens.killTweensOf(t);
    t.destroy();
  }

  private say(text: string, color: string, ms: number): void {
    if (this.reactions && noteLine(this.reactions, this.sayAs, ms)) this.takeDownReaction();
    const { host: scene } = this.ctx;
    const b = this.body!;
    const t = scene.add
      .text(b.center.x, b.top - 16, text, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "28px",
        fontStyle: "bold",
        color,
        stroke: "#271f40",
        strokeThickness: 6,
      })
      .setOrigin(0.5, 1)
      .setDepth(25);
    // Keep the whole line on screen even when the boss is near the arena wall.
    const cam = scene.cameras.main;
    const half = t.width / 2 + 12;
    t.x = Phaser.Math.Clamp(t.x, cam.scrollX + half, cam.scrollX + cam.width - half);
    scene.tweens.add({ targets: t, y: t.y - 30, alpha: 0, delay: ms * 0.6, duration: ms * 0.4, onComplete: () => t.destroy() });
    if (this.sayAs === "reaction") this.reactText = t;
    if (this.shrugging) {
      this.takeDownShrug();
      this.shrugText = t;
    }
  }

  private takeDownShrug(): void {
    const t = this.shrugText;
    this.shrugText = null;
    if (!t || !t.active) return;
    this.ctx.host.tweens.killTweensOf(t);
    t.destroy();
  }
}
