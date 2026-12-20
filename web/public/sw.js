const CACHE = "vss-v1";
const PRECACHE = ["/icons/icon.svg", "/icons/icon-192.png", "/manifest.webmanifest", "/__spa-fallback.html"];
const BYPASS_HOSTS = [
  "supabase.co",
  "razorpay.com",
  "sentry.io",
  "google-analytics.com",
  "googletagmanager.com",
  "cloudflareinsights.com",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => Promise.allSettled(PRECACHE.map((u) => cache.add(u)))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept cross-origin APIs / analytics / payments
  if (url.origin !== self.location.origin || BYPASS_HOSTS.some((h) => url.hostname.endsWith(h))) {
    return;
  }

  // Cache-first for hashed assets & icons
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Network-first for HTML navigations, falling back to cached page or SPA shell
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          return (
            (await caches.match(req)) ||
            (await caches.match("/__spa-fallback.html")) ||
            (await caches.match("/")) ||
            new Response("Offline", { status: 503 })
          );
        }),
    );
  }
});
