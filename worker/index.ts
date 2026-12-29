import { CHAPTERS_SEO, type ChapterSeoTuple } from './chaptersMeta';

interface D1PreparedStatementLike {
  bind: (...values: unknown[]) => D1PreparedStatementLike;
  run: () => Promise<{ success: boolean }>;
}

interface D1DatabaseLike {
  prepare: (query: string) => D1PreparedStatementLike;
}

interface AssetsFetcherLike {
  fetch: (request: Request) => Promise<Response>;
}

interface Env {
  DB: D1DatabaseLike;
  ASSETS: AssetsFetcherLike;
}

type CfRequest = Request & { cf?: { country?: string } };

const ALLOWED_CATEGORIES = new Set(['sync', 'audio', 'translation', 'script', 'other']);

function isAllowedQuranAudioUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const allowedHost =
      host === 'everyayah.com' ||
      host === 'www.everyayah.com' ||
      host === 'verses.quran.com' ||
      host.endsWith('.mp3quran.net') ||
      host.endsWith('.qurancdn.com') ||
      host.endsWith('.quranicaudio.com');
    if (!allowedHost) return null;
    if (!parsed.pathname.toLowerCase().endsWith('.mp3')) return null;
    return parsed;
  } catch {
    return null;
  }
}

function cleanStr(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store'
    }
  });
}

const SITE_ORIGIN = 'https://quran.mha.social';

const LANDMARK_AYAHS: Record<string, { labelTr: string; labelEn: string }> = {
  '2:255': { labelTr: 'Âyetel Kürsî', labelEn: 'Ayat al-Kursi' },
  '2:285': { labelTr: 'Âmenerrasûlü', labelEn: 'Amanar-Rasulu' },
  '2:286': { labelTr: 'Âmenerrasûlü', labelEn: 'Amanar-Rasulu' }
};

function escapeHtmlAttr(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function findChapterSeo(id: number): ChapterSeoTuple | null {
  if (!Number.isInteger(id) || id < 1 || id > 114) return null;
  return CHAPTERS_SEO[id - 1] ?? null;
}

function buildPageSeo(pathname: string): {
  title: string;
  description: string;
  canonical: string;
  jsonLd: string;
  noscriptHtml: string;
} {
  const segs = pathname.split('/').filter(Boolean);
  const rawSurah = segs.length >= 1 && /^\d{1,3}$/.test(segs[0]) ? Number(segs[0]) : null;
  const rawAyah = segs.length >= 2 && /^\d{1,3}$/.test(segs[1]) ? Number(segs[1]) : null;
  const ch = rawSurah ? findChapterSeo(rawSurah) : null;

  const popularLinks = [
    [1, 'Fâtiha'],
    [2, 'Bakara'],
    [18, 'Kehf'],
    [23, 'Mü’minûn'],
    [36, 'Yâsîn'],
    [48, 'Fetih'],
    [55, 'Rahmân'],
    [56, 'Vâkıa'],
    [67, 'Mülk'],
    [112, 'İhlâs']
  ] as const;

  if (!ch) {
    const title = 'SurahCast — Kelime Takipli Kur’an Dinle | 53 Hafız & 46 Dil Mealli';
    const description =
      '53 seçkin hafız ile %100 kelime takipli Kur’an-ı Kerim dinle. Elmalılı Hamdi, Diyanet ve 46 dilde 62 doğrulanmış meal, reklamsız, çevrimdışı PWA ve Ambient TV modu.';
    const canonical = `${SITE_ORIGIN}/`;
    const schema = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: 'SurahCast',
          url: canonical,
          inLanguage: ['tr', 'en', 'ar']
        },
        {
          '@type': 'WebApplication',
          name: 'SurahCast — Kelime Takipli Kur’an Dinleme',
          url: canonical,
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'All',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          description
        }
      ]
    };
    const navHtml = popularLinks
      .map(([id, name]) => `<a href="/${id}">${id}. ${name} Suresi</a>`)
      .join(' · ');
    const noscriptHtml = `<noscript><main style="max-width:720px;margin:48px auto;padding:0 20px;font-family:sans-serif;line-height:1.6"><h1>${escapeHtmlText(title)}</h1><p>${escapeHtmlText(description)}</p><nav aria-label="Popüler Sureler">${navHtml} · <a href="/2/255">Âyetel Kürsî (2:255)</a></nav></main></noscript>`;
    return { title, description, canonical, jsonLd: JSON.stringify(schema), noscriptHtml };
  }

  const [id, nameTr, nameSimple, nameArabic, versesCount] = ch;
  const ayah =
    rawAyah !== null && rawAyah >= 1 && rawAyah <= versesCount ? rawAyah : null;
  const landmark = ayah ? LANDMARK_AYAHS[`${id}:${ayah}`] : undefined;
  const canonical = ayah ? `${SITE_ORIGIN}/${id}/${ayah}` : `${SITE_ORIGIN}/${id}`;

  const title = ayah
    ? landmark
      ? `${nameTr} Suresi ${ayah}. Ayet (${landmark.labelTr} · ${id}:${ayah}) — Kelime Takipli Dinle | SurahCast`
      : `${nameTr} Suresi ${ayah}. Ayet (${nameSimple} ${id}:${ayah}) — Kelime Takipli & Mealli | SurahCast`
    : `${nameTr} Suresi Dinle (${id}. Sure · ${nameSimple} · ${nameArabic}) — Kelime Takipli & Mealli | SurahCast`;

  const description = ayah
    ? `${nameTr} Suresi ${ayah}. ayeti${landmark ? ` (${landmark.labelTr})` : ''} 53 hafızdan %100 kelime takipli dinle; Elmalılı Hamdi, Diyanet ve 46 dilde 62 mealle oku.`
    : `${id}. ${nameTr} Suresi (${nameSimple} · ${versesCount} ayet) 53 hafızdan %100 kelime takipli dinle; Elmalılı Hamdi, Diyanet ve 46 dilde mealli, reklamsız Kur’an okuyucu.`;

  const breadcrumbs: Array<Record<string, unknown>> = [
    { '@type': 'ListItem', position: 1, name: 'SurahCast', item: `${SITE_ORIGIN}/` },
    { '@type': 'ListItem', position: 2, name: `${id}. ${nameTr} Suresi`, item: `${SITE_ORIGIN}/${id}` }
  ];
  if (ayah) {
    breadcrumbs.push({
      '@type': 'ListItem',
      position: 3,
      name: `${ayah}. Ayet`,
      item: canonical
    });
  }

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: title,
        url: canonical,
        description,
        inLanguage: ['tr', 'ar', 'en']
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs
      }
    ]
  };

  const prevCh = findChapterSeo(id - 1);
  const nextCh = findChapterSeo(id + 1);
  const relLinks = [
    '<a href="/">Ana Sayfa</a>',
    prevCh ? `<a href="/${prevCh[0]}">← ${prevCh[0]}. ${prevCh[1]} Suresi</a>` : '',
    nextCh ? `<a href="/${nextCh[0]}">${nextCh[0]}. ${nextCh[1]} Suresi →</a>` : ''
  ]
    .filter(Boolean)
    .join(' · ');

  const noscriptHtml = `<noscript><main style="max-width:720px;margin:48px auto;padding:0 20px;font-family:sans-serif;line-height:1.6"><h1>${escapeHtmlText(title)}</h1><p>${escapeHtmlText(description)}</p><nav>${relLinks}</nav></main></noscript>`;
  return { title, description, canonical, jsonLd: JSON.stringify(schema), noscriptHtml };
}

function isStaticAssetPath(pathname: string): boolean {
  if (
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/data/') ||
    pathname.startsWith('/fonts/') ||
    pathname.startsWith('/patterns/')
  ) {
    return true;
  }
  return /\.[a-z0-9]{2,12}$/i.test(pathname);
}

function rewriteSeoHtml(html: string, pathname: string): string {
  const seo = buildPageSeo(pathname);
  const safeTitle = escapeHtmlText(seo.title);
  const safeTitleAttr = escapeHtmlAttr(seo.title);
  const safeDescAttr = escapeHtmlAttr(seo.description);
  const safeCanonAttr = escapeHtmlAttr(seo.canonical);
  const safeJsonLd = seo.jsonLd.replace(/<\/script/gi, '<\\/script');

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDescAttr}" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${safeCanonAttr}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitleAttr}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDescAttr}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${safeTitleAttr}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${safeDescAttr}" />`
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${safeCanonAttr}" />`
    )
    .replace(
      '</head>',
      `  <script type="application/ld+json">${safeJsonLd}</script>\n  </head>`
    )
    .replace('<div id="root"></div>', `<div id="root"></div>\n    ${seo.noscriptHtml}`);
}

export default {
  async fetch(request: CfRequest, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Strict allowlisted CORS audio fetch endpoint for PWA offline caching
    if (url.pathname === '/api/offline-audio') {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-allow-methods': 'GET, OPTIONS',
            'access-control-max-age': '86400'
          }
        });
      }
      if (request.method !== 'GET') {
        return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
      }
      const targetParam = url.searchParams.get('url') || '';
      const targetUrl = isAllowedQuranAudioUrl(targetParam);
      if (!targetUrl) {
        return jsonResponse({ ok: false, error: 'Audio host not allowed' }, 400);
      }
      try {
        const reqHeaders = new Headers({ 'user-agent': 'SurahCast-AudioProxy/1.0' });
        const incomingRange = request.headers.get('range');
        if (incomingRange) reqHeaders.set('range', incomingRange);

        const upstream = await fetch(targetUrl.toString(), { headers: reqHeaders });
        if ((!upstream.ok && upstream.status !== 206) || !upstream.body) {
          return jsonResponse({ ok: false, error: `Upstream HTTP ${upstream.status}` }, 502);
        }
        const headers = new Headers();
        headers.set('content-type', upstream.headers.get('content-type') || 'audio/mpeg');
        const len = upstream.headers.get('content-length');
        if (len) headers.set('content-length', len);
        const contentRange = upstream.headers.get('content-range');
        if (contentRange) headers.set('content-range', contentRange);
        headers.set('access-control-allow-origin', '*');
        headers.set('accept-ranges', 'bytes');
        headers.set('cache-control', 'public, max-age=86400');
        return new Response(upstream.body, { status: upstream.status, headers });
      } catch {
        return jsonResponse({ ok: false, error: 'Upstream fetch failed' }, 502);
      }
    }

    if (url.pathname === '/api/report') {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204 });
      }
      if (request.method !== 'POST') {
        return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
      }

      try {
        const contentLen = Number(request.headers.get('content-length') || '0');
        if (contentLen > 8192) {
          return jsonResponse({ ok: false, error: 'Payload too large' }, 413);
        }

        const payload = (await request.json()) as Record<string, unknown>;
        const category = cleanStr(payload.category, 24);
        const chapterId = Number(payload.chapterId);
        const verseNumber = Number(payload.verseNumber);

        if (
          !ALLOWED_CATEGORIES.has(category) ||
          !Number.isInteger(chapterId) ||
          chapterId < 1 ||
          chapterId > 114 ||
          !Number.isInteger(verseNumber) ||
          verseNumber < 1 ||
          verseNumber > 286
        ) {
          return jsonResponse({ ok: false, error: 'Invalid report fields' }, 400);
        }

        const id =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `rep-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

        const createdAt = new Date().toISOString();
        const categoryLabel = cleanStr(payload.categoryLabel, 80) || category;
        const surahName = cleanStr(payload.surahName, 80) || `Surah ${chapterId}`;
        const verseKey = `${chapterId}:${verseNumber}`;
        const reciterId = cleanStr(payload.reciterId, 64) || 'unknown';
        const reciterName = cleanStr(payload.reciterName, 100) || reciterId;
        const translationId = cleanStr(payload.translationId, 64) || 'unknown';
        const translationLabel = cleanStr(payload.translationLabel, 120) || translationId;
        const arabicFont = cleanStr(payload.arabicFont, 40) || 'scheherazade';
        const elapsedLabel = cleanStr(payload.elapsedLabel, 20) || '0:00';
        const note = cleanStr(payload.note, 500);
        const country = cleanStr(request.cf?.country, 8);

        await env.DB.prepare(
          `INSERT INTO reports (
            id, created_at, category, category_label,
            chapter_id, surah_name, verse_number, verse_key,
            reciter_id, reciter_name, translation_id, translation_label,
            arabic_font, elapsed_label, note, country, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`
        )
          .bind(
            id,
            createdAt,
            category,
            categoryLabel,
            chapterId,
            surahName,
            verseNumber,
            verseKey,
            reciterId,
            reciterName,
            translationId,
            translationLabel,
            arabicFont,
            elapsedLabel,
            note,
            country
          )
          .run();

        return jsonResponse({ ok: true, id }, 200);
      } catch (err) {
        console.error('Failed to store report in D1:', err);
        return jsonResponse({ ok: false, error: 'Unable to save report' }, 500);
      }
    }

    // Serve robots.txt and sitemap.xml cleanly with explicit cache headers
    if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') {
      const assetRes = await env.ASSETS.fetch(request);
      const headers = new Headers(assetRes.headers);
      headers.set('cache-control', 'public, max-age=3600');
      return new Response(assetRes.body, { status: assetRes.status, headers });
    }

    // Dynamic Edge SEO injection for HTML routes (/, /36, /2/255, etc.)
    if ((request.method === 'GET' || request.method === 'HEAD') && !isStaticAssetPath(url.pathname)) {
      const indexReq = new Request(new URL('/index.html', url.origin), { method: 'GET' });
      const assetRes = await env.ASSETS.fetch(indexReq);
      const ct = assetRes.headers.get('content-type') || '';
      if (ct.includes('text/html')) {
        const html = await assetRes.text();
        const rewritten = rewriteSeoHtml(html, url.pathname);
        const headers = new Headers(assetRes.headers);
        headers.delete('content-length');
        headers.set('content-type', 'text/html; charset=utf-8');
        headers.set('cache-control', 'public, max-age=300');
        return new Response(request.method === 'HEAD' ? null : rewritten, {
          status: 200,
          headers
        });
      }
      return assetRes;
    }

    return env.ASSETS.fetch(request);
  }
};
