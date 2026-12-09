import { describe, it, expect } from "vitest";
import { renderGuideBody, escapeHtml } from "../../lib/pwa/installGuideHtml.js";
import { installGuideContent } from "../../lib/pwa/installGuideContent.js";

describe("escapeHtml", () => {
  it("escapes markup in app-supplied text", () => {
    expect(escapeHtml(`Catan <C&K> "x" 'y'`)).toBe("Catan &lt;C&amp;K&gt; &quot;x&quot; &#39;y&#39;");
  });
});

describe("renderGuideBody", () => {
  it("draws numbered steps with inline browser glyphs", () => {
    const html = renderGuideBody(installGuideContent("ios-safari", false));
    expect(html.match(/<li class="install-guide__step"/g)).toHaveLength(3);
    expect(html).toContain('data-glyph="share"');
    expect(html).toContain("<svg");
    expect(html).toContain("<strong>Add to Home Screen</strong>");
  });

  it("renders the native case as one Install button", () => {
    const html = renderGuideBody(installGuideContent("android", true));
    expect(html).toContain('data-action="install"');
    expect(html).not.toContain("install-guide__step");
  });

  it("adds a copy-link button where the browser can't install", () => {
    expect(renderGuideBody(installGuideContent("in-app", false))).toContain('data-action="copy"');
    expect(renderGuideBody(installGuideContent("ios-safari", false))).not.toContain('data-action="copy"');
  });
});
