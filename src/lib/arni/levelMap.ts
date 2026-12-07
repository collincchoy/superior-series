import type { BossId } from "./bossDef.js";
import type { LevelDef } from "./level/levels/index.js";
import { EXIT_ART } from "./exitArt.js";
import { PEAKS_ART } from "./peaksArt.js";
import type { MapEntry } from "./saveStore.js";
import { victoryText } from "./victory.js";

/** Each boss's picture, for its level's goal badge. */
const BOSS_ICONS: Record<BossId, string> = { rex: "rex", bananaSplit: PEAKS_ART.bananaSplit };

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
  const goalIcon = def.goal === "boss" ? BOSS_ICONS[def.boss ?? "rex"] : EXIT_ART.portalFrame;
  const goalLabel = def.goal === "boss" ? `Beat ${def.boss === "bananaSplit" ? "Banana Split" : "Rex"}` : victoryText({ goal: "nest", finale: false }).goalTrophy;
  const badges = [
    { icon: goalIcon, label: goalLabel, got: t.goal },
    { icon: "banana-bunchling", label: "All Baddies", got: t.foes },
  ];
  const tick = (got: boolean) => (got ? "✓" : "✗");
  const parts = [`Eggs ${eggs.filter(Boolean).length}/${eggs.length}`, ...badges.map((b) => `${b.label} ${tick(b.got)}`)];
  if (entry.coins) parts.push(`Best coins ${entry.coins}`);
  return { eggs, badges, summary: parts.join(" · ") };
}
