/**
 * Keys, locked doors, switches and gates (Arni 2, preview-only levels).
 *
 * - A key (q) opens one locked door. Walking into a door with a key opens
 *   the whole door (its stacked L tiles) and uses the key up.
 * - Whipping a switch (S) opens every switch gate (G) in the level, or shuts
 *   them again. A gate never shuts on Arni or a minion: that tile waits until it's clear.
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

/**
 * Which piece of art a locked-door tile wears. A stack of door tiles is drawn as one tall gate:
 * capped at the top, a sill at the bottom, and a single lock plate about halfway down.
 */
export function doorPieceKey(level: Level, tx: number, ty: number): (typeof MECH_ART)[keyof typeof MECH_ART] {
  let top = ty;
  while (isDoor(level, tx, top - 1)) top--;
  let bottom = ty;
  while (isDoor(level, tx, bottom + 1)) bottom++;
  const height = bottom - top + 1;
  if (height === 1) return MECH_ART.lockedDoor;
  const lockAt = top + Math.floor(height / 2);
  if (ty === top) return MECH_ART.lockedDoorTop;
  if (ty === bottom) return ty === lockAt ? MECH_ART.lockedDoorLockBottom : MECH_ART.lockedDoorBottom;
  return ty === lockAt ? MECH_ART.lockedDoorLockMid : MECH_ART.lockedDoorMid;
}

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

/** How close (px) Arni's side must be to a door's side to count as touching it. */
const BUMP_SLOP = 2;

/**
 * Did Arni walk (or jump) into the side of this door tile? Standing on top
 * of it or bonking it from below doesn't count, so a door in a floor or a
 * ceiling never opens under Arni or eats a key by accident.
 */
export function bumpedFromSide(arni: Rect, door: Rect): boolean {
  const beside = Math.abs(arni.right - door.left) <= BUMP_SLOP || Math.abs(arni.left - door.right) <= BUMP_SLOP;
  const level = arni.bottom > door.top + BUMP_SLOP && arni.top < door.bottom - BUMP_SLOP;
  return beside && level;
}

const overlaps = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const cellRect = (tx: number, ty: number): Rect => ({ left: tx * T, right: (tx + 1) * T, top: ty * T, bottom: (ty + 1) * T });

/**
 * Open or shut every switch gate. `changed` lists the tiles that flipped;
 * `waiting` is true when a gate couldn't shut because something (Arni or a
 * minion, in `blockers`) is in it (call again each frame until it's false).
 */
export function applyGates(level: Level, open: boolean, blockers: readonly Rect[]): { level: Level; changed: TilePos[]; waiting: boolean } {
  const from = open ? "switchGate" : "switchGateOpen";
  const to = open ? "switchGateOpen" : "switchGate";
  let out = level;
  const changed: TilePos[] = [];
  let waiting = false;
  level.tiles.forEach((row, ty) =>
    row.forEach((kind, tx) => {
      if (kind !== from) return;
      const cell = cellRect(tx, ty);
      if (!open && blockers.some((b) => overlaps(cell, b))) {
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

/** A pound switch press: opens the gates, once. Pressing again never closes them (the whip switch still toggles). Returns the same object when nothing changes. */
export function latchPoundSwitch(m: Mechanisms): Mechanisms {
  return m.gatesOpen ? m : { ...m, gatesOpen: true };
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
    a(MECH_ART.lockedDoorTop, "locked-door-top"),
    a(MECH_ART.lockedDoorMid, "locked-door-mid"),
    a(MECH_ART.lockedDoorBottom, "locked-door-bottom"),
    a(MECH_ART.lockedDoorLockMid, "locked-door-lock-mid"),
    a(MECH_ART.lockedDoorLockBottom, "locked-door-lock-bottom"),
    a(MECH_ART.switchGate, "gate"),
    a(MECH_ART.switchGateOpen, "gate-open"),
    a(MECH_ART.snow, "snow"),
    a(MECH_ART.sand, "sand"),
  ];
}
