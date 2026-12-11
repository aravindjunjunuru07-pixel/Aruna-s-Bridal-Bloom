/* ==========================================================================
   Aruna's Bridal Bloom — Progressive Web App Service Worker
   Enables installability, fast asset delivery, and offline shell fallback.
   ========================================================================== */

const SHELL_CACHE = "abb-pwa-shell-v1";
const MEDIA_CACHE = "abb-pwa-media-v1";

const PRECACHE_URLS = [
  "/home/index.html",
  "/home/home.css",
  "/home/home.js",
  "/package/index.html",
  "/package/package.css",
  "/package/package.js",
  "/assets/css/theme.css",
  "/assets/css/booking-widget.css",
  "/assets/js/app-config.js",
  "/assets/js/session-ui.js",
  "/assets/js/booking-widget.js",
  "/assets/js/site-search.js",
  "/assets/js/pwa-install.js",
  "/assets/images/icon-192.png",
  "/assets/images/icon-512.png",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: "reload" })).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  const keep = new Set([SHELL_CACHE, MEDIA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => (keep.has(key) ? null : caches.delete(key)))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

async function networkFirst(request, cacheName, fallbackUrl) {
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone()).catch(() => null);
    }
    return response;
  } catch {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (fallbackUrl) {
      const fallback = await caches.match(fallbackUrl, { ignoreSearch: true });
      if (fallback) return fallback;
    }
    throw new Error("Offline and not cached");
  }
}

async function cacheFirstMedia(request) {
  const cached = await caches.match(request);
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok && response.type === "basic") {
        caches
          .open(MEDIA_CACHE)
          .then((cache) => cache.put(request, response.clone()))
          .catch(() => null);
      }
      return response;
    })
    .catch(() => null);

  return cached || (await networkPromise) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept or cache API calls or admin data
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    if (url.pathname.startsWith("/admin")) {
      event.respondWith(fetch(request).catch(() => caches.match("/home/index.html")));
      return;
    }
    event.respondWith(networkFirst(request, SHELL_CACHE, "/home/index.html"));
    return;
  }

  if (url.pathname.startsWith("/assets/images/")) {
    event.respondWith(cacheFirstMedia(request));
    return;
  }

  if (
    url.pathname.endsWith(".css") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".webmanifest")
  ) {
    event.respondWith(networkFirst(request, SHELL_CACHE));
  }
});
