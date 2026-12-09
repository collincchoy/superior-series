/**
 * <install-guide>: an "Install App" button plus a dialog with steps for
 * this browser, shared by Catan and Arni. A plain custom element (no Lit, no
 * shadow DOM) so it runs on Arni's Safari 12 iPad and each game can restyle it
 * with `--install-*` properties or the `install-guide__*` classes.
 *
 *   <install-guide app-id="catan" app-name="Catan C&K" auto-open></install-guide>
 *
 * Attributes (all optional except app-id):
 * - `app-id`: "catan" | "arni"; keys the remembered dismissal.
 * - `app-name`: used in the after-install line ("Then open … from your home screen.").
 * - `auto-open`: open once by itself on phones/tablets until installed or dismissed.
 * - `button-label`, `heading`, `intro`, `after-install`: replace the default copy.
 * - `hide-button`: no trigger button; open it from code with `el.open()`.
 * Closing it any way remembers the dismissal and fires `install-guide-close`.
 *
 * The dialog is position: fixed inside the element, so don't place it under an
 * ancestor with transform/filter/contain (that would clip it to the ancestor).
 */
import {
  currentInstallPlatform,
  hasDismissedInstall,
  isStandalone,
  markInstallDismissed,
  type InstallAppId,
  type InstallPlatform,
} from "./installPlatform.js";
import { installGuideContent, shouldAutoOpen, showsInstallButton } from "./installGuideContent.js";
import { escapeHtml, renderGuideBody } from "./installGuideHtml.js";
import { INSTALL_GUIDE_CSS } from "./installGuideCss.js";
import { getInstallState, listenForInstallPrompt, promptInstall, subscribeInstallState } from "./installPrompt.js";
import { copyText } from "./copyText.js";

export const INSTALL_GUIDE_TAG = "install-guide";
const APP_IDS: InstallAppId[] = ["catan", "arni"];
let nextId = 0;

export interface InstallGuideElement extends HTMLElement {
  open(): void;
  close(): void;
  readonly isOpen: boolean;
}

function injectStyles() {
  if (document.getElementById("install-guide-style")) return;
  const style = document.createElement("style");
  style.id = "install-guide-style";
  style.textContent = INSTALL_GUIDE_CSS;
  // First in <head>, so page and component styles override the defaults at equal specificity.
  document.head.insertBefore(style, document.head.firstChild);
}

function define() {
  class InstallGuide extends HTMLElement implements InstallGuideElement {
    static get observedAttributes() {
      return ["app-name", "button-label", "heading", "intro", "after-install", "hide-button"];
    }

    private built = false;
    private opened = false;
    private autoChecked = false;
    private platform: InstallPlatform = "desktop";
    private unsubscribe: (() => void) | null = null;
    private returnFocus: HTMLElement | null = null;
    private copyTimer = 0;
    private button!: HTMLButtonElement;
    private backdrop!: HTMLElement;
    private panel!: HTMLElement;

    get isOpen() {
      return this.opened;
    }

    connectedCallback() {
      injectStyles();
      listenForInstallPrompt();
      this.platform = currentInstallPlatform();
      if (!this.built) this.build();
      if (!this.unsubscribe) this.unsubscribe = subscribeInstallState(() => this.render());
      // Moved in the DOM while open: disconnect dropped the key listener.
      if (this.opened) this.listenKeys(true);
      this.render();
      if (!this.autoChecked) {
        this.autoChecked = true;
        const appId = this.appId();
        const autoOpen = shouldAutoOpen({
          autoOpen: this.hasAttribute("auto-open"),
          installed: getInstallState().installed || isStandalone(),
          platform: this.platform,
          dismissed: appId ? hasDismissedInstall(appId) : true,
        });
        if (autoOpen) this.open();
      }
    }

    disconnectedCallback() {
      if (this.unsubscribe) this.unsubscribe();
      this.unsubscribe = null;
      this.listenKeys(false);
    }

    attributeChangedCallback() {
      if (this.built) this.render();
    }

    open() {
      if (!this.built || this.opened) return;
      const active = document.activeElement;
      this.returnFocus = active instanceof HTMLElement ? active : null;
      this.opened = true;
      this.render();
      this.listenKeys(true);
      this.panel.focus();
    }

    close() {
      if (!this.opened) return;
      this.opened = false;
      this.listenKeys(false);
      const appId = this.appId();
      if (appId) markInstallDismissed(appId);
      this.render();
      if (this.returnFocus && document.contains(this.returnFocus)) this.returnFocus.focus();
      this.dispatchEvent(new CustomEvent("install-guide-close", { bubbles: true }));
    }

    private appId(): InstallAppId | null {
      const id = this.getAttribute("app-id");
      for (const known of APP_IDS) if (known === id) return known;
      return null;
    }

    private build() {
      this.built = true;
      const titleId = `install-guide-title-${++nextId}`;
      this.innerHTML =
        '<button type="button" class="install-guide__button" data-action="open"></button>' +
        '<div class="install-guide__backdrop" data-action="backdrop" hidden>' +
        `<div class="install-guide__panel" role="dialog" aria-modal="true" aria-labelledby="${titleId}" tabindex="-1">` +
        `<h2 class="install-guide__title" id="${titleId}"></h2>` +
        '<p class="install-guide__intro"></p>' +
        '<div class="install-guide__body"></div>' +
        '<p class="install-guide__after"></p>' +
        '<button type="button" class="install-guide__dismiss" data-action="close">Not now</button>' +
        "</div></div>";
      this.button = this.querySelector(".install-guide__button") as HTMLButtonElement;
      this.backdrop = this.querySelector(".install-guide__backdrop") as HTMLElement;
      this.panel = this.querySelector(".install-guide__panel") as HTMLElement;
      this.addEventListener("click", this.onClick);
    }

    private text(name: string, fallback: string): string {
      const value = this.getAttribute(name);
      return value === null ? fallback : value;
    }

    private render() {
      if (!this.built) return;
      const state = getInstallState();
      const installed = state.installed || isStandalone();
      const appName = this.getAttribute("app-name") || "the app";

      this.button.textContent = this.text("button-label", "Install App 📲");
      this.button.hidden =
        this.hasAttribute("hide-button") ||
        !showsInstallButton({ installed, platform: this.platform, canPromptNatively: state.canPromptNatively });

      this.backdrop.hidden = !this.opened;
      if (!this.opened) return;

      (this.querySelector(".install-guide__title") as HTMLElement).textContent = this.text(
        "heading",
        "📲 Install App",
      );
      (this.querySelector(".install-guide__intro") as HTMLElement).textContent = this.text(
        "intro",
        "Play full screen and jump back in with one tap. It takes about 10 seconds.",
      );
      const content = installGuideContent(this.platform, state.canPromptNatively);
      (this.querySelector(".install-guide__body") as HTMLElement).innerHTML = renderGuideBody(content);
      const after = this.querySelector(".install-guide__after") as HTMLElement;
      after.innerHTML = this.hasAttribute("after-install")
        ? escapeHtml(this.text("after-install", ""))
        : `Then open <strong>${escapeHtml(appName)}</strong> from your home screen.`;
      after.hidden = this.platform === "desktop" || after.textContent === "";
    }

    private onClick = (event: Event) => {
      const target = event.target instanceof Element ? event.target.closest("[data-action]") : null;
      if (!target || !this.contains(target)) return;
      const action = target.getAttribute("data-action");
      if (action === "open") this.open();
      else if (action === "close") this.close();
      // Only a tap on the dim backdrop itself, not inside the panel.
      else if (action === "backdrop" && event.target === this.backdrop) this.close();
      else if (action === "install") {
        this.close();
        promptInstall().catch(() => {
          // The browser refused (e.g. the prompt was already used); the button simply did nothing.
        });
      } else if (action === "copy") this.copyLink(target);
    };

    /**
     * While open, keys stop at `document`: games listen on `window` (Phaser,
     * Catan's popovers), and Enter/Space/arrows/Esc in the dialog must not also
     * start a level or close a popover behind it. Default actions (Tab, a
     * focused button's Enter/Space) still happen.
     */
    private listenKeys(on: boolean) {
      if (on) {
        document.addEventListener("keydown", this.onKeyDown);
        document.addEventListener("keyup", this.swallowKey);
      } else {
        document.removeEventListener("keydown", this.onKeyDown);
        document.removeEventListener("keyup", this.swallowKey);
      }
    }

    private swallowKey = (event: KeyboardEvent) => {
      event.stopPropagation();
    };

    private onKeyDown = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.key === "Escape" || event.key === "Esc") {
        event.preventDefault();
        this.close();
      } else if (event.key === "Tab") {
        this.trapFocus(event);
      }
    };

    /** aria-modal: keep Tab inside the panel instead of walking into the page behind it. */
    private trapFocus(event: KeyboardEvent) {
      const focusable = Array.prototype.slice.call(
        this.panel.querySelectorAll("button, [href], input, [tabindex]:not([tabindex='-1'])"),
      ) as HTMLElement[];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === this.panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    private copyLink(button: Element) {
      const done = (label: string) => {
        button.textContent = label;
        window.clearTimeout(this.copyTimer);
        this.copyTimer = window.setTimeout(() => {
          button.textContent = "Copy link";
        }, 2000);
      };
      copyText(window.location.href).then(
        () => done("Copied!"),
        () => done("Couldn't copy: copy the address bar instead"),
      );
    }
  }

  if (!customElements.get(INSTALL_GUIDE_TAG)) customElements.define(INSTALL_GUIDE_TAG, InstallGuide);
}

// Importing this module defines the element and starts catching Chrome's install
// event straight away, before any <install-guide> mounts (a client:only Svelte
// component can mount after it fired). Does nothing during a server build.
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  listenForInstallPrompt();
  define();
}

declare global {
  interface HTMLElementTagNameMap {
    "install-guide": InstallGuideElement;
  }
}
