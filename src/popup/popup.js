const DEFAULTS = {
  theme: 'sumi',
  customColors: null,
  mode: 'auto',
  density: 'cozy',
  layoutWidth: 'default',
  layoutOrder: 'standard',
  bentoGap: 10,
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
};

const PRESET_SEEDS = {
  sumi: {
    light: { bg: '#fcfaf6', text: '#1d1a16', primary: '#df2321', accent: '#008a68' },
    dark: { bg: '#090b0f', text: '#dddad6', primary: '#fc5141', accent: '#00c09a' },
  },
  aizome: {
    light: { bg: '#fafcfe', text: '#1d1a16', primary: '#0160c1', accent: '#008a68' },
    dark: { bg: '#070c15', text: '#dddad6', primary: '#48a0f4', accent: '#00c09a' },
  },
  hinoki: {
    light: { bg: '#fcfaf6', text: '#1d1a16', primary: '#177945', accent: '#0062bb' },
    dark: { bg: '#080e0a', text: '#dddad6', primary: '#53b678', accent: '#60b0ff' },
  },
  monochrome: {
    light: { bg: '#fcfcfc', text: '#1d1a16', primary: '#161616', accent: '#008a68' },
    dark: { bg: '#0a0a0a', text: '#dddad6', primary: '#dedede', accent: '#00c09a' },
  },
  kitsune: {
    light: { bg: '#fefbf5', text: '#1d1a16', primary: '#b65b00', accent: '#008a68' },
    dark: { bg: '#120b06', text: '#dddad6', primary: '#ed9d43', accent: '#00c09a' },
  },
  asagi: {
    light: { bg: '#f9fdfd', text: '#1d1a16', primary: '#00737b', accent: '#9c5500' },
    dark: { bg: '#060e10', text: '#dddad6', primary: '#35b9c0', accent: '#e9aa4e' },
  },
};

const DEFAULT_CUSTOM_COLORS = {
  text: '#e6e4df',
  bg: '#16181d',
  primary: '#e04f33',
  accent: '#2ea88a',
};

function sanitizeHex(val, fallback) {
  const s = String(val || '').trim();
  return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : fallback;
}

function sanitizeCustomColors(raw, fallback = DEFAULT_CUSTOM_COLORS) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    text: sanitizeHex(src.text, fallback.text),
    bg: sanitizeHex(src.bg, fallback.bg),
    primary: sanitizeHex(src.primary, fallback.primary),
    accent: sanitizeHex(src.accent, fallback.accent),
  };
}

function hexToOklch(hex) {
  const s = sanitizeHex(hex, '#000000');
  const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const r = toLin(parseInt(s.slice(1, 3), 16) / 255);
  const g = toLin(parseInt(s.slice(3, 5), 16) / 255);
  const b = toLin(parseInt(s.slice(5, 7), 16) / 255);
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
  const bLab = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;
  const c = Math.hypot(a, bLab);
  const h = c < 1e-6 ? 0 : ((Math.atan2(bLab, a) * 180) / Math.PI + 360) % 360;
  return { l: L, c, h };
}

function oklchToHex({ l, c, h }) {
  const hr = (h * Math.PI) / 180;
  const a = c * Math.cos(hr);
  const b = c * Math.sin(hr);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.2914855480 * b;
  const L = l_ * l_ * l_;
  const M = m_ * m_ * m_;
  const S = s_ * s_ * s_;
  const lin = [
    +4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.7076147010 * S,
  ];
  const toHex = (v) => {
    const cl = Math.min(1, Math.max(0, v));
    const srgb = cl <= 0.0031308 ? 12.92 * cl : 1.055 * Math.pow(cl, 1 / 2.4) - 0.055;
    return Math.round(Math.min(255, Math.max(0, srgb * 255)))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${lin.map(toHex).join('')}`;
}

function invertCustomColors(colors) {
  const clean = sanitizeCustomColors(colors);
  const bgLch = hexToOklch(clean.bg);
  const textLch = hexToOklch(clean.text);
  const reflectL = (l) => Math.min(0.985, Math.max(0.11, 1.11 - l));
  return {
    ...clean,
    bg: oklchToHex({ ...bgLch, l: reflectL(bgLch.l) }),
    text: oklchToHex({ ...textLch, l: reflectL(textLch.l) }),
  };
}

function isEffectiveDark(mode) {
  return mode === 'dark' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

function normalizeMeasure(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return DEFAULTS.measure;
  if (n >= 980) return 66;
  const ic = n > 100 ? Math.round(n / 15 / 2) * 2 : Math.round(n);
  return Math.min(66, Math.max(36, ic));
}

let currentState = { ...DEFAULTS };
let lastPresetTheme = 'sumi';

const bentoGapEl = document.getElementById('bentoGap');
const bentoGapOutEl = document.getElementById('bentoGapOut');
const zenToggleEl = document.getElementById('zenToggle');
const hideLiveToggleEl = document.getElementById('hideLiveToggle');
const calmEmoticonsToggleEl = document.getElementById('calmEmoticonsToggle');
const hideCompanyToggleEl = document.getElementById('hideCompanyToggle');
const hideOwnHeaderToggleEl = document.getElementById('hideOwnHeaderToggle');
const visualEffectsToggleEl = document.getElementById('visualEffectsToggle');
const washiTextureToggleEl = document.getElementById('washiTextureToggle');
const washiIntensityWrapEl = document.getElementById('washiIntensityWrap');
const washiIntensityEl = document.getElementById('washiIntensity');
const washiIntensityOutEl = document.getElementById('washiIntensityOut');
const customSwatchBgEl = document.getElementById('customSwatchBg');
const customSwatchTextEl = document.getElementById('customSwatchText');
const customSwatchPrimaryEl = document.getElementById('customSwatchPrimary');
const customSwatchAccentEl = document.getElementById('customSwatchAccent');
const customThemeWrapEl = document.getElementById('customThemeWrap');
const customColorTextEl = document.getElementById('customColorText');
const customColorTextHexEl = document.getElementById('customColorTextHex');
const customColorBgEl = document.getElementById('customColorBg');
const customColorBgHexEl = document.getElementById('customColorBgHex');
const customColorPrimaryEl = document.getElementById('customColorPrimary');
const customColorPrimaryHexEl = document.getElementById('customColorPrimaryHex');
const customColorAccentEl = document.getElementById('customColorAccent');
const customColorAccentHexEl = document.getElementById('customColorAccentHex');
const seedFromPresetBtn = document.getElementById('seedFromPresetBtn');
const invertCustomBtn = document.getElementById('invertCustomBtn');
const fontPresetEl = document.getElementById('fontPreset');
const customFontWrapEl = document.getElementById('customFontWrap');
const customFontEl = document.getElementById('customFont');
const fontSizeEl = document.getElementById('fontSize');
const lineHeightEl = document.getElementById('lineHeight');
const measureEl = document.getElementById('measure');
const fontSizeOutEl = document.getElementById('fontSizeOut');
const lineHeightOutEl = document.getElementById('lineHeightOut');
const measureOutEl = document.getElementById('measureOut');
const resetBtn = document.getElementById('resetBtn');

function syncPreviewAndUI(cfg) {
  const s = { ...DEFAULTS, ...cfg };
  currentState = s;
  if (s.theme !== 'custom' && PRESET_SEEDS[s.theme]) {
    lastPresetTheme = s.theme;
  }

  const root = document.documentElement;
  root.dataset.cwTheme = s.theme;
  root.dataset.cwMode = s.mode;

  for (const r of document.querySelectorAll('input[name="mode"]')) {
    r.checked = r.value === s.mode;
  }
  for (const r of document.querySelectorAll('input[name="density"]')) {
    r.checked = r.value === s.density;
  }
  for (const r of document.querySelectorAll('input[name="layoutWidth"]')) {
    r.checked = r.value === s.layoutWidth;
  }
  for (const r of document.querySelectorAll('input[name="layoutOrder"]')) {
    r.checked = r.value === s.layoutOrder;
  }

  const rawGap = Number(s.bentoGap);
  const gap = Number.isFinite(rawGap) ? Math.min(10, Math.max(0, Math.round(rawGap))) : DEFAULTS.bentoGap;
  bentoGapEl.value = String(gap);
  bentoGapOutEl.textContent = `${gap}px`;

  zenToggleEl.checked = Boolean(s.zen);
  hideLiveToggleEl.checked = Boolean(s.hideChatworkLive);
  calmEmoticonsToggleEl.checked = Boolean(s.calmEmoticons);
  hideCompanyToggleEl.checked = Boolean(s.hideCompanyName);
  hideOwnHeaderToggleEl.checked = Boolean(s.hideOwnHeader);
  visualEffectsToggleEl.checked = Boolean(s.visualEffects);
  washiTextureToggleEl.checked = Boolean(s.washiTexture);
  const washiAmt = Number.isFinite(Number(s.washiIntensity))
    ? Math.min(100, Math.max(10, Math.round(Number(s.washiIntensity))))
    : DEFAULTS.washiIntensity;
  washiIntensityWrapEl.hidden = !s.washiTexture;
  washiIntensityEl.value = String(washiAmt);
  washiIntensityOutEl.textContent = `${washiAmt}%`;
  for (const r of document.querySelectorAll('input[name="theme"]')) {
    r.checked = r.value === s.theme;
  }

  const seed = PRESET_SEEDS[lastPresetTheme]?.[isEffectiveDark(s.mode) ? 'dark' : 'light'] || PRESET_SEEDS.sumi.dark;
  const customColors = sanitizeCustomColors(s.customColors, seed);
  customSwatchBgEl.style.setProperty('--swatch', customColors.bg);
  customSwatchTextEl.style.setProperty('--swatch', customColors.text);
  customSwatchPrimaryEl.style.setProperty('--swatch', customColors.primary);
  customSwatchAccentEl.style.setProperty('--swatch', customColors.accent);

  const isCustom = s.theme === 'custom';
  customThemeWrapEl.hidden = !isCustom;
  if (isCustom) {
    customColorTextEl.value = customColors.text;
    customColorTextHexEl.textContent = customColors.text;
    customColorBgEl.value = customColors.bg;
    customColorBgHexEl.textContent = customColors.bg;
    customColorPrimaryEl.value = customColors.primary;
    customColorPrimaryHexEl.textContent = customColors.primary;
    customColorAccentEl.value = customColors.accent;
    customColorAccentHexEl.textContent = customColors.accent;

    const bgLch = hexToOklch(customColors.bg);
    root.dataset.cwCustomPolarity = bgLch.l < 0.56 ? 'dark' : 'light';
    root.style.setProperty('--cw-custom-text', customColors.text);
    root.style.setProperty('--cw-custom-bg', customColors.bg);
    root.style.setProperty('--cw-custom-primary', customColors.primary);
    root.style.setProperty('--cw-custom-accent', customColors.accent);
  } else {
    delete root.dataset.cwCustomPolarity;
    root.style.removeProperty('--cw-custom-text');
    root.style.removeProperty('--cw-custom-bg');
    root.style.removeProperty('--cw-custom-primary');
    root.style.removeProperty('--cw-custom-accent');
  }

  fontPresetEl.value = s.fontPreset;
  customFontEl.value = s.customFont;
  customFontWrapEl.hidden = s.fontPreset !== 'custom';

  const m = normalizeMeasure(s.measure);
  fontSizeEl.value = String(s.fontSize);
  lineHeightEl.value = String(s.lineHeight);
  measureEl.value = String(m);

  fontSizeOutEl.textContent = `${Number(s.fontSize).toFixed(1).replace(/\.0$/, '')}px`;
  lineHeightOutEl.textContent = Number(s.lineHeight).toFixed(2);
  measureOutEl.textContent = m >= 66 ? '全幅' : `${m}ic`;
}

let syncWriteTimer = 0;

function savePatch(patch, debounceMs = 0) {
  const next = { ...currentState, ...patch };
  syncPreviewAndUI(next);
  if (syncWriteTimer) {
    clearTimeout(syncWriteTimer);
    syncWriteTimer = 0;
  }
  if (debounceMs > 0) {
    syncWriteTimer = setTimeout(() => {
      syncWriteTimer = 0;
      chrome.storage.sync.set(currentState);
    }, debounceMs);
  } else {
    chrome.storage.sync.set(next);
  }
}

for (const radio of document.querySelectorAll('input[name="mode"]')) {
  radio.addEventListener('change', () => {
    if (radio.checked) savePatch({ mode: radio.value });
  });
}

for (const radio of document.querySelectorAll('input[name="density"]')) {
  radio.addEventListener('change', () => {
    if (radio.checked) savePatch({ density: radio.value });
  });
}

for (const radio of document.querySelectorAll('input[name="layoutWidth"]')) {
  radio.addEventListener('change', () => {
    if (radio.checked) savePatch({ layoutWidth: radio.value, sideWidth: null, railWidth: null });
  });
}

for (const radio of document.querySelectorAll('input[name="layoutOrder"]')) {
  radio.addEventListener('change', () => {
    if (radio.checked) savePatch({ layoutOrder: radio.value });
  });
}

bentoGapEl.addEventListener('input', () => {
  const v = Math.min(10, Math.max(0, Math.round(Number(bentoGapEl.value))));
  bentoGapOutEl.textContent = `${v}px`;
  savePatch({ bentoGap: v }, 60);
});

zenToggleEl.addEventListener('change', () => {
  savePatch({ zen: zenToggleEl.checked });
});

hideLiveToggleEl.addEventListener('change', () => {
  savePatch({ hideChatworkLive: hideLiveToggleEl.checked });
});

calmEmoticonsToggleEl.addEventListener('change', () => {
  savePatch({ calmEmoticons: calmEmoticonsToggleEl.checked });
});

hideCompanyToggleEl.addEventListener('change', () => {
  savePatch({ hideCompanyName: hideCompanyToggleEl.checked });
});

hideOwnHeaderToggleEl.addEventListener('change', () => {
  savePatch({ hideOwnHeader: hideOwnHeaderToggleEl.checked });
});

visualEffectsToggleEl.addEventListener('change', () => {
  savePatch({ visualEffects: visualEffectsToggleEl.checked });
});

washiTextureToggleEl.addEventListener('change', () => {
  savePatch({ washiTexture: washiTextureToggleEl.checked });
});

washiIntensityEl.addEventListener('input', () => {
  savePatch({ washiIntensity: Number(washiIntensityEl.value) }, 80);
});

for (const radio of document.querySelectorAll('input[name="theme"]')) {
  radio.addEventListener('change', () => {
    if (!radio.checked) return;
    if (radio.value === 'custom' && !currentState.customColors) {
      const seed =
        PRESET_SEEDS[lastPresetTheme]?.[isEffectiveDark(currentState.mode) ? 'dark' : 'light'] ||
        PRESET_SEEDS.sumi.dark;
      savePatch({ theme: 'custom', customColors: { ...seed } });
    } else {
      savePatch({ theme: radio.value });
    }
  });
}

function readCustomPickers() {
  return sanitizeCustomColors({
    text: customColorTextEl.value,
    bg: customColorBgEl.value,
    primary: customColorPrimaryEl.value,
    accent: customColorAccentEl.value,
  });
}

for (const picker of [customColorTextEl, customColorBgEl, customColorPrimaryEl, customColorAccentEl]) {
  picker.addEventListener('input', () => {
    savePatch({ theme: 'custom', customColors: readCustomPickers() }, 60);
  });
}

seedFromPresetBtn.addEventListener('click', () => {
  const seed =
    PRESET_SEEDS[lastPresetTheme]?.[isEffectiveDark(currentState.mode) ? 'dark' : 'light'] ||
    PRESET_SEEDS.sumi.dark;
  savePatch({ theme: 'custom', customColors: { ...seed } });
});

invertCustomBtn.addEventListener('click', () => {
  const base =
    currentState.customColors ||
    PRESET_SEEDS[lastPresetTheme]?.[isEffectiveDark(currentState.mode) ? 'dark' : 'light'] ||
    PRESET_SEEDS.sumi.dark;
  savePatch({ theme: 'custom', customColors: invertCustomColors(base) });
});

fontPresetEl.addEventListener('change', () => {
  savePatch({ fontPreset: fontPresetEl.value });
});

customFontEl.addEventListener('input', () => {
  savePatch({ customFont: customFontEl.value });
});

fontSizeEl.addEventListener('input', () => {
  savePatch({ fontSize: Number(fontSizeEl.value) });
});

lineHeightEl.addEventListener('input', () => {
  savePatch({ lineHeight: Number(lineHeightEl.value) });
});

measureEl.addEventListener('input', () => {
  savePatch({ measure: Number(measureEl.value) });
});

resetBtn.addEventListener('click', () => {
  savePatch(DEFAULTS);
});

chrome.storage.sync.get(DEFAULTS).then(syncPreviewAndUI);
globalThis.__cwFontLoader?.loadGoogleFont({ query: 'BIZ+UDPGothic:wght@400;700' }, document.body.innerText).catch(() => {});
