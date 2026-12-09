import type { InstallPlatform } from "./installPlatform.js";

/** Browser-chrome glyphs drawn inline in a step, so people can match them to what's on screen. */
export type Glyph = "share" | "more-h" | "more-v" | "page-menu" | "add-to-home";

/** A piece of a step: plain text, bold text (a button's label), or a glyph. */
export type Segment = string | { b: string } | { glyph: Glyph };

export type GuideContent =
  | { kind: "native" }
  | {
      kind: "steps";
      /** A sentence before the steps. */
      lead?: string;
      steps: Segment[][];
      /** A muted sentence after the steps. */
      note?: string;
      /** Offer a "Copy link" button (for opening the page in another browser or on a phone). */
      copyLink: boolean;
    };

/** What the install guide says for this platform. Wording follows nats-hunt, checked against iOS 27. */
export function installGuideContent(platform: InstallPlatform, canPromptNatively: boolean): GuideContent {
  if (canPromptNatively) return { kind: "native" };

  switch (platform) {
    case "ios-safari":
      return {
        kind: "steps",
        steps: [
          [
            "Tap Share ",
            { glyph: "share" },
            ". Don't see it? Tap ",
            { glyph: "more-h" },
            " or ",
            { glyph: "page-menu" },
            " first.",
          ],
          ["Scroll down and tap ", { b: "Add to Home Screen" }, " ", { glyph: "add-to-home" }],
          ["Tap ", { b: "Add" }, " in the top corner."],
        ],
        copyLink: false,
      };
    case "ios-other":
      return {
        kind: "steps",
        steps: [
          ["Tap the Share button ", { glyph: "share" }, " in the address bar (top right in Chrome)."],
          [
            "Tap ",
            { b: "Add to Home Screen" },
            " ",
            { glyph: "add-to-home" },
            " (you may need to scroll or tap ",
            { b: "View More" },
            ").",
          ],
          ["Tap ", { b: "Add" }, "."],
        ],
        note: "Don't see it? Older iPhones and iPads can only do this from Safari, so open this page in Safari and add it from there.",
        copyLink: true,
      };
    case "in-app":
      return {
        kind: "steps",
        lead: "This page is open inside another app, which can't add it to your home screen.",
        steps: [
          ["Tap ", { glyph: "more-h" }, " or ", { glyph: "more-v" }, " in a corner of the screen."],
          [
            "Tap ",
            { b: "Open in browser" },
            " (or Open in Safari / Chrome), and this guide will show again there.",
          ],
        ],
        note: "Or copy the link and paste it into Safari or Chrome.",
        copyLink: true,
      };
    case "android":
      return {
        kind: "steps",
        steps: [
          ["Tap the menu ", { glyph: "more-v" }, " at the top right of your browser."],
          ["Tap ", { b: "Add to Home screen" }, " or ", { b: "Install app" }, "."],
          ["Tap ", { b: "Install" }, " (or ", { b: "Add" }, ")."],
        ],
        copyLink: false,
      };
    case "desktop":
      return {
        kind: "steps",
        lead: "Open this page on your phone or tablet to add it to your home screen.",
        steps: [],
        copyLink: true,
      };
  }
}

/** Whether the guide opens by itself on load: once per browser, on phones and tablets, until installed. */
export function shouldAutoOpen(opts: {
  autoOpen: boolean;
  installed: boolean;
  platform: InstallPlatform;
  dismissed: boolean;
}): boolean {
  return opts.autoOpen && !opts.installed && opts.platform !== "desktop" && !opts.dismissed;
}

/** Whether the "Add to home screen" button shows: not once installed; on desktop only with a native prompt. */
export function showsInstallButton(opts: {
  installed: boolean;
  platform: InstallPlatform;
  canPromptNatively: boolean;
}): boolean {
  if (opts.installed) return false;
  return opts.platform !== "desktop" || opts.canPromptNatively;
}
