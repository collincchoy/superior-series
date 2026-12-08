import { ASSETS } from "../../assets.js";
import { VIEW_WIDTH } from "../../constants.js";
import { hubDoors } from "../../hub.js";
import { spawnPoint } from "../../level/parseLevel.js";
import type { TourStep } from "../../tour.js";
import { NEST_KEEPER_NAME, NEST_KEEPER_SIZE, keeperSpot, tourLine } from "../../nestKeeper.js";
import type { LevelContext } from "../context.js";

const FONT = "system-ui, sans-serif";


/**
 * Nest Valley's first-visit walkthrough (tour.ts): a bouncing arrow over where
 * to go next (the keeper, then the World 1 door), and the keeper's one-line
 * bubble pinned to the top of the screen so it's never off camera. `left` is
 * the eggs still waiting to hatch.
 */
export class TourGuide {
  constructor(ctx: LevelContext, step: TourStep, left: number) {
    const scene = ctx.host;
    const target = step === "door" ? doorTop(ctx) : keeperTop(ctx);
    if (!target) return;
    const arrow = scene.add
      .text(target.x, target.y, "▼", { fontFamily: FONT, fontSize: "56px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 8 })
      .setOrigin(0.5, 1)
      .setDepth(40);
    scene.tweens.add({ targets: arrow, y: target.y - 14, duration: 420, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    const hint = scene.add
      .text(VIEW_WIDTH / 2, 92, `${NEST_KEEPER_NAME}: ${tourLine(step, left)}`, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#271f40", backgroundColor: "#fff6e0", padding: { x: 16, y: 8 }, align: "center", wordWrap: { width: 1000 } })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(40);
    scene.tweens.add({ targets: hint, scale: { from: 0.9, to: 1 }, duration: 600, yoyo: true, repeat: -1, ease: "Sine.inOut" });
  }
}

/** Above the nest keeper's head and her chat bubble. */
function keeperTop(ctx: LevelContext): { x: number; y: number } | null {
  const spot = ctx.level.spawns.filter((s) => s.kind === "babyNest")[0];
  if (!spot) return null;
  const k = keeperSpot(spawnPoint(spot.tx, spot.ty));
  return { x: k.x, y: k.y - NEST_KEEPER_SIZE.height - 90 };
}

/** Above the World 1 door's prompt. */
function doorTop(ctx: LevelContext): { x: number; y: number } | null {
  const door = hubDoors(ctx.level).filter((d) => d.world === "1")[0];
  if (!door) return null;
  const { x, y } = spawnPoint(door.tx, door.ty);
  return { x, y: y - ASSETS["hub-door"].height - 100 };
}
