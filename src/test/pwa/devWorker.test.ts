import { describe, expect, it } from "vitest";
import { arniDevWorker, serveDevWorker } from "../../../scripts/pwa/devWorker.js";

/** What the dev server answers for a URL, or null when it passes the request on. */
function answer(url: string | undefined): { type: string | undefined; body: string } | null {
  let result: { type: string | undefined; body: string } | null = null;
  let type: string | undefined;
  let passedOn = false;
  serveDevWorker(
    { url },
    {
      setHeader: (name, value) => {
        if (name === "Content-Type") type = value;
      },
      end: (body) => {
        result = { type, body };
      },
    },
    () => {
      passedOn = true;
    },
  );
  expect(passedOn).toBe(result === null);
  return result;
}

describe("Arni's worker under pnpm dev", () => {
  it("replaces a production worker left by pnpm preview with one that removes itself", () => {
    const worker = answer("/superior-series/arni/sw.js");
    expect(worker?.type).toBe("text/javascript");
    expect(worker?.body).toContain("registration.unregister()");
    expect(answer("/superior-series/arni/sw.js?t=1")).not.toBeNull();
  });

  it("answers when Astro has already taken the base path off the address", () => {
    expect(answer("/arni/sw.js")).not.toBeNull();
  });

  it("only clears Arni's caches", () => {
    expect(answer("/superior-series/arni/sw.js")?.body).toContain('startsWith("arni-")');
  });

  it("leaves every other request alone", () => {
    for (const url of ["/superior-series/arni/", "/superior-series/catan-sw.js", "/superior-series/arni/sw.js.map", "/arni/", "/other/arni/sw.js", undefined]) {
      expect(answer(url), url).toBeNull();
    }
  });

  it("runs only on the dev server, never in a build", () => {
    expect(arniDevWorker().apply).toBe("serve");
  });
});
