/**
 * <update-prompt>: "New version: tap to update", with a "Later" button. A plain
 * custom element like <install-guide>, for the same reasons (Arni's Safari 12
 * iPad), and themed by the same `--install-*` properties.
 *
 * It stays empty until `watch(registration)` finds a new version that has fully
 * downloaded. Tapping switches to it and reloads. "Later" hides it until the
 * game is next opened or comes back to the foreground; the new version also
 * opens by itself once the game has been fully closed.
 *
 * The page decides where it shows: keep it off screens where a reload would
 * lose something (see `.arni-update` in arni.astro). Tapping Update fires
 * `update-prompt-start`: stop the game then, as the reload can take a few
 * seconds and nothing started meanwhile would survive it.
 */
import { switchToNewVersion, watchForUpdates, type WatchOptions } from "./updates.js";

export const UPDATE_PROMPT_TAG = "update-prompt";

export interface UpdatePromptElement extends HTMLElement {
  watch(registration: ServiceWorkerRegistration, options?: WatchOptions): void;
}

/** Safari 12 safe: no flex `gap`, no `inset`. */
const CSS = `
.update-prompt__box {
  display: flex; align-items: center; padding: 6px 6px 6px 14px; border-radius: 999px;
  background: var(--install-bg, #fff); color: var(--install-fg, #1a1a1a);
  border: 3px solid var(--install-accent, #2563eb);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
  font: 700 16px system-ui, -apple-system, sans-serif;
  font-family: var(--install-font, system-ui, -apple-system, sans-serif);
}
.update-prompt__box[hidden] { display: none; }
.update-prompt__text { white-space: nowrap; }
.update-prompt__button {
  font: inherit; cursor: pointer; min-height: 40px; margin-left: 8px; padding: 0 16px; border: 0;
  border-radius: 999px; white-space: nowrap; background: transparent; color: inherit;
}
.update-prompt__button--go { background: var(--install-accent, #2563eb); color: var(--install-accent-fg, #fff); }
.update-prompt__button[disabled] { opacity: 0.7; cursor: default; }
`;

function injectStyles() {
  if (document.getElementById("update-prompt-style")) return;
  const style = document.createElement("style");
  style.id = "update-prompt-style";
  style.textContent = CSS;
  // First in <head>, so the page's own styles win at equal specificity.
  document.head.insertBefore(style, document.head.firstChild);
}

function define() {
  class UpdatePrompt extends HTMLElement implements UpdatePromptElement {
    private registration: ServiceWorkerRegistration | null = null;
    private ready = false;
    private later = false;
    private box: HTMLElement | null = null;

    connectedCallback() {
      if (this.box) return;
      injectStyles();
      this.setAttribute("role", "status");
      this.innerHTML =
        '<div class="update-prompt__box" hidden><span class="update-prompt__text">✨ New version!</span>' +
        '<button type="button" class="update-prompt__button update-prompt__button--go">Update</button>' +
        '<button type="button" class="update-prompt__button">Later</button></div>';
      this.box = this.firstElementChild as HTMLElement;
      const [go, later] = Array.from(this.querySelectorAll("button"));
      go!.addEventListener("click", () => {
        if (!this.registration) return;
        go!.disabled = later!.disabled = true;
        go!.textContent = "Updating…";
        this.dispatchEvent(new CustomEvent("update-prompt-start"));
        switchToNewVersion(this.registration, () => window.location.reload());
      });
      later!.addEventListener("click", () => {
        this.later = true;
        this.render();
      });
      // Keys pressed on the buttons aren't for the game behind them.
      this.addEventListener("keydown", (event) => event.stopPropagation());
    }

    watch(registration: ServiceWorkerRegistration, options?: WatchOptions) {
      if (this.registration) return;
      this.registration = registration;
      const onReady = () => {
        this.ready = true;
        this.render();
      };
      watchForUpdates(registration, onReady, options);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "visible") return;
        this.later = false;
        this.render();
      });
    }

    private render() {
      if (this.box) this.box.hidden = !this.ready || this.later;
    }
  }

  if (!customElements.get(UPDATE_PROMPT_TAG)) customElements.define(UPDATE_PROMPT_TAG, UpdatePrompt);
}

// Does nothing during a server build.
if (typeof window !== "undefined" && typeof customElements !== "undefined") define();

declare global {
  interface HTMLElementTagNameMap {
    "update-prompt": UpdatePromptElement;
  }
}
