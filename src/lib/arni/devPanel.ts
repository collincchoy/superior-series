/**
 * The Arni dev panel: QA shortcuts that used to be query params, reachable
 * from an installed app. Hidden from players: hold the game picture's
 * top-left corner for 2.5s, or press ` (backtick). The game pauses while it's
 * open. Every action takes effect by reloading the page.
 *
 * Plain DOM, not Svelte: old iPads run Safari 12 (see arni.astro). So no
 * Pointer Events, and only CSS Safari 12 knows (no `gap`, no `inset`).
 * The logic lives in devTools.ts (tested).
 */
import type Phaser from "phaser";
import {
  DEV_ENDING_JUMP,
  DEV_HOLD_MS,
  DEV_SANDBOXES,
  DEV_SAVE_ACTIONS,
  PREVIEW_SANDBOXES,
  inDevCorner,
  isDevKey,
  movedTooFar,
  queueLevelJump,
  setShowAllDecor,
  withoutDevParams,
  type Point,
} from "./devTools.js";
import { showsAllDecor } from "./decorations.js";
import { applyDevAction } from "./hub.js";
import { levelsInPlay } from "./level/levels/index.js";
import { isPreview, setPreview } from "./preview.js";
import { resetSave } from "./save.js";
import { loadPreviewSave, updatePreviewSave } from "./saveStore.js";
import { gameStorage, sessionStore } from "./storage.js";
import { clearRecorded, exportTargets, loadRecorded, recordsTargets, setRecording } from "./targetRecorder.js";

const PANEL_ID = "arni-dev";

/** Listen for the hidden gesture and the backtick key on `parent` (the game's stage). */
export function installDevPanel(game: Phaser.Game, parent: HTMLElement): void {
  injectStyles();
  let panel: HTMLElement | null = null;

  const open = () => {
    if (panel) return;
    game.pause();
    if (game.input.keyboard) game.input.keyboard.enabled = false;
    panel = buildPanel(close);
    document.body.appendChild(panel);
    const first = panel.querySelector("button");
    if (first) first.focus();
  };
  const close = () => {
    if (!panel) return;
    panel.parentNode?.removeChild(panel);
    panel = null;
    if (game.input.keyboard) game.input.keyboard.enabled = true;
    game.resume();
  };

  window.addEventListener(
    "keydown",
    (e) => {
      if (panel && e.key === "Escape") {
        close();
        e.preventDefault();
      } else if (isDevKey(e)) {
        if (panel) close();
        else open();
        e.preventDefault();
      }
    },
    true,
  );

  // The hold: one finger (or the mouse) still in the corner for DEV_HOLD_MS.
  let timer: ReturnType<typeof setTimeout> | null = null;
  let start: Point | null = null;
  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    start = null;
  };
  const begin = (x: number, y: number) => {
    cancel();
    if (panel || !inDevCorner(x, y, game.canvas.getBoundingClientRect())) return;
    start = { x, y };
    timer = setTimeout(() => {
      cancel();
      open();
    }, DEV_HOLD_MS);
  };
  const move = (x: number, y: number) => {
    if (start && movedTooFar(start, { x, y })) cancel();
  };

  const opts = { capture: true, passive: true };
  parent.addEventListener(
    "touchstart",
    (e) => {
      // A second finger means play (move + jump), not the hold.
      if (e.touches.length === 1) begin(e.touches[0].clientX, e.touches[0].clientY);
      else cancel();
    },
    opts,
  );
  parent.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length) move(e.touches[0].clientX, e.touches[0].clientY);
    },
    opts,
  );
  parent.addEventListener("touchend", cancel, opts);
  parent.addEventListener("touchcancel", cancel, opts);
  parent.addEventListener("mousedown", (e) => begin(e.clientX, e.clientY), opts);
  window.addEventListener("mousemove", (e) => move(e.clientX, e.clientY), opts);
  window.addEventListener("mouseup", cancel, opts);
}

/** Reload without the old dev params (they'd undo what the panel just did). */
function reload(): void {
  const search = withoutDevParams(location.search);
  if (search === location.search) location.reload();
  else location.replace(location.pathname + search + location.hash);
}

// ── The panel ──────────────────────────────────────────────────────

function buildPanel(close: () => void): HTMLElement {
  const storage = gameStorage();
  const session = sessionStore();
  const preview = isPreview();

  const backdrop = el("div", { id: PANEL_ID, role: "dialog", "aria-label": "Arni dev tools" });
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
  // The game's own listeners (Phaser, the hold) shouldn't see what happens in here.
  for (const type of ["keydown", "keyup", "touchstart", "mousedown"]) backdrop.addEventListener(type, (e) => e.stopPropagation());

  const card = el("div", { class: "dev-card" });
  backdrop.appendChild(card);

  const closeBtn = button("✕", close, "dev-close");
  closeBtn.setAttribute("aria-label", "Close");
  card.appendChild(el("header", {}, [el("h1", {}, ["Arni dev tools"]), closeBtn]));
  card.appendChild(el("p", { class: "dev-status" }, [statusLine(preview)]));

  // Jump to a level.
  const select = el("select", { "aria-label": "Level" }) as HTMLSelectElement;
  const levels = el("optgroup", { label: "Levels" });
  levelsInPlay(preview, true).forEach((l) => levels.appendChild(option(String(l.number), `${l.number}. ${l.name}`, false)));
  const sandboxes = el("optgroup", { label: "Sandboxes" });
  for (const s of DEV_SANDBOXES) {
    const needsPreview = PREVIEW_SANDBOXES.indexOf(s) >= 0;
    sandboxes.appendChild(option(s, needsPreview && !preview ? `${s} (needs preview)` : s, needsPreview && !preview));
  }
  select.appendChild(levels);
  select.appendChild(sandboxes);
  card.appendChild(
    section("Jump to a level", [
      el("div", { class: "dev-row" }, [
        select,
        button("Go", () => {
          queueLevelJump(session, select.value);
          reload();
        }),
      ]),
    ]),
  );

  // The preview save.
  const saveBits: Node[] = [];
  if (!preview) saveBits.push(el("p", { class: "dev-note" }, ["These change the Arni 2 save: turn the preview on first."]));
  const grid = el("div", { class: "dev-grid" });
  for (const a of DEV_SAVE_ACTIONS) {
    const b = button(a.label, () => {
      updatePreviewSave(storage, (s) => applyDevAction(s, a.action));
      reload();
    });
    b.disabled = !preview;
    grid.appendChild(b);
  }
  saveBits.push(grid);

  // Plays the ending (Golden Egg, Rocco, party cards, credits) as if Sky Rex had just been beaten: the next boot opens it.
  const ending = button("Beat Sky Rex (play the ending)", () => {
    queueLevelJump(session, DEV_ENDING_JUMP);
    reload();
  });
  ending.disabled = !preview;
  saveBits.push(ending);

  const decor = el("input", { type: "checkbox" }) as HTMLInputElement;
  decor.checked = showsAllDecor("", session);
  decor.disabled = !preview;
  decor.addEventListener("change", () => {
    setShowAllDecor(session, decor.checked);
    reload();
  });
  saveBits.push(el("label", { class: "dev-check" }, [decor, " Show every decoration and song in the hub (this visit only)"]));

  const reset = button("Reset preview save", () => {
    if (reset.getAttribute("data-armed") !== "yes") {
      reset.setAttribute("data-armed", "yes");
      reset.textContent = "Tap again to reset";
      return;
    }
    resetSave(storage);
    reload();
  }, "dev-danger");
  reset.disabled = !preview;
  saveBits.push(reset);
  card.appendChild(section("Preview save", saveBits));

  card.appendChild(targetSection(preview));

  // The preview flag.
  card.appendChild(
    section("Arni 2 preview", [
      el("p", { class: "dev-note" }, [preview ? "On: unreleased Arni 2 content shows on this device." : "Off: this device plays the live game."]),
      button(preview ? "Turn preview off" : "Turn preview on", () => {
        setPreview(storage, !preview);
        reload();
      }),
    ]),
  );

  card.appendChild(el("p", { class: "dev-hint" }, ["Open: hold the top-left corner, or press `. Close: Esc or ✕."]));
  return backdrop;
}

/**
 * Target times (targetRecorder.ts): switch recording on, then each "Save as
 * target" on an end card lands here as paste-ready lines to hand to Claude
 * for targetTimes.ts.
 */
function targetSection(preview: boolean): HTMLElement {
  const storage = gameStorage();
  const session = sessionStore();
  const bits: Node[] = [];
  const rec = el("input", { type: "checkbox" }) as HTMLInputElement;
  rec.checked = recordsTargets(location.search, session);
  rec.disabled = !preview;
  rec.addEventListener("change", () => setRecording(session, rec.checked));
  bits.push(el("label", { class: "dev-check" }, [rec, " Record target times (this visit only): faster runs (and each level's first) are kept as targets by themselves; “Save as target” under the end card keeps a slower one"]));

  const recorded = loadRecorded(storage);
  const count = Object.keys(recorded).length;
  bits.push(el("p", { class: "dev-note" }, [count ? `${count} recorded on this device. Copy them and send them to Claude to bake into the game.` : "Nothing recorded on this device yet."]));
  const box = el("textarea", { class: "dev-text", rows: "6", readonly: "readonly", "aria-label": "Recorded target times" }) as HTMLTextAreaElement;
  box.value = exportTargets(recorded);
  box.addEventListener("focus", () => box.select());
  bits.push(box);

  const copy = button("Copy", () => {
    const done = (ok: boolean) => {
      copy.textContent = ok ? "Copied!" : "Select the text and copy it";
    };
    const text = box.value;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true), () => done(copyBySelection(box)));
    } else {
      done(copyBySelection(box));
    }
  });
  const clear = button("Clear recorded times", () => {
    if (clear.getAttribute("data-armed") !== "yes") {
      clear.setAttribute("data-armed", "yes");
      clear.textContent = "Tap again to clear";
      return;
    }
    clearRecorded(storage);
    box.value = "";
    clear.textContent = "Cleared";
    clear.disabled = true;
  }, "dev-danger");
  copy.disabled = !count;
  clear.disabled = !count;
  bits.push(el("div", { class: "dev-grid" }, [copy, clear]));
  return section("Target times", bits);
}

/** Older Safari has no async clipboard: select the text and use the old copy command. */
function copyBySelection(box: HTMLTextAreaElement): boolean {
  box.focus();
  box.select();
  box.setSelectionRange(0, box.value.length);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  }
}

function statusLine(preview: boolean): string {
  const build = import.meta.env.DEV ? "dev server" : "live build";
  if (!preview) return `Preview off · ${build}`;
  const s = loadPreviewSave(gameStorage());
  return [`Preview on`, s.goatModeOn ? "goat mode on" : "goat mode off", s.goatKeepFound ? "Goat Keep found" : "Goat Keep hidden", build].join(" · ");
}

// ── DOM helpers ────────────────────────────────────────────────────

function el(tag: string, attrs: Record<string, string> = {}, children: (Node | string)[] = []): HTMLElement {
  const e = document.createElement(tag);
  for (const k of Object.keys(attrs)) e.setAttribute(k, attrs[k]);
  for (const c of children) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  return e;
}

function button(label: string, onClick: () => void, cls = ""): HTMLButtonElement {
  const b = el("button", { type: "button", class: ("dev-btn " + cls).trim() }, [label]) as HTMLButtonElement;
  b.addEventListener("click", onClick);
  return b;
}

function option(value: string, label: string, disabled: boolean): HTMLOptionElement {
  const o = el("option", { value }, [label]) as HTMLOptionElement;
  o.disabled = disabled;
  return o;
}

function section(title: string, children: Node[]): HTMLElement {
  return el("section", {}, [el("h2", {}, [title]), ...children]);
}

function injectStyles(): void {
  if (document.getElementById(PANEL_ID + "-style")) return;
  const style = el("style", { id: PANEL_ID + "-style" });
  // Safari 12: no `inset`, no flex `gap`, comma rgba() only.
  style.textContent = `
#${PANEL_ID} {
  position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 90;
  display: flex; align-items: center; justify-content: center;
  background: rgba(15, 20, 40, 0.7);
  font: 15px/1.35 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  touch-action: auto; user-select: text; -webkit-user-select: text;
}
#${PANEL_ID} .dev-card {
  width: 92%; max-width: 460px; max-height: 92%; overflow: auto; -webkit-overflow-scrolling: touch;
  padding: 14px 16px; border-radius: 12px; border: 3px solid #ff4f7b;
  background: #2a2350; color: #fff;
}
#${PANEL_ID} header { display: flex; align-items: center; justify-content: space-between; }
#${PANEL_ID} h1 { font-size: 18px; }
#${PANEL_ID} h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: #ffd36a; margin: 14px 0 6px; }
#${PANEL_ID} .dev-status { margin-top: 4px; color: #c9c2ee; font-size: 13px; }
#${PANEL_ID} .dev-note { color: #c9c2ee; font-size: 13px; margin-bottom: 6px; }
#${PANEL_ID} .dev-hint { margin-top: 14px; color: #8f87bd; font-size: 12px; }
#${PANEL_ID} .dev-row { display: flex; }
#${PANEL_ID} .dev-row select { flex: 1; margin-right: 8px; min-width: 0; }
#${PANEL_ID} .dev-grid { display: flex; flex-wrap: wrap; margin: 0 -3px; }
#${PANEL_ID} .dev-grid .dev-btn { flex: 1 1 40%; margin: 3px; }
#${PANEL_ID} select, #${PANEL_ID} .dev-btn {
  font: inherit; padding: 8px 10px; border-radius: 8px; border: 2px solid #6b5fb0;
  background: #3a2f66; color: #fff;
}
#${PANEL_ID} .dev-btn { cursor: pointer; }
#${PANEL_ID} .dev-btn:disabled { opacity: 0.4; cursor: default; }
#${PANEL_ID} .dev-close { border: 0; background: none; font-size: 20px; padding: 4px 8px; }
#${PANEL_ID} .dev-danger { margin-top: 8px; border-color: #ff4f7b; }
#${PANEL_ID} .dev-danger[data-armed="yes"] { background: #ff4f7b; }
#${PANEL_ID} .dev-check { display: block; margin-top: 8px; font-size: 14px; }
#${PANEL_ID} .dev-text {
  display: block; width: 100%; box-sizing: border-box; margin-bottom: 6px; padding: 6px 8px;
  font: 12px/1.4 Menlo, Consolas, monospace; color: #fff; background: #1b1433;
  border: 2px solid #6b5fb0; border-radius: 8px; resize: vertical;
}
`;
  document.head.appendChild(style);
}
