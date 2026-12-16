(() => {
  const SEED_CHARS =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?()[]/:;-_+*@#%& ' +
    'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん' +
    'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゃゅょっぁぃぅぇぉ' +
    'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンーヴャュョッ' +
    '、「」。・…〜！？年月日時分週前後中上下大小新規完了返信自分宛設定';

  const GENERIC_FAMILIES = new Set([
    'sans-serif',
    'serif',
    'monospace',
    'cursive',
    'fantasy',
    'system-ui',
    'ui-sans-serif',
    'ui-serif',
    'ui-monospace',
    'ui-rounded',
    'emoji',
    'math',
    'fangsong',
  ]);

  const loadedLocalGroups = new Set();
  const inflightLocal = new Map();
  const loadedUrls = new Set();
  const seenCodePointsByKey = new Map();
  const unavailableFamilies = new Set();
  const inflightRemote = new Map();

  async function loadLocalFaces(groupKey, faces) {
    if (loadedLocalGroups.has(groupKey) || !Array.isArray(faces) || !faces.length) return;
    if (inflightLocal.has(groupKey)) return inflightLocal.get(groupKey);

    const task = (async () => {
      try {
        await Promise.all(
          faces.map(async ({ family, file, descriptors }) => {
            const resp = await fetch(chrome.runtime.getURL(file));
            if (!resp.ok) return;
            const buf = await resp.arrayBuffer();
            const face = new FontFace(family, buf, descriptors);
            await face.load();
            document.fonts.add(face);
          })
        );
        loadedLocalGroups.add(groupKey);
      } finally {
        inflightLocal.delete(groupKey);
      }
    })();

    inflightLocal.set(groupKey, task);
    return task;
  }

  function collectNewCodePoints(key, text) {
    let seen = seenCodePointsByKey.get(key);
    const isInitial = !seen;
    if (!seen) {
      seen = new Set();
      seenCodePointsByKey.set(key, seen);
    }

    const candidates = [];
    const source = isInitial ? `${SEED_CHARS}${text || ''}` : (text || '');
    for (const ch of source) {
      const cp = ch.codePointAt(0);
      if (cp !== undefined && cp >= 0x20 && !seen.has(cp)) {
        candidates.push(cp);
      }
    }
    return { seen, candidates };
  }

  function parseCustomFontFamilies(raw) {
    return String(raw || '')
      .split(',')
      .map((part) => part.replace(/['"{};<>\\]/g, '').trim())
      .filter((name) => name && !GENERIC_FAMILIES.has(name.toLowerCase()));
  }

  async function loadGoogleFont(spec, text) {
    const query = spec?.query || '';
    const family = spec?.family || '';
    if (!query && !family) return { ok: false, slicesLoaded: 0 };

    const key = query ? `q:${query}` : `f:${family.toLowerCase()}`;
    if (!query && unavailableFamilies.has(key)) return { ok: false, slicesLoaded: 0 };

    const run = async () => {
      const { seen, candidates } = collectNewCodePoints(key, text);
      if (!candidates.length) return { ok: true, slicesLoaded: 0 };

      const res = await chrome.runtime.sendMessage({
        type: 'CW_LOAD_FONT_SLICES',
        query: query || undefined,
        family: family || undefined,
        codePoints: candidates,
        excludeUrls: [...loadedUrls],
      });

      if (!res?.ok) {
        if (res?.notFound && !query) unavailableFamilies.add(key);
        return { ok: false, slicesLoaded: 0 };
      }

      for (const cp of candidates) seen.add(cp);

      const slices = Array.isArray(res.slices) ? res.slices : [];
      let loadedCount = 0;
      await Promise.all(
        slices.map(async (slice) => {
          if (!slice?.src || !slice?.b64 || loadedUrls.has(slice.src)) return;
          const bytes = Uint8Array.fromBase64(slice.b64);
          const face = new FontFace(slice.family, bytes, slice.descriptors || {});
          await face.load();
          document.fonts.add(face);
          loadedUrls.add(slice.src);
          loadedCount++;
        })
      );

      return { ok: true, resolvedFamily: res.resolvedFamily, slicesLoaded: loadedCount };
    };

    const prev = inflightRemote.get(key) || Promise.resolve();
    const next = prev.catch(() => {}).then(run);
    inflightRemote.set(key, next);
    try {
      return await next;
    } finally {
      if (inflightRemote.get(key) === next) inflightRemote.delete(key);
    }
  }

  function observeDynamicText(getActiveSpecs) {
    let timer = 0;
    let pendingChunks = [];

    const sync = (forceFull = false) => {
      timer = 0;
      const specs = getActiveSpecs();
      if (!specs.length) {
        pendingChunks = [];
        return;
      }
      const text = forceFull ? (document.body?.textContent || '') : pendingChunks.join('');
      pendingChunks = [];
      if (!text && !forceFull) return;
      for (const spec of specs) {
        loadGoogleFont(spec, text).catch(() => {});
      }
    };

    const schedule = (forceFull = false) => {
      if (!getActiveSpecs().length) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => sync(forceFull), 250);
    };

    const attach = () => {
      const target = document.body || document.documentElement;
      if (!target) return;
      new MutationObserver((mutations) => {
        if (!getActiveSpecs().length) return;
        for (const m of mutations) {
          for (const node of m.addedNodes) {
            if (node.nodeType === 1 || node.nodeType === 3) {
              const txt = node.textContent;
              if (txt) pendingChunks.push(txt);
            }
          }
        }
        if (pendingChunks.length) schedule(false);
      }).observe(target, { childList: true, subtree: true });
      if (getActiveSpecs().length) schedule(true);
    };

    if (document.body) {
      attach();
    } else {
      document.addEventListener('DOMContentLoaded', attach, { once: true });
    }
    return () => schedule(true);
  }

  globalThis.__cwFontLoader = {
    loadLocalFaces,
    loadGoogleFont,
    observeDynamicText,
    parseCustomFontFamilies,
  };
})();
