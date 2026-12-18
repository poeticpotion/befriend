const CACHE_NAME = "befriend-v2.6.10";
const NETWORK_TIMEOUT_MS = 3500;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=2.6.10",
  "./decks.js?v=2.6.10",
  "./editions.js?v=2.6.10",
  "./app.js?v=2.6.10",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

function fetchWithTimeout(req, timeoutMs) {
  if (typeof AbortController === "undefined") {
    return fetch(req);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(req, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.allSettled(CORE_ASSETS.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith("befriend-") && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Never cache live Gemini API requests
  if (url.hostname === "generativelanguage.googleapis.com") return;

  // Always bypass cache for explicit live update checks (?nocache=...) or sw.js
  if (url.origin === self.location.origin && (url.searchParams.has("nocache") || url.pathname.endsWith("/sw.js"))) {
    event.respondWith(fetch(req, { cache: "no-store" }));
    return;
  }

  // Cache-first with background refresh for Google Fonts (offline typography)
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match(req).then(cached => {
          const networkFetch = fetch(req)
            .then(resp => {
              if (resp && (resp.ok || resp.type === "opaque")) {
                cache.put(req, resp.clone());
              }
              return resp;
            })
            .catch(() => cached);
          if (cached) {
            event.waitUntil(networkFetch);
            return cached;
          }
          return networkFetch;
        })
      )
    );
    return;
  }

  // Same-origin app files: Stale-While-Revalidate so iOS PWAs boot instantaneously
  // from cache (~5ms, no white network stall) while refreshing silently in the background.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match(req).then(cached => {
          const networkUpdate = fetchWithTimeout(req, NETWORK_TIMEOUT_MS)
            .then(resp => {
              if (resp && resp.ok) {
                cache.put(req, resp.clone());
              }
              return resp;
            })
            .catch(() => null);

          if (cached) {
            event.waitUntil(networkUpdate);
            return cached;
          }

          return networkUpdate.then(resp => {
            if (resp) return resp;
            if (req.mode === "navigate") {
              return cache.match("./index.html").then(idx => idx || cache.match("./"));
            }
            return new Response("", { status: 503, statusText: "Offline" });
          });
        })
      )
    );
  }
});
