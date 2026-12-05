const shell = "ponto-shell-v1";
const assets = ["/offline.html", "/icone-192.png", "/icone-512.png"];
self.addEventListener("install", event => event.waitUntil(caches.open(shell).then(cache => cache.addAll(assets))));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("ponto-shell-") && k !== shell).map(k => caches.delete(k))))));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === "navigate") event.respondWith(fetch(event.request).catch(() => caches.match("/offline.html")));
});
