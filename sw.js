const version = "8cf32a7b99352d9a";
const files = [{"path":"index.html","integrity":"sha256-DqRUs3fG35GhRSGHDyftZqPuUorWffQQdhFLJcJwst4="},{"path":"assets/index-ClwGnH-e.js","integrity":"sha256-G0JOtjIPHyIyFUNEfU5+sDC2kxkgVnfqDu1cH+xQY24="},{"path":"assets/index-Dvav0qS0.css","integrity":"sha256-cxjTioXs27U0poHUWZvkNXjFQtG8LWp//l988lDgNGA="},{"path":"favicon.svg","integrity":"sha256-GPfzDlOA39GWVQpAqIxaqaBi5JXYtdeOeL/bRCvc0F8="},{"path":"arrival-crayon.webp","integrity":"sha256-qqcSRM04uGjdmPnHZVZ3DD+iJkY4EoOfX+43UcrN/fA="},{"path":"crayon-star.webp","integrity":"sha256-Perqc4xAnv6Tnhgs2Llgiahn0b5gPWrQJTQcwChhzg0="},{"path":"orbit-comet.webp","integrity":"sha256-4c2t7VakdyuJBwONbOEyfqoGrN/r6Bp8ZK4JQjGIEtk="},{"path":"orbit-crescent.webp","integrity":"sha256-fDlIr+1CiW7eRA52FHYsoXPAMnwMqmcDDo5K7wMJU1I="},{"path":"orbit-grain.webp","integrity":"sha256-v8ez5PhfPcrnK2HLbWLJXh9cSynnWkqVCgXbi9cUI3E="},{"path":"orbit-saturn.webp","integrity":"sha256-rizv5neBhi/LIekIWPwHDXF6XK1OKoR7B8L3kBa6sdo="},{"path":"orbit-violet.webp","integrity":"sha256-v4sMZf0GzsxRZfjQTRHJGmjT8lk4chDeQABRb7igq3Y="}];
/* global files, version, self, caches, Request, URL, Response, fetch, AbortController */
// The guest build injects exact public paths and their digests from the same release.
const scope = new URL(self.registration.scope);
const cachePrefix = 'ldw-guest-shell:' + scope.pathname + ':';
const cacheName = cachePrefix + version;
const shell = new URL('index.html', scope).href;
const publicFiles = new Set(files.map(file => new URL(file.path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // addAll is atomic. A failed update leaves the installed shell available.
    await cache.addAll(files.map(file => new Request(new URL(file.path, scope), {
      credentials:'omit', redirect:'error', cache:'reload', integrity:file.integrity,
    })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(cachePrefix) && key !== cacheName);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function openAlbum(request) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(request, {signal:controller.signal});
    if (response.status < 500) return response;
    const cache = await caches.open(cacheName);
    return (await cache.match(shell)) || response;
  } catch (err) {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(shell);
    if (saved) return saved;
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('Authorization') || request.headers.has('Range')) return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  if (request.mode === 'navigate') {
    const album = url.pathname === scope.pathname || url.pathname === new URL(shell).pathname;
    // Only public versioned start URLs use the shell. Account links and other pages pass through.
    if (album && [...url.searchParams.keys()].every(key => key === 'v')) {
      event.respondWith(openAlbum(request));
    }
  } else if (publicFiles.has(url.href) && url.href !== shell) {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(url.href)).then(saved => saved || fetch(request)));
  }
});
