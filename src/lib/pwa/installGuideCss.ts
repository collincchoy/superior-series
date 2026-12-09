/**
 * Default look for <install-guide>. Every colour, font and radius reads a
 * `--install-*` custom property with a fallback, so a game themes the guide by
 * setting those on the element or any ancestor (and can override the
 * `install-guide__*` classes outright). Defaults are only fallbacks, never
 * declared on the element, so an ancestor's theme always wins.
 *
 * Safari 12 safe: no `inset`, no flex `gap`, no space-separated rgb().
 */
export const INSTALL_GUIDE_CSS = `
install-guide { display: inline-block; }
.install-guide__button {
  font: inherit; font-family: var(--install-button-font, inherit); cursor: pointer;
  padding: 0.5em 1em; border-radius: var(--install-radius, 10px);
  border: 2px solid var(--install-button-border, var(--install-border, rgba(0, 0, 0, 0.2)));
  background: var(--install-button-bg, var(--install-accent, #2563eb));
  color: var(--install-button-fg, var(--install-accent-fg, #fff));
}
.install-guide__button[hidden], .install-guide__backdrop[hidden] { display: none; }
dialog.install-guide__dialog {
  box-sizing: border-box; width: calc(100% - 32px); max-width: 420px; max-height: none;
  margin: auto; padding: 0; border: 0; background: transparent; color: inherit; overflow: visible;
}
.install-guide__dialog::backdrop { background: var(--install-backdrop, rgba(0, 0, 0, 0.55)); }
.install-guide__dialog .install-guide__panel { max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); }
.install-guide__backdrop {
  position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: var(--install-z, 1000);
  display: flex; align-items: center; justify-content: center; padding: 16px;
  background: var(--install-backdrop, rgba(0, 0, 0, 0.55));
}
.install-guide__panel {
  box-sizing: border-box; width: 100%; max-width: 420px; max-height: 100%;
  overflow: auto; -webkit-overflow-scrolling: touch; padding: 20px;
  border-radius: var(--install-panel-radius, 16px);
  border: var(--install-panel-border, 0 solid transparent);
  background: var(--install-bg, #fff); color: var(--install-fg, #1a1a1a);
  box-shadow: var(--install-shadow, 0 10px 40px rgba(0, 0, 0, 0.35));
  font-family: var(--install-font, inherit); font-size: 16px; line-height: 1.45;
  text-align: left; outline: none;
}
.install-guide__title {
  margin: 0 0 8px; font-size: 1.3em; line-height: 1.2;
  font-family: var(--install-title-font, inherit); color: var(--install-title-color, inherit);
}
.install-guide__intro, .install-guide__lead { margin: 0 0 12px; }
.install-guide__steps { list-style: none; margin: 0 0 12px; padding: 0; }
.install-guide__step { display: flex; align-items: flex-start; margin: 0 0 10px; }
.install-guide__num {
  flex: 0 0 auto; display: flex; align-items: center; justify-content: center;
  width: 1.75em; height: 1.75em; margin-right: 0.75em; border-radius: 50%; font-weight: 700;
  background: var(--install-accent, #2563eb); color: var(--install-accent-fg, #fff);
}
.install-guide__text { flex: 1 1 auto; padding-top: 0.15em; }
.install-guide__glyph {
  display: inline-flex; align-items: center; justify-content: center; vertical-align: middle;
  width: 1.75em; height: 1.75em; margin: 0 0.15em; border-radius: 8px; font-size: 1.1em;
  border: 2px solid var(--install-border, rgba(0, 0, 0, 0.2));
  background: var(--install-glyph-bg, transparent);
}
.install-guide__note, .install-guide__after {
  margin: 0 0 12px; font-size: 0.9em; color: var(--install-muted, #555);
}
.install-guide__after {
  margin: 12px 0 0; padding-top: 12px;
  border-top: 2px solid var(--install-border, rgba(0, 0, 0, 0.2));
}
.install-guide__center { text-align: center; }
.install-guide__install, .install-guide__copy {
  display: block; box-sizing: border-box; width: 100%; margin: 8px 0 0; padding: 0.7em 1em;
  font: inherit; cursor: pointer; border-radius: var(--install-radius, 10px);
}
.install-guide__install {
  border: 0; font-weight: 700; font-size: 1.1em;
  background: var(--install-accent, #2563eb); color: var(--install-accent-fg, #fff);
}
.install-guide__copy {
  background: transparent; color: inherit;
  border: 2px solid var(--install-border, rgba(0, 0, 0, 0.2));
}
.install-guide__close {
  position: sticky; top: 0; float: right; z-index: 1;
  width: 40px; height: 40px; margin: -10px -10px 0 8px; padding: 0;
  font: inherit; font-size: 28px; line-height: 1; cursor: pointer; border-radius: var(--install-radius, 10px);
  background: transparent; color: inherit; border: 2px solid var(--install-border, rgba(0, 0, 0, 0.2));
}
.install-guide__title { margin-right: 36px; }
`;
