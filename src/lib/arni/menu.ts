/** Pause menu model. */

export type PauseOptionId = "resume" | "checkpoint" | "restart" | "levels" | "buddies" | "music" | "sfx";

export const PAUSE_OPTIONS: readonly { id: PauseOptionId; label: string }[] = [
  { id: "resume", label: "Keep Playing" },
  { id: "checkpoint", label: "Back to Checkpoint" },
  { id: "restart", label: "Restart Level" },
  { id: "levels", label: "Level Map" },
  // On/off switches (shown side by side, labels get ": On" / ": Off")
  { id: "music", label: "Music" },
  { id: "sfx", label: "Sounds" },
];

/** Where the pause menu opened: a level, or World Hub (nowhere to go back to). */
export type PauseContext = "level" | "hub";

const HUB_PAUSE: readonly PauseOptionId[] = ["resume", "music", "sfx"];

/** World Hub only, once a baby has hatched: open the Buddy Book without walking to the nest. */
const BUDDIES_OPTION = { id: "buddies", label: "Buddies" } as const;

export function pauseOptions(where: PauseContext, opts: { buddies?: boolean } = {}): readonly { id: PauseOptionId; label: string }[] {
  if (where !== "hub") return PAUSE_OPTIONS;
  const hub = PAUSE_OPTIONS.filter((o) => HUB_PAUSE.indexOf(o.id) >= 0);
  return opts.buddies ? [hub[0], BUDDIES_OPTION, ...hub.slice(1)] : hub;
}

export function moveSelection(index: number, delta: number, count: number): number {
  return (((index + delta) % count) + count) % count;
}
