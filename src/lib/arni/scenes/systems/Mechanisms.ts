import Phaser from "phaser";
import { TILE_SIZE } from "../../constants.js";
import type { Rect } from "../../combat.js";
import { MECH_ART } from "../../mechanismArt.js";
import { applyGates, collectKey, flipSwitch, latchPoundSwitch, initialMechanisms, switchesHit, unlockDoor, type Mechanisms as MechState } from "../../mechanisms.js";
import { tileCenter, spawnPoint, type TilePos } from "../../level/parseLevel.js";
import { HUD_KEYS } from "../HudScene.js";
import { sound } from "../sound.js";
import type { LevelContext } from "../context.js";
import type { Blocks } from "./Blocks.js";
import { PoundHint } from "./PoundHint.js";

interface KeyPickup {
  tx: number;
  ty: number;
  img: Phaser.GameObjects.Image;
  rect: Rect;
  taken: boolean;
}

/**
 * Keys, locked doors, switches and gates (Arni 2, preview-only levels).
 * Rules live in mechanisms.ts; door and gate tiles belong to Blocks.
 * A level without any of them gets an idle system (and no key counter).
 */
export class Mechanisms {
  private state: MechState = initialMechanisms();
  private keys: KeyPickup[] = [];
  private switches = new Map<string, Phaser.GameObjects.Image>();
  private gatesWaiting = false;
  private readonly gateBlockers: Rect[] = [];
  private hintAt = -Infinity;
  private readonly poundHint: PoundHint;
  /** Other things a shutting gate must wait for (the walking minions). */
  blockers: () => Rect[] = () => [];
  /** Shows "Find a key!" when Arni bumps a door without one. */
  onNeedKey: ((at: { x: number; y: number }) => void) | null = null;

  constructor(
    private ctx: LevelContext,
    private blocks: Blocks,
  ) {
    const { host: scene } = ctx;
    this.poundHint = new PoundHint(ctx);
    let hasKeys = false;
    for (const s of ctx.level.spawns) {
      if (s.kind === "key") {
        hasKeys = true;
        const { x, y } = tileCenter(s.tx, s.ty);
        const img = scene.add.image(x, y, MECH_ART.key).setDepth(6);
        scene.tweens.add({ targets: img, y: y - 8, angle: 8, duration: 700, yoyo: true, repeat: -1, ease: "Sine.inOut" });
        this.keys.push({ tx: s.tx, ty: s.ty, img, rect: { left: x - 22, right: x + 22, top: y - 22, bottom: y + 22 }, taken: false });
      } else if (s.kind === "switch") {
        const { x, y } = spawnPoint(s.tx, s.ty);
        this.switches.set(`${s.tx},${s.ty}`, scene.add.image(x, y, MECH_ART.switchOff).setOrigin(0.5, 1).setDepth(6));
      }
    }
    scene.registry.set(HUD_KEYS.keys, hasKeys ? 0 : -1);
    blocks.onDoorBump = (tx, ty) => this.bumpDoor(tx, ty);
    blocks.onPoundSwitch = (tx, ty) => this.pressPoundSwitch(tx, ty);
  }

  /** The key that started at (tx, ty) has been picked up (true if there's no key there). */
  keyTaken(tx: number, ty: number): boolean {
    const k = this.keys.filter((k) => k.tx === tx && k.ty === ty)[0];
    return !k || k.taken;
  }

  update(whip: Rect | null): void {
    const arni = this.ctx.arniRect();
    for (const k of this.keys) {
      if (k.taken || !overlap(k.rect, arni)) continue;
      k.taken = true;
      this.state = collectKey(this.state);
      this.ctx.host.registry.set(HUD_KEYS.keys, this.state.keys);
      sound(this.ctx.host).play("key");
      this.ctx.sparks(k.img.x, k.img.y, 12);
      this.ctx.host.tweens.killTweensOf(k.img);
      this.ctx.host.tweens.add({ targets: k.img, y: k.img.y - 60, alpha: 0, scale: 1.5, duration: 400, onComplete: () => k.img.destroy() });
    }
    if (whip) {
      for (const s of switchesHit(this.ctx.level, whip)) this.flip(s);
    }
    if (this.gatesWaiting) this.setGates();
    this.poundHint.update(this.state.gatesOpen);
  }

  /** Each swing flips a switch once (the whip hitbox lasts several frames). */
  private flippedThisSwing = false;
  newSwing(): void {
    this.flippedThisSwing = false;
  }

  /** A ground-pound slam landed on a pound switch: it opens the same gates as a whipped switch, once (it never shuts them). */
  private pressPoundSwitch(tx: number, ty: number): void {
    const next = latchPoundSwitch(this.state);
    if (next === this.state) return; // already open: one-shot, a slam never shuts the gates
    this.state = next;
    sound(this.ctx.host).play("switchFlip");
    this.showSwitches();
    this.blocks.pressFx(tx, ty);
    this.setGates();
  }

  private showSwitches(): void {
    const on = this.state.gatesOpen;
    for (const img of this.switches.values()) img.setTexture(on ? MECH_ART.switchOn : MECH_ART.switchOff);
    this.blocks.showPoundSwitches(on);
  }

  private flip(at: TilePos): void {
    if (this.flippedThisSwing) return;
    this.flippedThisSwing = true;
    this.state = flipSwitch(this.state);
    sound(this.ctx.host).play("switchFlip");
    this.showSwitches();
    const img = this.switches.get(`${at.tx},${at.ty}`);
    if (img) this.ctx.host.tweens.add({ targets: img, scaleX: 1.2, scaleY: 0.85, duration: 80, yoyo: true });
    this.setGates();
  }

  private setGates(): void {
    // Arni first, then the walkers: one array refilled each call (a waiting gate asks every frame).
    const all = this.gateBlockers;
    all.length = 0;
    all.push(this.ctx.arniRect());
    const others = this.blockers();
    for (let i = 0; i < others.length; i++) all.push(others[i]);
    const r = applyGates(this.ctx.level, this.state.gatesOpen, all);
    this.ctx.level = r.level;
    this.gatesWaiting = r.waiting;
    for (const p of r.changed) this.blocks.retile(p.tx, p.ty);
  }

  private bumpDoor(tx: number, ty: number): void {
    const r = unlockDoor(this.ctx.level, this.state, tx, ty);
    if (r.opened.length === 0) {
      const now = this.ctx.host.time.now;
      if (now - this.hintAt > 2500) {
        this.hintAt = now;
        sound(this.ctx.host).play("locked");
        const { x, y } = tileCenter(tx, ty);
        this.onNeedKey?.({ x, y: y - TILE_SIZE / 2 });
      }
      return;
    }
    this.ctx.level = r.level;
    this.state = r.mech;
    this.ctx.host.registry.set(HUD_KEYS.keys, this.state.keys);
    sound(this.ctx.host).play("unlock");
    this.ctx.host.cameras.main.shake(120, 0.004);
    for (const p of r.opened) this.blocks.retile(p.tx, p.ty);
  }
}

const overlap = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
