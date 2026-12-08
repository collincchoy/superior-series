import type { LevelDef } from "./level/levels/index.js";
import { EXIT_ART } from "./exitArt.js";
import type { MapEntry } from "./saveStore.js";
import { BOSS_INFO } from "./bossInfo.js";
import { victoryText } from "./victory.js";

export interface LevelBadges {
  /** Each of the level's eggs: found ever (bright) or not yet (dim). */
  eggs: boolean[];
  /** The trophies other than eggs, with the icon the end-of-level screen uses. */
  badges: { icon: string; label: string; got: boolean }[];
  /** One line about the selected level, worded like the end-of-level screen. */
  summary: string;
}

/**
 * What the level map shows for a beaten level (Arni 2 preview): its eggs one
 * by one, a badge per trophy, and a line spelling it out. Null until beaten.
 */
export function levelBadges(def: LevelDef, entry: MapEntry): LevelBadges | null {
  const t = entry.trophies;
  if (!t) return null;
  const eggs = entry.eggs ?? [];
  const goalIcon = def.goal === "boss" ? BOSS_INFO[def.boss ?? "rex"].icon : EXIT_ART.portalFrame;
  const goalLabel = def.goal === "boss" ? `Beat ${BOSS_INFO[def.boss ?? "rex"].title}` : victoryText({ goal: "nest", finale: false }).goalTrophy;
  const badges = [
    { icon: goalIcon, label: goalLabel, got: t.goal },
    { icon: "banana-bunchling", label: "All Baddies", got: t.foes },
  ];
  const tick = (got: boolean) => (got ? "✓" : "✗");
  const parts = [`Eggs ${eggs.filter(Boolean).length}/${eggs.length}`, ...badges.map((b) => `${b.label} ${tick(b.got)}`)];
  if (entry.coins) parts.push(`Best coins ${entry.coins}`);
  return { eggs, badges, summary: parts.join(" · ") };
}
