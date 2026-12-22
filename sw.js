// The offline screen of the installed app (and of the site in a browser): when a page cannot be loaded
// because there is no internet, offline.html is shown instead of the browser's error page.
//
// Nothing else is kept or answered here, on purpose: every page, script and drill always comes fresh
// from the server, so a new version on GitHub reaches players at once, and sign-in, payments and /api
// are never touched. Do not add drill files to this cache without a plan for updating them.
//
// To switch this off again, do NOT just delete the file: browsers that have it keep it. Replace the
// contents with:  self.addEventListener('install', () => self.skipWaiting());
//                 self.addEventListener('activate', () => self.registration.unregister());
const CACHE = 'qbsense-offline-v1';   // raise the number after changing offline.html
const OFFLINE = '/offline.html';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE, { cache: 'reload' }))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('qbsense-offline-') && name !== CACHE) await caches.delete(name);
    // The browser starts loading the page while this script wakes up, so pages do not open slower.
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  // Only whole pages opened in the window. Scripts, pictures, videos, /api and the 3D view inside a
  // drill (a frame) go straight to the network as if this file did not exist.
  if (request.mode !== 'navigate' || request.destination !== 'document' || request.method !== 'GET') return;
  if (new URL(request.url).pathname.startsWith('/api/')) return;
  event.respondWith((async () => {
    try {
      return (await event.preloadResponse) || (await fetch(request));
    } catch (error) {
      return (await caches.match(OFFLINE)) || Response.error();
    }
  })());
});
