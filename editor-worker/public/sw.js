// Service worker for the editor. Network first (so the preview always uses
// the latest site CSS and layout when online), falling back to the cache
// when offline. Never touches GitHub API requests or the /auth/ sign-in
// routes.

const CACHE = 'editor-v5';

const SHELL = [
    '/',
    '/editor.css',
    '/src/styles/colors.css',
    '/src/styles/system-ui.css',
    '/src/web-components/system-ui.js',
    '/src/images/icons.svg',
    '/fonts/DMSans-Variable.woff2',
    '/editor.js',
    '/vendor/markdown-it.min.js',
    '/preview',
    '/manifest.webmanifest',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    'https://bonney.cc/editor/preview.html',
];

// Hosts whose files the editor or the preview load.
const CACHEABLE_HOSTS = new Set([
    self.location.host,
    'bonney.cc',
    'fonts.googleapis.com',
    'fonts.gstatic.com',
    'cdn.jsdelivr.net',
]);

// bonney.cc adds ?v=<build time> to its stylesheets; cache those files by
// path alone so each deploy replaces the entry rather than adding one.
const keyFor = (url, request) =>
    url.host === self.location.host || url.host === 'bonney.cc' ? url.origin + url.pathname : request;

self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await Promise.all(SHELL.map((path) => {
            const url = new URL(path, self.location);
            return fetch(url, { mode: url.host === self.location.host ? 'same-origin' : 'cors', credentials: 'omit', cache: 'reload' })
                .then((res) => res.ok && cache.put(keyFor(url, url.href), res))
                .catch(() => {});
        }));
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
    if (url.host === self.location.host && url.pathname.startsWith('/auth/')) return;
    const key = keyFor(url, request);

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
