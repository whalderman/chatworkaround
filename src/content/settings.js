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
    biz: '"BIZ UDPGothic", "Hiragino Sans", system-ui, sans-serif',
    zen: '"Zen Kaku Gothic New", "Hiragino Sans", system-ui, sans-serif',
    ibm: '"IBM Plex Sans JP", "Hiragino Sans", system-ui, sans-serif',
    line: '"LINE Seed JP", "Hiragino Sans", system-ui, sans-serif',
    mincho: '"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Source Han Serif", "Liberation Serif", Georgia, serif',
  };

  const LATIN_RANGE =
    'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+FFFD';

  const LOCAL_BASE_FACES = [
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
  ];

  const REMOTE_PRESETS = {
    biz: { query: 'BIZ+UDPGothic:wght@400;700' },
    zen: { query: 'Zen+Kaku+Gothic+New:wght@400;700' },
    ibm: { query: 'IBM+Plex+Sans+JP:wght@400;600' },
    line: { query: 'LINE+Seed+JP:wght@400;700' },
    mincho: { query: 'Noto+Serif+JP:wght@400..700' },
  };

  const loader = globalThis.__cwFontLoader;

  const normalizeMeasure = (raw) => {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return DEFAULTS.measure;
    if (n >= 980) return 66;
    const ic = n > 100 ? Math.round(n / 15 / 2) * 2 : Math.round(n);
    return Math.min(66, Math.max(36, ic));
  };

  const sanitizeFontInput = (raw) =>
    String(raw || '').replace(/[{};<>\\]/g, '').trim();

  const formatFontStack = (raw) =>
    sanitizeFontInput(raw)
      .split(',')
      .map((p) => p.replace(/['"]/g, '').trim())
      .filter(Boolean)
      .map((p) =>
        /^(?:sans-serif|serif|monospace|cursive|fantasy|system-ui|ui-sans-serif|ui-serif|ui-monospace|ui-rounded)$/i.test(p)
          ? p
          : `"${p}"`
      )
      .join(', ');

  let hasApplied = false;
  let lastVisualKey = '';
  let activeRemoteSpecs = [];
  let customDebounceTimer = 0;

  const getActiveSpecs = () => activeRemoteSpecs;
  const scheduleDynamicRefresh = loader?.observeDynamicText(getActiveSpecs);

  const loadRemoteSpecs = (specs) => {
    if (!loader || !specs.length) return;
    const text = document.body?.innerText || '';
    for (const spec of specs) {
      loader.loadGoogleFont(spec, text).catch(() => {});
    }
  };

  const applySettings = (cfg) => {
    const settings = { ...DEFAULTS, ...cfg };
    const root = document.documentElement;
    const visualKey = `${settings.theme}|${settings.mode}`;

    const custom = sanitizeFontInput(settings.customFont);
    const customStack = formatFontStack(custom);
    const fontStack =
      settings.fontPreset === 'custom' && customStack
        ? `${customStack}, ${FONT_STACKS.system}`
        : FONT_STACKS[settings.fontPreset] || FONT_STACKS.system;

    const write = () => {
      root.dataset.cwTheme = settings.theme;
      root.dataset.cwMode = settings.mode;
      root.dataset.cwDensity = settings.density;
      root.dataset.cwZen = String(Boolean(settings.zen));
      root.dataset.cwFont = settings.fontPreset;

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

    loader?.loadLocalFaces('base', LOCAL_BASE_FACES).catch(() => {});

    if (customDebounceTimer) {
      clearTimeout(customDebounceTimer);
      customDebounceTimer = 0;
    }

    if (REMOTE_PRESETS[settings.fontPreset]) {
      activeRemoteSpecs = [REMOTE_PRESETS[settings.fontPreset]];
      loadRemoteSpecs(activeRemoteSpecs);
      scheduleDynamicRefresh?.();
    } else if (settings.fontPreset === 'custom' && custom && loader) {
      const families = loader.parseCustomFontFamilies(custom);
      activeRemoteSpecs = families.map((family) => ({ family }));
      customDebounceTimer = setTimeout(() => {
        customDebounceTimer = 0;
        loadRemoteSpecs(activeRemoteSpecs);
      }, 220);
    } else {
      activeRemoteSpecs = [];
    }
  };

  chrome.storage.sync.get(DEFAULTS).then(applySettings).catch(() => applySettings(DEFAULTS));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    chrome.storage.sync.get(DEFAULTS).then(applySettings);
  });
})();
