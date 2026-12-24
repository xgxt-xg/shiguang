// VERSION, FILES and COVERS are generated from this build's output.
const scope = self.registration.scope;
const prefix = "shiguang:" + scope + ":";
const name = prefix + VERSION;
const assets = new Set(FILES.map((file) => new URL(file, scope).href));
const covers = new Set(COVERS.map((file) => new URL(file, scope).href));
const index = new URL("index.html", scope).href;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      // Pages redirects /index.html to /. Never serve a redirected response for navigation.
      const html = await fetch(scope, { cache: "reload" });
      if (!html.ok || html.redirected) throw Error("无法缓存入口页");
      await cache.put(index, html);
      await cache.addAll(
        [...assets]
          .filter((url) => url !== index)
          .map((url) => new Request(url, { cache: "reload" })),
      );
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(prefix) && k !== name)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const path = req.url.split("?")[0];
  const key = path === scope ? index : path;
  if (covers.has(key)) {
    event.respondWith(cover(key));
    return;
  }
  if (!assets.has(key)) return;
  event.respondWith(
    caches
      .open(name)
      .then((cache) => cache.match(key))
      .then((response) => response ?? fetch(req)),
  );
});

async function cover(url) {
  const cache = await caches.open(name);
  const hit = await cache.match(url);
  if (hit) return hit;
  const response = await fetch(url);
  if (
    response.ok &&
    !response.redirected &&
    response.headers.get("content-type")?.startsWith("image/")
  ) {
    try {
      await cache.put(url, response.clone());
    } catch {
      /* Display even when quota is exhausted. */
    }
  }
  return response;
}
// Requests before the very first controller claim did not pass through fetch.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "seen-covers" || !Array.isArray(event.data.urls))
    return;
  const seen = new Set(event.data.urls.filter((url) => covers.has(url)));
  event.waitUntil(Promise.allSettled([...seen].map(cover)));
});
