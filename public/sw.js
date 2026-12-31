const SHELL_CACHE = 'surahcast-shell-v5';
const DATA_CACHE = 'surahcast-data-v3';
const OFFLINE_CACHE = 'surahcast-offline-v1';

const SHELL_URLS = [
  '/',
  '/manifest.webmanifest',
  '/favicon.png?v=3',
  '/icon-192.png?v=3',
  '/icon-512.png?v=3'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, DATA_CACHE, OFFLINE_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

async function buildRangeResponse(request, cachedResponse) {
  const rangeHeader = request.headers.get('range');
  if (!rangeHeader || !cachedResponse || cachedResponse.type === 'opaque') {
    return cachedResponse;
  }

  const blob = await cachedResponse.blob();
  const total = blob.size;
  const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
  if (!match || total === 0) {
    return cachedResponse;
  }

  let start = match[1] ? Number(match[1]) : 0;
  let end = match[2] ? Number(match[2]) : total - 1;
  if (Number.isNaN(start)) start = 0;
  if (Number.isNaN(end) || end >= total) end = total - 1;
  if (start > end || start >= total) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` }
    });
  }

  const sliced = blob.slice(start, end + 1);
  const headers = new Headers(cachedResponse.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
  headers.set('Content-Length', String(sliced.size));
  headers.set('Accept-Ranges', 'bytes');
  if (!headers.get('Content-Type')) {
    headers.set('Content-Type', 'audio/mpeg');
  }

  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers
  });
}

async function findInCaches(request) {
  const offline = await caches.open(OFFLINE_CACHE);
  const offlineMatch = await offline.match(request.url, { ignoreVary: true });
  if (offlineMatch) return offlineMatch;

  const data = await caches.open(DATA_CACHE);
  const dataMatch = await data.match(request.url, { ignoreVary: true });
  if (dataMatch) return dataMatch;

  const shell = await caches.open(SHELL_CACHE);
  return shell.match(request, { ignoreVary: true });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/api/') ||
      url.pathname === '/robots.txt' ||
      url.pathname === '/sitemap.xml')
  ) {
    return;
  }

  // 1. HTML navigations (including deep links like /2/255 or /77/4?reciter=mp3q-225):
  // Network-first, fallback to cached shell "/" so offline reloads work cleanly!
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('/', copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const shell = await caches.open(SHELL_CACHE);
          const cached = await shell.match('/');
          return cached || Response.error();
        })
    );
    return;
  }

  // 2. Same-origin immutable assets, CSS/JS bundles, icons & fonts: Cache-first
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/fonts/') ||
      url.pathname.startsWith('/patterns/') ||
      url.pathname.endsWith('.woff2') ||
      url.pathname.endsWith('.png') ||
      url.pathname.endsWith('.svg') ||
      url.pathname.endsWith('.webmanifest'))
  ) {
    event.respondWith(
      findInCaches(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  // 3a. Catalog JSONs (/data/reciters.json, /data/chapters.json): Network-first so new reciters appear immediately
  if (
    url.origin === self.location.origin &&
    (url.pathname === '/data/reciters.json' || url.pathname === '/data/chapters.json')
  ) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(DATA_CACHE).then((c) => c.put(request.url, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => findInCaches(request))
    );
    return;
  }

  // 3b. Same-origin /data/* JSON files: Cache-first with background refresh
  if (url.origin === self.location.origin && url.pathname.startsWith('/data/')) {
    event.respondWith(
      findInCaches(request).then((cached) => {
        const net = fetch(request)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(DATA_CACHE).then((c) => c.put(request.url, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
    return;
  }

  // 4. Cross-origin Quran audio & data (QDC, QuranicAudio, EveryAyah, MP3Quran, jsDelivr):
  const isQuranMediaOrData =
    url.hostname.includes('quran.com') ||
    url.hostname.includes('qurancdn.com') ||
    url.hostname.includes('quranicaudio.com') ||
    url.hostname.includes('everyayah.com') ||
    url.hostname.includes('mp3quran.net') ||
    url.hostname.includes('jsdelivr.net');

  if (isQuranMediaOrData) {
    event.respondWith(
      (async () => {
        const offline = await caches.open(OFFLINE_CACHE);
        const exact = await offline.match(request.url, { ignoreVary: true });
        if (exact) {
          return buildRangeResponse(request, exact);
        }

        try {
          const res = await fetch(request);
          const isJson =
            url.pathname.endsWith('.json') ||
            url.hostname.includes('api.quran.com') ||
            url.hostname.includes('api.qurancdn.com') ||
            url.hostname.includes('cdn.jsdelivr.net');
          if (isJson && res && res.ok) {
            const copy = res.clone();
            caches.open(DATA_CACHE).then((c) => c.put(request.url, copy)).catch(() => {});
          }
          return res;
        } catch {
          const data = await caches.open(DATA_CACHE);
          const fallback = await data.match(request.url, { ignoreVary: true });
          if (fallback) return buildRangeResponse(request, fallback);
          throw new Error('Offline');
        }
      })()
    );
  }
});
