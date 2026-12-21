/** Pause menu model. */

export type PauseOptionId = "resume" | "checkpoint" | "restart" | "levels" | "hub" | "buddies" | "wishBook" | "controls" | "music" | "sfx";

export const PAUSE_OPTIONS: readonly { id: PauseOptionId; label: string }[] = [
  { id: "resume", label: "Keep Playing" },
  { id: "checkpoint", label: "Back to Checkpoint" },
  { id: "restart", label: "Restart Level" },
  { id: "levels", label: "Level Map" },
  // On/off switches (shown side by side, labels get ": On" / ": Off")
  { id: "music", label: "Music" },
  { id: "sfx", label: "Sounds" },
];

/** Where the pause menu opened: a level, World Hub (nowhere to go back to), or the concert. */
export type PauseContext = "level" | "hub" | "concert";

const HUB_PAUSE: readonly PauseOptionId[] = ["resume", "music", "sfx"];

/** Once moved into the World Hub (preview), a level's way out is the hub: it takes the Level Map's place. */
const HUB_OPTION = { id: "hub", label: "Return to World Hub" } as const;

/** World Hub only, once a baby has hatched: open the Buddy Book without walking to the nest. */
const BUDDIES_OPTION = { id: "buddies", label: "Buddies" } as const;

/** World Hub only: what's still to win, without walking to its stand. */
const WISH_OPTION = { id: "wishBook", label: "Wish Book" } as const;

/** Touch screens only: switch the left thumb between the move pad and the ◀ ▶ ▼ buttons. */
const CONTROLS_OPTION = { id: "controls", label: "Controls" } as const;

export function pauseOptions(
  where: PauseContext,
  opts: { buddies?: boolean; controls?: boolean; movedIn?: boolean } = {},
): readonly { id: PauseOptionId; label: string }[] {
  let list: readonly { id: PauseOptionId; label: string }[] = PAUSE_OPTIONS;
  if (where === "concert") {
    const [resume, , restart, , music, sfx] = PAUSE_OPTIONS;
    list = [resume, { id: restart.id, label: "Restart Show" }, HUB_OPTION, music, sfx];
  } else if (where === "hub") {
    const hub = PAUSE_OPTIONS.filter((o) => HUB_PAUSE.indexOf(o.id) >= 0);
    list = [hub[0], ...(opts.buddies ? [BUDDIES_OPTION] : []), WISH_OPTION, ...hub.slice(1)];
  } else if (opts.movedIn) list = PAUSE_OPTIONS.map((o) => (o.id === "levels" ? HUB_OPTION : o));
  if (!opts.controls) return list;
  const at = list.findIndex((o) => o.id === "music");
  return [...list.slice(0, at), CONTROLS_OPTION, ...list.slice(at)];
}

export function moveSelection(index: number, delta: number, count: number): number {
  return (((index + delta) % count) + count) % count;
}
