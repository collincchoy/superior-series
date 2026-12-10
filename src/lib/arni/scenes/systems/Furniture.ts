import { TILE_SIZE } from "../../constants.js";
import { ownedFurniture } from "../../hubFurniture.js";
import { FURNITURE_SPOTS } from "../../hubLayout.js";
import type { SaveData } from "../../save.js";
import type { LevelContext } from "../context.js";

/**
 * The hub furniture Arni bought at Barnaby's (Arni 2 Milestone 7.6, preview
 * only): each piece stands on its own reserved spot (hubLayout.ts
 * FURNITURE_SPOTS), feet on the ground. Nothing is interactive.
 */
export class Furniture {
  constructor(ctx: LevelContext, save: SaveData) {
    const scene = ctx.host;
    for (const f of ownedFurniture(save)) {
      const spot = FURNITURE_SPOTS.filter((s) => s.id === f.spot)[0];
      if (!spot || !scene.textures.exists(f.asset)) continue;
      scene.add.image(spot.x, (spot.groundTy + 1) * TILE_SIZE, f.asset).setOrigin(0.5, 1).setDepth(3);
    }
  }
}
