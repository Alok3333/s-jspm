// Teacher Portal - PWA Standalone Service Worker
const CACHE_NAME = 'teacher-portal-v1';
const STATIC_ASSETS = [
    './teacher.html',
    './manifest.json',
    './assets/icons/icon.svg',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './assets/js/teacher.js',
    './assets/js/teacher_marks_ui.js'
];

self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(STATIC_ASSETS).catch((err) => {
                console.warn('PWA: Some static assets failed to pre-cache', err);
            });
        })
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.map((k) => {
                    if (k !== CACHE_NAME) {
                        return caches.delete(k);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);

    // Bypass Supabase API / RPC / Auth calls to allow live DB transactions & offline queue
    if (url.hostname.includes('supabase.co')) {
        return;
    }

    // Network-first with Cache fallback for app documents and scripts
    if (event.request.method === 'GET') {
        event.respondWith(
            fetch(event.request)
                .then((networkRes) => {
                    // Update cache for local assets
                    if (networkRes && networkRes.status === 200 && url.origin === location.origin) {
                        const resClone = networkRes.clone();
                        caches.open(CACHE_NAME).then((cache) => {
                            cache.put(event.request, resClone);
                        });
                    }
                    return networkRes;
                })
                .catch(() => {
                    return caches.match(event.request).then((cachedRes) => {
                        if (cachedRes) return cachedRes;
                        if (event.request.headers.get('accept')?.includes('text/html')) {
                            return caches.match('./teacher.html');
                        }
                    });
                })
        );
    }
});
