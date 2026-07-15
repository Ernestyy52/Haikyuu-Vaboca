const CACHE_NAME = "haikyu-card-arena-v3-vobaco-break";
const scopeUrl = new URL(self.registration.scope);
const scopePath = scopeUrl.pathname;
const APP_SHELL = [
  scopePath,
  new URL("manifest.webmanifest", self.registration.scope).pathname,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const apiPath = new URL("api/", self.registration.scope).pathname;
  if (request.method !== "GET" || new URL(request.url).pathname.startsWith(apiPath)) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match(scopePath)))
  );
});
