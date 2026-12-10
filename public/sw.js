// Replaced by the Vite build plugin. Do not edit generated dist/sw.js.
// This script is loaded exclusively in the Service Worker global scope.
const serviceWorker = /** @type {ServiceWorkerGlobalScope & typeof globalThis} */ (self);
const VERSION = "__BUILD_ID__";
/** @type {string[]} */
const PRECACHE_ASSETS = [];
const STATIC_CACHE = `henteko-static-${VERSION}`;
const HTML_CACHE = `henteko-html-${VERSION}`;
const STATIC_ASSETS = [
  ...new Set([
    "/",
    "/index.html",
    "/manifest.webmanifest",
    "/assets/bg-studio.webp",
    "/assets/header-logo.webp",
    "/icons/apple-touch-icon.png",
    "/icons/favicon.ico",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
    "/icons/icon-512-maskable.png",
    "/icons/og-1200x630.jpg",
    "/robots.txt",
    "/sitemap.xml",
    ...PRECACHE_ASSETS,
  ]),
];

serviceWorker.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS)),
      caches.open(HTML_CACHE).then((cache) => cache.add("/index.html")),
    ]),
  );
});
serviceWorker.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                /^(henteko-static-|henteko-html-)/.test(key) &&
                ![STATIC_CACHE, HTML_CACHE].includes(key),
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => serviceWorker.clients.claim()),
  );
});
serviceWorker.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== serviceWorker.location.origin) {
    return;
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    return;
  }

  if (request.mode === "navigate") {
    // Keep the installed HTML paired with this worker's precached assets.
    event.respondWith(
      fetch(request).catch(async () => {
        if (["/", "/index.html", "/words-audio-check"].includes(url.pathname)) {
          return (await (await caches.open(HTML_CACHE)).match("/index.html")) || Response.error();
        }
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(url.pathname);
        if (cached) {
          return cached;
        }
        const notFound = await cache.match("/404.html");
        return notFound
          ? new Response(notFound.body, { status: 404, headers: notFound.headers })
          : Response.error();
      }),
    );
    return;
  }
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cacheKey = url.pathname;
        const cached = await cache.match(cacheKey, { ignoreVary: true });
        if (cached) {
          return cached;
        }

        const res = await fetch(request);
        if (res.ok) {
          event.waitUntil(cache.put(cacheKey, res.clone()));
        }
        return res;
      })(),
    );
    return;
  }

  if (
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/robots.txt" ||
    url.pathname === "/sitemap.xml"
  ) {
    event.respondWith(
      caches.match(url.pathname, { ignoreVary: true }).then((cached) => cached || fetch(request)),
    );
  }
});
