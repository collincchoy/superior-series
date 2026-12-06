import Phaser from "phaser";
import { findArena, type Arena } from "../../arena.js";
import { withTile } from "../../blocks.js";
import { BOSSES, type BossDef, type BossId } from "../../bossDef.js";
import { overlaps, resolveEnemyContact, type Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { spawnPoint, tileCenter } from "../../level/parseLevel.js";
import { bodyRect, centerX, type LevelContext } from "../context.js";
import { sound } from "../sound.js";
import type { Blocks } from "./Blocks.js";
import type { Enemies } from "./Enemies.js";
import { BOSS_VOICES, type BossVoice, type VoiceApi } from "./bossVoices.js";

const GRAVITY = 1800;

export type BossContact = "stomp" | "bounce" | "none";

/**
 * The boss arena, for any boss: a gate that rises behind Arni, the camera
 * locked to the arena, the boss's state machine (a BossDef) driving a physics
 * body, and the rule that it can only be hurt while vulnerable. What the boss
 * says and sounds like comes from its voice (bossVoices.ts).
 */
export class Boss {
  readonly arena: Arena | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private def: BossDef<any>;
  private state: unknown;
  private voice: BossVoice;
  private voiceApi: VoiceApi;
  private started = false;
  private body?: Phaser.Physics.Arcade.Body;
  private view?: Phaser.GameObjects.Image;
  private gate: Phaser.GameObjects.Image[] = [];
  private gateBodies: Phaser.Physics.Arcade.StaticBody[] = [];
  private hitThisSwing = false;
  /** Called once the boss has been defeated and has flown off. */
  onDefeated: (() => void) | null = null;
  /** Called when the fight starts / the boss's hits change (for the HUD). */
  onHits: ((hitsLeft: number) => void) | null = null;
  /** Called when the fight starts (e.g. to move the respawn point inside the arena). */
  onStart: ((arena: Arena) => void) | null = null;

  constructor(
    private ctx: LevelContext,
    blocks: Blocks,
    private enemies: Enemies,
    bossId: BossId = "rex",
    /** 1–10: how tough the boss is in this level. */
    difficulty = 3,
    /** The boss starts on a throne behind the arena's guards. */
    throne = false,
  ) {
    this.def = BOSSES[bossId];
    this.voice = BOSS_VOICES[bossId]();
    this.voiceApi = this.makeVoiceApi();
    this.state = this.def.initial(difficulty, { throne });
    this.arena = findArena(ctx.level);
    const a = this.arena;
    if (!a) return;
    const { host: scene } = ctx;
    const { x, y } = spawnPoint(a.rex.tx, a.rex.ty);
    const { width, height } = this.def;
    this.body = scene.physics.add.body(x - width / 2, y - height, width, height);
    this.body.setGravityY(GRAVITY).setMaxVelocityY(1200);
    blocks.addWalkerColliders(this.body);
    if (throne) {
      // The boss lounges in front of the golden throne until the guards are beaten.
      scene.add.image(x + 6, y, "throne").setOrigin(0.5, 1).setDepth(7);
    }
    this.view = scene.add.image(x, y, this.def.texture(this.state)).setOrigin(0.5, 1).setDepth(8);
    scene.tweens.add({ targets: this.view, scaleY: 0.96, duration: 600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    enemies.extraFireTarget = (r) => this.fireHit(r);

    // The gate: a column of carved blocks, hidden below the floor until the fight starts.
    for (let ty = 0; ty <= a.floorTy; ty++) {
      const c = tileCenter(a.gateTx, ty);
      const img = scene.add.image(c.x, c.y + TILE_SIZE * (a.floorTy + 1), "gate").setDepth(6).setVisible(false);
      this.gate.push(img);
    }
  }

  get active(): boolean {
    return this.started && !this.def.defeated(this.state);
  }

  /** Total hits needed to beat the boss in this level. */
  get maxHits(): number {
    return this.def.maxHits(this.state);
  }

  get hitsLeft(): number {
    return this.def.hitsLeft(this.state);
  }

  // ── Per-frame ──────────────────────────────────────────────────

  update(dtMs: number): void {
    const a = this.arena;
    if (!a || !this.body || !this.view) return;
    const arni = this.ctx.arniRect();
    if (!this.started) {
      if (centerX(arni) > (a.leftTx + 1.5) * TILE_SIZE) this.start();
      else return;
    }
    const def = this.def;
    if (def.defeated(this.state)) return;

    // Throne: once every guard in the arena is beaten, the boss joins the fight.
    if (def.waitingForGuards(this.state) && this.enemies.aliveBetween(a.leftTx * TILE_SIZE, (a.rightTx + 1) * TILE_SIZE) === 0) {
      this.state = def.guardsBeaten(this.state);
    }

    const b = this.body;
    const facing = def.facing(this.state);
    const edgeLeft = a.leftTx * TILE_SIZE;
    const edgeRight = (a.rightTx + 1) * TILE_SIZE;
    const atWall = facing < 0 ? b.left <= edgeLeft + 6 || b.blocked.left : b.right >= edgeRight - 6 || b.blocked.right;
    const out = def.step(
      this.state,
      { arniDx: centerX(arni) - b.center.x, arniDy: arni.bottom - b.bottom, wallAhead: atWall, grounded: b.blocked.down },
      dtMs,
    );
    this.state = out.state;
    b.setVelocityX(out.vx);
    if (out.jump) b.setVelocityY(out.jump);
    for (const act of out.actions) {
      if (act.kind === "lob") {
        // Lob from the boss's raised hand toward Arni's middle.
        const hx = b.center.x + def.facing(this.state) * 30;
        const hy = b.top + 20;
        // act.dx is relative to the boss (Arni's position plus a little spread).
        this.enemies.lobPeel(hx, hy, b.center.x + act.dx - hx, arni.top + 20 - hy);
      } else {
        for (let i = 0; i < act.count; i++) {
          const sx = (a.leftTx + 2 + i * (a.rightTx - a.leftTx - 4)) * TILE_SIZE;
          this.enemies.summon(act.enemy, sx, (a.floorTy + 1) * TILE_SIZE - TILE_SIZE * 3, i % 2 === 0 ? 1 : -1);
        }
      }
    }
    this.voice.onEvents(out.events, this.voiceApi);
  }

  syncView(): void {
    if (!this.body || !this.view || this.def.defeated(this.state)) return;
    this.view.setPosition(this.body.center.x, this.body.bottom);
    this.view.setFlipX(this.def.facing(this.state) > 0);
    this.view.setTexture(this.def.texture(this.state));
  }

  private start(): void {
    const a = this.arena!;
    const { host: scene } = this.ctx;
    this.started = true;
    // Raise the gate and make it solid (in the grid too, for senses & standing checks).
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
    scene.cameras.main.shake(300, 0.006);
    sound(scene).play("gateClose");
    sound(scene).playMusic("boss");
    // Lock the camera to the arena.
    const cam = scene.cameras.main;
    cam.setBounds(a.gateTx * TILE_SIZE, 0, (a.rightTx - a.gateTx + 1) * TILE_SIZE, this.ctx.level.height * TILE_SIZE);
    this.onHits?.(this.def.hitsLeft(this.state));
    this.onStart?.(a);
  }

  // ── Contact with Arni ──────────────────────────────────────────

  newSwing(): void {
    this.hitThisSwing = false;
  }

  /** Resolve Arni vs the boss this frame. Stomping it while it's not vulnerable just bounces Arni off — no damage. */
  contact(whip: Rect | null, prevBottom: number): BossContact {
    if (!this.active || !this.body) return "none";
    const foe = this.bossRect();
    const result = resolveEnemyContact({
      arni: this.ctx.arniRect(),
      arniPrevBottom: prevBottom,
      arniVy: this.ctx.arniBody.velocity.y,
      whip: whip && !this.hitThisSwing ? whip : null,
      enemy: foe,
    });
    if (result === "whip") {
      this.hitThisSwing = true;
      this.tryHit();
      return "none";
    }
    if (result === "stomp") {
      const wasOpen = this.def.vulnerable(this.state);
      this.tryHit();
      return wasOpen ? "stomp" : "bounce";
    }
    if (result === "hurt" && !this.def.harmless(this.state)) {
      this.ctx.hurtArni((Math.sign(centerX(foe) - centerX(this.ctx.arniRect())) || 1) as -1 | 1);
    }
    return "none";
  }

  /** Ground-pound shockwave. */
  poundShock(x: number, feetY: number, radius: number): void {
    if (!this.active || !this.body) return;
    if (Math.abs(this.body.center.x - x) <= radius + this.def.width / 2 && Math.abs(this.body.bottom - feetY) <= TILE_SIZE) {
      this.tryHit();
    }
  }

  private fireHit(r: Rect): boolean {
    if (!this.active || !this.body || !overlaps(r, this.bossRect())) return false;
    this.tryHit();
    return true;
  }

  /** A slightly slimmer box than the art, so hits feel fair. */
  private bossRect(): Rect {
    const r = bodyRect(this.body!);
    return { left: r.left + 10, right: r.right - 10, top: r.top + 12, bottom: r.bottom };
  }

  private tryHit(): void {
    const { state, result } = this.def.hit(this.state);
    const { host: scene } = this.ctx;
    const v = this.view!;
    if (result === "immune") {
      this.voice.onImmune(this.def.mode(this.state), this.voiceApi);
      return;
    }
    this.state = state;
    const hitsLeft = this.def.hitsLeft(state);
    this.onHits?.(hitsLeft);
    this.ctx.sparks(this.body!.center.x, this.body!.center.y, 30);
    scene.cameras.main.shake(200, 0.01);
    v.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    scene.time.delayedCall(120, () => v.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    if (result === "hit") {
      sound(scene).play(this.voice.hitSound);
      this.voice.onHit(hitsLeft, this.voiceApi);
      return;
    }
    this.defeat();
  }

  private defeat(): void {
    sound(this.ctx.host).stopMusic();
    sound(this.ctx.host).play(this.voice.defeatSound);
    const { host: scene } = this.ctx;
    const v = this.view!;
    const b = this.body!;
    b.enable = false;
    scene.tweens.killTweensOf(v);
    v.setTexture(this.def.defeatedTexture).setScale(1);
    this.say(this.voice.defeatLine, "#fff6e0", 1600);
    scene.cameras.main.flash(400, 255, 246, 214);
    scene.tweens.add({ targets: v, y: v.y - 40, duration: 300, yoyo: true, ease: "Quad.out" });
    scene.tweens.add({
      targets: v,
      delay: 900,
      y: v.y - 900,
      angle: 720,
      scale: 0.3,
      duration: 1200,
      ease: "Quad.in",
      onComplete: () => this.onDefeated?.(),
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
        this.ctx.dust(b.center.x + this.def.facing(this.state) * forward, b.bottom - up, count);
      },
      wobble: () => {
        scene.tweens.add({ targets: this.view, angle: { from: -8, to: 8 }, duration: 200, yoyo: true, repeat: 5, onComplete: () => this.view?.setAngle(0) });
      },
    };
  }

  private say(text: string, color: string, ms: number): void {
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
  }
}
