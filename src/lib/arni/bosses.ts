/** Which level is each world's boss, and which worlds' bosses are beaten. */
import { LEVELS, WORLDS, type WorldId } from "./level/levels/index.js";

/** The world's last level (its boss), or null if the world has no levels. */
export function bossLevelId(world: WorldId): string | null {
  const list = LEVELS.filter((l) => l.world === world);
  return list.length ? list[list.length - 1].id : null;
}

/** The numbered worlds whose boss is beaten, in play order (`levels`: a save's records). */
export function beatenBosses(levels: Record<string, unknown>): WorldId[] {
  return WORLDS.filter((w) => !w.secret).map((w) => w.id).filter((w) => {
    const boss = bossLevelId(w);
    return !!boss && !!levels[boss];
  });
}
