(() => {
  if (globalThis.__cwFxMounted) return;
  globalThis.__cwFxMounted = true;

  const root = document.documentElement;
  const reducedMotionMQ = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const darkSchemeMQ = window.matchMedia?.('(prefers-color-scheme: dark)');

  // Per-theme RGB palettes matching the 6 OKLCH themes in modern.css
  const THEME_PALETTES = {
    sumi: {
      dark: { accent: [232, 92, 62], rimCore: [255, 240, 234] },
      light: { accent: [204, 74, 46], rimCore: [224, 92, 62] },
    },
    aizome: {
      dark: { accent: [108, 158, 242], rimCore: [226, 238, 255] },
      light: { accent: [56, 108, 212], rimCore: [76, 126, 224] },
    },
    hinoki: {
      dark: { accent: [98, 182, 136], rimCore: [228, 248, 236] },
      light: { accent: [64, 134, 96], rimCore: [76, 152, 110] },
    },
    monochrome: {
      dark: { accent: [220, 220, 224], rimCore: [248, 248, 250] },
      light: { accent: [56, 56, 60], rimCore: [78, 78, 84] },
    },
    kitsune: {
      dark: { accent: [232, 158, 76], rimCore: [255, 240, 218] },
      light: { accent: [192, 118, 36], rimCore: [212, 136, 48] },
    },
    asagi: {
      dark: { accent: [102, 186, 202], rimCore: [226, 248, 252] },
      light: { accent: [56, 132, 148], rimCore: [70, 148, 166] },
    },
  };

  function isDarkMode() {
    if (root.dataset.cwTheme === 'custom' && root.dataset.cwCustomPolarity) {
      return root.dataset.cwCustomPolarity === 'dark';
    }
    const mode = root.dataset.cwMode;
    if (mode === 'dark') return true;
    if (mode === 'light') return false;
    return Boolean(darkSchemeMQ?.matches);
  }

  function parseHexRgb(hex) {
    const m = /^\s*#([0-9a-f]{6})\s*$/i.exec(String(hex || ''));
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function getPalette() {
    const theme = root.dataset.cwTheme || 'sumi';
    if (theme === 'custom') {
      const rgb = parseHexRgb(root.dataset.cwCustomPrimary);
      if (rgb) {
        const [r, g, b] = rgb;
        const rimCore = isDarkMode()
          ? [
              Math.round(r + (255 - r) * 0.72),
              Math.round(g + (255 - g) * 0.72),
              Math.round(b + (255 - b) * 0.72),
            ]
          : [r, g, b];
        return { accent: [r, g, b], rimCore };
      }
    }
    const set = THEME_PALETTES[theme] || THEME_PALETTES.sumi;
    return isDarkMode() ? set.dark : set.light;
  }

  function getBentoGap() {
    const raw = root.dataset.cwBentoGap;
    if (raw === undefined || raw === '') return 10;
    const n = Number(raw);
    if (!Number.isFinite(n)) return 10;
    return Math.min(10, Math.max(0, Math.round(n)));
  }

  function isFxEnabled() {
    return root.dataset.cwFx !== 'false';
  }

  function isWashiEnabled() {
    return root.dataset.cwWashi !== 'false';
  }

  function getWashiIntensity() {
    const raw = Number(root.dataset.cwWashiIntensity);
    if (!Number.isFinite(raw)) return 0.55;
    return Math.min(1, Math.max(0, raw / 100));
  }

  function isMotionAllowed() {
    return isFxEnabled() && !reducedMotionMQ?.matches;
  }

  // -------------------------------------------------------------------------
  // 1. Baked Procedural Washi Paper & Sumi Micro-Grain (cached raw tile, <1ms intensity rescale)
  // -------------------------------------------------------------------------
  let rawLightGrain = null;
  let rawDarkGrain = null;
  let scaledGrainCanvas = null;
  let scaledGrainCtx = null;
  let lastGrainKey = '';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function bakeGrainTexture(dark) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const rand = mulberry32(dark ? 0x51a7f3c9 : 0x8b4e2d17);
    const img = ctx.createImageData(size, size);
    const d = img.data;

    for (let i = 0; i < d.length; i += 4) {
      const n = rand() - 0.5 + (rand() - 0.5);
      if (dark) {
        const bright = n > 0;
        const v = bright ? 236 : 8;
        const a = Math.min(255, Math.round(Math.abs(n) * (bright ? 10 : 13)));
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = Math.min(255, v + 4);
        d[i + 3] = a;
      } else {
        const warm = n > 0;
        d[i] = warm ? 118 : 255;
        d[i + 1] = warm ? 102 : 250;
        d[i + 2] = warm ? 80 : 238;
        d[i + 3] = Math.min(255, Math.round(Math.abs(n) * (warm ? 26 : 18)));
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle seamless organic pulp / ink-wash tonal clouding
    const cloudCount = dark ? 6 : 8;
    for (let c = 0; c < cloudCount; c++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rad = 42 + rand() * 58;
      const isWarm = rand() > 0.45;
      const alpha = dark
        ? (0.022 + rand() * 0.018).toFixed(3)
        : (0.022 + rand() * 0.020).toFixed(3);
      const rgb = dark
        ? isWarm ? '255,255,255' : '0,0,0'
        : isWarm ? '138,118,90' : '255,252,244';
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const gx = cx + ox;
          const gy = cy + oy;
          if (gx + rad < 0 || gx - rad > size || gy + rad < 0 || gy - rad > size) continue;
          const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, rad);
          g.addColorStop(0, `rgba(${rgb},${alpha})`);
          g.addColorStop(1, `rgba(${rgb},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(gx, gy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Seamless tileable kozo paper fibers (light) / brushed sumi fibers (dark)
    const fiberCount = dark ? 42 : 92;
    ctx.lineCap = 'round';
    for (let f = 0; f < fiberCount; f++) {
      const x0 = rand() * size;
      const y0 = rand() * size;
      const angle = rand() * Math.PI * 2;
      const len = (dark ? 16 : 16) + rand() * (dark ? 28 : 34);
      const bend = (rand() - 0.5) * 16;
      const x2 = x0 + Math.cos(angle) * len;
      const y2 = y0 + Math.sin(angle) * len;
      const cx = (x0 + x2) * 0.5 - Math.sin(angle) * bend;
      const cy = (y0 + y2) * 0.5 + Math.cos(angle) * bend;

      const isHighlight = rand() > 0.64;
      ctx.lineWidth = (dark ? 0.6 : 0.65) + rand() * 0.7;
      if (dark) {
        ctx.strokeStyle = isHighlight
          ? `rgba(255,255,255,${(0.030 + rand() * 0.028).toFixed(3)})`
          : `rgba(0,0,0,${(0.045 + rand() * 0.035).toFixed(3)})`;
      } else {
        ctx.strokeStyle = isHighlight
          ? `rgba(255,253,246,${(0.085 + rand() * 0.055).toFixed(3)})`
          : `rgba(112,92,68,${(0.048 + rand() * 0.047).toFixed(3)})`;
      }

      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          if (
            Math.max(x0, x2, cx) + ox < -4 ||
            Math.min(x0, x2, cx) + ox > size + 4 ||
            Math.max(y0, y2, cy) + oy < -4 ||
            Math.min(y0, y2, cy) + oy > size + 4
          ) {
            continue;
          }
          ctx.beginPath();
          ctx.moveTo(x0 + ox, y0 + oy);
          ctx.quadraticCurveTo(cx + ox, cy + oy, x2 + ox, y2 + oy);
          ctx.stroke();
        }
      }
    }

    // Fine handmade Echizen washi mineral flecks (light mode only)
    if (!dark) {
      for (let m = 0; m < 18; m++) {
        const mx = rand() * size;
        const my = rand() * size;
        const mr = 0.6 + rand() * 0.75;
        ctx.fillStyle = `rgba(104,84,60,${(0.055 + rand() * 0.055).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return canvas;
  }

  function syncGrainVar() {
    const intensity = getWashiIntensity();
    if (!isWashiEnabled() || intensity <= 0) {
      lastGrainKey = '';
      root.style.removeProperty('--cw-grain-url');
      return;
    }
    const dark = isDarkMode();
    const key = `${dark ? 'd' : 'l'}:${Math.round(intensity * 100)}`;
    if (key === lastGrainKey) return;

    if (dark && !rawDarkGrain) rawDarkGrain = bakeGrainTexture(true);
    if (!dark && !rawLightGrain) rawLightGrain = bakeGrainTexture(false);
    const src = dark ? rawDarkGrain : rawLightGrain;
    if (!src) return;

    if (!scaledGrainCanvas) {
      scaledGrainCanvas = document.createElement('canvas');
      scaledGrainCanvas.width = 256;
      scaledGrainCanvas.height = 256;
      scaledGrainCtx = scaledGrainCanvas.getContext('2d');
    }
    if (!scaledGrainCtx) return;

    scaledGrainCtx.clearRect(0, 0, 256, 256);
    scaledGrainCtx.globalAlpha = intensity;
    scaledGrainCtx.drawImage(src, 0, 0);
    scaledGrainCtx.globalAlpha = 1;

    try {
      const url = `url("${scaledGrainCanvas.toDataURL('image/png')}")`;
      lastGrainKey = key;
      root.style.setProperty('--cw-grain-url', url);
    } catch {}
  }

  // -------------------------------------------------------------------------
  // 2. Zero-Style-Recalc GPU 1px Specular Rim Light on Bento Islands (0 FPS idle)
  // -------------------------------------------------------------------------
  const ISLAND_SELECTORS = [
    '#_sideContent',
    '#_roomHeader',
    '#_timeLine',
    '#_chatSendArea [data-testid="message-input-area"]',
    '#_subContentArea',
  ];

  let rimCanvas = null;
  let rimCtx = null;
  let rimRects = [];
  let railHandleRect = null;
  let railToggleRect = null;
  let rimResizeObserver = null;
  let rimPointerActive = false;
  let pointerX = -9999;
  let pointerY = -9999;
  let rimRaf = 0;
  let rectRefreshTimer = 0;

  function resizeOverlayCanvas(canvas, ctx) {
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(window.innerWidth * dpr);
    const h = Math.round(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function measureIslandRects() {
    rectRefreshTimer = 0;
    const next = [];
    for (const sel of ISLAND_SELECTORS) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= 24 && r.height >= 24) {
        next.push({ x: r.left, y: r.top, w: r.width, h: r.height });
      }
    }
    rimRects = next;

    const handleEl = document.getElementById('cw-rail-resizer');
    const toggleEl = handleEl?.querySelector('.cw-rail-toggle');
    if (handleEl && toggleEl) {
      const hr = handleEl.getBoundingClientRect();
      const tr = toggleEl.getBoundingClientRect();
      railHandleRect = hr.width > 0 && hr.height > 0 ? { x: hr.left, y: hr.top, w: hr.width, h: hr.height } : null;
      railToggleRect = tr.width > 0 && tr.height > 0 ? { x: tr.left, y: tr.top, w: tr.width, h: tr.height } : null;
    } else {
      railHandleRect = null;
      railToggleRect = null;
    }

    scheduleRimDraw();
  }

  function scheduleRectRefresh() {
    if (rectRefreshTimer) return;
    rectRefreshTimer = requestAnimationFrame(measureIslandRects);
  }

  function observeIslands() {
    if (!rimResizeObserver) {
      rimResizeObserver = new ResizeObserver(scheduleRectRefresh);
    }
    rimResizeObserver.disconnect();
    for (const sel of ISLAND_SELECTORS) {
      const el = document.querySelector(sel);
      if (el) rimResizeObserver.observe(el);
    }
    measureIslandRects();
  }

  function clearRim() {
    if (!rimCtx || !rimCanvas) return;
    rimCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  function drawRim() {
    rimRaf = 0;
    if (!rimCtx || !rimCanvas) return;
    clearRim();
    if (!rimPointerActive || !isMotionAllowed() || root.dataset.cwModal === 'true' || !rimRects.length) {
      return;
    }

    const dark = isDarkMode();
    const pal = getPalette();
    const [cr, cg, cb] = pal.rimCore;
    const [ar, ag, ab] = pal.accent;
    const radius = 195;
    const bentoGap = getBentoGap();

    rimCtx.lineWidth = 1.25;
    for (let i = 0; i < rimRects.length; i++) {
      const r = rimRects[i];
      const nearX = Math.max(r.x, Math.min(pointerX, r.x + r.w));
      const nearY = Math.max(r.y, Math.min(pointerY, r.y + r.h));
      const dx = pointerX - nearX;
      const dy = pointerY - nearY;
      if (dx * dx + dy * dy > radius * radius) continue;

      const grad = rimCtx.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, radius);
      if (dark) {
        grad.addColorStop(0, `rgba(${cr},${cg},${cb},0.46)`);
        grad.addColorStop(0.32, `rgba(${ar},${ag},${ab},0.36)`);
        grad.addColorStop(0.72, `rgba(${ar},${ag},${ab},0.10)`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
      } else {
        grad.addColorStop(0, `rgba(${cr},${cg},${cb},0.52)`);
        grad.addColorStop(0.38, `rgba(${ar},${ag},${ab},0.28)`);
        grad.addColorStop(0.75, `rgba(${ar},${ag},${ab},0.07)`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
      }

      rimCtx.strokeStyle = grad;
      rimCtx.beginPath();
      rimCtx.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, bentoGap * 0.8);
      rimCtx.stroke();
    }

    // Punch out the rail collapse/expand button whenever it is visible so rim lines never cross it
    if (railToggleRect) {
      const railCollapsed = root.dataset.cwRailCollapsed === 'true';
      const hoveringHandle =
        railHandleRect &&
        pointerX >= railHandleRect.x - 5 &&
        pointerX <= railHandleRect.x + railHandleRect.w + 5 &&
        pointerY >= railHandleRect.y - 4 &&
        pointerY <= railHandleRect.y + railHandleRect.h + 4;
      if (railCollapsed || hoveringHandle) {
        rimCtx.save();
        rimCtx.globalCompositeOperation = 'destination-out';
        rimCtx.fillStyle = '#000';
        rimCtx.beginPath();
        rimCtx.roundRect(
          railToggleRect.x - 0.5,
          railToggleRect.y - 0.5,
          railToggleRect.w + 1,
          railToggleRect.h + 1,
          bentoGap * 0.4
        );
        rimCtx.fill();
        rimCtx.restore();
      }
    }
  }

  function scheduleRimDraw() {
    if (!rimRaf) rimRaf = requestAnimationFrame(drawRim);
  }

  function getRimHost() {
    return document.getElementById('_wrapper') || document.getElementById('root') || document.body;
  }

  function syncRimHost() {
    if (!rimCanvas) return;
    const host = getRimHost();
    if (host && rimCanvas.parentElement !== host) {
      host.appendChild(rimCanvas);
    }
  }

  function initRimCanvas() {
    if (rimCanvas) {
      syncRimHost();
      return;
    }
    rimCanvas = document.createElement('canvas');
    rimCanvas.id = 'cw-rim-canvas';
    rimCanvas.setAttribute('aria-hidden', 'true');
    syncRimHost();
    rimCtx = rimCanvas.getContext('2d');
    resizeOverlayCanvas(rimCanvas, rimCtx);
    observeIslands();
  }

  // -------------------------------------------------------------------------
  // 3. Sleeping-Canvas Hanko Seal & Ink-Wash Ripple Bursts (0 FPS idle!)
  // -------------------------------------------------------------------------
  let burstCanvas = null;
  let burstCtx = null;
  let burstRaf = 0;
  const activeBursts = [];

  function initBurstCanvas() {
    if (burstCanvas) return;
    burstCanvas = document.createElement('canvas');
    burstCanvas.id = 'cw-burst-canvas';
    burstCanvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(burstCanvas);
    burstCtx = burstCanvas.getContext('2d');
    resizeOverlayCanvas(burstCanvas, burstCtx);
  }

  function spawnHankoBurst(x, y) {
    if (!burstCtx || !isMotionAllowed()) return;
    const pal = getPalette();
    const [ar, ag, ab] = pal.accent;
    const particles = [];
    const count = 13;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = 1.6 + Math.random() * 2.4;
      particles.push({
        ang,
        spd,
        size: 1.4 + Math.random() * 2.1,
        ink: i % 3 === 0,
      });
    }
    activeBursts.push({
      kind: 'hanko',
      x,
      y,
      t0: performance.now(),
      dur: 620,
      rgb: [ar, ag, ab],
      dark: isDarkMode(),
      particles,
    });
    if (!burstRaf) burstRaf = requestAnimationFrame(renderBursts);
  }

  function spawnReactionRipple(x, y) {
    if (!burstCtx || !isMotionAllowed()) return;
    const pal = getPalette();
    const [ar, ag, ab] = pal.accent;
    const particles = [];
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.4;
      particles.push({ ang, spd: 1.1 + Math.random() * 1.1, size: 1.2 + Math.random() * 1.0 });
    }
    activeBursts.push({
      kind: 'ripple',
      x,
      y,
      t0: performance.now(),
      dur: 400,
      rgb: [ar, ag, ab],
      dark: isDarkMode(),
      particles,
    });
    if (!burstRaf) burstRaf = requestAnimationFrame(renderBursts);
  }

  function easeOutCubic(t) {
    return 1 - (1 - t) * (1 - t) * (1 - t);
  }

  function easeOutQuart(t) {
    const u = 1 - t;
    return 1 - u * u * u * u;
  }

  function renderBursts(now) {
    burstRaf = 0;
    if (!burstCtx || !burstCanvas) return;
    burstCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let i = activeBursts.length - 1; i >= 0; i--) {
      const b = activeBursts[i];
      const p = (now - b.t0) / b.dur;
      if (p >= 1) {
        activeBursts.splice(i, 1);
        continue;
      }

      const [r, g, bl] = b.rgb;
      const e = easeOutCubic(p);
      const fade = 1 - Math.pow(p, 1.8);

      if (b.kind === 'hanko') {
        const washR = 6 + e * 30;
        const wash = burstCtx.createRadialGradient(b.x, b.y, 0, b.x, b.y, washR);
        wash.addColorStop(0, `rgba(${r},${g},${bl},${(0.22 * fade).toFixed(3)})`);
        wash.addColorStop(1, `rgba(${r},${g},${bl},0)`);
        burstCtx.fillStyle = wash;
        burstCtx.beginPath();
        burstCtx.arc(b.x, b.y, washR, 0, Math.PI * 2);
        burstCtx.fill();

        const outerR = 7 + easeOutQuart(p) * 24;
        burstCtx.strokeStyle = `rgba(${r},${g},${bl},${(0.85 * fade).toFixed(3)})`;
        burstCtx.lineWidth = Math.max(0.6, 2.0 * (1 - p * 0.65));
        burstCtx.beginPath();
        burstCtx.arc(b.x, b.y, outerR, 0, Math.PI * 2);
        burstCtx.stroke();

        const stampAlpha = p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.35) / 0.65);
        if (stampAlpha > 0.01) {
          const scale = p < 0.22 ? 1.24 - easeOutCubic(p / 0.22) * 0.24 : 1.0;
          const lift = -p * 14;
          burstCtx.save();
          burstCtx.translate(b.x, b.y + lift);
          burstCtx.scale(scale, scale);
          burstCtx.strokeStyle = `rgba(${r},${g},${bl},${(0.82 * stampAlpha).toFixed(3)})`;
          burstCtx.lineWidth = 1.4;
          burstCtx.beginPath();
          burstCtx.arc(0, 0, 10.5, 0, Math.PI * 2);
          burstCtx.stroke();
          burstCtx.fillStyle = `rgba(${r},${g},${bl},${(0.92 * stampAlpha).toFixed(3)})`;
          burstCtx.font = '700 11px "Hiragino Sans", "Noto Sans CJK JP", sans-serif';
          burstCtx.textAlign = 'center';
          burstCtx.textBaseline = 'middle';
          burstCtx.fillText('済', 0, 0.5);
          burstCtx.restore();
        }

        const inkColor = b.dark ? '235,235,240' : '42,40,36';
        for (const pt of b.particles) {
          const dist = pt.spd * 13 * easeOutQuart(p);
          const px = b.x + Math.cos(pt.ang) * dist;
          const py = b.y + Math.sin(pt.ang) * dist + p * p * 7;
          const rad = pt.size * (1 - p * 0.55);
          burstCtx.fillStyle = pt.ink
            ? `rgba(${inkColor},${(0.42 * fade).toFixed(3)})`
            : `rgba(${r},${g},${bl},${(0.75 * fade).toFixed(3)})`;
          burstCtx.beginPath();
          burstCtx.arc(px, py, Math.max(0.4, rad), 0, Math.PI * 2);
          burstCtx.fill();
        }
      } else {
        const ringR = 5 + easeOutQuart(p) * 18;
        burstCtx.strokeStyle = `rgba(${r},${g},${bl},${(0.72 * fade).toFixed(3)})`;
        burstCtx.lineWidth = Math.max(0.6, 1.5 * (1 - p * 0.6));
        burstCtx.beginPath();
        burstCtx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
        burstCtx.stroke();

        for (const pt of b.particles) {
          const dist = pt.spd * 11 * easeOutQuart(p);
          const px = b.x + Math.cos(pt.ang) * dist;
          const py = b.y + Math.sin(pt.ang) * dist;
          burstCtx.fillStyle = `rgba(${r},${g},${bl},${(0.68 * fade).toFixed(3)})`;
          burstCtx.beginPath();
          burstCtx.arc(px, py, Math.max(0.4, pt.size * (1 - p * 0.5)), 0, Math.PI * 2);
          burstCtx.fill();
        }
      }
    }

    if (activeBursts.length > 0) {
      burstRaf = requestAnimationFrame(renderBursts);
    }
  }

  function handleActionClick(e) {
    if (!isMotionAllowed()) return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    const btn = target.closest('button, [role="button"]');
    if (!btn) return;

    const isTaskComplete =
      btn.dataset.cwBtnComplete === 'true' ||
      (btn.closest('._taskList, .chatInfoTaskArea, #_taskWindow') &&
        /^(?:完了|Complete|Done)$/i.test((btn.textContent || '').trim()));

    if (isTaskComplete) {
      const r = btn.getBoundingClientRect();
      spawnHankoBurst(r.left + r.width * 0.5, r.top + r.height * 0.5);
      return;
    }

    const aria = btn.getAttribute('aria-label') || '';
    if (
      aria.includes('リアクションを確認') ||
      aria.includes('すべてのリアクションを見る') ||
      Boolean(btn.querySelector('use[href="#icon_more"]'))
    ) {
      return;
    }
    const isReaction =
      btn.matches('[data-testid="timeline_message_reaction_result-reaction"]') ||
      Boolean(btn.closest('[data-testid*="reaction"]:not([aria-label*="リアクションを確認"])')) ||
      (Boolean(btn.closest('[data-cw-portal]')) && Boolean(btn.querySelector('img[alt]')) && btn.getBoundingClientRect().width <= 48);

    if (isReaction) {
      const r = btn.getBoundingClientRect();
      spawnReactionRipple(r.left + r.width * 0.5, r.top + r.height * 0.5);
    }
  }

  // -------------------------------------------------------------------------
  // 4. Lifecycle & Global Listeners (0 FPS idle, zero style recalc)
  // -------------------------------------------------------------------------
  const RIM_SUPPRESS_SELECTOR =
    '[role="dialog"], .dialogContainer, ._cwFWBase, ._cwFWInner, #_fileWindow, ._cwDGBase, [data-testid="backdrop"], [data-cw-modal-card], [role="menu"], [role="listbox"], [data-cw-portal], [data-cw-portal-card], [data-cw-reaction-menu], [data-testid="assignee-picker"], #_information > div > div:nth-child(2), .tooltip, dialog[open]';

  function handlePointerMove(e) {
    if (!isMotionAllowed()) return;
    if (e.target instanceof Element && e.target.closest(RIM_SUPPRESS_SELECTOR)) {
      if (rimPointerActive) {
        rimPointerActive = false;
        scheduleRimDraw();
      }
      return;
    }
    pointerX = e.clientX;
    pointerY = e.clientY;
    rimPointerActive = true;
    scheduleRimDraw();
  }

  function handlePointerLeave() {
    rimPointerActive = false;
    scheduleRimDraw();
  }

  function handleResize() {
    if (rimCanvas && rimCtx) resizeOverlayCanvas(rimCanvas, rimCtx);
    if (burstCanvas && burstCtx) resizeOverlayCanvas(burstCanvas, burstCtx);
    scheduleRectRefresh();
  }

  function syncAll() {
    syncRimHost();
    syncGrainVar();
    scheduleRectRefresh();
  }

  function boot() {
    if (!document.body) return;
    syncGrainVar();
    initRimCanvas();
    initBurstCanvas();

    let mountChecks = 0;
    const mountTimer = setInterval(() => {
      mountChecks++;
      syncRimHost();
      observeIslands();
      if (rimRects.length >= 5 && rimCanvas?.parentElement?.id === '_wrapper') clearInterval(mountTimer);
      else if (mountChecks >= 16) clearInterval(mountTimer);
    }, 500);

    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('blur', handlePointerLeave, { passive: true });
    document.addEventListener('click', handleActionClick, { capture: true, passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.attributeName === 'data-cw-modal') {
          scheduleRimDraw();
        } else {
          syncAll();
          break;
        }
      }
    }).observe(root, {
      attributes: true,
      attributeFilter: [
        'data-cw-theme',
        'data-cw-mode',
        'data-cw-fx',
        'data-cw-washi',
        'data-cw-washi-intensity',
        'data-cw-zen',
        'data-cw-layout',
        'data-cw-rail-collapsed',
        'data-cw-density',
        'data-cw-modal',
        'data-cw-custom-polarity',
        'data-cw-custom-primary',
        'data-cw-bento-gap',
      ],
    });

    reducedMotionMQ?.addEventListener?.('change', syncAll);
    darkSchemeMQ?.addEventListener?.('change', syncAll);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
