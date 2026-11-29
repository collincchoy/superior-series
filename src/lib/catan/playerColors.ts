/**
 * Player color presets and lobby assignment rules.
 *
 * Seats hold their color; it only changes when that seat's player picks a new
 * one. Joining picks the saved color if free, else cycles to the next free
 * preset. The host is the single authority (see applyColorRequest).
 */

export const PLAYER_COLOR_PRESETS = [
  // The original four seat colors come first so default games look unchanged.
  { id: "red", label: "Red", hex: "#e74c3c" },
  { id: "blue", label: "Blue", hex: "#3498db" },
  { id: "orange", label: "Orange", hex: "#f39c12" },
  { id: "green", label: "Green", hex: "#2ecc71" },
  { id: "white", label: "White", hex: "#f4f1ea" },
  { id: "purple", label: "Purple", hex: "#a06cf0" },
  { id: "pink", label: "Pink", hex: "#ff5fa2" },
  { id: "sky", label: "Sky", hex: "#38bdf8" },
  { id: "teal", label: "Teal", hex: "#14b8a6" },
  { id: "lime", label: "Lime", hex: "#a3e635" },
  { id: "brown", label: "Brown", hex: "#8d5a3b" },
  { id: "black", label: "Black", hex: "#2b2b2b" },
] as const;

export type PlayerColorId = (typeof PLAYER_COLOR_PRESETS)[number]["id"];

const PRESET_BY_ID = new Map<string, (typeof PLAYER_COLOR_PRESETS)[number]>(
  PLAYER_COLOR_PRESETS.map((p) => [p.id, p]),
);

export function isPlayerColorId(value: unknown): value is PlayerColorId {
  return typeof value === "string" && PRESET_BY_ID.has(value);
}

export function colorHex(id: PlayerColorId): string {
  return PRESET_BY_ID.get(id)!.hex;
}

export function colorLabel(id: PlayerColorId): string {
  return PRESET_BY_ID.get(id)!.label;
}

/**
 * The requested color if no one holds it; otherwise the next free preset in
 * palette order after the request (or from the start for no/invalid request).
 */
export function pickColor(
  requested: unknown,
  taken: readonly PlayerColorId[],
): PlayerColorId {
  const ids = PLAYER_COLOR_PRESETS.map((p) => p.id);
  const start = isPlayerColorId(requested) ? ids.indexOf(requested) : 0;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[(start + i) % ids.length]!;
    if (!taken.includes(id)) return id;
  }
  // Only reachable with more seats than presets (never: max 4 seats).
  return isPlayerColorId(requested) ? requested : ids[0]!;
}

export function canTakeColor(
  color: unknown,
  taken: readonly PlayerColorId[],
): color is PlayerColorId {
  return isPlayerColorId(color) && !taken.includes(color);
}

/**
 * Host-side: seat `index` asks for `color`. Returns the updated seats, or null
 * when the color is invalid, the seat doesn't exist, or another seat holds it.
 */
export function applyColorRequest<T extends { color: PlayerColorId }>(
  seats: readonly T[],
  index: number,
  color: unknown,
): T[] | null {
  const seat = seats[index];
  if (!seat || !isPlayerColorId(color)) return null;
  if (seat.color === color) return [...seats];
  const others = seats.filter((_, i) => i !== index).map((s) => s.color);
  if (!canTakeColor(color, others)) return null;
  return seats.map((s, i) => (i === index ? { ...s, color } : s));
}

/**
 * Give every seat a valid, unique color, keeping valid unique ones as-is and
 * filling the rest in seat order (e.g. a lobby from an older host build that
 * sends no colors).
 */
export function fillSeatColors(
  seats: ReadonlyArray<{ name: string; color?: unknown }>,
): Array<{ name: string; color: PlayerColorId }> {
  const out: Array<{ name: string; color: PlayerColorId }> = [];
  for (const seat of seats) {
    const color = pickColor(seat.color, out.map((s) => s.color));
    out.push({ name: seat.name, color });
  }
  return out;
}

// ─── Readability helpers ──────────────────────────────────────────────────────

/** The HUD panel color player names are most often drawn on. */
const HUD_PANEL = "#1a3a1a";
const MIN_TEXT_CONTRAST = 3;

function parseHex(hex: string): [number, number, number] | null {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function luminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map(toLinear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two `#rrggbb` colors (1 if either is invalid). */
export function contrastRatio(a: string, b: string): number {
  const ra = parseHex(a);
  const rb = parseHex(b);
  if (!ra || !rb) return 1;
  const la = luminance(ra);
  const lb = luminance(rb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Outline for board pieces: dark for light fills (White), white otherwise. */
export function pieceStrokeFor(hex: string): string {
  const rgb = parseHex(hex);
  return rgb && luminance(rgb) > 0.6 ? "#2a2a2a" : "#fff";
}

/** Hex border stroke on the board, which roads are drawn over. */
const HEX_BORDER = "#3a2a1a";

/**
 * Roads have no outline, so a road nearly as dark as the hex borders (Black)
 * disappears. Returns a light casing color to draw underneath, or null.
 */
export function roadCasingFor(hex: string): string | null {
  if (!parseHex(hex)) return null;
  return contrastRatio(hex, HEX_BORDER) < 2 ? "#d8d2c2" : null;
}

/**
 * Color to use when a player's color is drawn as text on the dark HUD.
 * Dark presets (Black, Brown) are mixed toward white until readable; others
 * are returned unchanged.
 */
export function playerTextColor(hex: string): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  if (contrastRatio(hex, HUD_PANEL) >= MIN_TEXT_CONTRAST) return hex;
  for (let t = 0.1; t <= 1; t += 0.1) {
    const mixed = rgb.map((c) => Math.round(c + (255 - c) * t));
    const out = `#${mixed.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
    if (contrastRatio(out, HUD_PANEL) >= MIN_TEXT_CONTRAST) return out;
  }
  return "#ffffff";
}
