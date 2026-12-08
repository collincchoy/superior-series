/**
 * The level list's egg slots and the level start banner (Arni 2 preview,
 * Milestone 5.5). Pure: the level list and the level scene only draw it.
 * Design: docs/arni-2-plan.md, "Showing what's left".
 */
import { ACCOLADES, accoladeKey, accoladesEarned, awardsEggs, type Accolade } from "./accolades.js";
import { babyById, type Baby, type Rarity } from "./babies.js";
import { BOSS_INFO } from "./bossInfo.js";
import { eggsExpected, levelById } from "./level/levels/index.js";
import { pinnedBaby } from "./pinned.js";
import type { SaveData } from "./save.js";

export interface LevelSlot {
  accolade: Accolade;
  /** `empty`: not earned. `egg`: earned, waiting at the nest. `baby`: hatched, shows its face. */
  state: "empty" | "egg" | "baby";
  baby?: Baby;
  /** The enemies slot, until its baby hatches: the pinned baby's silhouette and rarity frame. */
  silhouette?: { species: string; rarity: Rarity };
}

/** A level's 3 slots, or null when it awards no eggs (the Goat King's throne). */
export function levelSlots(save: SaveData, levelId: string): LevelSlot[] | null {
  if (!awardsEggs(levelId)) return null;
  const rec = save.levels[levelId];
  const earned = rec ? accoladesEarned(rec.trophies) : [];
  return ACCOLADES.map((accolade): LevelSlot => {
    const id = save.hatched[accoladeKey(levelId, accolade)];
    const baby = id ? babyById(id) : undefined;
    if (earned.indexOf(accolade) >= 0 && baby) return { accolade, state: "baby", baby };
    const pinned = accolade === "enemies" ? pinnedBaby(levelId) : undefined;
    const silhouette = pinned ? { species: pinned.species, rarity: pinned.rarity } : undefined;
    if (earned.indexOf(accolade) >= 0) return { accolade, state: "egg", silhouette };
    return { accolade, state: "empty", silhouette };
  });
}

/** Each kind of accolade earned on any level at least once. */
export function accoladesEverEarned(save: SaveData): Accolade[] {
  const out: Accolade[] = [];
  for (const id of Object.keys(save.levels)) {
    for (const a of accoladesEarned(save.levels[id].trophies)) if (out.indexOf(a) < 0) out.push(a);
  }
  return ACCOLADES.filter((a) => out.indexOf(a) >= 0);
}

/**
 * The start banner for a level, or null once every kind of accolade has been
 * earned somewhere (and on levels that award no eggs).
 */
export function startBanner(save: SaveData, levelId: string): string | null {
  const def = levelById(levelId);
  if (!def || !awardsEggs(levelId)) return null;
  if (accoladesEverEarned(save).length >= ACCOLADES.length) return null;
  const goal = def.goal === "boss" ? `beat ${BOSS_INFO[def.boss ?? "rex"].title}` : "reach the gate";
  return `Earn 3 eggs: ${goal} · find all ${eggsExpected(def)} eggs · beat every banana`;
}

/**
 * The level list's one-line summary of a beaten level, worded from its 3
 * slots. Null until the level is beaten, and on levels with no slots.
 */
export function slotSummary(save: SaveData, levelId: string): string | null {
  const def = levelById(levelId);
  const slots = levelSlots(save, levelId);
  if (!def || !slots || !save.levels[levelId]) return null;
  const label: Record<Accolade, string> = {
    goal: def.goal === "boss" ? `Beat ${BOSS_INFO[def.boss ?? "rex"].title}` : "Reach the gate",
    clutch: `All ${eggsExpected(def)} eggs in one run`,
    enemies: "Every banana",
  };
  return slots.map((s) => `${label[s.accolade]} ${s.state === "empty" ? "✗" : "✓"}`).join(" · ");
}
