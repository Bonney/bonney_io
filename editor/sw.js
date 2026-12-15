// Service worker for the phone editor. Network first (so the preview always
// uses the latest site CSS and layout when online), falling back to the cache
// when offline. Never touches GitHub API requests.

const CACHE = 'bonney-editor-v2';

const SHELL = [
    '/editor/',
    '/editor/editor.css',
    '/editor/editor.js',
    '/editor/manifest.webmanifest',
    '/editor/icons/icon-192.png',
    '/editor/icons/icon-512.png',
    '/editor/preview.html',
    '/src/web-components/toc.js',
    'https://cdn.jsdelivr.net/npm/markdown-it@14.1.0/dist/markdown-it.min.js',
];

// Other hosts whose files the editor or preview page load.
const CACHEABLE_HOSTS = new Set([
    self.location.host,
    'cdn.jsdelivr.net',
    'fonts.googleapis.com',
    'fonts.gstatic.com',
]);

self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await Promise.all(SHELL.map((url) =>
            fetch(url, { mode: new URL(url, self.location).host === self.location.host ? 'same-origin' : 'cors', cache: 'reload' })
                .then((res) => res.ok && cache.put(url, res))
                .catch(() => {})));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (!CACHEABLE_HOSTS.has(url.host)) return;

    // The site adds ?v=<build time> to its stylesheets; cache same-origin
    // files by path alone so each deploy replaces the entry, not adds one.
    const key = url.host === self.location.host ? url.origin + url.pathname : request;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE);
        try {
            const response = await fetch(request);
            if (response.ok || response.type === 'opaque') cache.put(key, response.clone());
            return response;
        } catch (err) {
            const cached = await cache.match(key);
            if (cached) return cached;
            throw err;
        }
    })());
});
