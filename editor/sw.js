// The editor moved to new.bonney.cc. This replaces the old editor's service
// worker: it clears the old caches and unregisters itself. Drafts (in
// IndexedDB) are left for /editor/ to move across.

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        for (const key of await caches.keys()) await caches.delete(key);
        await self.registration.unregister();
    })());
});
