/**
 * The modal shell behind <install-guide>, kept apart from the guide's content
 * so the two don't mix: a native `<dialog>` + `showModal()` where the browser
 * has one (focus trap, inert page, Esc and top layer for free), else a
 * hand-rolled fixed backdrop (Arni's Safari 12 iPad has no `<dialog>`).
 *
 * Either way the panel you pass in is what shows, and these hold:
 * - `onDismiss` fires when the user closes it (Esc, backdrop tap), never for
 *   your own `close()` call.
 * - Keys pressed in it stop before they reach the page's `window` listeners
 *   (games like Phaser and Catan's popovers listen there).
 *
 * Safari 12 safe: no optional chaining, no `Array.prototype.includes`.
 */
export interface GuideModal {
  /** Append this to the host element. */
  readonly element: HTMLElement;
  open(): void;
  /** Closes without calling `onDismiss`. */
  close(): void;
  /** The host was (re)connected: restore whatever disconnecting dropped. */
  attach(): void;
  /** The host was disconnected: stop listening on `document`. */
  detach(): void;
}

export function supportsNativeDialog(): boolean {
  return typeof HTMLDialogElement !== "undefined" && typeof HTMLDialogElement.prototype.showModal === "function";
}

/**
 * Stops keys at the modal. A keyup is only swallowed if its keydown was too,
 * so a key already held when the modal opened still releases in the game.
 */
export function createKeyIsolation(onKeyDown?: (event: KeyboardEvent) => void) {
  const down: Record<string, true> = {};
  return {
    keydown(event: KeyboardEvent) {
      event.stopPropagation();
      if (!event.repeat) down[event.key] = true;
      if (onKeyDown) onKeyDown(event);
    },
    keyup(event: KeyboardEvent) {
      if (!down[event.key]) return;
      delete down[event.key];
      event.stopPropagation();
    },
  };
}

export function createModal(panel: HTMLElement, labelledBy: string, onDismiss: () => void): GuideModal {
  return supportsNativeDialog()
    ? createNativeModal(panel, labelledBy, onDismiss)
    : createFallbackModal(panel, labelledBy, onDismiss);
}

function createNativeModal(panel: HTMLElement, labelledBy: string, onDismiss: () => void): GuideModal {
  const dialog = document.createElement("dialog");
  dialog.className = "install-guide__dialog";
  dialog.setAttribute("aria-labelledby", labelledBy);
  dialog.appendChild(panel);
  let opened = false;

  const keys = createKeyIsolation();
  dialog.addEventListener("keydown", keys.keydown);
  dialog.addEventListener("keyup", keys.keyup);
  // Esc closes the dialog natively; `opened` tells that apart from our own close().
  dialog.addEventListener("close", () => {
    if (!opened) return;
    opened = false;
    onDismiss();
  });
  // A click on the ::backdrop targets the dialog itself; the panel fills the rest of it.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) onDismiss();
  });

  return {
    element: dialog,
    open() {
      if (opened) return;
      opened = true;
      dialog.showModal();
    },
    close() {
      if (!opened) return;
      opened = false;
      dialog.close();
    },
    // Moving the element in the DOM takes an open dialog out of the top layer.
    attach() {
      if (opened && !dialog.open) dialog.showModal();
    },
    detach() {},
  };
}

function createFallbackModal(panel: HTMLElement, labelledBy: string, onDismiss: () => void): GuideModal {
  const backdrop = document.createElement("div");
  backdrop.className = "install-guide__backdrop";
  backdrop.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", labelledBy);
  backdrop.appendChild(panel);
  let opened = false;

  // Only a tap on the dim backdrop itself, not inside the panel.
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) onDismiss();
  });

  const keys = createKeyIsolation((event) => {
    if (event.key === "Escape" || event.key === "Esc") {
      event.preventDefault();
      onDismiss();
    } else if (event.key === "Tab") {
      trapFocus(event);
    }
  });

  /** Keep Tab inside the panel instead of walking into the page behind it. */
  function trapFocus(event: KeyboardEvent) {
    const focusable = Array.prototype.slice.call(
      panel.querySelectorAll("button, [href], input, [tabindex]:not([tabindex='-1'])"),
    ) as HTMLElement[];
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (!active || !panel.contains(active)) {
      // Focus drifted out (e.g. a backdrop tap): pull it back in.
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && (active === first || active === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function listen(on: boolean) {
    if (on) {
      document.addEventListener("keydown", keys.keydown);
      document.addEventListener("keyup", keys.keyup);
    } else {
      document.removeEventListener("keydown", keys.keydown);
      document.removeEventListener("keyup", keys.keyup);
    }
  }

  return {
    element: backdrop,
    open() {
      if (opened) return;
      opened = true;
      backdrop.hidden = false;
      listen(true);
    },
    close() {
      if (!opened) return;
      opened = false;
      backdrop.hidden = true;
      listen(false);
    },
    attach() {
      if (opened) listen(true);
    },
    detach() {
      listen(false);
    },
  };
}
