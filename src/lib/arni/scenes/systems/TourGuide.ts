import { ASSETS } from "../../assets.js";
import type Phaser from "phaser";
import { TILE_SIZE, VIEW_WIDTH } from "../../constants.js";
import { hubDoors } from "../../hub.js";
import { LOWER_TY, UPPER_TY } from "../../hubFloors.js";
import { spawnPoint } from "../../level/parseLevel.js";
import type { TourStep } from "../../tour.js";
import { NEST_KEEPER_NAME, NEST_KEEPER_SIZE, keeperSpot, tourLine } from "../../nestKeeper.js";
import type { LevelContext } from "../context.js";

const FONT = "system-ui, sans-serif";
/** Down the screen: between the two floors, clear of the doors above and the nest below. */
export const HINT_Y = 300;
/** The hub's "Welcome home" banner has that spot first. */
export const HINT_DELAY_MS = 2600;

/** A big bouncing arrow. It bounces by its origin, so its owner is free to move it. */
export function guideArrow(scene: Phaser.Scene, at: { x: number; y: number }): Phaser.GameObjects.Text {
  const arrow = scene.add
    .text(at.x, at.y, "▼", { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 8 })
    .setOrigin(0.5, 1)
    .setDepth(40);
  scene.tweens.add({ targets: arrow, originY: 1.25, duration: 420, yoyo: true, repeat: -1, ease: "Sine.inOut", onUpdate: () => arrow.updateDisplayOrigin() });
  return arrow;
}

/** A line pinned to the screen, gently swelling. */
export function guideHint(scene: Phaser.Scene, x: number, y: number, text: string, delayMs: number): Phaser.GameObjects.Text {
  const hint = scene.add
    .text(x, y, text, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#271f40", backgroundColor: "#fff6e0", padding: { x: 16, y: 8 }, align: "center", wordWrap: { width: 820 } })
    .setOrigin(0.5, 0)
    .setScrollFactor(0)
    .setDepth(40)
    .setAlpha(0);
  scene.tweens.add({ targets: hint, alpha: 1, delay: delayMs, duration: 250 });
  scene.tweens.add({ targets: hint, scale: { from: 0.9, to: 1 }, duration: 600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
  return hint;
}

/**
 * World Hub's first-visit walkthrough (tour.ts): a bouncing arrow over where
 * to go next (the keeper, then the mushroom up and the World 1 door), and the keeper's one-line
 * bubble pinned between the floors so it's never off camera. `left` is
 * the eggs still waiting to hatch.
 */
export class TourGuide {
  private arrow: Phaser.GameObjects.Text | null = null;
  private door: { x: number; y: number } | null = null;
  private up: { x: number; y: number } | null = null;

  constructor(ctx: LevelContext, step: TourStep, left: number) {
    const scene = ctx.host;
    if (step === "door") {
      this.door = doorTop(ctx);
      this.up = mushroomTop(ctx);
    }
    const target = step === "door" ? (this.up ?? this.door) : keeperTop(ctx);
    if (!target) return;
    this.arrow = guideArrow(scene, target);
    guideHint(scene, VIEW_WIDTH / 2, HINT_Y, `${NEST_KEEPER_NAME}: ${tourLine(step, left)}`, HINT_DELAY_MS);
  }

  /** The door step: over the mushroom while he's downstairs (`feetY`), over the World 1 door once he's up. */
  update(feetY: number): void {
    if (!this.arrow || !this.door || !this.up) return;
    const upstairs = feetY <= (UPPER_TY + 1) * TILE_SIZE + 8;
    const to = upstairs ? this.door : this.up;
    this.arrow.setPosition(to.x, to.y).setText(upstairs ? "◀" : "▼");
  }
}

/** Above the mushroom on the shop's side of home: it comes up nearest the World 1 door. */
function mushroomTop(ctx: LevelContext): { x: number; y: number } | null {
  const tx = ctx.level.tiles[LOWER_TY + 1].indexOf("bounce");
  return tx < 0 ? null : { x: (tx + 0.5) * TILE_SIZE, y: (LOWER_TY + 1) * TILE_SIZE - 24 };
}

/** Above the nest keeper's head and her chat bubble. */
function keeperTop(ctx: LevelContext): { x: number; y: number } | null {
  const spot = ctx.level.spawns.filter((s) => s.kind === "babyNest")[0];
  if (!spot) return null;
  const k = keeperSpot(spawnPoint(spot.tx, spot.ty));
  return { x: k.x, y: k.y - NEST_KEEPER_SIZE.height - 90 };
}

/** Just right of the World 1 door, pointing at it: Arni comes from that side, and there's no room above it. */
function doorTop(ctx: LevelContext): { x: number; y: number } | null {
  const door = hubDoors(ctx.level).filter((d) => d.world === "1")[0];
  if (!door) return null;
  const { x, y } = spawnPoint(door.tx, door.ty);
  return { x: x + ASSETS["hub-door"].width / 2 + 36, y: y - 50 };
}
