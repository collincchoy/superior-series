import Phaser from "phaser";
import { VIEW_WIDTH } from "../constants.js";
import type { PlayerInput } from "../input.js";
import { heartSlots } from "../health.js";
import { TIMED_POWERS, badgeFraction, type TimedPower } from "../powerups.js";
import { specialFaceWithRocco } from "../roccoBeam.js";
import { isPreview } from "../preview.js";
import { showsRing } from "../powerHud.js";
import { MEGA } from "../tuning.js";
import { touchStyleFrom } from "../touchSettings.js";
import { buttonShownInStyle, PAD, TOUCH_BUTTONS, touchFrame, type PadState, type TouchButton, type TouchStyle } from "../touch.js";

/** Registry keys the level writes and the HUD reads. */
export const HUD_KEYS = {
  hearts: "hearts",
  maxHearts: "maxHearts",
  coins: "coins",
  eggs: "eggs",
  eggsTotal: "eggsTotal",
  /** Object of power-up timers (ms left), mutated in place by the level; read every frame. */
  powers: "powers",
  /** Rex hits left in the boss fight; -1 hides the boss bar. */
  bossHits: "bossHits",
  /** How many hits Rex takes in this level (bar segments). */
  bossMaxHits: "bossMaxHits",
  bossName: "bossName",
  /** Object of the time each power was granted for (ms), read every frame: the ring divides by it. */
  powerGranted: "powerGranted",
  /** Buttons currently pressed on the touch controls (shared object, written by the HUD each frame). */
  touchInput: "touchInput",
  /** Pushing the move pad up swims up now (touch.ts padSwimsUp): the level writes it when it changes. */
  padSwimUp: "padSwimUp",
  /** Keys held (Arni 2 levels with locked doors); -1 hides the counter. */
  keys: "keys",
  /** Rocco's roar beam is charged (Arni 2 preview): SPECIAL shows his icon. */
  roccoReady: "roccoReady",
  /** Rocco is recharging (Arni 2 preview): whole seconds left, 0 when charged. The SPECIAL button shows them. */
  roccoCooldown: "roccoCooldown",
} as const;

/** Game-wide events the HUD emits. */
export const HUD_EVENTS = { pause: "arni:pause" } as const;

/** Registry flag: show on-screen touch controls (touch device, or a touch seen). */
export const TOUCH_MODE_KEY = "touchMode";

export function isTouchMode(registry: Phaser.Data.DataManager): boolean {
  return registry.get(TOUCH_MODE_KEY) === true;
}

/** Registry key: the left thumb's controls, "pad" (preview) or "buttons" (set by bootTouchStyle at boot, switched in the pause menu). */
export const TOUCH_STYLE_KEY = "touchStyle";

export function touchStyle(registry: Phaser.Data.DataManager): TouchStyle {
  return touchStyleFrom(registry.get(TOUCH_STYLE_KEY));
}


/** Rocco's 192 px sprite on the SPECIAL button, about the size of a power-up icon. */
const ROCCO_ICON_SCALE = 0.3;

const TEXT_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: "system-ui, sans-serif",
  fontSize: "30px",
  fontStyle: "bold",
  color: "#ffffff",
  stroke: "#271f40",
  strokeThickness: 6,
};

/** Above this many eggs, show one egg and a count instead of a row of eggs. */
const MAX_EGG_ICONS = 6;

/** Screen-space overlay: hearts, coins, egg slots, and the pause button. */
export class HudScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = [];
  private eggs: Phaser.GameObjects.Image[] = [];
  /** "12 / 30" next to one egg, when there are too many eggs to draw one by one (World Hub). */
  private eggCount: Phaser.GameObjects.Text | null = null;
  private coinText!: Phaser.GameObjects.Text;
  private coinIcon!: Phaser.GameObjects.Image;
  private keyIcon: Phaser.GameObjects.Image | null = null;
  private keyText: Phaser.GameObjects.Text | null = null;

  constructor() {
    super("hud");
  }

  create(): void {
    this.hearts = [];
    this.eggs = [];
    this.eggCount = null;
    // Restart reuses this instance; old game objects are gone.
    this.powerBadges = new Map();
    this.bossBar = null;
    this.bossPips = [];
    this.bossShown = -1;
    this.touchButtons = [];
    this.padState = null;
    this.renderHearts();
    this.createTouchControls();

    this.coinIcon = this.add.image(24, 76, "hud-coin").setOrigin(0);
    this.coinText = this.add.text(64, 74, "× 0", TEXT_STYLE).setOrigin(0);
    this.renderCoins();
    this.renderEggs();
    this.keyIcon = null;
    this.keyText = null;
    this.renderKeys();

    const pause = this.add
      .image(VIEW_WIDTH - 20, 20, "pause-button")
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });
    pause.on("pointerover", () => pause.setScale(1.1));
    pause.on("pointerout", () => pause.setScale(1));
    pause.on("pointerdown", () => this.game.events.emit(HUD_EVENTS.pause));

    const on = (k: string, fn: (parent: unknown, value: number, prev: number) => void) => {
      this.registry.events.on(`changedata-${k}`, fn, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.registry.events.off(`changedata-${k}`, fn, this));
    };
    on(HUD_KEYS.hearts, this.onHearts);
    on(HUD_KEYS.coins, this.onCoins);
    on(HUD_KEYS.eggs, this.onEggs);
    on(HUD_KEYS.keys, this.onKeys);
  }

  /** Arni 2: "🔑 × 1" beside the coins, only in levels with keys. */
  private renderKeys(): void {
    const n = this.get(HUD_KEYS.keys, -1);
    if (n < 0) {
      this.keyIcon?.setVisible(false);
      this.keyText?.setVisible(false);
      return;
    }
    if (!this.keyIcon) this.keyIcon = this.add.image(200, 76, "mech-key").setOrigin(0).setScale(0.8);
    if (!this.keyText) this.keyText = this.add.text(240, 74, "", TEXT_STYLE).setOrigin(0);
    this.keyIcon.setVisible(true);
    this.keyText.setVisible(true).setText(`× ${n}`);
  }

  private onKeys(_p: unknown, value: number, previous: number): void {
    this.renderKeys();
    if (this.keyIcon && value > previous) this.tweens.add({ targets: this.keyIcon, scale: { from: 1.4, to: 0.8 }, duration: 300, ease: "Back.out" });
  }

  private get(k: string, fallback: number): number {
    return (this.registry.get(k) as number | undefined) ?? fallback;
  }

  private renderHearts(): void {
    const max = this.get(HUD_KEYS.maxHearts, 3);
    const cur = this.get(HUD_KEYS.hearts, max);
    heartSlots(max, cur).forEach((slot, i) => {
      const img = this.hearts[i] ?? this.add.image(24 + i * 52, 22, "heart-full").setOrigin(0);
      this.hearts[i] = img;
      img.setTexture(slot.texture).setVisible(slot.visible);
    });
  }

  // ── Power-up timers ───────────────────────────────────────────

  private powerBadges = new Map<TimedPower, { icon: Phaser.GameObjects.Image; ring: Phaser.GameObjects.Graphics }>();

  // ── Touch controls ────────────────────────────────────────────

  private pad: { container: Phaser.GameObjects.Container; base: Phaser.GameObjects.Arc; knob: Phaser.GameObjects.Arc; upMark: Phaser.GameObjects.Text } | null = null;
  /** The move pad's thumb, carried frame to frame (touch.ts stepPad). */
  private padState: PadState | null = null;

  private touchButtons: { def: TouchButton; ring: Phaser.GameObjects.Arc; label: Phaser.GameObjects.Text; icon: Phaser.GameObjects.Image | null }[] = [];

  private createTouchControls(): void {
    // Up to 4 fingers at once (e.g. run + jump + whip).
    if (this.input.manager.pointersTotal < 5) this.input.addPointer(5 - this.input.manager.pointersTotal);
    for (const def of TOUCH_BUTTONS) {
      const ring = this.add.circle(def.x, def.y, def.r, 0xffffff, 0.18).setStrokeStyle(5, 0xffffff, 0.55).setDepth(50);
      const label = this.add
        .text(def.x, def.y, def.label, {
          fontFamily: "system-ui, sans-serif",
          fontSize: def.label.length > 1 ? "24px" : "44px",
          fontStyle: "bold",
          color: "#ffffff",
          stroke: "#271f40",
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(51);
      // Arni 2 preview: SPECIAL shows the power's icon, with its short name underneath.
      let icon: Phaser.GameObjects.Image | null = null;
      if (def.id === "special" && isPreview()) {
        icon = this.add.image(def.x, def.y - 10, "powerup-fire").setDepth(51);
        label.setFontSize(18).setY(def.y + 33);
      }
      this.touchButtons.push({ def, ring, label, icon });
    }
    this.createPad();
    this.setTouchVisible(isTouchMode(this.registry));
    // A real touch anywhere switches the controls on (e.g. a laptop with a touchscreen).
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (p.wasTouch && !isTouchMode(this.registry)) {
        this.registry.set(TOUCH_MODE_KEY, true);
        this.setTouchVisible(true);
      }
    });
  }

  /** The move pad: a base with ◀ ▶ ▼ marks (and ▲ in the water), and a knob that follows the thumb. */
  private createPad(): void {
    const base = this.add.circle(0, 0, PAD.r, 0xffffff, 0.12).setStrokeStyle(5, 0xffffff, 0.5);
    const mark = (text: string, x: number, y: number) =>
      this.add
        .text(x, y, text, { fontFamily: "system-ui, sans-serif", fontSize: "30px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 4 })
        .setOrigin(0.5)
        .setAlpha(0.8);
    const edge = PAD.r - 26;
    const marks = [mark("◀", -edge, 0), mark("▶", edge, 0), mark("▼", 0, edge)];
    const upMark = mark("▲", 0, -edge).setVisible(false);
    const container = this.add.container(PAD.restX, PAD.restY, [base, ...marks, upMark]).setDepth(50);
    const knob = this.add.circle(PAD.restX, PAD.restY, PAD.knobR, 0xffffff, 0.35).setStrokeStyle(4, 0xffffff, 0.7).setDepth(51);
    this.pad = { container, base, knob, upMark };
  }

  private setTouchVisible(on: boolean): void {
    const pad = touchStyle(this.registry) === "pad";
    for (const b of this.touchButtons) {
      const show = on && buttonShownInStyle(b.def.id, pad ? "pad" : "buttons");
      b.ring.setVisible(show);
      b.label.setVisible(show);
      b.icon?.setVisible(show);
    }
    this.pad?.container.setVisible(on && pad);
    this.pad?.knob.setVisible(on && pad);
  }

  /** Read every finger on the screen and publish the pressed buttons for the level. */
  private updateTouch(): void {
    const shared = this.registry.get(HUD_KEYS.touchInput) as PlayerInput | undefined;
    if (!shared || !isTouchMode(this.registry)) return;
    const style = touchStyle(this.registry);
    const timers = this.registry.get(HUD_KEYS.powers) as Record<TimedPower, number> | undefined;
    const cooldown = ((this.registry.get(HUD_KEYS.roccoCooldown) as number | undefined) ?? 0) * 1000;
    const face = specialFaceWithRocco(timers, this.registry.get(HUD_KEYS.roccoReady) === true, cooldown);
    const points = this.input.manager.pointers
      .filter((p) => p.isDown && p.wasTouch)
      .map((p) => ({ id: p.id, x: p.x, y: p.y, downX: p.downX, downY: p.downY }));
    const swimUp = this.registry.get(HUD_KEYS.padSwimUp) === true;
    this.pad?.upMark.setVisible(swimUp);
    const frame = touchFrame(style, points, this.padState, { specialEnabled: !!face, swimUp });
    this.padState = frame.pad;
    Object.assign(shared, frame.input);
    for (const b of this.touchButtons) {
      const isSpecial = b.def.id === "special";
      const shown = (!isSpecial || !!face) && buttonShownInStyle(b.def.id, style);
      b.ring.setVisible(shown);
      b.label.setVisible(shown);
      b.icon?.setVisible(shown && !!face);
      if (isSpecial && face) {
        if (b.label.text !== face.label) b.label.setText(face.label);
        if (b.icon && b.icon.texture.key !== face.icon) b.icon.setTexture(face.icon);
      }
      // Rocco's picture is a 192 px baby sprite, much bigger than a power-up icon.
      const base = b.icon && b.icon.texture.key === "baby-rocco" ? ROCCO_ICON_SCALE : 1;
      const pressed = shared[b.def.id];
      b.ring.setFillStyle(isSpecial ? (face?.color ?? 0xffffff) : 0xffffff, pressed ? 0.5 : 0.18);
      b.ring.setScale(pressed ? 0.92 : 1);
      b.icon?.setScale(pressed ? 0.92 * base : base);
    }
    this.renderPad(style === "pad", points);
  }

  /** Base where the thumb landed (or at rest), knob under the thumb, kept inside the base. */
  private renderPad(on: boolean, points: readonly { id: number; x: number; y: number }[]): void {
    const pad = this.pad;
    if (!pad) return;
    pad.container.setVisible(on);
    pad.knob.setVisible(on);
    if (!on) return;
    const s = this.padState;
    const f = s && points.find((p) => p.id === s.pointerId);
    if (!s || !f) {
      pad.container.setPosition(PAD.restX, PAD.restY);
      pad.knob.setPosition(PAD.restX, PAD.restY);
      pad.base.setFillStyle(0xffffff, 0.12);
      return;
    }
    pad.container.setPosition(s.ax, s.ay);
    const dx = f.x - s.ax;
    const dy = f.y - s.ay;
    const d = Math.hypot(dx, dy);
    const k = d > PAD.r - PAD.knobR / 2 ? (PAD.r - PAD.knobR / 2) / d : 1;
    pad.knob.setPosition(s.ax + dx * k, s.ay + dy * k);
    pad.base.setFillStyle(0xffffff, s.dir === "none" ? 0.18 : 0.26);
  }

  // ── Rex's health bar ──────────────────────────────────────────

  private bossBar: Phaser.GameObjects.Container | null = null;
  private bossPips: Phaser.GameObjects.Rectangle[] = [];
  private bossShown = -1;

  private updateBossBar(): void {
    const hits = (this.registry.get(HUD_KEYS.bossHits) as number | undefined) ?? -1;
    if (hits === this.bossShown) return;
    const prev = this.bossShown;
    this.bossShown = hits;
    if (hits < 0) {
      this.bossBar?.setVisible(false);
      return;
    }
    if (!this.bossBar) {
      const cx = VIEW_WIDTH / 2;
      const label = this.add.text(0, 0, (this.registry.get(HUD_KEYS.bossName) as string | undefined) ?? "REX", { ...TEXT_STYLE, fontSize: "28px", color: "#ffd36a" }).setOrigin(1, 0.5);
      const max = (this.registry.get(HUD_KEYS.bossMaxHits) as number | undefined) ?? 3;
      this.bossPips = Array.from({ length: max }, (_, i) => i).map((i) =>
        this.add.rectangle(16 + i * 62, 0, 56, 22, 0xffe14d).setOrigin(0, 0.5).setStrokeStyle(4, 0x271f40),
      );
      this.bossBar = this.add.container(cx - 90, 34, [label, ...this.bossPips]);
      this.bossBar.setAlpha(0);
      this.tweens.add({ targets: this.bossBar, alpha: 1, y: { from: 0, to: 34 }, duration: 400, ease: "Back.out" });
    }
    this.bossBar.setVisible(true);
    this.bossPips.forEach((p, i) => p.setFillStyle(i < hits ? 0xffe14d : 0x3a2f66, i < hits ? 1 : 0.6));
    if (prev > hits && prev >= 0) {
      this.tweens.add({ targets: this.bossBar, scale: { from: 1.25, to: 1 }, duration: 300, ease: "Back.out" });
    }
  }

  update(): void {
    this.updateBossBar();
    this.updateTouch();
    const timers = this.registry.get(HUD_KEYS.powers) as Record<TimedPower, number> | undefined;
    if (!timers) return;
    const granted = this.registry.get(HUD_KEYS.powerGranted) as Record<TimedPower, number> | undefined;
    const fixed = isPreview();
    let slot = 0;
    for (const kind of TIMED_POWERS) {
      const left = timers[kind] ?? 0;
      let badge = this.powerBadges.get(kind);
      if (left <= 0) {
        badge?.icon.setVisible(false);
        badge?.ring.setVisible(false);
        continue;
      }
      if (!badge) {
        badge = { icon: this.add.image(0, 0, `powerup-${kind}`), ring: this.add.graphics() };
        this.powerBadges.set(kind, badge);
      }
      const x = 48 + slot * 60;
      const y = 196;
      slot++;
      // Blink during the last 3 seconds so kids notice it's running out.
      const blink = left < 3000 && Math.floor(left / 150) % 2 === 0;
      badge.icon.setVisible(true).setPosition(x, y).setAlpha(blink ? 0.35 : 1);
      badge.ring.setVisible(true).clear();
      if (fixed && !showsRing(kind, left)) {
        badge.ring.setVisible(false);
        continue;
      }
      badge.ring.lineStyle(5, 0x271f40, 0.6).strokeCircle(x, y, 27);
      badge.ring
        .lineStyle(5, 0xffd36a, 1)
        .beginPath()
        .arc(x, y, 27, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * badgeFraction(left, fixed ? granted?.[kind] : kind === "mega" ? MEGA.durationMs : undefined))
        .strokePath();
    }
  }

  private renderCoins(): void {
    this.coinText.setText(`× ${this.get(HUD_KEYS.coins, 0)}`);
  }

  private renderEggs(): void {
    const total = this.get(HUD_KEYS.eggsTotal, 0);
    const found = this.get(HUD_KEYS.eggs, 0);
    if (total > MAX_EGG_ICONS) {
      if (!this.eggs[0]) this.eggs[0] = this.add.image(24, 122, "hud-egg").setOrigin(0);
      this.eggs[0].setTexture(found > 0 ? "hud-egg" : "hud-egg-empty");
      if (!this.eggCount) this.eggCount = this.add.text(64, 122, "", TEXT_STYLE).setOrigin(0);
      this.eggCount.setText(`${found} / ${total}`);
      return;
    }
    for (let i = 0; i < total; i++) {
      const img = this.eggs[i] ?? this.add.image(24 + i * 38, 122, "hud-egg").setOrigin(0);
      this.eggs[i] = img;
      img.setTexture(i < found ? "hud-egg" : "hud-egg-empty");
    }
  }

  private onHearts(_p: unknown, value: number, previous: number): void {
    this.renderHearts();
    if (value < previous) {
      const lost = this.hearts[value];
      if (lost) this.tweens.add({ targets: lost, scale: { from: 1.5, to: 1 }, duration: 300, ease: "Back.out" });
    } else if (value > previous) {
      this.hearts.slice(0, value).forEach((h, i) =>
        this.tweens.add({ targets: h, scale: { from: 0.4, to: 1 }, delay: i * 80, duration: 260, ease: "Back.out" }),
      );
    }
  }

  private onCoins(): void {
    this.renderCoins();
    this.tweens.killTweensOf(this.coinIcon);
    this.tweens.add({ targets: this.coinIcon, scale: { from: 1.35, to: 1 }, duration: 220, ease: "Back.out" });
  }

  private onEggs(_p: unknown, value: number): void {
    this.renderEggs();
    const egg = this.eggs[value - 1];
    if (egg) this.tweens.add({ targets: egg, scale: { from: 2, to: 1 }, angle: { from: -20, to: 0 }, duration: 500, ease: "Back.out" });
  }
}
