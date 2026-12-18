(() => {
  const DEFAULTS = {
    theme: 'sumi',
    mode: 'auto',
    density: 'cozy',
    layoutWidth: 'default',
    layoutOrder: 'standard',
    railCollapsed: false,
    sideWidth: null,
    railWidth: null,
    zen: false,
    hideChatworkLive: false,
    calmEmoticons: false,
    hideCompanyName: false,
    hideOwnHeader: false,
    visualEffects: true,
    washiTexture: true,
    washiIntensity: 55,
    fontPreset: 'system',
    customFont: '',
    fontSize: 14.5,
    lineHeight: 1.65,
    measure: 48,
    customColors: null,
    bentoGap: 10,
  };

  const DEFAULT_CUSTOM_COLORS = {
    text: '#e6e4df',
    bg: '#16181d',
    primary: '#e04f33',
    accent: '#2ea88a',
  };

  const LAYOUT_PRESETS = {
    slim: { side: 216, rail: 268 },
    default: { side: 256, rail: 316 },
    wide: { side: 304, rail: 368 },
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

  const sanitizeHex = (val, fallback) => {
    const s = String(val || '').trim();
    return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : fallback;
  };

  const hexToOklch = (hex) => {
    const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const r = toLin(parseInt(hex.slice(1, 3), 16) / 255);
    const g = toLin(parseInt(hex.slice(3, 5), 16) / 255);
    const b = toLin(parseInt(hex.slice(5, 7), 16) / 255);

    const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

    const l = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
    const a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
    const bLab = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;

    const c = Math.hypot(a, bLab);
    let h = (Math.atan2(bLab, a) * 180) / Math.PI;
    if (h < 0) h += 360;
    if (h >= 360) h -= 360;
    return { l, c, h };
  };

  const hueDist = (a, b) => {
    const d = Math.abs((((a - b) % 360) + 360) % 360);
    return d > 180 ? 360 - d : d;
  };

  let hasApplied = false;
  let lastVisualKey = '';
  let lastLayoutOrder = DEFAULTS.layoutOrder;
  let activeRemoteSpecs = [];
  let customDebounceTimer = 0;

  const getActiveSpecs = () => activeRemoteSpecs;
  const scheduleDynamicRefresh = loader?.observeDynamicText(getActiveSpecs);

  const loadRemoteSpecs = (specs) => {
    if (!loader || !specs.length) return;
    const text = document.body?.textContent || '';
    for (const spec of specs) {
      loader.loadGoogleFont(spec, text).catch(() => {});
    }
  };

  const applySettings = (cfg) => {
    const settings = { ...DEFAULTS, ...cfg };
    const root = document.documentElement;
    const visualKey = `${settings.theme}|${settings.mode}`;
    const orderChanged = hasApplied && settings.layoutOrder !== lastLayoutOrder;

    const custom = sanitizeFontInput(settings.customFont);
    const customStack = formatFontStack(custom);
    const fontStack =
      settings.fontPreset === 'custom' && customStack
        ? `${customStack}, ${FONT_STACKS.system}`
        : FONT_STACKS[settings.fontPreset] || FONT_STACKS.system;

    const write = () => {
      const preset = LAYOUT_PRESETS[settings.layoutWidth] || LAYOUT_PRESETS.default;
      const sideW =
        Number.isFinite(settings.sideWidth) && settings.sideWidth > 0
          ? Math.min(380, Math.max(190, Math.round(settings.sideWidth)))
          : preset.side;
      const railW =
        Number.isFinite(settings.railWidth) && settings.railWidth > 0
          ? Math.min(560, Math.max(230, Math.round(settings.railWidth)))
          : preset.rail;

      root.dataset.cwTheme = settings.theme;
      root.dataset.cwMode = settings.mode;
      root.dataset.cwDensity = settings.density;
      root.dataset.cwLayoutWidth = settings.layoutWidth in LAYOUT_PRESETS ? settings.layoutWidth : 'default';
      root.dataset.cwLayout = settings.layoutOrder === 'mirrored' ? 'mirrored' : 'standard';
      root.dataset.cwRailCollapsed = String(Boolean(settings.railCollapsed));
      root.dataset.cwZen = String(Boolean(settings.zen));
      root.dataset.cwHideLive = String(Boolean(settings.hideChatworkLive));
      root.dataset.cwCalmEmoticons = String(Boolean(settings.calmEmoticons));
      root.dataset.cwHideCompany = String(Boolean(settings.hideCompanyName));
      root.dataset.cwHideOwnHeader = String(Boolean(settings.hideOwnHeader));
      root.dataset.cwFx = String(Boolean(settings.visualEffects));
      root.dataset.cwWashi = String(Boolean(settings.washiTexture));
      const washiAmt = Number.isFinite(Number(settings.washiIntensity))
        ? Math.min(100, Math.max(0, Math.round(Number(settings.washiIntensity))))
        : DEFAULTS.washiIntensity;
      root.dataset.cwWashiIntensity = String(washiAmt);
      root.dataset.cwFont = settings.fontPreset;

      root.style.setProperty('--cw-side-w', `${sideW}px`);
      root.style.setProperty('--cw-rail-w', `${railW}px`);
      root.style.setProperty('--cw-font-sans', fontStack);
      root.style.setProperty('--cw-reading-size', `${Number(settings.fontSize) || DEFAULTS.fontSize}px`);
      root.style.setProperty('--cw-reading-leading', `${Number(settings.lineHeight) || DEFAULTS.lineHeight}`);
      const m = normalizeMeasure(settings.measure);
      root.style.setProperty('--cw-reading-measure', m >= 66 ? '100%' : `${m}ic`);

      const rawGap = settings.bentoGap;
      const bentoGap =
        rawGap !== null && rawGap !== '' && Number.isFinite(Number(rawGap))
          ? Math.min(10, Math.max(0, Math.round(Number(rawGap))))
          : DEFAULTS.bentoGap;
      root.dataset.cwBentoGap = String(bentoGap);
      root.style.setProperty('--cw-gap-bento', `${bentoGap}px`);

      if (settings.theme === 'custom') {
        const rawColors =
          settings.customColors && typeof settings.customColors === 'object' ? settings.customColors : {};
        const text = sanitizeHex(rawColors.text, DEFAULT_CUSTOM_COLORS.text);
        const bg = sanitizeHex(rawColors.bg, DEFAULT_CUSTOM_COLORS.bg);
        const primary = sanitizeHex(rawColors.primary, DEFAULT_CUSTOM_COLORS.primary);
        const accent = sanitizeHex(rawColors.accent, DEFAULT_CUSTOM_COLORS.accent);

        const bgLch = hexToOklch(bg);
        const priLch = hexToOklch(primary);
        const isDark = bgLch.l < 0.56;

        root.dataset.cwCustomPolarity = isDark ? 'dark' : 'light';
        root.dataset.cwCustomPrimary = primary;
        root.style.setProperty('--cw-custom-text', text);
        root.style.setProperty('--cw-custom-bg', bg);
        root.style.setProperty('--cw-custom-primary', primary);
        root.style.setProperty('--cw-custom-accent', accent);

        if (priLch.c > 0.05 && hueDist(priLch.h, 74) < 32) {
          root.style.setProperty(
            '--cw-custom-warning',
            `oklch(${isDark ? 0.78 : 0.62} 0.17 ${priLch.h < 74 ? 104 : 322})`
          );
        } else {
          root.style.removeProperty('--cw-custom-warning');
        }

        if (priLch.c > 0.05 && hueDist(priLch.h, 24) < 30) {
          root.style.setProperty('--cw-custom-danger', `oklch(${isDark ? 0.68 : 0.54} 0.21 348)`);
        } else {
          root.style.removeProperty('--cw-custom-danger');
        }
      } else {
        delete root.dataset.cwCustomPolarity;
        delete root.dataset.cwCustomPrimary;
        root.style.removeProperty('--cw-custom-text');
        root.style.removeProperty('--cw-custom-bg');
        root.style.removeProperty('--cw-custom-primary');
        root.style.removeProperty('--cw-custom-accent');
        root.style.removeProperty('--cw-custom-warning');
        root.style.removeProperty('--cw-custom-danger');
      }
    };

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (
      hasApplied &&
      (visualKey !== lastVisualKey || orderChanged) &&
      document.startViewTransition &&
      !reduceMotion &&
      document.body
    ) {
      if (orderChanged) root.dataset.cwVtMorph = 'layout';
      const vt = document.startViewTransition(write);
      if (orderChanged) {
        vt.finished.finally(() => {
          if (root.dataset.cwVtMorph === 'layout') delete root.dataset.cwVtMorph;
        });
      }
    } else {
      write();
    }

    hasApplied = true;
    lastVisualKey = visualKey;
    lastLayoutOrder = settings.layoutOrder;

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
