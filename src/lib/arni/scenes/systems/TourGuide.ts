import { ASSETS } from "../../assets.js";
import { VIEW_WIDTH } from "../../constants.js";
import { hubDoors } from "../../hub.js";
import { spawnPoint } from "../../level/parseLevel.js";
import type { TourStep } from "../../tour.js";
import type { LevelContext } from "../context.js";

const FONT = "system-ui, sans-serif";

const HINT: Record<TourStep, string> = {
  nest: "Take your eggs to the nest and hatch them!",
  door: "Off to World 1 to rescue more eggs!",
};

/**
 * Nest Valley's first-visit tour (tour.ts): a bouncing arrow over where to go
 * next, and a hint pinned to the top of the screen so it's never off camera.
 */
export class TourGuide {
  constructor(ctx: LevelContext, step: TourStep) {
    const scene = ctx.host;
    const target = step === "nest" ? nestTop(ctx) : doorTop(ctx);
    if (!target) return;
    const arrow = scene.add
      .text(target.x, target.y, "▼", { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 8 })
      .setOrigin(0.5, 1)
      .setDepth(40);
    scene.tweens.add({ targets: arrow, y: target.y - 14, duration: 420, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    const hint = scene.add
      .text(VIEW_WIDTH / 2, 92, HINT[step], { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 7, align: "center" })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(40);
    scene.tweens.add({ targets: hint, scale: { from: 0.9, to: 1 }, duration: 600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
  }
}

/** Above the nest's "3 eggs!" bubble and its prompt. */
function nestTop(ctx: LevelContext): { x: number; y: number } | null {
  const spot = ctx.level.spawns.filter((s) => s.kind === "babyNest")[0];
  if (!spot) return null;
  const { x, y } = spawnPoint(spot.tx, spot.ty);
  return { x, y: y - ASSETS["hub-nest"].height - 105 };
}

/** Above the World 1 door's prompt. */
function doorTop(ctx: LevelContext): { x: number; y: number } | null {
  const door = hubDoors(ctx.level).filter((d) => d.world === "1")[0];
  if (!door) return null;
  const { x, y } = spawnPoint(door.tx, door.ty);
  return { x, y: y - ASSETS["hub-door"].height - 100 };
}
