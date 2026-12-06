/**
 * Keys, locked doors, switches and gates (Arni 2, preview-only levels).
 *
 * - A key (q) opens one locked door. Walking into a door with a key opens
 *   the whole door (its stacked L tiles) and uses the key up.
 * - Whipping a switch (S) opens every switch gate (G) in the level, or shuts
 *   them again. A gate never shuts on Arni: that tile waits until he's clear.
 *
 * Pure: returns new Levels and state, never mutates.
 */
import { withTile } from "./blocks.js";
import type { Rect } from "./combat.js";
import { TILE_SIZE as T } from "./constants.js";
import type { Level, TilePos } from "./level/parseLevel.js";
import { MECH_ART } from "./mechanismArt.js";

export interface Mechanisms {
  keys: number;
  gatesOpen: boolean;
}

export function initialMechanisms(): Mechanisms {
  return { keys: 0, gatesOpen: false };
}

export function collectKey(m: Mechanisms): Mechanisms {
  return { ...m, keys: m.keys + 1 };
}

export function flipSwitch(m: Mechanisms): Mechanisms {
  return { ...m, gatesOpen: !m.gatesOpen };
}

const isDoor = (level: Level, tx: number, ty: number) => level.tiles[ty]?.[tx] === "lockedDoor";

/** Every locked-door tile joined to this one (side by side or stacked); empty if it isn't a door. */
export function doorGroup(level: Level, tx: number, ty: number): TilePos[] {
  if (!isDoor(level, tx, ty)) return [];
  const seen = new Set([`${tx},${ty}`]);
  const out: TilePos[] = [];
  const queue: TilePos[] = [{ tx, ty }];
  while (queue.length) {
    const p = queue.shift()!;
    out.push(p);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { tx: p.tx + dx, ty: p.ty + dy };
      const k = `${n.tx},${n.ty}`;
      if (!seen.has(k) && isDoor(level, n.tx, n.ty)) {
        seen.add(k);
        queue.push(n);
      }
    }
  }
  return out;
}

/** The level's locked doors, each as its tiles. */
export function doorGroups(level: Level): TilePos[][] {
  const seen = new Set<string>();
  const out: TilePos[][] = [];
  level.tiles.forEach((row, ty) =>
    row.forEach((_, tx) => {
      if (seen.has(`${tx},${ty}`) || !isDoor(level, tx, ty)) return;
      const g = doorGroup(level, tx, ty);
      for (const p of g) seen.add(`${p.tx},${p.ty}`);
      out.push(g);
    }),
  );
  return out;
}

/** Level lint: at least as many keys as locked doors. */
export function enoughKeys(level: Level): boolean {
  return level.spawns.filter((s) => s.kind === "key").length >= doorGroups(level).length;
}

/** Arni walked into the door tile at (tx, ty): with a key, the whole door opens. */
export function unlockDoor(level: Level, m: Mechanisms, tx: number, ty: number): { level: Level; mech: Mechanisms; opened: TilePos[] } {
  const group = doorGroup(level, tx, ty);
  if (group.length === 0 || m.keys <= 0) return { level, mech: m, opened: [] };
  let out = level;
  for (const p of group) out = withTile(out, p.tx, p.ty, null);
  return { level: out, mech: { ...m, keys: m.keys - 1 }, opened: group };
}

const overlaps = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const cellRect = (tx: number, ty: number): Rect => ({ left: tx * T, right: (tx + 1) * T, top: ty * T, bottom: (ty + 1) * T });

/**
 * Open or shut every switch gate. `changed` lists the tiles that flipped;
 * `waiting` is true when a gate couldn't shut because Arni is in it (call
 * again each frame until it's false).
 */
export function applyGates(level: Level, open: boolean, arni: Rect): { level: Level; changed: TilePos[]; waiting: boolean } {
  const from = open ? "switchGate" : "switchGateOpen";
  const to = open ? "switchGateOpen" : "switchGate";
  let out = level;
  const changed: TilePos[] = [];
  let waiting = false;
  level.tiles.forEach((row, ty) =>
    row.forEach((kind, tx) => {
      if (kind !== from) return;
      if (!open && overlaps(cellRect(tx, ty), arni)) {
        waiting = true;
        return;
      }
      out = withTile(out, tx, ty, to);
      changed.push({ tx, ty });
    }),
  );
  return { level: out, changed, waiting };
}

/** Switches the tail whip touches. */
export function switchesHit(level: Level, whip: Rect): TilePos[] {
  return level.spawns.filter((s) => s.kind === "switch" && overlaps(cellRect(s.tx, s.ty), whip)).map((s) => ({ tx: s.tx, ty: s.ty }));
}

export interface MechanismAsset {
  key: string;
  file: string;
  width: number;
  height: number;
}

/** Art for keys, doors, switches and gates (preview only). */
export function mechanismAssetList(): MechanismAsset[] {
  const a = (key: string, file: string, width = 64, height = 64) => ({ key, file: `mech/${file}.svg`, width, height });
  return [
    a(MECH_ART.key, "key", 48, 48),
    a(MECH_ART.switchOff, "switch-off"),
    a(MECH_ART.switchOn, "switch-on"),
    a(MECH_ART.lockedDoor, "locked-door"),
    a(MECH_ART.switchGate, "gate"),
    a(MECH_ART.switchGateOpen, "gate-open"),
  ];
}
