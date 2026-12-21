/**
 * How the World Hub shows itself off, a little at a time (Arni 2, preview only).
 *
 * After a world's boss, the next time Arni is home the camera glides to the
 * boss's trophy popping up, then to the next world's door unlocking (`REVEAL`).
 * Then, one per trip home: Barnaby calls Arni to the shop, Barnaby shows his
 * Wish Book, and Nana Tess shows the trophy board. Best Times is left to find.
 * Pure: LevelScene and IntroGuide draw it.
 */
import { ASSETS } from "./assets.js";
import { beatenBosses } from "./bosses.js";
import { TILE_SIZE, VIEW_WIDTH } from "./constants.js";
import type { DecorId } from "./decorations.js";
import { LOWER_TY } from "./hubFloors.js";
import { TROPHY_BOARD, WISH_STAND } from "./hubLayout.js";
import { boardEntries } from "./hubLines.js";
import { WORLDS, type WorldId } from "./level/levels/index.js";
import { spawnPoint, type Level } from "./level/parseLevel.js";
import { NEST_KEEPER_NAME } from "./nestKeeper.js";
import type { SaveData } from "./save.js";
import { canAfford, owns, shopStock } from "./shop.js";
import { wishCount } from "./wishBook.js";

// ── After a boss ────────────────────────────────────────────────────

const BOSS_TROPHY: Partial<Record<WorldId, DecorId>> = {
  "1": "rexStatue",
  "2": "rexThrone",
  "3": "bananaSplitStatue",
  "4": "plantainStatue",
  "5": "skyRexStatue",
};

export interface Reveal {
  world: WorldId;
  statue: DecorId;
  /** The door it opened, or null: the last world, or he has already played on past it. */
  door: WorldId | null;
}

/** The latest boss beaten and not shown off yet. Not during the first-visit walkthrough. */
export function revealDue(s: SaveData): Reveal | null {
  if (!s.movedIn || !s.tourDone) return null;
  const world = beatenBosses(s.levels).filter((w) => s.revealed.indexOf(w) < 0).pop();
  const statue = world && BOSS_TROPHY[world];
  if (!world || !statue) return null;
  const numbered = WORLDS.filter((w) => !w.secret).map((w) => w.id);
  const next = numbered[numbered.indexOf(world) + 1] ?? null;
  return { world, statue, door: next && !playedIn(s, next) ? next : null };
}

function playedIn(s: SaveData, world: WorldId): boolean {
  return Object.keys(s.levels).some((id) => id.indexOf(`w${world}-`) === 0);
}

/** Shown: every boss beaten so far, so none is left to turn up late. */
export function markRevealed(s: SaveData): SaveData {
  return { ...s, revealed: beatenBosses(s.levels) };
}

/** The show's clock (ms). The camera is still when each thing pops. */
export const REVEAL = { goMs: 400, statueMs: 1300, onMs: 2400, doorMs: 3300, endMs: 4500 } as const;

export type RevealStep = "statue" | "door" | "end";

/** What happens from `from` up to (not at) `to`. A skip asks up to Infinity: everything left, at once. */
export function revealSteps(from: number, to: number): RevealStep[] {
  const at: [RevealStep, number][] = [["statue", REVEAL.statueMs], ["door", REVEAL.doorMs], ["end", REVEAL.endMs]];
  return at.filter(([, ms]) => ms >= from && ms < to).map(([step]) => step);
}

const glide = (ms: number, start: number, end: number): number => {
  const t = Math.max(0, Math.min(1, (ms - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

/** The x the camera is centred on. No door: it stays at the statue. */
export function revealFocus(ms: number, fromX: number, statueX: number, doorX: number | null): number {
  const R = REVEAL;
  const atStatue = fromX + (statueX - fromX) * glide(ms, R.goMs, R.statueMs - 100);
  return doorX === null ? atStatue : atStatue + (doorX - statueX) * glide(ms, R.onMs, R.doorMs - 100);
}

// ── One introduction per trip home ──────────────────────────────────

export type IntroId = "shop" | "wishBook" | "trophies";

export const INTRO_IDS: readonly IntroId[] = ["shop", "wishBook", "trophies"];

export const INTROS: Record<IntroId, { line: string }> = {
  shop: { line: "Barnaby: Psst! Down here! Come and see what your coins can buy!" },
  wishBook: { line: "Barnaby: Want to see what else can appear here? Come and look in my Wish Book!" },
  trophies: { line: `${NEST_KEEPER_NAME}: Win more trophies, get more buddies! Come and see which ones are left!` },
};

/** Is there something to show him yet? */
function ready(s: SaveData, id: IntroId): boolean {
  // Someone who has bought something has found the shop already.
  if (id === "shop") return s.purchases.length === 0 && shopStock(s).some((i) => !owns(s, i.id) && canAfford(s, i.id));
  if (id === "wishBook") return wishCount(s, false).got > 0;
  return boardEntries(s).some((e) => !!s.levels[e.levelId]);
}

/** The introduction to make now. `hadOne`: he has had one since he last went out to play. */
export function introDue(s: SaveData, hadOne: boolean): IntroId | null {
  if (hadOne || !s.movedIn || !s.tourDone) return null;
  return INTRO_IDS.filter((id) => s.introsSeen.indexOf(id) < 0 && ready(s, id))[0] ?? null;
}

export function markIntro(s: SaveData, id: IntroId): SaveData {
  return s.introsSeen.indexOf(id) >= 0 ? s : { ...s, introsSeen: s.introsSeen.concat([id]) };
}

/** Testing: show every reveal and introduction again. */
export function forgetIntros(s: SaveData): SaveData {
  return { ...s, revealed: [], introsSeen: [] };
}

export interface GuidePoint {
  x: number;
  y: number;
  arrow: "▼" | "◀" | "▶";
}

const FLOOR_Y = (LOWER_TY + 1) * TILE_SIZE;

/** Over the thing being introduced, in the world. */
export function introSpot(id: IntroId, level: Level): GuidePoint | null {
  if (id === "shop") {
    const at = level.spawns.filter((s) => s.kind === "shop")[0];
    return at ? { x: spawnPoint(at.tx, at.ty).x, y: FLOOR_Y - ASSETS["hub-shop"].height - 8, arrow: "▼" } : null;
  }
  const spot = id === "wishBook" ? WISH_STAND : TROPHY_BOARD;
  return { x: spot.x, y: FLOOR_Y - spot.height - 8, arrow: "▼" };
}

/** Where its arrow goes: over it, but beside the shop, whose roof reaches the line pinned between the floors. */
export function introArrow(id: IntroId, level: Level): GuidePoint | null {
  const spot = introSpot(id, level);
  if (!spot || id !== "shop") return spot;
  return { x: spot.x - ASSETS["hub-shop"].width / 2 - 44, y: FLOOR_Y - 60, arrow: "▶" };
}

/** He's standing right by it: it opens by itself this once. */
export function atIntro(spot: { x: number }, arni: { x: number; bottom: number; grounded: boolean }): boolean {
  return arni.grounded && Math.abs(arni.x - spot.x) <= 60 && Math.abs(arni.bottom - FLOOR_Y) < TILE_SIZE / 2;
}

/** How far in from the screen's edge the arrow stops. */
const EDGE = 60;

/** Where the arrow goes: on its target, or at the edge of the screen pointing the way to it. */
export function guidePoint(target: GuidePoint, scrollX: number): GuidePoint {
  const left = scrollX + EDGE;
  const right = scrollX + VIEW_WIDTH - EDGE;
  if (target.x < left) return { x: left, y: target.y, arrow: "◀" };
  if (target.x > right) return { x: right, y: target.y, arrow: "▶" };
  return target;
}
