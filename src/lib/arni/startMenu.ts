/**
 * The start menu and its settings screen (Arni 2 preview only): which buttons
 * each shows. Pure; drawn by scenes/StartMenuScene.ts and scenes/SettingsScene.ts.
 */
import type { HubArrival } from "./hub.js";

export interface MenuOption<Id extends string> {
  id: Id;
  label: string;
  /** Drawn in red: it erases something. */
  danger?: boolean;
}

export type StartMenuId = "continue" | "newGame" | "code" | "settings";
export type SettingsId = "music" | "sfx" | "controls" | "reset";
export type ConfirmId = "keep" | "erase";

/** Continue with a save, New Game without one: never both, so New Game can't erase anything. The code button is for unlockCodes.ts. */
export function startMenuOptions(hasSave: boolean): readonly MenuOption<StartMenuId>[] {
  return [hasSave ? { id: "continue", label: "Continue Game" } : { id: "newGame", label: "New Game" }, { id: "code", label: "Got a secret code?" }, { id: "settings", label: "Settings" }];
}

/** The start menu's buttons (game pixels): one column down the middle. */
export const START_BUTTON = { w: 440, h: 72, top: 376, step: 86, fontSize: 30 } as const;

export function startButtonY(i: number): number {
  return START_BUTTON.top + i * START_BUTTON.step;
}

/** The settings' switches. (Back is in the panel's corner.) Controls: touch screens only. Reset: only when there's something to erase. */
export function settingsRows(opts: { touch: boolean; hasSave: boolean }): readonly MenuOption<SettingsId>[] {
  const rows: MenuOption<SettingsId>[] = [
    { id: "music", label: "Music" },
    { id: "sfx", label: "Sounds" },
  ];
  if (opts.touch) rows.push({ id: "controls", label: "Controls" });
  if (opts.hasSave) rows.push({ id: "reset", label: "Reset Progress", danger: true });
  return rows;
}

/** The reset's confirm step. The first one is selected when it opens. */
export const CONFIRM_OPTIONS: readonly MenuOption<ConfirmId>[] = [
  { id: "keep", label: "Keep My Game" },
  { id: "erase", label: "Erase Everything", danger: true },
];

/** The start menu, the player's home screen (hub.ts startScreen), or the hub at the goat statue. */
export type Landing = "menu" | "home" | "statue";

/**
 * Where a boot ends up. A launch opens the menu (preview only). An art reload
 * (`reload`, see BootScene.reloadSkins) goes where it says: the goat statue
 * keeps Arni in front of it, a reset from Settings back to the menu.
 */
export function bootLanding(preview: boolean, reload?: { to: Landing }): Landing {
  if (!preview) return "home";
  return reload ? reload.to : "menu";
}

/** The hub spot a landing asks for; null when it isn't one. */
export function landingArrival(landing: Landing): HubArrival | null {
  return landing === "statue" ? { atGoatStatue: true } : null;
}
