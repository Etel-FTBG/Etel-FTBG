// ETEL AI service worker. It keeps nothing: every page and answer comes from the server.
// It only clears what the old app saved on this phone.
const CACHE = 'etel-ai-v16';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
