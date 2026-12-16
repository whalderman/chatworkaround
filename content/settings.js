(() => {
  const DEFAULTS = {
    theme: 'sumi',
    mode: 'auto',
    density: 'cozy',
    zen: false,
    fontPreset: 'system',
    customFont: '',
    fontSize: 14.5,
    lineHeight: 1.65,
    measure: 48,
  };

  const FONT_STACKS = {
    system: '"CW Inter Variable", "Hiragino Sans", "BIZ UDPGothic", "Noto Sans CJK JP", "Yu Gothic UI", system-ui, -apple-system, sans-serif',
    biz: '"CW Inter Variable", "CW BIZ UDPGothic", "BIZ UDPGothic", system-ui, sans-serif',
    zen: '"CW Inter Variable", "CW Zen Kaku", "Zen Kaku Gothic New", system-ui, sans-serif',
    ibm: '"CW IBM Plex JP", "IBM Plex Sans JP", system-ui, sans-serif',
    line: '"CW LINE Seed JP", "LINE Seed JP", system-ui, sans-serif',
    mincho: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Source Han Serif", "Liberation Serif", Georgia, serif',
  };

  const LATIN_RANGE =
    'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+FFFD';

  const PRESET_FACES = {
    base: [
      {
        family: 'CW Inter Variable',
        file: 'fonts/inter-var.woff2',
        descriptors: { weight: '100 900', style: 'normal', display: 'swap', unicodeRange: LATIN_RANGE },
      },
      {
        family: 'CW JetBrains Mono',
        file: 'fonts/jetbrains-mono-var.woff2',
        descriptors: { weight: '100 800', style: 'normal', display: 'swap' },
      },
    ],
    biz: [
      { family: 'CW BIZ UDPGothic', file: 'fonts/biz-udpgothic-400.woff2', descriptors: { weight: '400', style: 'normal', display: 'swap' } },
      { family: 'CW BIZ UDPGothic', file: 'fonts/biz-udpgothic-latin-400.woff2', descriptors: { weight: '400', style: 'normal', display: 'swap', unicodeRange: LATIN_RANGE } },
      { family: 'CW BIZ UDPGothic', file: 'fonts/biz-udpgothic-700.woff2', descriptors: { weight: '700', style: 'normal', display: 'swap' } },
      { family: 'CW BIZ UDPGothic', file: 'fonts/biz-udpgothic-latin-700.woff2', descriptors: { weight: '700', style: 'normal', display: 'swap', unicodeRange: LATIN_RANGE } },
    ],
    zen: [
      { family: 'CW Zen Kaku', file: 'fonts/zen-kaku-400.woff2', descriptors: { weight: '400', style: 'normal', display: 'swap' } },
      { family: 'CW Zen Kaku', file: 'fonts/zen-kaku-latin-400.woff2', descriptors: { weight: '400', style: 'normal', display: 'swap', unicodeRange: LATIN_RANGE } },
      { family: 'CW Zen Kaku', file: 'fonts/zen-kaku-700.woff2', descriptors: { weight: '700', style: 'normal', display: 'swap' } },
      { family: 'CW Zen Kaku', file: 'fonts/zen-kaku-latin-700.woff2', descriptors: { weight: '700', style: 'normal', display: 'swap', unicodeRange: LATIN_RANGE } },
    ],
    ibm: [
      { family: 'CW IBM Plex JP', file: 'fonts/ibm-plex-jp-400.woff2', descriptors: { weight: '400', style: 'normal', display: 'swap' } },
      { family: 'CW IBM Plex JP', file: 'fonts/ibm-plex-latin-400.woff2', descriptors: { weight: '400', style: 'normal', display: 'swap', unicodeRange: LATIN_RANGE } },
      { family: 'CW IBM Plex JP', file: 'fonts/ibm-plex-jp-600.woff2', descriptors: { weight: '600', style: 'normal', display: 'swap' } },
      { family: 'CW IBM Plex JP', file: 'fonts/ibm-plex-latin-600.woff2', descriptors: { weight: '600', style: 'normal', display: 'swap', unicodeRange: LATIN_RANGE } },
    ],
    line: [
      { family: 'CW LINE Seed JP', file: 'fonts/line-seed-jp-400.woff2', descriptors: { weight: '400', style: 'normal', display: 'swap' } },
      { family: 'CW LINE Seed JP', file: 'fonts/line-seed-latin-400.woff2', descriptors: { weight: '400', style: 'normal', display: 'swap', unicodeRange: LATIN_RANGE } },
      { family: 'CW LINE Seed JP', file: 'fonts/line-seed-jp-700.woff2', descriptors: { weight: '700', style: 'normal', display: 'swap' } },
      { family: 'CW LINE Seed JP', file: 'fonts/line-seed-latin-700.woff2', descriptors: { weight: '700', style: 'normal', display: 'swap', unicodeRange: LATIN_RANGE } },
    ],
  };

  const loadedPresets = new Set();

  // Fetch extension font bytes in the isolated world and register ArrayBuffer FontFaces
  // so page Content-Security-Policy font-src directives never block extension presets.
  async function loadFaceGroup(key) {
    if (loadedPresets.has(key) || !PRESET_FACES[key]) return;
    loadedPresets.add(key);
    try {
      await Promise.all(
        PRESET_FACES[key].map(async ({ family, file, descriptors }) => {
          const resp = await fetch(chrome.runtime.getURL(file));
          if (!resp.ok) return;
          const buf = await resp.arrayBuffer();
          const face = new FontFace(family, buf, descriptors);
          await face.load();
          document.fonts.add(face);
        })
      );
    } catch {
      loadedPresets.delete(key);
    }
  }

  const normalizeMeasure = (raw) => {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return DEFAULTS.measure;
    if (n >= 980) return 66;
    const ic = n > 100 ? Math.round(n / 15 / 2) * 2 : Math.round(n);
    return Math.min(66, Math.max(36, ic));
  };

  const sanitizeFontInput = (raw) =>
    String(raw || '').replace(/[{};<>\\]/g, '').trim();

  let hasApplied = false;
  let lastVisualKey = '';

  const applySettings = (cfg) => {
    const settings = { ...DEFAULTS, ...cfg };
    const root = document.documentElement;
    const visualKey = `${settings.theme}|${settings.mode}`;

    const write = () => {
      root.dataset.cwTheme = settings.theme;
      root.dataset.cwMode = settings.mode;
      root.dataset.cwDensity = settings.density;
      root.dataset.cwZen = String(Boolean(settings.zen));
      root.dataset.cwFont = settings.fontPreset;

      const custom = sanitizeFontInput(settings.customFont);
      const fontStack =
        settings.fontPreset === 'custom' && custom
          ? `"${custom.replace(/"/g, '')}", ${FONT_STACKS.system}`
          : FONT_STACKS[settings.fontPreset] || FONT_STACKS.system;

      root.style.setProperty('--cw-font-sans', fontStack);
      root.style.setProperty('--cw-reading-size', `${Number(settings.fontSize) || DEFAULTS.fontSize}px`);
      root.style.setProperty('--cw-reading-leading', `${Number(settings.lineHeight) || DEFAULTS.lineHeight}`);
      const m = normalizeMeasure(settings.measure);
      root.style.setProperty('--cw-reading-measure', m >= 66 ? '100%' : `${m}ic`);
    };

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (hasApplied && visualKey !== lastVisualKey && document.startViewTransition && !reduceMotion && document.body) {
      document.startViewTransition(write);
    } else {
      write();
    }

    hasApplied = true;
    lastVisualKey = visualKey;

    loadFaceGroup('base');
    if (PRESET_FACES[settings.fontPreset]) {
      loadFaceGroup(settings.fontPreset);
    }
  };

  chrome.storage.sync.get(DEFAULTS).then(applySettings).catch(() => applySettings(DEFAULTS));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    chrome.storage.sync.get(DEFAULTS).then(applySettings);
  });
})();
