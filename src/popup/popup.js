const DEFAULTS = {
  theme: 'sumi',
  mode: 'auto',
  density: 'cozy',
  layoutWidth: 'default',
  layoutOrder: 'standard',
  sideWidth: null,
  railWidth: null,
  zen: false,
  hideChatworkLive: false,
  calmEmoticons: false,
  fontPreset: 'system',
  customFont: '',
  fontSize: 14.5,
  lineHeight: 1.65,
  measure: 48,
};

function normalizeMeasure(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return DEFAULTS.measure;
  if (n >= 980) return 66;
  const ic = n > 100 ? Math.round(n / 15 / 2) * 2 : Math.round(n);
  return Math.min(66, Math.max(36, ic));
}

let currentState = { ...DEFAULTS };

const zenToggleEl = document.getElementById('zenToggle');
const hideLiveToggleEl = document.getElementById('hideLiveToggle');
const calmEmoticonsToggleEl = document.getElementById('calmEmoticonsToggle');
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
  document.documentElement.dataset.cwTheme = s.theme;
  document.documentElement.dataset.cwMode = s.mode;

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
  zenToggleEl.checked = Boolean(s.zen);
  hideLiveToggleEl.checked = Boolean(s.hideChatworkLive);
  calmEmoticonsToggleEl.checked = Boolean(s.calmEmoticons);
  for (const r of document.querySelectorAll('input[name="theme"]')) {
    r.checked = r.value === s.theme;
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

function savePatch(patch) {
  const next = { ...currentState, ...patch };
  syncPreviewAndUI(next);
  chrome.storage.sync.set(next);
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

zenToggleEl.addEventListener('change', () => {
  savePatch({ zen: zenToggleEl.checked });
});

hideLiveToggleEl.addEventListener('change', () => {
  savePatch({ hideChatworkLive: hideLiveToggleEl.checked });
});

calmEmoticonsToggleEl.addEventListener('change', () => {
  savePatch({ calmEmoticons: calmEmoticonsToggleEl.checked });
});

for (const radio of document.querySelectorAll('input[name="theme"]')) {
  radio.addEventListener('change', () => {
    if (radio.checked) savePatch({ theme: radio.value });
  });
}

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
