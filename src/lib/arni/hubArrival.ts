/**
 * Which tile Arni stands on when the World Hub opens (Arni 2, preview only).
 * Every way into the hub says where it wants him with a HubArrival (hub.ts).
 */
import { brentHubSpot } from "./brent.js";
import { TILE_SIZE } from "./constants.js";
import { PHOTO_BESIDE_SPOT, PHOTO_SPOT } from "./familyPhoto.js";
import { goatStatueSpot } from "./goatStatue.js";
import { hubDoors, type HubArrival } from "./hub.js";
import { boardSpot, timeBoardSpot } from "./hubLayout.js";
import type { WorldId } from "./level/levels/index.js";
import type { Level } from "./level/parseLevel.js";

export interface Tile {
  tx: number;
  ty: number;
}

/** A branch's top is 2 px down its tile, so his feet dip into it: allow a bit more than that. */
const BRANCH_DIP = 8;

/** The tile a body stands in: his middle, and the row his feet are in. */
export function standingTile(body: { x: number; bottom: number }): Tile {
  return { tx: Math.floor(body.x / TILE_SIZE), ty: Math.floor((body.bottom - BRANCH_DIP) / TILE_SIZE) };
}

/** `brent`: he is in the hub. `door`: hubStartDoor's answer. Null: the hub's usual start. */
export function arrivalTile(h: HubArrival, level: Level, o: { brent: boolean; door: WorldId | undefined }): Tile | null {
  const spawn = (kind: "babyNest" | "shop"): Tile | null => level.spawns.filter((s) => s.kind === kind)[0] ?? null;
  if (h.at) return h.at;
  if (h.atGoatStatue) return goatStatueSpot();
  if (h.atBrent && o.brent) return brentHubSpot();
  if (h.atNest) return spawn("babyNest");
  if (h.atShop) return spawn("shop");
  if (h.atBoard) return boardSpot();
  if (h.atTimes) return timeBoardSpot();
  if (h.atPhoto) return h.party ? PHOTO_BESIDE_SPOT : PHOTO_SPOT;
  return hubDoors(level).filter((d) => d.world === o.door)[0] ?? null;
}
