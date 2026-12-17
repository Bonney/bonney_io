---
# Front matter so Jekyll names the cache after the build, so each deploy gets a new one.
---
// Offline support: answer from the cache, and refresh it in the background.
const VERSION = '{{ site.time | date: "%s" }}';
const CACHE = `pips-app-${VERSION}`;
const MANA = 'https://cdn.jsdelivr.net/npm/mana-font@latest/css/mana.min.css';
const ASSETS = [
    ...['app.css', 'app.js', '/pips/mana.js', '/pips/deck.js', '/pips/dom.js', '/pips/tint.js', '/pips/theme.css',
        '/src/styles/colors.css', '/src/styles/fonts.css', '/src/styles/system-ui.css',
        '/src/web-components/system-ui.js'].map(path => `${path}?v=${VERSION}`),
    'manifest.webmanifest', 'icon-192.png', '/src/images/icons.svg', '/src/fonts/DMSans/DMSans-Variable.woff2',
];

// The mana symbols come from a CDN. Pips still works without them, so a
// failure here doesn't stop the install.
async function cacheSymbols(cache) {
    try {
        const res = await fetch(MANA);
        const font = (await res.clone().text()).match(/[^"'()]*\/mana\.woff2?[^"'()]*/)?.[0];
        await cache.put(MANA, res);
        if (font) await cache.add(new URL(font, MANA).href);
    } catch { /* Offline, or the CDN is down. */ }
}

self.addEventListener('install', e => {
    e.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await cache.addAll([new Request('./', { cache: 'reload' }), ...ASSETS]);
        await cacheSymbols(cache);
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', e => {
    e.waitUntil((async () => {
        const old = (await caches.keys()).filter(k => k.startsWith('pips-app-') && k !== CACHE);
        await Promise.all(old.map(k => caches.delete(k)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', e => {
    const { request } = e;
    const url = new URL(request.url);
    const ours = url.origin === location.origin;
    if (request.method !== 'GET' || (!ours && url.origin !== new URL(MANA).origin)) return;
    const page = request.mode === 'navigate';
    const key = page ? './' : request;
    e.respondWith((async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(key, { ignoreVary: true });
        // Only the page can change at the same address. Everything else is versioned.
        if (hit && !page) return hit;
        const fresh = fetch(request).then(async res => {
            if (res.ok) await cache.put(key, res.clone());
            return res;
        });
        if (!hit) return fresh;
        e.waitUntil(fresh.catch(() => {}));
        return hit;
    })());
});
