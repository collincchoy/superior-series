import { soleFoe } from "../../foesLeft.js";
import { TUNING } from "../../tuning.js";
import { foeWeight, placedMinions } from "../../accolades.js";
import type { FoeCount } from "../../victory.js";
import Phaser from "phaser";
import { ASSETS, spawnTextureKey, themed, type AssetKey, type Theme } from "../../assets.js";
import { minionSkin } from "../../oldPiecesArt.js";
import {
  countsAsFoe,
  damageEnemy,
  isEnemyKind,
  newEnemy,
  overlaps,
  resolveEnemyContact,
  type Enemy,
  type Rect,
} from "../../combat.js";
import { TILE_SIZE, VIEW_WIDTH } from "../../constants.js";
import {
  AI,
  aiOnHit,
  aiStartle,
  initialAi,
  lobVelocity,
  splitOnDefeat,
  stepAi,
  type AiEvent,
  type AiSense,
  type AiState,
  type Facing,
  type MinionKind,
} from "../../enemyAi.js";
import { groundAhead, rectHitsSolid, wallAhead } from "../../level/collision.js";
import { POWER } from "../../powerups.js";
import { BREATH, frozenBlockRect, kickDir, startKick, stepKick, thawing, type KickedBlock } from "../../iceBreath.js";
import { lagoonAssetList } from "../../lagoonArt.js";
import { crowdAhead, pirateTexture } from "../../crew.js";
import { PLANTAIN_ART, plantainAssetList } from "../../plantainArt.js";
import { isLagoonMinion, lagoonMinionTexture, sharkBodyControl } from "../../lagoonMinions.js";
import { skyMinionAssetList } from "../../skyMinionArt.js";
import { balloonsLeft, DROP_IMMUNITY_MS, droppedBunchling, hitImmune, isSkyMinion, popBalloon, shatterPop, skyMinionTexture, whirrAudible } from "../../skyMinions.js";
import { PEAKS_ART, peaksAssetList } from "../../peaksArt.js";
import { newSnowball, snowballLandingDx, snowballRect, stepSnowball, type Snowball } from "../../snowball.js";
import { onSlipperyGround } from "../../ice.js";
import { PEAKS_EXTRA_ART } from "../../peaksExtraArt.js";
import { KEEP_ART, keepAssetList } from "../../keepArt.js";
import {
  contactHurts,
  contactKnock,
  FAINTED,
  faintedRect,
  faintPlacement,
  lineOfSight,
  fainterWaking,
  goatArmored,
  goatTexture,
  grazesOn,
  floorUnder,
  isGoat,
  blockedByObstacle,
  breathFreezes,
  kidHerds,
  newRings,
  poundStartles,
  ringReaches,
  ringTouches,
  shatterDamage,
  ringPush,
  ringReach,
  SCREAM,
  startledByLanding,
  stepRing,
  stompEffect,
  type Ring,
  type GoatKind,
} from "../../goats.js";
import { spawnPoint, type Level } from "../../level/parseLevel.js";
import { minionsToReset, type ResetCandidate } from "../../respawnReset.js";
import { bodyRect, bodyRectInto, centerX, type LevelContext } from "../context.js";
import { FxBudget } from "../../redraw.js";
import { sound } from "../sound.js";
import { BAA, BAA_RATE, baaWord, canHearBaa, nextBaaMs, stepBaa } from "../../goatBaas.js";
import type { Blocks } from "./Blocks.js";

/** Most hit, defeat and spin tweens running at once; past it the cosmetic ones are skipped (old iPads). */
const FX_TWEEN_CAP = 12;
const GRAVITY = 1800;
const PEEL_GRAVITY = 1500;
const PEEL_FLIGHT_MS = 950;
const PEEL_LIFE_MS = 4000;
const GOO_LIFE_MS = 5000;
const MAX_GOO = 40;

interface Minion {
  kind: MinionKind;
  ai: AiState;
  enemy: Enemy;
  body: Phaser.Physics.Arcade.Body;
  view: Phaser.GameObjects.Image;
  idle: Phaser.Tweens.Tween;
  active: boolean;
  gone: boolean;
  /** Ice breath: frozen into a block Arni can stand on, until `ms` runs out. */
  frozen: Frozen | null;
  /** A fainted goat: the platform it makes while it lies stiff. */
  fainted: Fainted | null;
  /** Kid goats: which herd it hops with (they all wake together), or -1. */
  herd: number;
  /** Knocked aside (the Goat King's charge): its AI doesn't steer until it lands. */
  tossed: boolean;
  /** A fainting goat dropped in already startled (the King's lesson goat): it keels over the moment it lands. */
  faintOnLand: boolean;
  /** Placed in the level map (or split from one that was): counts for the enemies accolade. Summons don't. */
  placed: boolean;
  /** Goats: ms until it baas again (goatBaas.ts). */
  baaMs: number;
  /** Where a Sky minion was placed (x centre, y feet): its wave and patrol are about this spot. */
  homeX: number;
  homeY: number;
  /** A Bunchling just freed from balloons: hits do nothing for this many ms (skyMinions.ts DROP_IMMUNITY_MS). */
  immuneMs: number;
  /** Arni just stomped it: its touch can't hurt him while he bounces off (TUNING.stompGraceMs). */
  stompGraceMs: number;
  /** Where the level map placed it (tile), with its start phase: a calm respawn puts it back there. Null for summons and splits. */
  home: { tx: number; ty: number; phaseMs: number } | null;
}

interface Fainted {
  rect: Rect;
  zone: Phaser.GameObjects.Zone;
  collider: Phaser.Physics.Arcade.Collider;
}

interface Shockwave {
  ring: Ring;
  img: Phaser.GameObjects.Image;
}

interface Frozen {
  ms: number;
  block: Phaser.Physics.Arcade.Image;
  collider: Phaser.Physics.Arcade.Collider;
  /** Kicked by the whip: sliding (it doesn't thaw meanwhile), and the minions it has already run into. */
  kick: KickedBlock | null;
  bowled: Set<Minion> | null;
}

interface RollingSnowball {
  owner?: Minion;
  ball: Snowball;
  img: Phaser.GameObjects.Image;
  body: Phaser.Physics.Arcade.Body;
}

interface Breath {
  img: Phaser.GameObjects.Image;
  dir: 1 | -1;
  travelled: number;
  dead: boolean;
}

interface Peel {
  owner?: Minion;
  img: Phaser.GameObjects.Image;
  body: Phaser.Physics.Arcade.Body;
  age: number;
  dead: boolean;
}

interface MagicShot {
  owner?: Minion;
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  age: number;
  dead: boolean;
}

interface Fireball {
  img: Phaser.GameObjects.Image;
  dir: 1 | -1;
  age: number;
  dead: boolean;
}

interface Goo {
  img: Phaser.GameObjects.Image;
  rect: Rect;
  age: number;
}

export type ContactOutcome = "stomp" | "none";

/** A minion's texture and its full size (World 3's come from the preview-only Peaks list). */
function artFor(kind: MinionKind, theme: Theme): { key: string; width: number; height: number } {
  if (isGoat(kind)) {
    const key = spawnTextureKey(kind);
    const a = keepAssetList().filter((k) => k.key === key)[0];
    return { key, width: a.width, height: a.height };
  }
  if (kind === "frostling" || kind === "snowpeel") {
    const key = spawnTextureKey(kind);
    const a = peaksAssetList().filter((p) => p.key === key)[0];
    return { key, width: a.width, height: a.height };
  }
  if (isLagoonMinion(kind)) {
    const key = spawnTextureKey(kind);
    const a = lagoonAssetList().filter((l) => l.key === key)[0];
    return { key, width: a.width, height: a.height };
  }
  if (kind === "pirate") {
    // Captain Plantain's crew: a boss summon, so it has no legend letter (plantainArt.ts).
    const a = plantainAssetList().filter((p) => p.key === PLANTAIN_ART.pirate)[0];
    return { key: a.key, width: a.width, height: a.height };
  }
  if (isSkyMinion(kind)) {
    const key = spawnTextureKey(kind);
    const a = skyMinionAssetList().filter((s) => s.key === key)[0];
    return { key, width: a.width, height: a.height };
  }
  const key: AssetKey = kind === "miniMush" ? "banana-minimush" : spawnTextureKey(kind);
  // Peaks, Lagoon and Sky wear their own look (oldPiecesArt.ts), at the live one's size.
  // Starry Encore's two levels paint the bunchling, peelback and spotter (galleryArt.ts, via themed()).
  const painted = theme === "sunflowers" || theme === "starry" ? themed(key, theme) : key;
  const skin = minionSkin(kind, theme) ?? (painted !== key ? painted : null);
  return { key: skin ?? key, width: ASSETS[key].width, height: ASSETS[key].height };
}

/** Rex's banana minions, their thrown peels, and their goo. */
export class Enemies {
  private minions: Minion[] = [];
  private peels: Peel[] = [];
  private goo: Goo[] = [];
  private fireballs: Fireball[] = [];
  private magic: MagicShot[] = [];
  private breaths: Breath[] = [];
  private snowballs: RollingSnowball[] = [];
  private shockwaves: Shockwave[] = [];
  /** When any goat last baaed (scene ms): one at a time. */
  private lastBaaAt = -Infinity;
  /** When any propeller last whirred (scene ms): one at a time (skyMinions.ts WHIRR). */
  private lastWhirrAt = -Infinity;
  /** Was Arni on the ground last frame (landing near a fainting goat startles it)? */
  private arniWasGrounded = true;
  /** Minions already hit by the current tail swing. */
  private swingHits = new Set<Minion>();
  /** Foes placed in the level map, Mush splits included (accolades.ts). */
  private placedFoes = 0;
  /** Placed foes a beaten Mush is about to split into (they pop out a moment later). */
  private splitsDue = 0;

  constructor(
    private ctx: LevelContext,
    private blocks: Blocks,
  ) {
    const herds = kidHerds(ctx.level.spawns);
    for (const s of ctx.level.spawns) {
      if (!isEnemyKind(s.kind)) continue;
      const { x, y } = spawnPoint(s.tx, s.ty);
      const kid = s.kind === "kid" ? herds[`${s.tx},${s.ty}`] : undefined;
      // Sky minions start their wave at a different point each, so a row of them doesn't bob in step.
      const phase = kid ? kid.phaseMs : isSkyMinion(s.kind) ? (s.tx * 397) % 1800 : 0;
      this.spawn(s.kind, x, y, -1, false, phase, kid ? kid.herd : -1, true).home = { tx: s.tx, ty: s.ty, phaseMs: phase };
    }
    this.placedFoes = placedMinions(ctx.level);
  }

  /**
   * The minions placed in the level map (Mush splits included, summons not)
   * and how many are still standing: a Mush still counts as 3 until it splits.
   */
  get foeCount(): FoeCount {
    let left = this.splitsDue;
    for (const m of this.minions) if (m.placed && !m.gone && !m.enemy.defeated) left += foeWeight(m.kind);
    return { total: this.placedFoes, left };
  }

  /** The placed minions still standing: where (x) and how many foes each is. */
  standingFoes(): { x: number; y: number; weight: number }[] {
    const out: { x: number; y: number; weight: number }[] = [];
    for (const m of this.minions) {
      const weight = foeWeight(m.kind);
      if (!m.placed || m.gone || m.enemy.defeated || weight === 0) continue;
      out.push({ x: m.body.center.x, y: m.body.top, weight });
    }
    return out;
  }

  /** Where the last placed minion stands, once it's the only foe left (the last-standing pointer); null before that, or when it dies. */
  lastStanding(left: number): { x: number; y: number } | null {
    return left === 1 ? soleFoe(this.standingFoes(), left) : null;
  }

  get aliveCount(): number {
    return this.minions.filter((m) => !m.gone).length;
  }

  /** Minions still standing between x0 and x1 (e.g. Rex's throne guards, incl. mini mushes they split into). */
  aliveBetween(x0: number, x1: number): number {
    return this.minions.filter((m) => countsAsFoe(m.kind) && !m.gone && !m.enemy.defeated && m.body.center.x >= x0 && m.body.center.x <= x1).length;
  }

  /** Rects handed out by `walkerRects`, refilled each call (grown only when a level has more walkers than before). */
  private walkerOut: Rect[] = [];
  private walkerPool: Rect[] = [];

  /**
   * Where the walking minions are (gates wait for them to pass before shutting). One shared
   * array of shared rects, refilled on every call: use it at once, never keep it.
   */
  walkerRects(): Rect[] {
    const out = this.walkerOut;
    let n = 0;
    for (let i = 0; i < this.minions.length; i++) {
      const m = this.minions[i];
      if (m.gone || m.kind === "crownie" || isSkyMinion(m.kind) || !m.body.enable) continue;
      if (n >= this.walkerPool.length) this.walkerPool.push({ left: 0, top: 0, right: 0, bottom: 0 });
      out[n] = bodyRectInto(this.walkerPool[n], m.body);
      n++;
    }
    out.length = n;
    return out;
  }

  private spawn(kind: MinionKind, x: number, feetY: number, facing: Facing, active: boolean, phaseMs = 0, herd = -1, placed = false): Minion {
    const { host: scene } = this.ctx;
    const a = artFor(kind, this.ctx.theme);
    const tex = a.key;
    const w = a.width * 0.72;
    const h = a.height * 0.86;
    const body = scene.physics.add.body(x - w / 2, feetY - h, w, h);
    body.enable = active;
    if (kind === "crownie" || kind === "bananacopter") {
      body.setAllowGravity(false);
    } else if (kind === "balloonBunch") {
      // Hangs in the air under its balloons, solid against walls; the Bunchling that drops from it is a new body.
      body.setGravityY(GRAVITY).setMaxVelocityY(1000).setAllowGravity(false);
      this.blocks.addWalkerColliders(body);
    } else if (kind === "peelShark") {
      // Swimming: no gravity until stranded (update() turns it on then), but always solid ground.
      body.setGravityY(GRAVITY).setMaxVelocityY(1000).setAllowGravity(false);
      this.blocks.addWalkerColliders(body);
    } else {
      body.setGravityY(GRAVITY).setMaxVelocityY(1000);
      this.blocks.addWalkerColliders(body);
    }
    const view = scene.add.image(x, feetY, tex).setOrigin(0.5, 1).setDepth(8);
    const idle = scene.tweens.add({
      targets: view,
      scaleY: 0.92,
      scaleX: 1.06,
      duration: 340 + Math.random() * 200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
    const m: Minion = {
      kind,
      ai: initialAi(kind, facing, phaseMs),
      enemy: newEnemy(kind),
      body,
      view,
      idle,
      active,
      gone: false,
      frozen: null,
      fainted: null,
      herd,
      tossed: false,
      faintOnLand: false,
      placed,
      baaMs: nextBaaMs(Math.random()) * 0.5,
      homeX: x,
      homeY: feetY,
      immuneMs: 0,
      stompGraceMs: 0,
      home: null,
    };
    this.minions.push(m);
    return m;
  }

  // ── Per-frame ──────────────────────────────────────────────────

  update(dtMs: number): void {
    const cam = this.ctx.host.cameras.main;
    const arni = this.ctx.arniRect();
    const level = this.ctx.level;
    const arniLanded = this.ctx.player.grounded && !this.arniWasGrounded;
    this.arniWasGrounded = this.ctx.player.grounded;

    // Stiff or fainted goats stop a charging ram like a wall.
    const goatBlocks = this.goatBlockRects();

    for (const m of this.minions) {
      if (m.gone) continue;
      if (!m.active) {
        if (Math.abs(m.body.center.x - cam.midPoint.x) > VIEW_WIDTH) continue;
        // A kid herd wakes all at once, so its hop wave starts in step.
        for (const k of this.minions) {
          if (k === m || (m.herd >= 0 && k.kind === "kid" && k.herd === m.herd && !k.active && !k.gone)) {
            k.active = true;
            k.body.enable = true;
          }
        }
      }
      if (m.enemy.defeated) continue;
      if (m.immuneMs > 0) m.immuneMs -= dtMs;
      if (m.stompGraceMs > 0) m.stompGraceMs -= dtMs;
      if (m.frozen) {
        this.updateFrozen(m, dtMs);
        continue;
      }
      const b = m.body;
      const halfW = b.width / 2;
      const facing = m.ai.facing;
      const sense = this.sense;
      sense.grounded = b.blocked.down;
      sense.wallAhead =
        wallAhead(level, b.center.x, b.bottom, b.height, facing, halfW) ||
        (facing < 0 ? b.blocked.left : b.blocked.right) ||
        (m.kind === "billyRam" && blockedByObstacle(bodyRectInto(this.rectA, b), facing, goatBlocks));
      sense.wallBehind =
        wallAhead(level, b.center.x, b.bottom, b.height, -facing as Facing, halfW) ||
        (facing < 0 ? b.blocked.right : b.blocked.left);
      sense.groundAhead = groundAhead(level, b.center.x, b.bottom, facing, halfW);
      sense.arniDx = centerX(arni) - b.center.x;
      sense.arniDy = arni.bottom - b.bottom;
      if (m.kind === "peelShark") this.swimSense(sense, m, arni);
      else {
        sense.submerged = undefined;
        sense.waterAhead = undefined;
        sense.arniInWater = undefined;
      }
      if (isSkyMinion(m.kind)) {
        sense.homeDx = b.center.x - m.homeX;
        sense.homeDy = b.bottom - m.homeY;
      } else {
        sense.homeDx = undefined;
        sense.homeDy = undefined;
      }
      sense.crowdAhead = m.kind === "pirate" ? crowdAhead(b.center.x, facing, this.standingX("pirate")) : undefined;
      sense.onIce = m.kind === "frostling" && b.blocked.down && onSlipperyGround(level, bodyRectInto(this.rectA, b));
      sense.grazing = m.kind === "fainter" && b.blocked.down && grazesOn(floorUnder(level, b.center.x, b.bottom));
      const out = stepAi(m.ai, sense, dtMs);
      m.ai = out.state;
      // Knocked aside by the Goat King's charge: flying until it lands.
      if (m.tossed && b.blocked.down && b.velocity.y >= 0) m.tossed = false;
      if (m.faintOnLand && b.blocked.down && m.ai.mode === "walk") {
        // Startled the moment it lands, with no stiff wait: it topples on the next step.
        m.faintOnLand = false;
        this.startle(m);
        m.ai = { ...m.ai, timerMs: 0 }; // (a walker that couldn't be startled has no timer to clear either way)
      }
      if (!m.tossed) b.setVelocityX(out.vx);
      if (m.kind === "peelShark") {
        // A swimmer drifts level under the water; stranded, gravity takes it and it flops.
        const ctl = sharkBodyControl(m.ai.mode, out.vy);
        b.setAllowGravity(ctl.gravity);
        if (ctl.vy !== undefined) b.setVelocityY(ctl.vy);
        if (m.ai.mode === "flop") b.setVelocityX(0);
      }
      // Sky minions fly: the AI sets their height too (a wave; a Balloon Bunch's also holds it in place).
      if (isSkyMinion(m.kind) && out.vy !== undefined) b.setVelocityY(out.vy);
      if (out.hopVy > 0) b.setVelocityY(-out.hopVy);
      if (arniLanded && m.kind === "fainter" && startledByLanding(centerX(arni) - b.center.x, arni.bottom - b.bottom)) this.startle(m);
      if (m.fainted) this.updateFainted(m);
      if (out.throwAt && m.kind === "snowpeel") this.throwSnowball(m, out.throwAt);
      else if (out.throwAt) this.throwPeel(m, out.throwAt);
      if (out.fireAt) this.shootMagic(m, arni);
      if (out.dropGoo) this.dropGoo(b.center.x, b.bottom);
      this.playEvents(m, out.events);
      if (isGoat(m.kind)) this.updateBaa(m, m.kind, dtMs, arni);

      if (b.top > level.height * TILE_SIZE + 200) this.remove(m);
    }

    this.updateShockwaves(dtMs, arni, level);
    this.updatePeels(dtMs, arni);
    this.updateSnowballs(dtMs, arni);
    this.updateFireballs(dtMs);
    this.updateBreaths(dtMs);
    this.updateMagic(dtMs, arni);
    this.updateGoo(dtMs);
  }

  /** Cosmetic hit, defeat and spin tweens running now: past the cap a new one is skipped (the gameplay effect of the hit still applies). */
  private readonly fxTweens = new FxBudget<Phaser.Tweens.Tween>(
    FX_TWEEN_CAP,
    (t) => t.isPending() || t.isActive() || t.isStartDelayed() || t.isLoopDelayed() || t.isCompleteDelayed(),
  );

  /** A cosmetic tween, unless too many are already running. */
  private fx(config: Phaser.Types.Tweens.TweenBuilderConfig): void {
    if (!this.fxTweens.room()) return;
    this.fxTweens.add(this.ctx.host.tweens.add(config));
  }

  /** A defeat tween that ends in `remove(m)`: over the cap, the minion is simply removed now (no fall or fade). */
  private fxOrRemove(m: Minion, config: Phaser.Types.Tweens.TweenBuilderConfig): void {
    if (!this.fxTweens.room()) {
      this.remove(m);
      return;
    }
    this.fxTweens.add(this.ctx.host.tweens.add(config));
  }

  /** One minion's senses, refilled for each minion every frame (stepAi only reads it). */
  private readonly sense: AiSense = { grounded: false, wallAhead: false, wallBehind: false, groundAhead: false, arniDx: 0, arniDy: 0 };
  /** Scratch boxes for the odd per-minion probe (used at once, never kept). */
  private readonly rectA: Rect = { left: 0, top: 0, right: 0, bottom: 0 };
  private readonly rectB: Rect = { left: 0, top: 0, right: 0, bottom: 0 };

  /** A swimmer's senses of the water: how wet it is, whether the water goes on ahead, and whether Arni is in it. */
  private swimSense(out: AiSense, m: Minion, arni: Rect): void {
    const b = m.body;
    const r = bodyRectInto(this.rectA, b);
    const step = b.width / 2 + 8;
    const dx = m.ai.facing * step;
    out.submerged = this.ctx.waterAt(r).submerged;
    const ahead = this.rectB;
    ahead.left = r.left + dx;
    ahead.right = r.right + dx;
    ahead.top = r.top;
    ahead.bottom = r.bottom;
    out.waterAhead = this.ctx.waterAt(ahead).inWater;
    out.arniInWater = this.ctx.waterAt(arni).inWater;
  }

  syncViews(): void {
    const now = this.ctx.host.time.now;
    for (const m of this.minions) {
      if (m.gone || m.enemy.defeated) continue;
      // Flying crowns bob gently in the air (view only — the body flies level).
      const bob = m.kind === "crownie" && !m.frozen ? Math.sin(now / 280 + m.body.x * 0.01) * 8 : 0;
      m.view.setPosition(m.body.center.x, m.body.bottom + bob);
      m.view.setFlipX(m.ai.facing > 0);
      const goat = m.frozen ? null : goatTexture(m.kind, m.ai.mode, !m.body.blocked.down && m.body.enable);
      if (goat && m.view.texture.key !== goat) m.view.setTexture(goat);
      const lagoon = m.frozen ? null : lagoonMinionTexture(m.kind, m.ai.mode);
      if (lagoon && m.view.texture.key !== lagoon) m.view.setTexture(lagoon);
      const pirate = m.frozen ? null : pirateTexture(m.kind, m.ai.mode);
      if (pirate && m.view.texture.key !== pirate) m.view.setTexture(pirate);
      const sky = m.frozen ? null : skyMinionTexture(m.kind, balloonsLeft(m.enemy), now);
      if (sky && m.view.texture.key !== sky) m.view.setTexture(sky);
    }
    for (const p of this.peels) p.img.setPosition(p.body.center.x, p.body.center.y);
  }

  // ── Crownie magic fireballs ────────────────────────────────────

  /** A straight, slow-ish magic shot from the crown toward Arni's middle. */
  private shootMagic(m: Minion, arni: Rect): void {
    const { host: scene } = this.ctx;
    const x = m.body.center.x;
    const y = m.body.center.y + 6;
    const dx = centerX(arni) - x;
    const dy = (arni.top + arni.bottom) / 2 - y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = AI.crownie.shotSpeed;
    const img = scene.add.image(x, y, "enemy-fire").setDepth(13).setScale(0.4);
    // Outside the fx budget: the grow is the only thing that brings the shot to full size, and the
    // looping spin would hold a slot for the shot's whole flight. Shots are few (one per crownie per shootEveryMs).
    scene.tweens.add({ targets: img, scale: 1, duration: 150, ease: "Back.out" });
    scene.tweens.add({ targets: img, angle: 360, duration: 600, repeat: -1 });
    this.magic.push({ owner: m, img, vx: (dx / len) * speed, vy: (dy / len) * speed, age: 0, dead: false });
    sound(scene).play("magicShot");
    this.fx({ targets: m.view, scaleX: 1.25, scaleY: 0.85, duration: 90, yoyo: true });
  }

  private updateMagic(dtMs: number, arni: Rect): void {
    for (const s of this.magic) {
      if (s.dead) continue;
      s.age += dtMs;
      s.img.x += (s.vx * dtMs) / 1000;
      s.img.y += (s.vy * dtMs) / 1000;
      const r = { left: s.img.x - 11, right: s.img.x + 11, top: s.img.y - 11, bottom: s.img.y + 11 };
      if (overlaps(r, arni)) {
        this.ctx.hurtArni((Math.sign(s.vx) * -1 || 1) as -1 | 1);
        this.killMagic(s);
      } else if (s.age > 4000 || rectHitsSolid(this.ctx.level, r.left, r.top, r.right, r.bottom)) {
        this.killMagic(s);
      }
    }
    this.magic = this.magic.filter((s) => !s.dead);
  }

  private killMagic(s: MagicShot): void {
    s.dead = true;
    this.ctx.sparks(s.img.x, s.img.y, 6);
    this.ctx.host.tweens.killTweensOf(s.img);
    s.img.destroy();
  }

  // ── Contact with Arni ──────────────────────────────────────────

  /** Call on each new tail swing so every minion can be hit once per swing. */
  newSwing(): void {
    this.swingHits.clear();
  }

  contact(whip: Rect | null, prevBottom: number, whipDamage = 1): ContactOutcome {
    const arni = this.ctx.arniRect();
    const mega = this.ctx.isMega();
    let outcome: ContactOutcome = "none";
    for (const m of this.minions) {
      if (m.gone || m.enemy.defeated || !m.active) continue;
      if (m.frozen) {
        // A block of ice: harmless. Mega Arni's touch smashes it; the tail whip kicks it sliding (it bowls over what it meets).
        if (m.frozen.kick) continue;
        const block = frozenBlockRect(m.body.center.x, m.body.bottom);
        if (mega && overlaps(arni, block)) this.megaSmash(m);
        else if (whip && !this.swingHits.has(m) && overlaps(whip, block)) {
          this.swingHits.add(m);
          this.kick(m, kickDir(m.body.center.x, centerX(arni), this.ctx.player.facing));
        }
        continue;
      }
      const enemyRect = bodyRect(m.body);
      // Mega Arni beats whatever he touches (a fainting goat is a prop, not a foe: it keeps its own rules).
      if (mega && m.kind !== "fainter" && overlaps(arni, enemyRect)) {
        this.megaSmash(m);
        continue;
      }
      const result = resolveEnemyContact({
        arni,
        arniPrevBottom: prevBottom,
        arniVy: this.ctx.arniBody.velocity.y,
        whip: whip && !this.swingHits.has(m) ? whip : null,
        enemy: enemyRect,
        stompGrace: m.stompGraceMs > 0,
      });
      // A fainting goat that's already stiff or down is just scenery (and its platform).
      if (m.kind === "fainter" && m.ai.mode !== "walk") continue;
      if (result === "whip") {
        this.swingHits.add(m);
        this.hit(m, "whip", whipDamage);
      } else if (result === "stomp") {
        // Arni bounces off; a fainting goat is startled (and comes down under him), anything else is hit (one a frame).
        const stomp = stompEffect(m.kind, m.ai.mode);
        if (stomp.effect === "startle") this.startle(m);
        else if (stomp.effect === "hit" && outcome === "none") this.hit(m, "stomp");
        else if (stomp.effect === "hurt") this.ctx.hurtArni((Math.sign(centerX(enemyRect) - centerX(arni)) || 1) as -1 | 1);
        if (stomp.bounce) {
          outcome = "stomp";
          m.stompGraceMs = TUNING.stompGraceMs;
        }
      } else if (result === "hurt" && contactHurts(m.kind, m.ai.mode)) {
        this.ctx.hurtArni((Math.sign(centerX(enemyRect) - centerX(arni)) || 1) as -1 | 1, contactKnock(m.kind, m.ai.mode));
      }
    }
    if (whip) {
      this.whipPeels(whip);
      for (const s of this.snowballs) if (overlaps(whip, this.snowballHurtRect(s))) this.burstSnowball(s);
    }
    return outcome;
  }

  /** Is Arni's footing in goo? */
  onGoo(arni: Rect): boolean {
    const feet = { left: arni.left + 6, right: arni.right - 6, top: arni.bottom - 6, bottom: arni.bottom + 4 };
    return this.goo.some((g) => overlaps(feet, g.rect));
  }

  /** Mega Arni touched it: beaten outright (even a Billy Ram's horns don't help), flung away; it counts like any other kill. */
  private megaSmash(m: Minion): void {
    sound(this.ctx.host).play("megaStomp");
    this.ctx.host.cameras.main.shake(110, 0.007);
    this.hit(m, "pound", m.enemy.hp, true);
  }

  /**
   * Rocco's roar beam: every minion in `r` is beaten outright (armor, even a
   * frozen block or a balloon bunch's balloons, don't help), flung away; each
   * counts like any other kill. A boss isn't a minion and is never touched,
   * and a fainting goat is a prop, not a foe. Returns how many were hit.
   */
  beam(r: Rect): number {
    let n = 0;
    for (const m of this.minions) {
      if (m.gone || m.enemy.defeated || !m.active || m.kind === "fainter") continue;
      const box = m.frozen ? frozenBlockRect(m.body.center.x, m.body.bottom) : bodyRect(m.body);
      if (!overlaps(r, box)) continue;
      this.hit(m, "pound", m.enemy.hp, true);
      n++;
    }
    return n;
  }

  private hit(m: Minion, how: "whip" | "stomp" | "fire" | "pound", amount = 1, smash = false): void {
    const { host: scene } = this.ctx;
    if (hitImmune(m.immuneMs)) return;
    if (!smash && !m.frozen && goatArmored(m.kind, m.ai.mode)) {
      if (m.kind === "fainter") this.startle(m);
      else this.clang(m);
      return;
    }
    if (m.frozen) {
      // Frozen solid: any hit shatters it.
      this.unfreeze(m);
      amount = shatterDamage(m.kind, m.enemy.hp);
      sound(scene).play("icicleShatter");
      if (m.kind === "balloonBunch") {
        // The ice takes every balloon with it: it drops as a Bunchling (still to be beaten).
        this.popBalloon(m, true);
        return;
      }
    }
    if (m.kind === "balloonBunch" && smash) {
      // Mega Arni pops every balloon at once; the freed Bunchling is immune a moment, then he beats it too.
      this.popBalloon(m, true);
      return;
    }
    if (m.kind === "balloonBunch") {
      // Any hit pops one balloon, however hard (a stomp still bounces Arni: contact() decides that).
      this.popBalloon(m);
      return;
    }
    m.enemy = damageEnemy(m.enemy, amount);
    sound(this.ctx.host).play(m.enemy.defeated ? "enemyDefeat" : "enemyHit");
    if (isGoat(m.kind)) this.baa(m, m.kind, m.enemy.defeated ? "Mehhh…" : "MEH!");
    this.ctx.sparks(m.body.center.x, m.body.center.y, 10);
    scene.cameras.main.shake(70, 0.004);

    if (!m.enemy.defeated) {
      m.ai = aiOnHit(m.ai);
      m.view.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      scene.time.delayedCall(90, () => m.view.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
      this.fx({ targets: m.view, angle: { from: -16, to: 0 }, duration: 280, ease: "Back.out" });
      this.popText(m, "!!", "#ff4f7b");
      return;
    }

    m.idle.stop();
    m.body.enable = false;
    // Lucky Amber: a level-placed minion (not a boss summon, not a prop) may leave a power bubble where it fell.
    if (m.placed && foeWeight(m.kind) > 0) this.ctx.minionBeaten({ x: m.body.center.x, y: m.body.center.y });
    const v = m.view;
    if (m.kind === "crownie" || m.kind === "bananacopter") {
      // A beaten crown (or copter) tumbles out of the sky.
      this.fxOrRemove(m, { targets: v, y: v.y + 260, angle: 400, alpha: 0, duration: 800, ease: "Quad.in", onComplete: () => this.remove(m) });
    } else if (how === "stomp") {
      this.fx({ targets: v, scaleY: 0.25, scaleX: 1.4, duration: 90, ease: "Quad.out" });
      this.fxOrRemove(m, { targets: v, alpha: 0, delay: 350, duration: 250, onComplete: () => this.remove(m) });
    } else {
      const away = Math.sign(m.body.center.x - this.ctx.arniBody.center.x) || 1;
      this.fxOrRemove(m, {
        targets: v,
        x: v.x + away * 220,
        y: v.y - 160,
        angle: away * 540,
        alpha: 0,
        duration: 600,
        ease: "Quad.out",
        onComplete: () => this.remove(m),
      });
    }

    const kids = splitOnDefeat(m.kind);
    if (kids.length) {
      const x = m.body.center.x;
      const y = m.body.bottom;
      const due = m.placed ? kids.reduce((n, k) => n + foeWeight(k), 0) : 0;
      this.splitsDue += due;
      scene.time.delayedCall(200, () => {
        this.splitsDue -= due;
        kids.forEach((k, i) => {
          const dir: Facing = i % 2 === 0 ? -1 : 1;
          const kid = this.spawn(k, x + dir * 12, y - 4, dir, true, 0, -1, m.placed);
          kid.body.setVelocity(dir * 160, -420);
          // A split from a placed Mush has the tile it split at as its home, so a calm respawn resets it too.
          if (m.placed) kid.home = { tx: Math.floor(x / TILE_SIZE), ty: Math.floor((y - 5) / TILE_SIZE), phaseMs: 0 };
          this.ctx.sparks(x, y - 20, 6);
        });
      });
    }
  }

  /**
   * A Balloon Bunch loses a balloon. The second one sets it free: it drops as a normal Bunchling (a new
   * minion in its place, still one placed foe, so the enemies count and the LAST ONE marker never skip).
   */
  private popBalloon(m: Minion, shatter = false): void {
    const { host: scene } = this.ctx;
    const pop = shatter ? shatterPop(m.enemy) : popBalloon(m.enemy);
    m.enemy = pop.enemy;
    sound(scene).play("balloonPop");
    this.ctx.sparks(m.body.center.x, m.body.top + 14, 10);
    scene.cameras.main.shake(60, 0.003);
    this.popText(m, "POP!", "#ff7aa8");
    if (!pop.drops) {
      m.view.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      scene.time.delayedCall(90, () => m.view.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
      this.fx({ targets: m.view, angle: { from: -10, to: 0 }, duration: 260, ease: "Back.out" });
      return;
    }
    const next = droppedBunchling(m);
    const kid = this.spawn(next.kind, m.body.center.x, m.body.bottom, m.ai.facing, true, 0, -1, next.placed);
    kid.immuneMs = DROP_IMMUNITY_MS;
    // The Bunchling it frees is the Balloon Bunch's placed foe: it goes back where the balloons hung.
    kid.home = m.home;
    kid.body.setVelocityY(-120);
    this.remove(m);
  }

  /** A Billy Ram's horns: the hit glances off (stun him against a wall first). */
  private clang(m: Minion): void {
    const { host: scene } = this.ctx;
    sound(scene).play("locked");
    this.ctx.sparks(m.body.center.x, m.body.top + 10, 5);
    this.fx({ targets: m.view, x: m.view.x + 4, duration: 40, yoyo: true, repeat: 2 });
  }

  private remove(m: Minion): void {
    m.gone = true;
    m.body.enable = false;
    m.view.setVisible(false);
    m.idle.stop();
  }

  // ── Ice breath ─────────────────────────────────────────────────

  /** A puff of frost from Arni's mouth: the first minion it touches freezes. */
  breathe(x: number, y: number, dir: 1 | -1): void {
    const img = this.ctx.host.add.image(x, y, PEAKS_EXTRA_ART.icebreathPuff).setOrigin(0, 0.5).setDepth(13).setFlipX(dir < 0);
    if (dir < 0) img.setOrigin(1, 0.5);
    this.breaths.push({ img, dir, travelled: 0, dead: false });
  }

  private updateBreaths(dtMs: number): void {
    for (const p of this.breaths) {
      if (p.dead) continue;
      const step = (BREATH.speed * dtMs) / 1000;
      p.travelled += step;
      p.img.x += p.dir * step;
      p.img.setAlpha(1 - (p.travelled / BREATH.rangePx) * 0.6);
      const front = p.img.x + p.dir * (p.dir > 0 ? p.img.displayWidth : 0);
      const r = { left: Math.min(p.img.x, front), right: Math.max(p.img.x, front), top: p.img.y - 16, bottom: p.img.y + 16 };
      const target = this.minions.find((m) => !m.gone && !m.enemy.defeated && m.active && !m.frozen && !m.fainted && m.body.enable && overlaps(r, bodyRect(m.body)));
      if (target) {
        if (target.kind === "fainter") this.startle(target);
        else if (breathFreezes(target.kind, target.ai.mode)) this.freeze(target);
        else this.clang(target);
        this.killBreath(p);
      } else if (this.extraBreathTarget?.(r)) {
        this.killBreath(p);
      } else if (p.travelled >= BREATH.rangePx || rectHitsSolid(this.ctx.level, r.left, r.top, r.right, r.bottom)) {
        this.killBreath(p);
      }
    }
    this.breaths = this.breaths.filter((p) => !p.dead);
  }

  private killBreath(p: Breath): void {
    p.dead = true;
    this.ctx.host.tweens.add({ targets: p.img, alpha: 0, scale: 1.4, duration: 140, onComplete: () => p.img.destroy() });
  }

  /** Freeze a minion into a block of ice where it is. */
  private freeze(m: Minion): void {
    const { host: scene, arniBody } = this.ctx;
    const r = frozenBlockRect(m.body.center.x, m.body.bottom);
    m.body.setVelocity(0, 0);
    m.body.enable = false;
    m.idle.pause();
    m.view.setTint(0x9fdcff).setPosition(m.body.center.x, m.body.bottom);
    const block = scene.physics.add.staticImage((r.left + r.right) / 2, (r.top + r.bottom) / 2, PEAKS_ART.frozenBlock).setDepth(9).setAlpha(0.8);
    const collider = scene.physics.add.collider(arniBody, block);
    m.frozen = { ms: this.ctx.freezeMs, block, collider, kick: null, bowled: null };
    scene.tweens.add({ targets: block, scale: { from: 0.6, to: 1 }, duration: 160, ease: "Back.out" });
    sound(scene).play("freeze");
    this.ctx.sparks(m.body.center.x, m.body.center.y, 6);
  }

  /** The whip kicks a frozen minion's block sliding `dir`: nothing to stand on now, and it doesn't thaw on the way. */
  private kick(m: Minion, dir: 1 | -1): void {
    const f = m.frozen;
    if (!f || f.kick) return;
    f.kick = startKick(m.body.center.x, m.body.bottom, dir);
    f.bowled = new Set([m]);
    f.collider.active = false;
    f.block.setAlpha(0.9).setX(m.body.center.x);
    const scene = this.ctx.host;
    sound(scene).play("icicleShatter");
    scene.cameras.main.shake(70, 0.003);
    this.ctx.sparks(m.body.center.x, m.body.bottom - TILE_SIZE / 2, 6);
  }

  /** A kicked block slides on, flattening each minion it meets, until it shatters (a wall, its full slide, a pit, an armoured ram). */
  private updateKick(m: Minion, f: Frozen, k: KickedBlock, dtMs: number): void {
    const level = this.ctx.level;
    const out = stepKick(k, dtMs, (l, t, r, b) => rectHitsSolid(level, l, t, r, b), level.height * TILE_SIZE);
    const kb = out.block;
    f.kick = kb;
    m.body.reset(kb.x - m.body.width / 2, kb.feetY - m.body.height);
    m.view.setPosition(kb.x, kb.feetY);
    f.block.setPosition(kb.x, kb.feetY - TILE_SIZE / 2);
    if (Math.floor(kb.travelled / 48) !== Math.floor(k.travelled / 48) && kb.vy === 0) this.ctx.dust(kb.x - kb.dir * 20, kb.feetY - 4, 2);
    let end = out.end !== null;
    const box = frozenBlockRect(kb.x, kb.feetY);
    const bowled = f.bowled ?? new Set<Minion>();
    for (const o of this.minions) {
      if (o.gone || o.enemy.defeated || !o.active || bowled.has(o)) continue;
      if (!overlaps(box, o.frozen ? frozenBlockRect(o.body.center.x, o.body.bottom) : bodyRect(o.body))) continue;
      bowled.add(o);
      if (o.kind === "fainter") this.startle(o);
      else if (!o.frozen && goatArmored(o.kind, o.ai.mode)) {
        // Horns down: the ram stands firm, and the ice breaks on him.
        this.clang(o);
        end = true;
      } else this.hit(o, "pound", o.enemy.hp);
    }
    // Shattered: the minion inside goes with it.
    if (end) this.hit(m, "whip", m.enemy.hp);
  }

  private updateFrozen(m: Minion, dtMs: number): void {
    const f = m.frozen;
    if (!f) return;
    if (f.kick) {
      this.updateKick(m, f, f.kick, dtMs);
      return;
    }
    f.ms -= dtMs;
    if (f.ms <= 0) {
      this.unfreeze(m);
      sound(this.ctx.host).play("thaw");
      this.ctx.dust(m.body.center.x, m.body.bottom - 20, 6);
      return;
    }
    // About to thaw: it shakes and flickers.
    const r = frozenBlockRect(m.body.center.x, m.body.bottom);
    const shake = thawing(f.ms) ? Math.sin(f.ms / 30) * 2 : 0;
    f.block.setX((r.left + r.right) / 2 + shake);
    f.block.setAlpha(thawing(f.ms) ? 0.55 + 0.25 * Math.sin(f.ms / 60) : 0.8);
  }

  /**
   * A calm respawn (preview): the living minions the pure selector picks (respawnReset.ts) go back to
   * their placed spot, state and facing, asleep, and the peels, snowballs and magic shots they threw
   * vanish. Defeated foes stay down; summons, splits and the boss are not touched.
   */
  resetNear(spot: { x: number; y: number }, arni: Rect, arena: { left: number; right: number } | null, preview: boolean): number {
    if (!preview) return 0;
    const cands: ResetCandidate[] = this.minions.map((m) => {
      const px = m.home ? spawnPoint(m.home.tx, m.home.ty) : null;
      const w = m.body.width;
      const h = m.body.height;
      return {
        x: m.body.center.x,
        y: m.body.bottom,
        placedAt: px,
        placedRect: px ? { left: px.x - w / 2, right: px.x + w / 2, top: px.y - h, bottom: px.y } : { left: 0, right: 0, top: 0, bottom: 0 },
        alive: !m.gone && !m.enemy.defeated,
        fainted: !!m.fainted,
      };
    });
    const idx = minionsToReset(spot, cands, { preview, arni, arena });
    const reset = new Set<Minion>();
    for (const i of idx) {
      const m = this.minions[i];
      const home = m.home;
      if (!home) continue;
      reset.add(m);
      this.unfreeze(m);
      const { x, y } = spawnPoint(home.tx, home.ty);
      m.ai = initialAi(m.kind, -1, home.phaseMs);
      m.active = false;
      m.tossed = false;
      m.immuneMs = 0;
      m.body.enable = false;
      m.body.reset(x - m.body.width / 2, y - m.body.height);
      m.body.setVelocity(0, 0);
      m.view.setPosition(x, y).setFlipX(false).setAngle(0).setScale(1).clearTint();
    }
    if (reset.size === 0) return 0;
    for (const p of this.peels) if (p.owner && reset.has(p.owner) && !p.dead) this.killPeel(p);
    this.peels = this.peels.filter((p) => !p.dead);
    for (const s of this.snowballs) if (s.owner && reset.has(s.owner)) this.burstSnowball(s);
    this.snowballs = this.snowballs.filter((s) => !s.ball.burst);
    for (const s of this.magic) if (s.owner && reset.has(s.owner) && !s.dead) this.killMagic(s);
    this.magic = this.magic.filter((s) => !s.dead);
    return reset.size;
  }

  /** The ice goes (thawed or shattered): the minion is back in play. */
  private unfreeze(m: Minion): void {
    const f = m.frozen;
    if (!f) return;
    f.collider.destroy();
    f.block.destroy();
    m.frozen = null;
    m.body.enable = true;
    m.idle.resume();
    m.view.clearTint();
  }

  // ── Fire roar & ground pound ───────────────────────────────────

  shootFireball(x: number, y: number, dir: 1 | -1): void {
    const img = this.ctx.host.add.image(x + dir * 30, y, "fireball").setDepth(13).setFlipX(dir < 0);
    this.fireballs.push({ img, dir, age: 0, dead: false });
  }

  private updateFireballs(dtMs: number): void {
    for (const f of this.fireballs) {
      if (f.dead) continue;
      f.age += dtMs;
      f.img.x += (f.dir * POWER.fireSpeed * dtMs) / 1000;
      f.img.y += Math.sin(f.age / 60) * 0.8; // a little flicker-wobble
      const r = { left: f.img.x - 16, right: f.img.x + 16, top: f.img.y - 11, bottom: f.img.y + 11 };
      const hitMinion = this.minions.find((m) => !m.gone && !m.enemy.defeated && m.active && !m.fainted && overlaps(r, bodyRect(m.body)));
      if (hitMinion) {
        this.hit(hitMinion, "fire");
        this.killFireball(f);
        continue;
      }
      if (this.extraFireTarget?.(r)) {
        this.killFireball(f);
        continue;
      }
      for (const p of this.peels) {
        if (!p.dead && overlaps(r, bodyRect(p.body))) this.killPeel(p);
      }
      const tx = Math.floor((f.img.x + f.dir * 14) / TILE_SIZE);
      const ty = Math.floor(f.img.y / TILE_SIZE);
      if (this.blocks.fireHit(tx, ty) || f.age > POWER.fireLifeMs) this.killFireball(f);
    }
    this.fireballs = this.fireballs.filter((f) => !f.dead);
  }

  private killFireball(f: Fireball): void {
    f.dead = true;
    this.ctx.sparks(f.img.x, f.img.y, 8);
    f.img.destroy();
  }

  /** Ground-pound shockwave: hits every grounded minion within the radius. */
  poundShock(x: number, feetY: number, radius: number): void {
    for (const m of this.minions) {
      if (m.gone || m.enemy.defeated || !m.active || m.fainted) continue;
      if (m.kind === "fainter") {
        const seen = lineOfSight(this.ctx.level, x, feetY - TILE_SIZE / 2, m.body.center.x, m.body.center.y);
        if (seen && poundStartles(m.body.center.x - x, m.body.bottom - feetY)) this.startle(m);
        continue;
      }
      const near = Math.abs(m.body.center.x - x) <= radius && Math.abs(m.body.bottom - feetY) <= TILE_SIZE;
      if (near && m.body.blocked.down) this.hit(m, "pound");
    }
  }

  // ── Peels ──────────────────────────────────────────────────────

  private throwPeel(m: Minion, at: { dx: number; dy: number }): void {
    const y = m.body.top + 10;
    // `at` is relative to the thrower's feet; aim a bit above Arni's feet.
    this.lobPeel(m.body.center.x, y, at.dx, at.dy + (m.body.bottom - y) - 30, m);
    sound(this.ctx.host).play("peelThrow");
    this.ctx.host.tweens.add({ targets: m.view, scaleY: 1.2, duration: 90, yoyo: true });
  }

  /** Lob a peel from (x, y) so it lands at (x+dx, y+dy). Used by Spotters and Rex. */
  lobPeel(x: number, y: number, dx: number, dy: number, owner?: Minion): void {
    const { host: scene } = this.ctx;
    const body = scene.physics.add.body(x - 12, y - 10, 24, 20);
    body.setGravityY(PEEL_GRAVITY);
    const { vx, vy } = lobVelocity(dx, dy, PEEL_FLIGHT_MS, PEEL_GRAVITY);
    body.setVelocity(vx, vy);
    const img = scene.add.image(x, y, "peel").setDepth(9);
    scene.tweens.add({ targets: img, angle: 360 * Math.sign(vx || 1), duration: 500, repeat: -1 });
    this.peels.push({ owner, img, body, age: 0, dead: false });
  }

  /** Bring a minion into play (Rex's Minion Call, the Goat King's goats). `phaseMs`: a kid's wait before its first hop, so a herd ripples. `fainted`: a fainting goat keels over as it lands. */
  summon(kind: MinionKind, x: number, feetY: number, facing: Facing, phaseMs = 0, kick = -300, fainted = false): void {
    const m = this.spawn(kind, x, feetY, facing, true, phaseMs);
    m.faintOnLand = fainted && kind === "fainter";
    m.body.setVelocityY(kick);
    this.ctx.sparks(x, feetY - 30, 16);
  }

  private readonly xsScratch: number[] = [];

  /** The x of every standing minion of this kind, in a list reused call to call (read it at once, don't keep it). */
  standingX(kind: MinionKind): number[] {
    const out = this.xsScratch;
    out.length = 0;
    for (const m of this.minions) if (m.kind === kind && !m.gone && !m.enemy.defeated) out.push(m.body.center.x);
    return out;
  }

  /** Every standing minion of this kind goes overboard in a splash (the flood washes Captain Plantain's crew away). */
  washAway(kind: MinionKind): void {
    let any = false;
    for (const m of this.minions) {
      if (m.kind !== kind || m.gone) continue;
      any = true;
      this.ctx.splash(m.body.center.x, m.body.bottom, 14);
      this.remove(m);
    }
    if (any) sound(this.ctx.host).play("splash");
  }

  // ── The Goat King's goats ──────────────────────────────────────

  /** Stiff or fainted fainting goats: they stop a charge like a wall. */
  goatBlockRects(): Rect[] {
    return this.minions
      .filter((m) => m.kind === "fainter" && !m.gone && (m.ai.mode === "stiff" || m.fainted))
      .map((m) => (m.fainted ? faintedRect(m.body.center.x, m.body.bottom) : bodyRect(m.body)));
  }

  /** Standing minions between x0 and x1, by kind (kinds with none left out). */
  countsBetween(x0: number, x1: number): Partial<Record<MinionKind, number>> {
    const out: Partial<Record<MinionKind, number>> = {};
    for (const m of this.minions) {
      if (m.gone || m.enemy.defeated || m.body.center.x < x0 || m.body.center.x > x1) continue;
      out[m.kind] = (out[m.kind] ?? 0) + 1;
    }
    return out;
  }

  /** Every standing fainting goat between x0 and x1 is startled (the King's scream). */
  startleBetween(x0: number, x1: number): void {
    for (const m of this.minions) {
      if (m.kind === "fainter" && !m.gone && m.active && m.ai.mode === "walk" && m.body.center.x >= x0 && m.body.center.x <= x1) this.startle(m);
    }
  }

  /** A giant scream from (x, y): rings that reach `maxRadius` and shove `power` times as hard as a Screamer's. */
  bossScream(x: number, y: number, maxRadius: number, power: number): void {
    const { host: scene } = this.ctx;
    for (const ring of newRings(x, y, { maxRadius, power, speed: SCREAM.ringSpeed * 1.6 })) {
      const img = scene.add.image(x, y, KEEP_ART.shockwave).setDepth(12).setScale(0).setVisible(false);
      this.shockwaves.push({ ring, img });
    }
    sound(scene).play("goatScream");
  }

  /** A charge ploughs through standing fainting goats: they're knocked aside, back past the charger. */
  barge(rect: Rect, facing: Facing): void {
    for (const m of this.minions) {
      if (m.kind !== "fainter" || m.gone || !m.active || m.ai.mode !== "walk" || m.tossed || !overlaps(rect, bodyRect(m.body))) continue;
      m.tossed = true;
      m.body.setVelocity(-facing * 260, -520);
      sound(this.ctx.host).play("chirpGoat");
      this.popText(m, "!!", "#ffd36a");
      this.fx({ targets: m.view, angle: { from: 0, to: -facing * 360 }, duration: 500, onComplete: () => m.view.setAngle(0) });
    }
  }

  /** Other things fireballs can hit (Rex). Return true if the fireball was used up. */
  extraFireTarget: ((r: Rect) => boolean) | null = null;
  /** The boss's body takes a puff of ice breath (Banana Split's halves freeze); true if it stopped it. */
  extraBreathTarget: ((r: Rect) => boolean) | null = null;

  private updatePeels(dtMs: number, arni: Rect): void {
    for (const p of this.peels) {
      if (p.dead) continue;
      p.age += dtMs;
      const r = bodyRect(p.body);
      if (overlaps(r, arni)) {
        this.ctx.hurtArni((Math.sign(p.body.velocity.x) * -1 || 1) as -1 | 1);
        this.killPeel(p);
      } else if (p.age > PEEL_LIFE_MS || (p.age > 120 && rectHitsSolid(this.ctx.level, r.left, r.top, r.right, r.bottom))) {
        this.killPeel(p);
      }
    }
    this.peels = this.peels.filter((p) => !p.dead);
  }

  private whipPeels(whip: Rect): void {
    for (const p of this.peels) {
      if (!p.dead && overlaps(whip, bodyRect(p.body))) {
        this.ctx.sparks(p.body.center.x, p.body.center.y, 8);
        this.killPeel(p);
      }
    }
    // The tail swats Crownie magic shots out of the air too.
    for (const s of this.magic) {
      const r = { left: s.img.x - 11, right: s.img.x + 11, top: s.img.y - 11, bottom: s.img.y + 11 };
      if (!s.dead && overlaps(whip, r)) this.killMagic(s);
    }
  }

  private killPeel(p: Peel): void {
    p.dead = true;
    p.body.enable = false;
    this.ctx.dust(p.body.center.x, p.body.center.y, 4);
    this.ctx.host.tweens.killTweensOf(p.img);
    p.img.destroy();
    this.ctx.host.physics.world.remove(p.body);
  }

  // ── Snowpeel's snowballs ───────────────────────────────────────

  private throwSnowball(m: Minion, at: { dx: number; dy: number }): void {
    const { host: scene } = this.ctx;
    const x = m.body.center.x;
    const y = m.body.top + 10;
    const body = scene.physics.add.body(x - 10, y - 10, 20, 20);
    body.setGravityY(PEEL_GRAVITY).setMaxVelocityY(1000);
    this.blocks.addWalkerColliders(body);
    const { vx, vy } = lobVelocity(snowballLandingDx(at.dx), at.dy + (m.body.bottom - y) - 10, PEEL_FLIGHT_MS, PEEL_GRAVITY);
    body.setVelocity(vx, vy);
    const img = scene.add.image(x, y, PEAKS_ART.snowball).setDepth(9);
    this.snowballs.push({ owner: m, ball: newSnowball(at.dx < 0 ? -1 : 1), img, body });
    sound(scene).play("peelThrow");
    scene.tweens.add({ targets: m.view, scaleY: 1.2, duration: 90, yoyo: true });
  }

  private snowballHurtRect(s: RollingSnowball): Rect {
    return snowballRect(s.ball, s.body.center.x, s.body.bottom);
  }

  private updateSnowballs(dtMs: number, arni: Rect): void {
    for (const s of this.snowballs) {
      const b = s.body;
      s.ball = stepSnowball(s.ball, dtMs, {
        grounded: b.blocked.down,
        wallAhead: s.ball.rolling && (s.ball.dir < 0 ? b.blocked.left : b.blocked.right),
      });
      if (s.ball.burst) {
        this.burstSnowball(s);
        continue;
      }
      if (s.ball.rolling) b.setVelocityX(s.ball.vx);
      const r = s.ball.radius;
      s.img.setPosition(b.center.x, b.bottom - r).setScale(r / 16);
      s.img.rotation += (s.ball.rolling ? s.ball.vx / r : s.ball.dir * 8) * (dtMs / 1000);
      if (overlaps(this.snowballHurtRect(s), arni)) {
        this.ctx.hurtArni((-s.ball.dir || 1) as -1 | 1);
        this.burstSnowball(s);
      } else if (b.top > this.ctx.level.height * TILE_SIZE + 200) {
        s.ball = { ...s.ball, burst: true };
        this.burstSnowball(s);
      }
    }
    this.snowballs = this.snowballs.filter((s) => !s.ball.burst);
  }

  private burstSnowball(s: RollingSnowball): void {
    if (!s.body.enable) return;
    s.ball = { ...s.ball, burst: true };
    s.body.enable = false;
    this.ctx.dust(s.body.center.x, s.body.bottom - s.ball.radius, 6 + Math.round(s.ball.radius / 5));
    sound(this.ctx.host).play("snowballBurst");
    s.img.destroy();
    this.ctx.host.physics.world.remove(s.body);
  }

  // ── Goo ────────────────────────────────────────────────────────

  private dropGoo(x: number, feetY: number): void {
    const img = this.ctx.host.add.image(x, feetY, "goo").setOrigin(0.5, 1).setDepth(4).setScale(0.4);
    this.ctx.host.tweens.add({ targets: img, scale: 1, duration: 200, ease: "Back.out" });
    this.goo.push({ img, age: 0, rect: { left: x - 26, right: x + 26, top: feetY - 12, bottom: feetY + 2 } });
    if (this.goo.length > MAX_GOO) this.goo.shift()?.img.destroy();
  }

  private updateGoo(dtMs: number): void {
    for (const g of this.goo) {
      g.age += dtMs;
      if (g.age > GOO_LIFE_MS - 800) g.img.setAlpha(Math.max(0, (GOO_LIFE_MS - g.age) / 800));
    }
    const expired = this.goo.filter((g) => g.age >= GOO_LIFE_MS);
    expired.forEach((g) => g.img.destroy());
    this.goo = this.goo.filter((g) => g.age < GOO_LIFE_MS);
  }

  // ── Goat Keep's goats ──────────────────────────────────────────

  /** Startle a fainting goat: it freezes stiff in fright (then topples). */
  private startle(m: Minion): void {
    const next = aiStartle(m.ai);
    if (next === m.ai) return; // not a walking fainter, or it only just got up
    m.ai = next;
    m.body.setVelocityX(0);
    m.idle.pause();
    m.view.setScale(1);
    sound(this.ctx.host).play("chirpGoat");
    this.popText(m, "!!", "#ffd36a");
  }

  /** It topples over: a platform Arni can stand on until it gets up. */
  private faint(m: Minion): void {
    const { host: scene, arniBody } = this.ctx;
    const r = faintedRect(m.body.center.x, m.body.bottom);
    m.body.setVelocity(0, 0);
    m.body.enable = false;
    const zone = scene.add.zone((r.left + r.right) / 2, (r.top + r.bottom) / 2, r.right - r.left, r.bottom - r.top);
    scene.physics.add.existing(zone, true);
    const collider = scene.physics.add.collider(arniBody, zone);
    m.fainted = { rect: r, zone, collider };
    m.view.setScale(FAINTED.artScaleX, FAINTED.artScaleY);
    // Arni standing where it falls (say, he landed on it) ends up on its back, or beside it
    // if there's no headroom; with no room at all, the platform waits until he steps off.
    const place = faintPlacement(this.ctx.level, this.ctx.arniRect(), r);
    if (place.kind === "move") this.ctx.moveArni(place.cx, place.bottom);
    else if (place.kind === "wait") collider.active = false;
    sound(scene).play("land");
    this.ctx.dust(m.body.center.x, m.body.bottom, 6);
    scene.tweens.add({ targets: m.view, angle: { from: m.ai.facing * 25, to: 0 }, duration: 160, ease: "Quad.in" });
  }

  /** About to get up, it twitches. */
  private updateFainted(m: Minion): void {
    const f = m.fainted;
    if (f && !f.collider.active && !overlaps(this.ctx.arniRect(), f.rect)) f.collider.active = true;
    if (fainterWaking(m.ai.timerMs)) m.view.setAngle(Math.sin(m.ai.timerMs / 40) * 4);
  }

  private getUp(m: Minion): void {
    const f = m.fainted;
    if (!f) return;
    f.collider.destroy();
    f.zone.destroy();
    m.fainted = null;
    m.body.enable = true;
    m.view.setAngle(0).setScale(1);
    m.idle.resume();
    this.ctx.dust(m.body.center.x, m.body.bottom, 4);
  }

  /** The Screamer's huge scream: rings of shockwave roll out from its mouth. */
  private scream(m: Minion): void {
    const { host: scene } = this.ctx;
    const x = m.body.center.x + m.ai.facing * m.body.width * 0.4;
    const y = m.body.top + m.body.height * 0.35;
    for (const ring of newRings(x, y)) {
      const img = scene.add.image(x, y, KEEP_ART.shockwave).setDepth(12).setScale(0).setVisible(false);
      this.shockwaves.push({ ring, img });
    }
    sound(scene).play("goatScream");
    scene.cameras.main.shake(260, 0.005);
    scene.tweens.add({ targets: m.view, scaleX: 1.15, scaleY: 1.1, duration: 80, yoyo: true, repeat: 3 });
  }

  private updateShockwaves(dtMs: number, arni: Rect, level: Level): void {
    for (const w of this.shockwaves) {
      w.ring = stepRing(w.ring, dtMs);
      const r = w.ring;
      if (r.delayMs > 0) continue;
      // The art's ring is 96 px across (radius 48 at scale 1); it fades as it spreads.
      w.img.setVisible(!r.done).setScale(Math.max(0.05, r.radius / 48));
      w.img.setAlpha(1 - 0.75 * (r.radius / ringReach(r)));
      // Walls block rings: only what the ring's centre can see is shoved or startled.
      const dir = ringPush(r, arni);
      if (dir !== 0 && ringReaches(level, r, centerX(arni), (arni.top + arni.bottom) / 2)) {
        w.ring = { ...r, pushed: true };
        this.ctx.shoveArni(dir, (r.power ?? 1) * this.ctx.pushScale());
      }
      for (const m of this.minions) {
        if (m.kind !== "fainter" || m.gone || !m.active || m.ai.mode !== "walk") continue;
        const g = bodyRect(m.body);
        if (ringTouches(r, g) && ringReaches(level, r, m.body.center.x, m.body.center.y)) this.startle(m);
      }
    }
    const spent = this.shockwaves.filter((w) => w.ring.done);
    spent.forEach((w) => w.img.destroy());
    this.shockwaves = this.shockwaves.filter((w) => !w.ring.done);
  }

  // ── Little personality touches ─────────────────────────────────

  private playEvents(m: Minion, events: AiEvent[]): void {
    const { host: scene } = this.ctx;
    for (const e of events) {
      switch (e) {
        case "spotted":
          sound(scene).play("minionAlert");
          this.popText(m, "!", "#ffd36a");
          scene.tweens.add({ targets: m.view, scaleY: 1.25, duration: 120, yoyo: true });
          break;
        case "wake":
          this.popText(m, "!", "#ffd36a");
          break;
        case "charge":
          if (m.kind === "peelShark") {
            sound(scene).play("sharkLunge");
            this.ctx.sparks(m.body.center.x - m.ai.facing * 30, m.body.center.y, 5);
          } else if (m.kind === "pirate") {
            sound(scene).play("pirateSlash");
            this.ctx.sparks(m.body.center.x + m.ai.facing * 30, m.body.center.y, 5);
          } else this.ctx.dust(m.body.center.x, m.body.bottom, 6);
          break;
        case "aim":
          if (m.kind === "puffnana") {
            // Telegraph: it shivers and swells before the spikes come out.
            sound(scene).play("minionAlert");
            this.popText(m, "!", "#ffd36a");
            scene.tweens.add({ targets: m.view, angle: { from: -7, to: 7 }, duration: 55, yoyo: true, repeat: 4, onComplete: () => m.view.setAngle(0) });
            break;
          }
          sound(scene).play("crownAim");
          // Telegraph: the crown glows red and shivers before it fires.
          m.view.setTint(0xff6b6b);
          scene.tweens.add({ targets: m.view, angle: { from: -8, to: 8 }, duration: 60, yoyo: true, repeat: 3, onComplete: () => m.view.setAngle(0) });
          this.popText(m, "!", "#ff7a7a");
          scene.time.delayedCall(AI.crownie.aimMs, () => m.view.clearTint());
          break;
        case "puff":
          sound(scene).play("puff");
          this.ctx.sparks(m.body.center.x, m.body.center.y, 8);
          break;
        case "deflate":
          sound(scene).play("deflate");
          this.ctx.dust(m.body.center.x, m.body.center.y, 4);
          break;
        case "strand":
          sound(scene).play("flop");
          this.popText(m, "!?", "#9fdcff");
          this.ctx.dust(m.body.center.x, m.body.bottom, 4);
          break;
        case "hop":
          if (m.kind === "peelShark") scene.tweens.add({ targets: m.view, angle: { from: -14, to: 0 }, duration: 260, ease: "Back.out" });
          break;
        case "dizzy":
          this.popText(m, "@_@", "#ffffff");
          scene.tweens.add({ targets: m.view, angle: { from: -12, to: 12 }, duration: 120, yoyo: true, repeat: 3, onComplete: () => m.view.setAngle(0) });
          break;
        case "whirr":
          // One propeller at a time, and only near enough to hear.
          if (whirrAudible(m.body.center.x - this.ctx.arniBody.center.x, m.body.center.y - this.ctx.arniBody.center.y, this.lastWhirrAt, scene.time.now)) {
            this.lastWhirrAt = scene.time.now;
            sound(scene).play("propeller");
          }
          break;
        case "sleep":
          this.popText(m, "z", "#a9c7ff");
          break;
        case "paw":
          sound(scene).play("minionAlert");
          if (isGoat(m.kind)) this.baa(m, m.kind);
          this.popText(m, "!", "#ff9a4a");
          this.ctx.dust(m.body.center.x - m.ai.facing * 20, m.body.bottom, 4);
          scene.tweens.add({ targets: m.view, angle: { from: -6, to: 0 }, duration: 140, repeat: 3 });
          break;
        case "stun":
          sound(scene).play("rexHit");
          scene.cameras.main.shake(120, 0.006);
          this.ctx.sparks(m.body.center.x + m.ai.facing * 30, m.body.top + 12, 10);
          this.popText(m, "@_@", "#ffffff");
          break;
        case "skid":
          this.ctx.dust(m.body.center.x + m.ai.facing * 24, m.body.bottom, 6);
          break;
        case "scream":
          this.scream(m);
          break;
        case "faint":
          this.faint(m);
          break;
        case "getup":
          this.getUp(m);
          break;
        case "panic":
          scene.tweens.add({ targets: m.view, x: m.view.x + 3, duration: 40, yoyo: true, repeat: 4 });
          break;
        default:
          break;
      }
    }
  }

  /** A goat's own baa clock: it baas every few seconds while Arni can hear it (not while it lies stiff). */
  private updateBaa(m: Minion, kind: GoatKind, dtMs: number, arni: Rect): void {
    if (m.ai.mode === "fainted") return;
    const now = this.ctx.host.time.now;
    const hear = canHearBaa(centerX(arni) - m.body.center.x, arni.bottom - m.body.bottom);
    const step = stepBaa(m.baaMs, dtMs, hear, now - this.lastBaaAt >= BAA.globalGapMs);
    m.baaMs = step.ms;
    if (step.baa) this.baa(m, kind);
  }

  /** Baa: in the goat's own voice, with a word over its head. */
  private baa(m: Minion, kind: GoatKind, word = baaWord(kind, Math.random())): void {
    const scene = this.ctx.host;
    this.lastBaaAt = scene.time.now;
    m.baaMs = nextBaaMs(Math.random());
    sound(scene).play("goatBaa", BAA_RATE[kind] * (0.95 + Math.random() * 0.1));
    this.popText(m, word, kind === "billyRam" ? "#ffb27a" : "#fff3c4");
  }

  private popText(m: Minion, text: string, color: string): void {
    const { host: scene } = this.ctx;
    const t = scene.add
      .text(m.body.center.x, m.body.top - 10, text, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "26px",
        fontStyle: "bold",
        color,
        stroke: "#271f40",
        strokeThickness: 5,
      })
      .setOrigin(0.5, 1)
      .setDepth(20);
    scene.tweens.add({ targets: t, y: t.y - 30, alpha: 0, duration: 800, ease: "Quad.out", onComplete: () => t.destroy() });
  }
}
