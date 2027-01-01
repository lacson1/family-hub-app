// Service Worker for Family Hub App
// Changing this name makes browsers drop what the previous version saved
const CACHE_NAME = 'family-hub-v2';
const PAGE = '/';
const urlsToCache = [PAGE, '/manifest.json'];

// Install event - save what the app needs to open offline
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
        // 'reload' skips the browser's own cache, which may hold an older version
        .then((cache) => cache.addAll(urlsToCache.map((url) => new Request(url, { cache: 'reload' }))))
    );
    // Force the waiting service worker to become the active service worker
    self.skipWaiting();
});

// Hosts that send the app's page for unknown addresses also send it for missing files
const isPage = (response) => (response.headers.get('content-type') || '').includes('text/html');

async function save(key, response) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(key, response);
}

// Use the network, and the saved copy only when offline
async function networkFirst(event, key, canSave) {
    try {
        const response = await fetch(event.request);
        if (response.ok && !response.redirected && canSave(response)) {
            event.waitUntil(save(key, response.clone()));
        }
        return response;
    } catch (error) {
        const saved = await caches.match(key);
        if (saved) return saved;
        throw error;
    }
}

// Files in /assets/ have a new name whenever their content changes, so a saved copy is never out of date
async function savedFirst(event) {
    return (await caches.match(event.request)) ||
        networkFirst(event, event.request, (response) => !isPage(response));
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Leave API calls, uploads, other sites and addresses with a token to the browser
    if (request.method !== 'GET' ||
        url.origin !== self.location.origin ||
        url.pathname.startsWith('/api/') ||
        url.pathname.startsWith('/uploads/') ||
        url.searchParams.has('token')) {
        return;
    }

    if (request.mode === 'navigate') {
        // The page names the current asset files, so it has to be fresh for a new version to show
        event.respondWith(networkFirst(event, PAGE, isPage));
    } else if (url.pathname.startsWith('/assets/')) {
        event.respondWith(savedFirst(event));
    } else {
        event.respondWith(networkFirst(event, request, (response) => !isPage(response)));
    }
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
    const cacheWhitelist = [CACHE_NAME];
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheWhitelist.indexOf(cacheName) === -1) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    // Claim clients immediately
    return self.clients.claim();
});

// Push notification event
self.addEventListener('push', (event) => {
    console.log('Push notification received:', event);

    const data = event.data ? event.data.json() : {};
    const title = data.title || 'Family Hub Notification';
    const options = {
        body: data.body || 'You have a new notification',
        icon: data.icon || '/icon-192.png',
        badge: data.badge || '/icon-192.png',
        tag: data.tag || 'family-hub-notification',
        requireInteraction: data.requireInteraction || false,
        data: data.data || { url: '/' },
        actions: data.actions || [
            { action: 'view', title: 'View' },
            { action: 'dismiss', title: 'Dismiss' }
        ],
        vibrate: [200, 100, 200],
        timestamp: Date.now()
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
    console.log('Notification clicked:', event);
    event.notification.close();

    // Handle action clicks
    if (event.action === 'dismiss') {
        return;
    }

    // Open or focus app window
    const urlToOpen = (event.notification.data && event.notification.data.url) || '/';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then((clientList) => {
            // Check if app is already open
            for (let i = 0; i < clientList.length; i++) {
                const client = clientList[i];
                if (client.url.includes(urlToOpen) && 'focus' in client) {
                    return client.focus();
                }
            }
            // Open new window if app is not open
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});

// Background sync for offline actions
self.addEventListener('sync', (event) => {
    console.log('Background sync:', event.tag);

    if (event.tag === 'sync-tasks') {
        event.waitUntil(syncTasks());
    }
});

async function syncTasks() {
    // Sync any pending tasks when back online
    try {
        // Implementation would fetch pending operations from IndexedDB
        // and sync them with the server
        console.log('Syncing tasks...');
    } catch (error) {
        console.error('Error syncing tasks:', error);
    }
}