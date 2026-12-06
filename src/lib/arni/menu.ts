/** Pause menu model. */

export type PauseOptionId = "resume" | "checkpoint" | "restart" | "levels" | "music" | "sfx";

export const PAUSE_OPTIONS: readonly { id: PauseOptionId; label: string }[] = [
  { id: "resume", label: "Keep Playing" },
  { id: "checkpoint", label: "Back to Checkpoint" },
  { id: "restart", label: "Restart Level" },
  { id: "levels", label: "Level Map" },
  // On/off switches (shown side by side, labels get ": On" / ": Off")
  { id: "music", label: "Music" },
  { id: "sfx", label: "Sounds" },
];

/** Where the pause menu opened: a level, or Nest Valley (nowhere to go back to). */
export type PauseContext = "level" | "hub";

const HUB_PAUSE: readonly PauseOptionId[] = ["resume", "music", "sfx"];

export function pauseOptions(where: PauseContext): readonly { id: PauseOptionId; label: string }[] {
  return where === "hub" ? PAUSE_OPTIONS.filter((o) => HUB_PAUSE.indexOf(o.id) >= 0) : PAUSE_OPTIONS;
}

export function moveSelection(index: number, delta: number, count: number): number {
  return (((index + delta) % count) + count) % count;
}
