/**
 * A level as a small SVG map, for design review (scripts/arni-minimaps.ts
 * writes one per level): solid ground, one-way platforms, hazards, water,
 * wind and currents, amber, doors, minions, eggs, the nest, the boss, the
 * start and the checkpoints, each in its own colour, with a legend. Pure: no
 * file or Phaser access.
 */
import { isEnemyKind } from "../combat.js";
import { placedMinions } from "../accolades.js";
import { waterSurfaceRows } from "../water.js";
import { TILE_PROPS, type TileKind } from "./legend.js";
import { parseLevel } from "./parseLevel.js";
import type { LevelDef } from "./levels/index.js";

/** Pixels per tile on the map. */
const S = 5;

export const MINIMAP_COLORS = {
  background: "#1d2235",
  solid: "#8a7358",
  breakable: "#c9a26a",
  oneWay: "#f2e9b8",
  hazard: "#ff3b30",
  water: "#2f80ff",
  wind: "#8ff0ff",
  current: "#3fd0c0",
  amber: "#ffb020",
  door: "#ffe14a",
  mechanism: "#ff9bd2",
  enemy: "#ff2d95",
  egg: "#ffffff",
  nest: "#3ddc6a",
  boss: "#b45cff",
  start: "#1fff5a",
  checkpoint: "#4de1ff",
} as const;

const DOOR_TILES: readonly TileKind[] = ["lockedDoor", "switchGate", "switchGateOpen", "mouseHole"];
const BREAKABLE_TILES: readonly TileKind[] = ["crate", "boulder", "crumble", "snow", "sand", "thinIce"];

function tileColor(kind: TileKind): string {
  const p = TILE_PROPS[kind];
  if (p.hazard) return MINIMAP_COLORS.hazard;
  if (kind === "amber") return MINIMAP_COLORS.amber;
  if (DOOR_TILES.indexOf(kind) >= 0) return MINIMAP_COLORS.door;
  if (p.wind) return MINIMAP_COLORS.wind;
  if (p.current) return MINIMAP_COLORS.current;
  if (p.oneWay) return MINIMAP_COLORS.oneWay;
  if (BREAKABLE_TILES.indexOf(kind) >= 0) return MINIMAP_COLORS.breakable;
  return MINIMAP_COLORS.solid;
}

const esc = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Spawns drawn as a small mark rather than a minion: what they are, and the colour. */
const MECHANISMS = ["key", "switch", "platformH", "platformV", "icicle", "island", "sunflower", "door", "mainDoor", "secretExit", "gate"];

const LEGEND: readonly (readonly [keyof typeof MINIMAP_COLORS, string])[] = [
  ["solid", "ground"],
  ["breakable", "breakable"],
  ["oneWay", "one-way"],
  ["hazard", "hazard"],
  ["water", "water"],
  ["wind", "wind"],
  ["current", "current"],
  ["amber", "amber"],
  ["door", "door"],
  ["enemy", "minion"],
  ["egg", "egg"],
  ["nest", "nest"],
  ["boss", "boss"],
  ["start", "start"],
  ["checkpoint", "checkpoint"],
];

/** The map of a level drawn from the given rows (`levelRows(def, true)` for the preview map). */
export function levelMinimapSvg(def: LevelDef, rows: readonly string[]): string {
  const level = parseLevel(rows);
  const W = level.width * S;
  const H = level.height * S;
  const legendH = 22;
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" data-level="${esc(def.id)}" width="${Math.max(W, 460)}" height="${H + legendH + 18}" viewBox="0 0 ${Math.max(W, 460)} ${H + legendH + 18}" font-family="sans-serif">`);
  out.push(`<rect width="100%" height="100%" fill="${MINIMAP_COLORS.background}"/>`);
  out.push(`<text x="4" y="12" font-size="11" fill="#fff">${esc(`${def.id} ${def.name}: ${level.width}x${level.height}, ${placedMinions(level)} minions`)}</text>`);
  out.push(`<g transform="translate(0 18)">`);
  if (def.water) {
    // Each surface row floods everything below it: where the tide or flood reaches shows as a deeper blue.
    for (const row of waterSurfaceRows(def.water)) out.push(`<rect x="0" y="${row * S}" width="${W}" height="${(level.height - row) * S}" fill="${MINIMAP_COLORS.water}" opacity="0.3"/>`);
  }
  for (let ty = 0; ty < level.height; ty++) {
    for (let tx = 0; tx < level.width; tx++) {
      const kind = level.tiles[ty][tx];
      if (kind === null) continue;
      const thin = TILE_PROPS[kind].oneWay || TILE_PROPS[kind].wind !== null || TILE_PROPS[kind].current !== null;
      out.push(`<rect x="${tx * S}" y="${ty * S}" width="${S}" height="${thin && TILE_PROPS[kind].oneWay ? 2 : S}" fill="${tileColor(kind)}"${thin && !TILE_PROPS[kind].oneWay ? ` opacity="0.6"` : ""}/>`);
    }
  }
  for (const s of level.spawns) {
    const cx = s.tx * S + S / 2;
    const cy = s.ty * S + S / 2;
    if (isEnemyKind(s.kind)) out.push(`<circle cx="${cx}" cy="${cy}" r="${S * 0.8}" fill="${MINIMAP_COLORS.enemy}" stroke="#fff" stroke-width="0.6"/>`);
    else if (s.kind === "egg") out.push(`<ellipse cx="${cx}" cy="${cy}" rx="${S * 0.5}" ry="${S * 0.7}" fill="${MINIMAP_COLORS.egg}" stroke="#222" stroke-width="0.4"/>`);
    else if (s.kind === "nest") out.push(`<rect x="${cx - S}" y="${cy - S}" width="${S * 2}" height="${S * 2}" fill="${MINIMAP_COLORS.nest}"/>`);
    else if (s.kind === "rex") out.push(`<rect x="${cx - S * 1.5}" y="${cy - S * 1.5}" width="${S * 3}" height="${S * 3}" fill="${MINIMAP_COLORS.boss}"/>`);
    else if (s.kind === "checkpoint") out.push(`<rect x="${cx - 0.6}" y="${cy - S * 1.5}" width="1.2" height="${S * 2}" fill="${MINIMAP_COLORS.checkpoint}"/><rect x="${cx - 0.6}" y="${cy - S * 1.5}" width="${S * 0.9}" height="${S * 0.8}" fill="${MINIMAP_COLORS.checkpoint}"/>`);
    else if (MECHANISMS.indexOf(s.kind) >= 0) out.push(`<rect x="${cx - S / 2}" y="${cy - S / 2}" width="${S}" height="${S}" fill="${s.kind === "door" || s.kind === "mainDoor" || s.kind === "secretExit" ? MINIMAP_COLORS.door : MINIMAP_COLORS.mechanism}"/>`);
  }
  const p = level.playerStart;
  out.push(`<circle cx="${p.tx * S + S / 2}" cy="${p.ty * S + S / 2}" r="${S * 1.1}" fill="${MINIMAP_COLORS.start}" stroke="#fff" stroke-width="0.8"/>`);
  out.push(`</g>`);
  // The legend, along the bottom.
  const ly = H + 18 + 12;
  LEGEND.forEach(([key, label], i) => {
    const x = 4 + i * 62;
    out.push(`<rect x="${x}" y="${ly - 8}" width="8" height="8" fill="${MINIMAP_COLORS[key]}"/><text x="${x + 11}" y="${ly}" font-size="9" fill="#ddd">${label}</text>`);
  });
  out.push("</svg>");
  return out.join("");
}
