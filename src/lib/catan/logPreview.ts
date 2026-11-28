/**
 * logPreview.ts — decides when the mobile "Recent" log preview pops open.
 *
 * The board already pulses other players' builds, knights and robber moves,
 * so the preview only pops for lines the board can't show: progress cards,
 * barbarian attacks, awards changing hands, and anything done to you. Routine
 * lines add to the pill's unread count instead. Nothing pops while the local
 * player is targeting the board; those lines wait until they're done.
 */
import type { LogLevel, LogMeta, PlayerId } from "./types.js";

const PREVIEW_LINES = 3;

export function isImportantFor(meta: LogMeta | undefined, localPid: PlayerId): boolean {
  if (!meta) return false;
  if (meta.level === "alert") return true;
  if (meta.about?.includes(localPid)) return true;
  return meta.level === "notable" && meta.actor !== localPid;
}

export function shouldPopPreview(
  unseen: (LogMeta | undefined)[],
  localPid: PlayerId,
  targeting: boolean,
): boolean {
  if (targeting) return false;
  return unseen.some((m) => isImportantFor(m, localPid));
}

/** Most severe level among unseen lines that matter to the local player. */
export function unreadLevel(
  unseen: (LogMeta | undefined)[],
  localPid: PlayerId,
): Exclude<LogLevel, "routine"> | null {
  let level: Exclude<LogLevel, "routine"> | null = null;
  for (const m of unseen) {
    if (!isImportantFor(m, localPid)) continue;
    if (m!.level === "alert") return "alert";
    level = "notable";
  }
  return level;
}

/**
 * Which log lines the preview shows: the latest important unseen lines, so a
 * barbarian attack isn't pushed out by a bot's builds. Falls back to the last
 * few lines when the player opens the preview with nothing important unread.
 */
export function previewLineIndices(
  meta: (LogMeta | undefined)[],
  logLength: number,
  seenIndex: number,
  localPid: PlayerId,
): number[] {
  const important: number[] = [];
  for (let i = Math.max(0, seenIndex); i < logLength; i++) {
    if (isImportantFor(meta[i], localPid)) important.push(i);
  }
  if (important.length > 0) return important.slice(-PREVIEW_LINES);
  const start = Math.max(0, logLength - PREVIEW_LINES);
  return Array.from({ length: logLength - start }, (_, i) => start + i);
}
