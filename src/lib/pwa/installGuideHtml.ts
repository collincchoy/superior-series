import type { GuideContent, Glyph, Segment } from "./installGuideContent.js";

const SVG_OPEN =
  '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';

/** Inline glyphs matching the real browser buttons (from nats-hunt), not screenshots that go stale. */
const GLYPHS: Record<Glyph, string> = {
  share:
    '<path d="M8 8.5H6.5a1.5 1.5 0 0 0-1.5 1.5v9a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-9a1.5 1.5 0 0 0-1.5-1.5H16"/><path d="M12 14V3M8.5 6.5L12 3l3.5 3.5"/>',
  "more-h":
    '<circle cx="5.5" cy="12" r="0.9" fill="currentColor"/><circle cx="12" cy="12" r="0.9" fill="currentColor"/><circle cx="18.5" cy="12" r="0.9" fill="currentColor"/>',
  "more-v":
    '<circle cx="12" cy="5.5" r="0.9" fill="currentColor"/><circle cx="12" cy="12" r="0.9" fill="currentColor"/><circle cx="12" cy="18.5" r="0.9" fill="currentColor"/>',
  "page-menu": '<path d="M4 7h16M4 12h16M4 17h10"/>',
  "add-to-home": '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8.5v7M8.5 12h7"/>',
};

const GLYPH_LABELS: Record<Glyph, string> = {
  share: "Share",
  "more-h": "More",
  "more-v": "Menu",
  "page-menu": "Page menu",
  "add-to-home": "Add to Home Screen",
};

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function segment(s: Segment): string {
  if (typeof s === "string") return escapeHtml(s);
  if ("b" in s) return `<strong>${escapeHtml(s.b)}</strong>`;
  return `<span class="install-guide__glyph" data-glyph="${s.glyph}" role="img" aria-label="${GLYPH_LABELS[s.glyph]}">${SVG_OPEN}${GLYPHS[s.glyph]}</svg></span>`;
}

/** The platform-specific middle of the guide (everything between the intro and the after-install note). */
export function renderGuideBody(content: GuideContent): string {
  if (content.kind === "native") {
    return (
      '<button type="button" class="install-guide__install" data-action="install">Install app</button>' +
      '<p class="install-guide__note install-guide__center">Then tap Install when your device asks.</p>'
    );
  }
  let html = "";
  if (content.lead) html += `<p class="install-guide__lead">${escapeHtml(content.lead)}</p>`;
  if (content.steps.length > 0) {
    html += '<ol class="install-guide__steps">';
    content.steps.forEach((step, i) => {
      html +=
        `<li class="install-guide__step"><span class="install-guide__num" aria-hidden="true">${i + 1}</span>` +
        `<span class="install-guide__text">${step.map(segment).join("")}</span></li>`;
    });
    html += "</ol>";
  }
  if (content.note) html += `<p class="install-guide__note">${escapeHtml(content.note)}</p>`;
  if (content.copyLink) {
    html += '<button type="button" class="install-guide__copy" data-action="copy">Copy link</button>';
  }
  return html;
}
