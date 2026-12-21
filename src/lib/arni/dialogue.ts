/**
 * Scripted talk (the Encore bonus world, docs/arni-encore-spec.md): a list of
 * lines shown one at a time in the dialogue box. Arni never speaks: his lines
 * are pictures in a thought bubble.
 *
 * This file holds the script types; the pager that steps through a script
 * lives here too, next to them.
 */

/** Sounds a stage line can play as it shows. */
export type DialogueSfx = "fan-scream";

/** What Arni can "say": a picture in a thought bubble over his head. */
export type ArniPicture = "way-home";

/** Who a line belongs to. `stage` lines are captions (no speaker name), in italics. */
export type DialogueLine =
  | { speaker: "brent"; text: string }
  | { speaker: "stage"; text: string; sfx?: DialogueSfx }
  | { speaker: "arni"; picture: ArniPicture };

export type DialogueScript = readonly DialogueLine[];

// ── The pager ───────────────────────────────────────────────────────

/** Typing speed: one more character this often (ms). */
export const TYPE_MS_PER_CHAR = 28;

export interface DialogueState {
  script: DialogueScript;
  /** The line showing; past the end once the talk is over. */
  index: number;
  /** How long the current line has been showing (ms). */
  shownMs: number;
}

export function startDialogue(script: DialogueScript): DialogueState {
  return { script, index: 0, shownMs: 0 };
}

export function dialogueDone(s: DialogueState): boolean {
  return s.index >= s.script.length;
}

/** The line showing, or null once the talk is over. */
export function currentLine(s: DialogueState): DialogueLine | null {
  return dialogueDone(s) ? null : s.script[s.index];
}

const lineLength = (l: DialogueLine): number => (l.speaker === "arni" ? 0 : l.text.length);

/** How many characters of the line's text show right now (a picture line has none). */
export function visibleChars(s: DialogueState): number {
  const l = currentLine(s);
  if (!l) return 0;
  return Math.min(lineLength(l), Math.floor(s.shownMs / TYPE_MS_PER_CHAR));
}

/** The line is all there (a picture is, at once). */
export function lineFinished(s: DialogueState): boolean {
  const l = currentLine(s);
  return !l || visibleChars(s) >= lineLength(l);
}

/** Time passes: the text types on. A finished or ended talk comes back unchanged. */
export function tickDialogue(s: DialogueState, dtMs: number): DialogueState {
  if (dialogueDone(s) || lineFinished(s)) return s;
  return { ...s, shownMs: s.shownMs + dtMs };
}

/** A press: finishes a typing line, else goes to the next line (and past the last, ends the talk). */
export function advanceDialogue(s: DialogueState): DialogueState {
  const l = currentLine(s);
  if (!l) return s;
  if (!lineFinished(s)) return { ...s, shownMs: lineLength(l) * TYPE_MS_PER_CHAR };
  return { ...s, index: s.index + 1, shownMs: 0 };
}

/** Cut the talk short. */
export function skipDialogue(s: DialogueState): DialogueState {
  return dialogueDone(s) ? s : { ...s, index: s.script.length, shownMs: 0 };
}
