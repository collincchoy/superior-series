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
