const CACHE_NAME = "befriend-v2.6.4";
const NETWORK_TIMEOUT_MS = 2500;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./decks.js",
  "./editions.js",
  "./app.js",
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
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Same-origin app files: Network-first with 2.5s timeout so iOS PWAs never hang
  // on a stalled wake-up connection, falling back immediately to cache.
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetchWithTimeout(req, NETWORK_TIMEOUT_MS)
        .then(resp => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return resp;
        })
        .catch(() =>
          caches.match(req).then(cached => {
            if (cached) return cached;
            if (req.mode === "navigate") {
              return caches.match("./index.html").then(idx => idx || caches.match("./"));
            }
            return new Response("", { status: 503, statusText: "Offline" });
          })
        )
    );
  }
});
