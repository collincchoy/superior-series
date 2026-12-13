/**
 * Share text from the game: the phone's share sheet (a text message, Claude,
 * Notes…) where there is one, else the clipboard. Call it from a tap's
 * pointerup so the browser counts it as the player's own action. Safari 12
 * has neither navigator.share (12.2+ on iOS does) nor the async clipboard, so
 * the last resort is the old copy command on a hidden text box.
 */
export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

interface ShareNavigator {
  share?: (data: { title?: string; text?: string }) => Promise<void>;
  clipboard?: { writeText?: (text: string) => Promise<void> };
}

export function shareOut(title: string, text: string): Promise<ShareResult> {
  const nav = navigator as ShareNavigator;
  if (typeof nav.share === "function") {
    return nav.share({ title, text }).then(
      (): ShareResult => "shared",
      (e: unknown): ShareResult | Promise<ShareResult> => (e instanceof Error && e.name === "AbortError" ? "cancelled" : copyText(text)),
    );
  }
  return copyText(text);
}

function copyText(text: string): Promise<ShareResult> {
  const nav = navigator as ShareNavigator;
  if (nav.clipboard && typeof nav.clipboard.writeText === "function") {
    return nav.clipboard.writeText(text).then(
      (): ShareResult => "copied",
      (): ShareResult => (copyBySelection(text) ? "copied" : "failed"),
    );
  }
  return Promise.resolve(copyBySelection(text) ? "copied" : "failed");
}

function copyBySelection(text: string): boolean {
  const box = document.createElement("textarea");
  box.value = text;
  box.setAttribute("readonly", "");
  box.style.position = "fixed";
  box.style.top = "0";
  box.style.left = "0";
  box.style.opacity = "0";
  document.body.appendChild(box);
  box.focus();
  box.select();
  box.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(box);
  return ok;
}
