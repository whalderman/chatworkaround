const CACHE_NAME = 'cw-google-fonts-v1';
const NEGATIVE_TTL_MS = 10 * 60 * 1000;
const SLICE_CONCURRENCY = 8;

const GFONT_CSS_PREFIX = 'https://fonts.googleapis.com/css2?';
const GFONT_ASSET_PREFIX = 'https://fonts.gstatic.com/';

const parsedCssCache = new Map();
const inflightMap = new Map();
const negativeCache = new Map();

function dedupeAsync(key, fn) {
  if (inflightMap.has(key)) return inflightMap.get(key);
  const promise = Promise.resolve().then(fn).finally(() => {
    inflightMap.delete(key);
  });
  inflightMap.set(key, promise);
  return promise;
}

function buildCssUrl(querySpec) {
  return `${GFONT_CSS_PREFIX}family=${querySpec}&display=swap`;
}

function parseUnicodeRanges(raw) {
  if (!raw) return null;
  const ranges = [];
  for (const token of raw.split(',')) {
    const cleaned = token.trim().replace(/^U\+/i, '');
    if (!cleaned) continue;
    if (cleaned.includes('-')) {
      const [a, b] = cleaned.split('-');
      const lo = Number.parseInt(a, 16);
      const hi = Number.parseInt(b, 16);
      if (Number.isFinite(lo) && Number.isFinite(hi)) ranges.push([lo, hi]);
    } else if (cleaned.includes('?')) {
      const lo = Number.parseInt(cleaned.replace(/\?/g, '0'), 16);
      const hi = Number.parseInt(cleaned.replace(/\?/g, 'f'), 16);
      if (Number.isFinite(lo) && Number.isFinite(hi)) ranges.push([lo, hi]);
    } else {
      const val = Number.parseInt(cleaned, 16);
      if (Number.isFinite(val)) ranges.push([val, val]);
    }
  }
  return ranges.length ? ranges : null;
}

function parseGoogleFontCss(cssText) {
  const faces = [];
  const blockRe = /@font-face\s*\{([^}]+)\}/gi;
  for (const match of cssText.matchAll(blockRe)) {
    const body = match[1];
    const family = body.match(/font-family:\s*(['"]?)([^;'"]+)\1\s*;/i)?.[2]?.trim();
    const style = body.match(/font-style:\s*([^;]+);/i)?.[1]?.trim() || 'normal';
    const weight = body.match(/font-weight:\s*([^;]+);/i)?.[1]?.trim() || '400';
    const display = body.match(/font-display:\s*([^;]+);/i)?.[1]?.trim() || 'swap';
    const unicodeRange = body.match(/unicode-range:\s*([^;]+);/i)?.[1]?.trim();
    const src = body.match(/src:\s*url\((['"]?)(https:\/\/fonts\.gstatic\.com\/[^)'"\s]+)\1\)/i)?.[2];

    if (!family || !src || !src.startsWith(GFONT_ASSET_PREFIX)) continue;

    const descriptors = { style, weight, display };
    if (unicodeRange) descriptors.unicodeRange = unicodeRange;

    faces.push({
      family,
      src,
      descriptors,
      ranges: parseUnicodeRanges(unicodeRange),
    });
  }
  return faces;
}

async function fetchCssEntry(cssUrl, cache, forceRefresh = false) {
  if (!cssUrl.startsWith(GFONT_CSS_PREFIX)) return null;
  if (!forceRefresh && parsedCssCache.has(cssUrl)) {
    return parsedCssCache.get(cssUrl);
  }
  if (!forceRefresh) {
    const hit = await cache.match(cssUrl);
    if (hit?.ok) {
      const faces = parseGoogleFontCss(await hit.text());
      if (faces.length) {
        parsedCssCache.set(cssUrl, faces);
        return faces;
      }
    }
  } else {
    await cache.delete(cssUrl);
    parsedCssCache.delete(cssUrl);
  }

  return dedupeAsync(`css:${cssUrl}`, async () => {
    const resp = await fetch(cssUrl, { credentials: 'omit' });
    if (!resp.ok) return null;
    const text = await resp.text();
    const faces = parseGoogleFontCss(text);
    if (!faces.length) return null;
    await cache.put(cssUrl, new Response(text, { status: 200, headers: { 'Content-Type': 'text/css; charset=utf-8' } }));
    parsedCssCache.set(cssUrl, faces);
    return faces;
  });
}

function buildCustomCandidateQueries(family) {
  const encoded = encodeURIComponent(family.trim()).replace(/%20/g, '+');
  return [
    `${encoded}:wght@400..700`,
    `${encoded}:wght@400;700`,
    `${encoded}:wght@400`,
    encoded,
  ];
}

async function resolveFontFaces({ query, family }, cache, forceRefresh = false) {
  if (query) {
    const cssUrl = buildCssUrl(query);
    const faces = await fetchCssEntry(cssUrl, cache, forceRefresh);
    return faces ? { cssUrl, faces } : null;
  }

  const cleanFamily = String(family || '').trim();
  if (!cleanFamily) return null;
  const negKey = cleanFamily.toLowerCase();
  const negExp = negativeCache.get(negKey);
  if (!forceRefresh && negExp && negExp > Date.now()) return null;

  const candidates = buildCustomCandidateQueries(cleanFamily).map(buildCssUrl);
  if (!forceRefresh) {
    for (const cssUrl of candidates) {
      if (parsedCssCache.has(cssUrl)) {
        return { cssUrl, faces: parsedCssCache.get(cssUrl) };
      }
      const hit = await cache.match(cssUrl);
      if (hit?.ok) {
        const faces = parseGoogleFontCss(await hit.text());
        if (faces.length) {
          parsedCssCache.set(cssUrl, faces);
          return { cssUrl, faces };
        }
      }
    }
  }

  for (const cssUrl of candidates) {
    const faces = await fetchCssEntry(cssUrl, cache, forceRefresh);
    if (faces?.length) {
      negativeCache.delete(negKey);
      return { cssUrl, faces };
    }
  }

  negativeCache.set(negKey, Date.now() + NEGATIVE_TTL_MS);
  return null;
}

function selectMatchingFaces(faces, codePoints, excludeSet) {
  const hasFilter = Array.isArray(codePoints) && codePoints.length > 0;
  return faces.filter((face) => {
    if (excludeSet.has(face.src)) return false;
    if (!hasFilter || !face.ranges) return true;
    return codePoints.some((cp) => face.ranges.some(([lo, hi]) => cp >= lo && cp <= hi));
  });
}

async function fetchSliceBytes(src, cache) {
  if (!src.startsWith(GFONT_ASSET_PREFIX)) {
    return { status: 400, b64: null };
  }
  const hit = await cache.match(src);
  if (hit?.ok) {
    const buf = await hit.arrayBuffer();
    return { status: 200, b64: new Uint8Array(buf).toBase64(), cached: true };
  }

  return dedupeAsync(`bin:${src}`, async () => {
    const resp = await fetch(src, { credentials: 'omit' });
    if (!resp.ok) return { status: resp.status, b64: null };
    await cache.put(src, resp.clone());
    const buf = await resp.arrayBuffer();
    return { status: 200, b64: new Uint8Array(buf).toBase64(), cached: false };
  });
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const run = async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  };
  const workers = Array.from({ length: Math.min(limit, items.length) }, run);
  await Promise.all(workers);
  return results;
}

async function handleLoadFontSlices(msg) {
  const cache = await caches.open(CACHE_NAME);
  const codePoints = Array.isArray(msg.codePoints)
    ? msg.codePoints.filter((cp) => Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff)
    : [];
  const excludeSet = new Set(Array.isArray(msg.excludeUrls) ? msg.excludeUrls : []);

  let resolved = await resolveFontFaces(msg, cache, false);
  if (!resolved) {
    return { ok: false, notFound: true, slices: [] };
  }

  let matched = selectMatchingFaces(resolved.faces, codePoints, excludeSet);
  if (!matched.length) {
    return { ok: true, resolvedFamily: resolved.faces[0]?.family || msg.family || '', slices: [] };
  }

  let fetched = await mapWithConcurrency(matched, SLICE_CONCURRENCY, async (face) => ({
    face,
    ...(await fetchSliceBytes(face.src, cache)),
  }));

  if (fetched.some((r) => r.status === 404 || r.status === 410)) {
    resolved = await resolveFontFaces(msg, cache, true);
    if (!resolved) return { ok: false, notFound: true, slices: [] };
    matched = selectMatchingFaces(resolved.faces, codePoints, excludeSet);
    fetched = await mapWithConcurrency(matched, SLICE_CONCURRENCY, async (face) => ({
      face,
      ...(await fetchSliceBytes(face.src, cache)),
    }));
  }

  const slices = fetched
    .filter((r) => r.status === 200 && r.b64)
    .map(({ face, b64, cached }) => ({
      family: face.family,
      src: face.src,
      descriptors: face.descriptors,
      b64,
      cached: Boolean(cached),
    }));

  return {
    ok: true,
    resolvedFamily: resolved.faces[0]?.family || msg.family || '',
    slices,
  };
}

chrome.runtime.onInstalled.addListener(async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith('cw-google-fonts-') && k !== CACHE_NAME).map((k) => caches.delete(k)));
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender?.id !== chrome.runtime.id) return false;
  if (msg?.type !== 'CW_LOAD_FONT_SLICES') return false;
  handleLoadFontSlices(msg).then(
    (res) => sendResponse(res),
    (err) => sendResponse({ ok: false, error: err?.message || String(err), slices: [] })
  );
  return true;
});
