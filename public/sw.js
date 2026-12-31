const SHELL_CACHE = 'surahcast-shell-v6';
const DATA_CACHE = 'surahcast-data-v4';
const FONTS_CACHE = 'surahcast-fonts-v1';
const OFFLINE_CACHE = 'surahcast-offline-v1';

const STATIC_SHELL_URLS = [
  '/manifest.webmanifest',
  '/favicon.png?v=3',
  '/icon-192.png?v=3',
  '/icon-512.png?v=3',
  '/fonts/uthman-taha.woff2',
  '/fonts/me-quran2.woff2',
  '/fonts/al-qalam.woff2',
  '/fonts/UthmanicHafs1Ver18.woff2',
  '/patterns/kiswah.png',
  '/patterns/tezhip.png'
];

const CORE_DATA_URLS = [
  '/data/chapters.json',
  '/data/reciters.json?v=53',
  '/data/surah-36.json',
  '/data/timings-97-36.json'
];

function extractAssetUrlsFromHtml(html) {
  const found = new Set();
  const re = /(?:src|href)=["'](\/assets\/[^"'?#]+(?:\?[^"']*)?)["']/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    found.add(m[1]);
  }
  return Array.from(found);
}

function extractGoogleFontCssUrls(html) {
  const found = [];
  const re = /href=["'](https:\/\/fonts\.googleapis\.com\/css2[^"']+)["']/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    found.push(m[1].replace(/&amp;/g, '&'));
  }
  return found;
}

async function cacheIndividually(cache, urls) {
  await Promise.all(
    urls.map(async (u) => {
      try {
        const res = await fetch(u, { cache: 'reload' });
        if (res && res.ok) {
          await cache.put(u, res);
        }
      } catch {
        // Ignore individual precache miss so install never aborts
      }
    })
  );
}

async function precacheAppShell() {
  const shellCache = await caches.open(SHELL_CACHE);
  const dataCache = await caches.open(DATA_CACHE);
  const fontsCache = await caches.open(FONTS_CACHE);

  // 1. Fetch fresh "/" HTML shell and discover every hashed Vite /assets/*.js & *.css bundle
  let discoveredAssets = [];
  let googleFontCssUrls = [];
  try {
    const homeRes = await fetch('/', { cache: 'reload' });
    if (homeRes && homeRes.ok) {
      const htmlText = await homeRes.clone().text();
      await shellCache.put('/', homeRes);
      discoveredAssets = extractAssetUrlsFromHtml(htmlText);
      googleFontCssUrls = extractGoogleFontCssUrls(htmlText);
    }
  } catch {
    // Ignore if offline during reinstall
  }

  // 2. Precache ALL hashed Vite JS/CSS bundles + static shell icons/fonts/patterns
  await cacheIndividually(shellCache, [...discoveredAssets, ...STATIC_SHELL_URLS]);

  // 3. Precache core Quran catalog & default Surah 36 so the installed PWA boots 100% offline
  await cacheIndividually(dataCache, CORE_DATA_URLS);

  // 4. Warm Google Fonts CSS (actual woff2 glyphs are also cached on first render via fetch handler)
  for (const cssUrl of googleFontCssUrls) {
    try {
      const cssRes = await fetch(cssUrl);
      if (cssRes && cssRes.ok) {
        await fontsCache.put(cssUrl, cssRes);
      }
    } catch {
      // Optional online font warmup
    }
  }
}

async function fetchWithTimeout(request, timeoutMs = 2500) {
  if (typeof AbortController === 'undefined') {
    return fetch(request);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheAppShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, DATA_CACHE, FONTS_CACHE, OFFLINE_CACHE]);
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

async function findInCaches(request, opts = { ignoreVary: true }) {
  const offline = await caches.open(OFFLINE_CACHE);
  const offlineMatch = await offline.match(request.url, opts);
  if (offlineMatch) return offlineMatch;

  const data = await caches.open(DATA_CACHE);
  const dataMatch = await data.match(request.url, opts);
  if (dataMatch) return dataMatch;

  const shell = await caches.open(SHELL_CACHE);
  const shellMatch = await shell.match(request, opts);
  if (shellMatch) return shellMatch;

  const fonts = await caches.open(FONTS_CACHE);
  return fonts.match(request, opts);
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

  // 1. HTML navigations (including installed PWA launch & deep links like /2/255 or /36):
  // Network-first with fast 2.5s timeout -> instant cached "/" shell fallback when offline!
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const shell = await caches.open(SHELL_CACHE);
        try {
          const res = await fetchWithTimeout(request, 2500);
          if (res && res.ok) {
            const copyForCache = res.clone();
            const copyForParse = res.clone();
            event.waitUntil(
              (async () => {
                await shell.put('/', copyForCache).catch(() => {});
                try {
                  const html = await copyForParse.text();
                  const assets = extractAssetUrlsFromHtml(html);
                  const missing = [];
                  for (const a of assets) {
                    if (!(await shell.match(a))) missing.push(a);
                  }
                  if (missing.length > 0) {
                    await cacheIndividually(shell, missing);
                  }
                } catch {
                  // ignore
                }
              })()
            );
            return res;
          }
        } catch {
          // Offline or timeout -> serve cached app shell immediately
        }
        const cached = await shell.match('/');
        return cached || Response.error();
      })()
    );
    return;
  }

  // 2. Same-origin immutable assets, CSS/JS bundles, icons, patterns & local fonts: Cache-first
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
      findInCaches(request).then(async (cached) => {
        if (cached) return cached;
        try {
          const res = await fetch(request);
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        } catch {
          // Try ignoring query string (e.g. ?v=3) as last resort offline
          const loose = await findInCaches(request, { ignoreVary: true, ignoreSearch: true });
          return loose || Response.error();
        }
      })
    );
    return;
  }

  // 2b. Google Fonts (CSS & woff2): Cache-first so Arabic/Latin fonts render identically offline
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(FONTS_CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreVary: true });
        if (cached) return cached;
        try {
          const res = await fetch(request);
          if (res && (res.ok || res.type === 'opaque')) {
            cache.put(request, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          return new Response('', { status: 200, headers: { 'content-type': 'text/css' } });
        }
      })
    );
    return;
  }

  // 3a. Catalog JSONs (/data/reciters.json, /data/chapters.json): Network-first (2.5s timeout) -> offline cache fallback
  if (
    url.origin === self.location.origin &&
    (url.pathname === '/data/reciters.json' || url.pathname === '/data/chapters.json')
  ) {
    event.respondWith(
      fetchWithTimeout(request, 2500)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(DATA_CACHE).then((c) => c.put(request.url, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const exact = await findInCaches(request);
          if (exact) return exact;
          return (
            (await findInCaches(request, { ignoreVary: true, ignoreSearch: true })) ||
            Response.error()
          );
        })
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
