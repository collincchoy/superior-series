/**
 * catan-sw.js — Service Worker for Catan: Cities & Knights PWA
 *
 * Network-first for HTML navigation.
 * Cache-first for hashed assets (JS, CSS, images).
 */

const CACHE_NAME = "catan-v1";

const PRECACHE_URLS = [
  "/superior-series/catan/",
  "/superior-series/catan-manifest.json",
  "/superior-series/catan-icons/icon-192.png",
  "/superior-series/catan-icons/icon-512.png",
  "/superior-series/catan-icons/icon-maskable-512.png",
  "/superior-series/catan-icons/icon-192.svg",
  "/superior-series/catan-icons/icon-512.svg",
  "/superior-series/catan-icons/apple-touch-icon.png",
];

// Install: precache shell
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)),
  );
  self.skipWaiting();
});

// Activate: delete old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          // Only our own old caches: other apps on this site (Arni) keep theirs.
          keys
            .filter((k) => k.startsWith("catan-") && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      ),
  );
  self.clients.claim();
});

// Fetch: network-first for navigation, cache-first for own assets
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Own origin
  if (url.origin === self.location.origin) {
    // Network-first for navigation (HTML pages) so Cmd+R always gets fresh content,
    // and for the manifest, whose URL isn't hashed: cache-first would pin installed
    // users to an old one (icons, id) forever.
    const isManifest = url.pathname.endsWith("/catan-manifest.json");
    if (event.request.mode === "navigate" || isManifest) {
      event.respondWith(
        fetch(event.request)
          .then((response) => {
            // Only cache good responses: a 404/5xx must not replace the last good copy.
            if (response.ok) {
              const clone = response.clone();
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(event.request, clone));
            }
            return response;
          })
          .catch(() => caches.match(event.request)),
      );
      return;
    }
    // Cache-first for hashed assets (JS, CSS, images) — safe since Astro content-hashes filenames
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(event.request, clone));
          }
          return response;
        });
      }),
    );
  }
});
