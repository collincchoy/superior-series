import Phaser from "phaser";
import { groundTheme, terrainTexture, themed, thinIceTexture, tileTextureKey } from "../../assets.js";
import { hitAmber, breakTile, bonkTile, digTargets, digTile, slamTargets, whipTargets, withTile, type TileHit } from "../../blocks.js";
import { overlaps, type Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { TILE_PROPS, isSpringTile, type TileKind } from "../../level/legend.js";
import { tileCenter, tileVariant } from "../../level/parseLevel.js";
import { exposedFaces } from "../../level/collision.js";
import { THIN_ICE, slamIceSchedule } from "../../ice.js";
import { POUND_ART } from "../../poundArt.js";
import { BALLOON, CLOUD, balloonCellBlocked, balloonWobbleAngle, landOnBalloon, stepBalloon, type BalloonState } from "../../sky.js";
import { megaSmashTargets } from "../../megaArni.js";
import { bumpedFromSide, doorPieceKey } from "../../mechanisms.js";
import { isPreview } from "../../preview.js";
import { luckyReward } from "../../shop.js";
import { bodyRect, landsOnTop, type LevelContext } from "../context.js";
import { sound } from "../sound.js";

/** Thorn hitbox: shorter than the tile, and pulled in from any open side. */
const THORN_HEIGHT = 28;
const THORN_SIDE_INSET = 8;
const CRUMBLE_DELAY_MS = 450;
const CRUMBLE_REGROW_MS = 3000;

type TileSprite = Phaser.Physics.Arcade.Sprite & { body: Phaser.Physics.Arcade.StaticBody };

const key = (tx: number, ty: number) => `${tx},${ty}`;

/** A balloon platform that's wobbling, popped or growing back (steady ones aren't tracked). */
interface BalloonEntry {
  tx: number;
  ty: number;
  sprite: TileSprite;
  state: BalloonState;
}

/**
 * Builds the tile world and handles everything that changes it:
 * smashing breakables, cracking amber, crumbling rock, bounce mushrooms.
 */
export class Blocks {
  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly oneWays: Phaser.Physics.Arcade.StaticGroup;
  readonly hazards: Phaser.Physics.Arcade.StaticGroup;
  /** Mouse holes: walls to everyone but Baby Arni (kept apart so his collider can switch them off). */
  readonly holes: Phaser.Physics.Arcade.StaticGroup;
  private sprites = new Map<string, TileSprite>();
  private crumbling = new Set<string>();
  /** Balloon platforms (World 5) in the middle of their wobble, pop and regrowth. */
  private balloons: BalloonEntry[] = [];
  /** Reused every frame Mega Arni smashes (no per-frame array). */
  private smashScratch: TileHit[] = [];
  /** Set by the bounce-mushroom collider; consumed by the scene each frame. */
  springHit: TileSprite | null = null;
  /** Minions standing about (the scene sets it once Enemies exist): a balloon won't grow back around one. */
  blockers: (() => Rect[]) | null = null;
  /** A ground-pound slam landed on a pound switch (Mechanisms flips the gates). */
  onPoundSwitch: ((tx: number, ty: number) => void) | null = null;
  /** The pending break/gone timers of thin ice that is cracking, so a slam can bring them forward. */
  private poundSwitches: TileSprite[] = [];
  /** Crates a cannonball has cracked: the next one breaks them. */
  private crackedCrates = new Set<string>();
  private iceTimers = new Map<string, Phaser.Time.TimerEvent[]>();
  /** Arni walked into a locked door (Mechanisms decides whether it opens). */
  onDoorBump: ((tx: number, ty: number) => void) | null = null;

  constructor(private ctx: LevelContext) {
    const { host: scene } = ctx;
    this.solids = scene.physics.add.staticGroup();
    this.oneWays = scene.physics.add.staticGroup();
    this.hazards = scene.physics.add.staticGroup();
    this.holes = scene.physics.add.staticGroup();
    ctx.level.tiles.forEach((row, ty) => row.forEach((kind, tx) => kind && this.createTile(kind, tx, ty)));
    if (this.cullFaces) ctx.level.tiles.forEach((row, ty) => row.forEach((_, tx) => this.applyFaces(tx, ty)));
  }

  /**
   * Arni 2 preview: sides of a block pressed against another block don't
   * collide, so Arni can't snag on the seams of a wall while he flies, glides
   * or climbs along it. (Off with the preview off: the live game is unchanged.)
   */
  private readonly cullFaces = isPreview();

  private applyFaces(tx: number, ty: number): void {
    const sprite = this.sprites.get(key(tx, ty));
    if (!sprite || sprite.body === null) return;
    const kind = this.ctx.level.tiles[ty]?.[tx];
    if (!kind || !TILE_PROPS[kind].solid || TILE_PROPS[kind].hazard) return;
    const f = exposedFaces(this.ctx.level, tx, ty);
    const c = sprite.body.checkCollision;
    c.up = f.up;
    c.down = f.down;
    c.left = f.left;
    c.right = f.right;
    c.none = !(f.up || f.down || f.left || f.right);
  }

  /** A tile changed: it and its neighbours may have new open sides. */
  private refreshFaces(tx: number, ty: number): void {
    if (!this.cullFaces) return;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) this.applyFaces(tx + dx, ty + dy);
  }

  private createTile(kind: TileKind, tx: number, ty: number): void {
    if (TILE_PROPS[kind].wind || TILE_PROPS[kind].current) return; // just air (the Wind and Currents systems draw it)
    const { x, y } = tileCenter(tx, ty);
    const piece = tileTextureKey(kind, tileVariant(this.ctx.level, tx, ty));
    const tex =
      kind === "lockedDoor" ? doorPieceKey(this.ctx.level, tx, ty)
      : kind === "ground" ? terrainTexture(piece, groundTheme(this.ctx.theme, this.ctx.deckFromCol, tx), this.ctx.level, ty)
      : themed(piece, this.ctx.theme);
    const props = TILE_PROPS[kind];
    const group = props.oneWay ? this.oneWays : props.hazard ? this.hazards : props.babyPass ? this.holes : this.solids;
    const s = group.create(x, y, tex) as TileSprite;
    s.setData("tile", { tx, ty, kind });
    if (props.oneWay) s.body.setSize(TILE_SIZE, 20).setOffset(0, 2);
    if (kind === "thorns") {
      // A low gate on each open side, so a jump past the edge isn't clipped by the spines' empty corners.
      const row = this.ctx.level.tiles[ty];
      const l = row?.[tx - 1] === "thorns" ? 0 : THORN_SIDE_INSET;
      const r = row?.[tx + 1] === "thorns" ? 0 : THORN_SIDE_INSET;
      s.body.setSize(TILE_SIZE - l - r, THORN_HEIGHT).setOffset(l, TILE_SIZE - THORN_HEIGHT);
    }
    if (kind === "lava") {
      s.body.setSize(TILE_SIZE, 48).setOffset(0, 16);
      this.ctx.host.tweens.add({ targets: s, alpha: 0.82, duration: 700 + ((tx * 37) % 300), yoyo: true, repeat: -1 });
    }
    if (!props.solid && !props.oneWay && !props.hazard) s.body.enable = false; // an open gate: just a picture
    this.sprites.set(key(tx, ty), s);
    if (kind === "poundSwitch") this.poundSwitches.push(s);
  }

  /**
   * A door or gate tile changed in ctx.level (Mechanisms): an opened door
   * goes away; a gate shows open or shut and stops or starts blocking.
   */
  retile(tx: number, ty: number): void {
    const sprite = this.sprites.get(key(tx, ty));
    if (!sprite) return;
    const kind = this.ctx.level.tiles[ty]?.[tx] ?? null;
    if (kind === null) {
      this.sprites.delete(key(tx, ty));
      this.shatter(sprite, 0xa8682f);
      sprite.destroy();
      this.refreshFaces(tx, ty);
      return;
    }
    sprite.setTexture(tileTextureKey(kind, "single"));
    sprite.setData("tile", { tx, ty, kind });
    sprite.body.enable = TILE_PROPS[kind].solid;
    if (sprite.body.enable) sprite.body.updateFromGameObject();
    this.refreshFaces(tx, ty);
    this.ctx.host.tweens.add({ targets: sprite, scaleY: { from: 0.85, to: 1 }, duration: 160, ease: "Back.out" });
  }

  /** Wire Arni's colliders. Hazard contact is reported via onHazard. */
  addArniColliders(onHazard: (tile: TileSprite) => void): void {
    const { host: scene, arniBody } = this.ctx;
    scene.physics.add.collider(arniBody, this.solids, (_a, b) => this.onSolidContact(b as TileSprite));
    scene.physics.add.collider(
      arniBody,
      this.oneWays,
      (_a, b) => this.onOneWayContact(b as TileSprite),
      (_a, b) => landsOnTop(arniBody, (b as TileSprite).body.top),
    );
    // Thorns hurt from the top and sides only: bumping the underside of a floating bramble is a plain head-bonk.
    scene.physics.add.collider(arniBody, this.hazards, (_a, b) => {
      const t = b as TileSprite;
      if (arniBody.top >= t.body.bottom - 4 && arniBody.velocity.y <= 0) return;
      onHazard(t);
    });
    // Baby Arni walks through mouse holes: the collider just doesn't count while he's a baby.
    scene.physics.add.collider(arniBody, this.holes, undefined, () => !this.ctx.isBaby());
  }

  /** The mouse hole full-size Arni is pressed against right now (his rect and the hole's), or null. Checked each frame: the collider's own callback never fires for these. */
  holeBumped(): { hole: Rect; arni: Rect } | null {
    const body = this.ctx.arniBody;
    if (this.ctx.isBaby() || !(body.touching.left || body.touching.right)) return null;
    const arni = bodyRect(body);
    for (const h of this.holes.getChildren() as TileSprite[]) {
      const hole = bodyRect(h.body);
      if (bumpedFromSide(arni, hole)) return { hole, arni };
    }
    return null;
  }

  /** Enemies walk on all terrain but don't trigger gadgets. */
  addWalkerColliders(walker: Phaser.Physics.Arcade.Body): void {
    const { host: scene } = this.ctx;
    scene.physics.add.collider(walker, this.solids);
    scene.physics.add.collider(walker, this.holes);
    scene.physics.add.collider(walker, this.hazards);
    scene.physics.add.collider(walker, this.oneWays, undefined, (_a, b) => landsOnTop(walker, (b as TileSprite).body.top));
  }

  private onSolidContact(tile: TileSprite): void {
    const { kind, tx, ty } = tile.getData("tile") as TileHit;
    const b = this.ctx.arniBody;
    const onTop = b.bottom <= tile.body.top + 2 && b.touching.down;
    if (isSpringTile(kind) && onTop) this.springHit = tile;
    if (kind === "crumble" && onTop) this.startCrumble(tx, ty, tile);
    if (kind === "thinIce" && onTop) this.startThinIce(tx, ty, tile);
    if (kind === "balloon" && onTop) this.startBalloon(tx, ty, tile);
    if (kind === "lockedDoor" && bumpedFromSide(bodyRect(b), bodyRect(tile.body))) this.onDoorBump?.(tx, ty);
  }

  /** Landing on a cloud (World 5): a small squash and a puff, no bounce. Only on the frame he arrives. */
  private onOneWayContact(tile: TileSprite): void {
    const b = this.ctx.arniBody;
    if (!b.touching.down || b.wasTouching.down) return;
    const { kind } = tile.getData("tile") as TileHit;
    if (kind !== "cloud") return;
    const { host: scene } = this.ctx;
    scene.tweens.add({ targets: tile, scaleY: CLOUD.squashScaleY, scaleX: 1.04, duration: CLOUD.squashMs, yoyo: true, ease: "Quad.out" });
    this.ctx.dust(b.center.x, tile.body.top, CLOUD.puffCount);
    sound(scene).play("cloudPuff");
  }

  /** Squash the mushroom; the scene applies the launch to Arni. */
  bounceFx(tile: TileSprite): void {
    this.ctx.host.tweens.add({ targets: tile, scaleY: 0.7, scaleX: 1.2, duration: 70, yoyo: true, ease: "Quad.out" });
    this.ctx.sparks(tile.x, tile.body.top, 8);
  }

  // ── Whip & bonk ────────────────────────────────────────────────

  whip(whipRect: Rect): void {
    for (const t of whipTargets(this.ctx.level, whipRect)) this.strike(t);
  }

  /** Head bumped something while rising: amber cracks open. */
  bonk(prevVy: number): void {
    const hit = bonkTile(this.ctx.level, this.ctx.arniRect(), prevVy);
    if (hit?.kind === "amber") this.strike(hit);
    else if (hit) this.ctx.dust(this.ctx.arniBody.center.x, this.ctx.arniBody.top, 3);
  }

  /** Ground pound landing: smash breakables / crack amber right under Arni's feet. */
  smashBelow(feet: Rect, preview = false): void {
    const strip = { left: feet.left + 4, right: feet.right - 4, top: feet.bottom + 1, bottom: feet.bottom + 12 };
    if (!preview) {
      for (const t of whipTargets(this.ctx.level, strip)) this.strike(t);
      return;
    }
    // Preview: thin ice gives way at once and a pound switch presses (once, even across two).
    let pressed = false;
    for (const t of slamTargets(this.ctx.level, strip)) {
      if (t.kind === "thinIce") this.slamThinIce(t.tx, t.ty);
      else if (t.kind === "poundSwitch") {
        if (pressed) continue;
        pressed = true;
        this.onPoundSwitch?.(t.tx, t.ty);
      } else this.strike(t);
    }
  }

  /** Every pound switch shows pressed (gates open) or up (gates shut), in step with the gates. */
  showPoundSwitches(open: boolean): void {
    const tex = open ? POUND_ART.switchDown : POUND_ART.switchUp;
    for (const s of this.poundSwitches) s.setTexture(tex);
  }

  /** Squash one pound switch as it is pressed. */
  pressFx(tx: number, ty: number): void {
    const s = this.sprites.get(key(tx, ty));
    if (!s) return;
    this.ctx.host.tweens.add({ targets: s, scaleY: 0.85, duration: 70, yoyo: true });
    this.ctx.dust(s.x, s.y - TILE_SIZE / 2, 4);
  }

  /** Mega Arni touching blocks: crates, boulders and amber break, crumbly rock goes; terrain never does. */
  smashTouching(body: Rect): void {
    for (const t of megaSmashTargets(this.ctx.level, body, this.smashScratch)) {
      const sprite = this.sprites.get(key(t.tx, t.ty));
      if (!sprite) continue;
      if (t.kind === "crumble") this.startCrumble(t.tx, t.ty, sprite);
      else this.strike(t);
    }
  }

  /**
   * A fireball hit something solid at this tile. Wooden crates burn and amber
   * cracks; stone shrugs it off. Returns true if the tile was solid.
   */
  fireHit(tx: number, ty: number): boolean {
    const kind = this.ctx.level.tiles[ty]?.[tx];
    if (!kind || !TILE_PROPS[kind].solid) return false;
    if (kind === "crate" || kind === "amber") this.strike({ tx, ty, kind });
    return true;
  }

  private strike(t: TileHit): void {
    const sprite = this.sprites.get(key(t.tx, t.ty));
    if (!sprite) return;
    if (t.kind === "amber") {
      const hit = hitAmber(this.ctx.level, t.tx, t.ty);
      const { level } = hit;
      if (!hit.reward) return;
      const reward = luckyReward(hit.reward, this.ctx.luckyAmber, Math.random(), this.ctx.holdsSpecial);
      this.ctx.level = level;
      sprite.setTexture(tileTextureKey("spent", "single"));
      sprite.setData("tile", { ...t, kind: "spent" });
      this.ctx.host.tweens.add({ targets: sprite, y: sprite.y - 10, duration: 80, yoyo: true });
      sound(this.ctx.host).play("amber");
      const at = { x: sprite.x, y: sprite.y - TILE_SIZE / 2 };
      if ("powerUp" in reward) this.ctx.releasePowerUp(reward.powerUp, at);
      else this.ctx.addCoins(reward.coins, at);
      return;
    }
    if (TILE_PROPS[t.kind].breakable) {
      this.ctx.level = breakTile(this.ctx.level, t.tx, t.ty);
      this.sprites.delete(key(t.tx, t.ty));
      this.shatter(sprite, t.kind === "crate" ? 0xd9a35a : 0xe8b47a);
      sound(this.ctx.host).play("break");
      sprite.destroy();
      this.refreshFaces(t.tx, t.ty);
      this.ctx.host.cameras.main.shake(60, 0.003);
    }
  }

  /** A cannonball ran into a crate (Captain Plantain's deck): the first cracks it, the second (or one that smashes through) breaks it. */
  knockCrate(tx: number, ty: number, smash = false): void {
    const sprite = this.sprites.get(key(tx, ty));
    if (!sprite || this.ctx.level.tiles[ty]?.[tx] !== "crate") return;
    if (smash || this.crackedCrates.has(key(tx, ty))) {
      this.crackedCrates.delete(key(tx, ty));
      this.strike({ tx, ty, kind: "crate" });
      return;
    }
    this.crackedCrates.add(key(tx, ty));
    sprite.setTint(0xb58a68).setAngle(tx % 2 === 0 ? 4 : -4);
    this.ctx.dust(sprite.x, sprite.y, 6);
    sound(this.ctx.host).play("crumble");
  }

  /** Put a crate back where one was, whole again. A broken one waits while Arni, or `other` (the boss), is standing there. */
  restoreCrate(tx: number, ty: number, other: () => Rect | null): void {
    this.crackedCrates.delete(key(tx, ty));
    const { host: scene } = this.ctx;
    const now = this.ctx.level.tiles[ty]?.[tx] ?? null;
    if (now === "crate") this.sprites.get(key(tx, ty))?.clearTint().setAngle(0);
    if (now !== null) return;
    const cell = { left: tx * TILE_SIZE, right: (tx + 1) * TILE_SIZE, top: ty * TILE_SIZE, bottom: (ty + 1) * TILE_SIZE };
    const boss = other();
    if (overlaps(this.ctx.arniRect(), cell) || (boss && overlaps(boss, cell))) {
      scene.time.delayedCall(500, () => this.restoreCrate(tx, ty, other));
      return;
    }
    this.ctx.level = withTile(this.ctx.level, tx, ty, "crate");
    this.createTile("crate", tx, ty);
    this.refreshFaces(tx, ty);
    const sprite = this.sprites.get(key(tx, ty))!;
    sprite.setAlpha(0);
    scene.tweens.add({ targets: sprite, alpha: 1, duration: 300 });
    this.ctx.dust(sprite.x, sprite.y, 8);
  }

  /** Dig claws: the snow and sand blocks one shovel swoop clears (ahead, or below with ↓). */
  swoopTargets(arni: Rect, facing: 1 | -1, down: boolean): TileHit[] {
    return digTargets(this.ctx.level, arni, facing, down).filter((t) => this.sprites.has(key(t.tx, t.ty)));
  }

  /** The shovel reached a block: scoop it out (if it's still there). */
  digOut(t: TileHit): void {
    const sprite = this.sprites.get(key(t.tx, t.ty));
    if (!sprite || this.ctx.level.tiles[t.ty]?.[t.tx] !== t.kind) return;
    this.ctx.level = digTile(this.ctx.level, t.tx, t.ty);
    this.sprites.delete(key(t.tx, t.ty));
    this.shatter(sprite, t.kind === "snow" ? 0xf4faff : 0xf1cf8a);
    this.ctx.dust(sprite.x, sprite.y, 6);
    sprite.destroy();
    this.refreshFaces(t.tx, t.ty);
  }

  private shatter(sprite: TileSprite, tint: number): void {
    const { host: scene } = this.ctx;
    for (let i = 0; i < 6; i++) {
      const chunk = scene.add
        .rectangle(sprite.x + Phaser.Math.Between(-16, 16), sprite.y + Phaser.Math.Between(-16, 16), 14, 14, tint)
        .setStrokeStyle(2, 0x4d2f12)
        .setDepth(12);
      scene.tweens.add({
        targets: chunk,
        x: chunk.x + Phaser.Math.Between(-90, 90),
        y: chunk.y + Phaser.Math.Between(40, 140),
        angle: Phaser.Math.Between(-360, 360),
        alpha: 0,
        duration: 600,
        ease: "Quad.in",
        onComplete: () => chunk.destroy(),
      });
    }
  }

  // ── Crumbly rock ───────────────────────────────────────────────

  private startCrumble(tx: number, ty: number, sprite: TileSprite): void {
    const k = key(tx, ty);
    if (this.crumbling.has(k)) return;
    this.crumbling.add(k);
    sound(this.ctx.host).play("crumble");
    const { host: scene } = this.ctx;
    const x0 = sprite.x;
    scene.tweens.add({ targets: sprite, x: x0 + 3, duration: 50, yoyo: true, repeat: Math.floor(CRUMBLE_DELAY_MS / 100) });
    scene.time.delayedCall(CRUMBLE_DELAY_MS, () => {
      sprite.x = x0;
      sprite.body.enable = false;
      this.ctx.level = withTile(this.ctx.level, tx, ty, null);
      this.refreshFaces(tx, ty);
      scene.tweens.add({ targets: sprite, y: sprite.y + 120, alpha: 0, duration: 450, ease: "Quad.in" });
      scene.time.delayedCall(CRUMBLE_REGROW_MS, () => this.regrow(tx, ty, sprite, "crumble"));
    });
  }

  // ── Thin ice (World 3) ─────────────────────────────────────────

  /** Something heavy landed on the ice here (a boss): crack it if it's thin. */
  crackThinIce(tx: number, ty: number): void {
    const sprite = this.sprites.get(key(tx, ty));
    if (sprite && this.ctx.level.tiles[ty]?.[tx] === "thinIce") this.startThinIce(tx, ty, sprite);
  }

  /**
   * Banana Split's lake, round 2 (preview): a tile of solid ice cracks (a warning), then turns into thin ice.
   * Until it turns it is still plain ice, so Arni standing on it has `warnMs` to step off.
   */
  openIce(tx: number, ty: number, warnMs: number): void {
    const k = key(tx, ty);
    const sprite = this.sprites.get(k);
    if (!sprite || this.ctx.level.tiles[ty]?.[tx] !== "ice") return;
    const { host: scene } = this.ctx;
    sprite.setTexture(thinIceTexture("cracked"));
    sound(scene).play("iceCrack");
    scene.tweens.add({ targets: sprite, x: sprite.x + 2, duration: 40, yoyo: true, repeat: Math.max(1, Math.floor(warnMs / 80)) });
    scene.time.delayedCall(warnMs, () => {
      // Something may have changed the tile while it cracked (not today; checked so it can't turn a hole into ice).
      if (this.ctx.level.tiles[ty]?.[tx] !== "ice") return;
      sprite.setPosition(tileCenter(tx, ty).x, sprite.y);
      sprite.setData("tile", { tx, ty, kind: "thinIce" });
      sprite.setTexture(thinIceTexture("intact"));
      this.ctx.level = withTile(this.ctx.level, tx, ty, "thinIce");
    });
  }

  /** A ground-pound slam (preview) on thin ice: it gives way at once, bringing forward a crack already under way. */
  private slamThinIce(tx: number, ty: number): void {
    const sprite = this.sprites.get(key(tx, ty));
    if (!sprite || this.ctx.level.tiles[ty]?.[tx] !== "thinIce") return;
    const k = key(tx, ty);
    const pending = this.iceTimers.get(k);
    if (pending) {
      for (const t of pending) t.remove(false);
      this.iceTimers.delete(k);
    } else if (this.crumbling.has(k)) return; // already gone (regrowing)
    this.crumbling.add(k);
    this.crackIce(tx, ty, sprite, slamIceSchedule());
  }

  /** Cracks under Arni, gives way a moment later and (except on a boss's lake) freezes over again. */
  private startThinIce(tx: number, ty: number, sprite: TileSprite): void {
    const k = key(tx, ty);
    if (this.crumbling.has(k)) return;
    this.crumbling.add(k);
    this.crackIce(tx, ty, sprite, THIN_ICE);
  }

  private crackIce(tx: number, ty: number, sprite: TileSprite, when: { breakingAtMs: number; goneAtMs: number }): void {
    const k = key(tx, ty);
    const { host: scene } = this.ctx;
    sprite.setTexture(thinIceTexture("cracked"));
    sound(scene).play("iceCrack");
    const timers: Phaser.Time.TimerEvent[] = [];
    this.iceTimers.set(k, timers);
    timers.push(scene.time.delayedCall(when.breakingAtMs, () => {
      sprite.setTexture(thinIceTexture("breaking"));
      sound(scene).play("iceCrack");
      scene.tweens.add({ targets: sprite, x: sprite.x + 2, duration: 40, yoyo: true, repeat: 3 });
    }));
    timers.push(scene.time.delayedCall(when.goneAtMs, () => {
      this.iceTimers.delete(k);
      sprite.setPosition(tileCenter(tx, ty).x, sprite.y);
      sprite.body.enable = false;
      this.ctx.level = withTile(this.ctx.level, tx, ty, null);
      this.refreshFaces(tx, ty);
      this.shatter(sprite, 0xd8f1ff);
      sound(scene).play("iceBreak");
      sprite.setAlpha(0);
      scene.time.delayedCall(this.ctx.thinIceRegrowMs, () => this.regrow(tx, ty, sprite, "thinIce"));
    }));
  }

  // ── Balloon platforms (World 5) ────────────────────────────────

  /** Arni landed on a balloon: it starts to wobble (see sky.ts for the timing). */
  private startBalloon(tx: number, ty: number, sprite: TileSprite): void {
    for (let i = 0; i < this.balloons.length; i++) if (this.balloons[i].sprite === sprite) return;
    this.balloons.push({ tx, ty, sprite, state: landOnBalloon({ phase: "steady", ms: 0 }) });
    sound(this.ctx.host).play("skyBalloonWobble");
  }

  /** Every frame: wobble, pop and grow back the balloons that are in play. Costs nothing when none are. */
  updateBalloons(dtMs: number): void {
    for (let i = this.balloons.length - 1; i >= 0; i--) {
      const e = this.balloons[i];
      const blocked = e.state.phase === "popped" && e.state.ms + dtMs >= BALLOON.regrowMs && this.balloonCellOccupied(e.tx, e.ty);
      const r = stepBalloon(e.state, dtMs, { blocked });
      e.state = r.state;
      if (e.state.phase === "wobble") e.sprite.setAngle(balloonWobbleAngle(e.state.ms));
      if (r.event === "pop") this.popBalloon(e);
      else if (r.event === "grow") {
        this.growBalloon(e);
        this.balloons.splice(i, 1);
      }
    }
  }

  /** Arni, or a walking minion in the cell (a frozen one has its body disabled, so it doesn't count): the balloon waits to grow back. */
  private balloonCellOccupied(tx: number, ty: number): boolean {
    if (balloonCellBlocked(tx, ty, this.ctx.arniRect())) return true;
    const others = this.blockers?.();
    if (others) for (let i = 0; i < others.length; i++) if (balloonCellBlocked(tx, ty, others[i])) return true;
    return false;
  }

  private popBalloon(e: BalloonEntry): void {
    const { host: scene } = this.ctx;
    e.sprite.setAngle(0);
    e.sprite.body.enable = false;
    this.ctx.level = withTile(this.ctx.level, e.tx, e.ty, null);
    this.refreshFaces(e.tx, e.ty);
    this.shatter(e.sprite, 0xff5d6c);
    this.ctx.dust(e.sprite.x, e.sprite.y, 6);
    sound(scene).play("skyBalloonPop");
    e.sprite.setAlpha(0);
  }

  private growBalloon(e: BalloonEntry): void {
    const { x, y } = tileCenter(e.tx, e.ty);
    // Size the static body at full scale (it copies the sprite's display size), then shrink the sprite for the pop-in.
    e.sprite.setPosition(x, y).setAlpha(0).setScale(1);
    e.sprite.body.enable = true;
    e.sprite.body.updateFromGameObject();
    e.sprite.setScale(0.6);
    this.ctx.level = withTile(this.ctx.level, e.tx, e.ty, "balloon");
    this.refreshFaces(e.tx, e.ty);
    this.ctx.host.tweens.add({ targets: e.sprite, alpha: 1, scale: 1, duration: 300, ease: "Back.out" });
  }

  private regrow(tx: number, ty: number, sprite: TileSprite, kind: "crumble" | "thinIce"): void {
    const { x, y } = tileCenter(tx, ty);
    const cell = { left: x - TILE_SIZE / 2, right: x + TILE_SIZE / 2, top: y - TILE_SIZE / 2, bottom: y + TILE_SIZE / 2 };
    const a = this.ctx.arniRect();
    const blocked = a.left < cell.right && a.right > cell.left && a.top < cell.bottom && a.bottom > cell.top;
    if (blocked) {
      this.ctx.host.time.delayedCall(500, () => this.regrow(tx, ty, sprite, kind));
      return;
    }
    if (kind === "thinIce") sprite.setTexture(thinIceTexture("intact"));
    // Size the static body at full scale (it copies the sprite's display size), then shrink the sprite for the pop-in:
    // sizing it at 0.6 left a 38×38 hitbox for good, so Arni sank into a regrown tile and slid off its edges.
    sprite.setPosition(x, y).setAlpha(0).setScale(1);
    sprite.body.enable = true;
    sprite.body.updateFromGameObject();
    sprite.setScale(0.6);
    this.ctx.level = withTile(this.ctx.level, tx, ty, kind);
    this.refreshFaces(tx, ty);
    this.ctx.host.tweens.add({ targets: sprite, alpha: 1, scale: 1, duration: 300, ease: "Back.out" });
    this.crumbling.delete(key(tx, ty));
  }
}
