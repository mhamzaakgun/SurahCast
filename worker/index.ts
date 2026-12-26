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

    return env.ASSETS.fetch(request);
  }
};
