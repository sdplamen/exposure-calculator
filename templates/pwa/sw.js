// Service worker: keeps the app usable with no network.
// Rendered by Django so the hashed static file names (and thus the cache) change on every deploy.
const CACHE = "exposure-{{ version }}";
const PAGES = ["/", "/about/"];
const ASSETS = {{ assets|safe }};

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([...PAGES, ...ASSETS])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/admin") || url.pathname.startsWith("/api")) return;

  if (req.mode === "navigate") {
    // Pages: network first (fresh when online), cached copy when offline.
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Only cache the plain page, not one with a result for some other settings in it
          if (res.ok && !url.search) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(url.pathname)) || caches.match("/"))
    );
    return;
  }

  // Static files have hashed names, so a cached copy is always correct.
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
