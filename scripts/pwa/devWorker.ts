/**
 * `pnpm preview` and `pnpm dev` share a port, and Arni's worker always opens
 * its saved page, so after a preview the dev server would never be seen: only
 * the old build. This answers the worker's own update check with a worker that
 * removes itself and reloads the page from the dev server.
 */
/** Astro takes the base path off the address before plugins see it. */
const WORKER_PATHS = ["/arni/sw.js", "/superior-series/arni/sw.js"];

const REMOVE_ITSELF = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith("arni-")).map((name) => caches.delete(name)));
      const pages = await self.clients.matchAll({ type: "window" });
      await self.registration.unregister();
      // Not awaited: a page can't finish loading while its worker is still activating.
      for (const page of pages) page.navigate(page.url);
    })(),
  );
});
`;

interface DevResponse {
  setHeader(name: string, value: string): unknown;
  end(body: string): unknown;
}

export function serveDevWorker(req: { url?: string | undefined }, res: DevResponse, next: () => void): void {
  if (!WORKER_PATHS.includes(req.url?.split("?")[0] ?? "")) return next();
  res.setHeader("Content-Type", "text/javascript");
  res.setHeader("Cache-Control", "no-store");
  res.end(REMOVE_ITSELF);
}

/** Vite plugin, dev server only. */
export function arniDevWorker() {
  return {
    name: "arni-dev-worker",
    apply: "serve" as const,
    configureServer(server: { middlewares: { use(handler: typeof serveDevWorker): unknown } }) {
      server.middlewares.use(serveDevWorker);
    },
  };
}
