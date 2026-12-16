(() => {
  function getOverlayHost() {
    return document.getElementById('_wrapper') || document.getElementById('root') || document.body;
  }

  function syncOverlayHosts() {
    const host = getOverlayHost();
    if (!host) return;
    for (const el of [copyBtn, jumpBtn, quickJumpBtn]) {
      if (el && el.parentElement !== host) {
        host.appendChild(el);
      }
    }
  }

  // 0. Polite Screen-Reader Status Announcer (WCAG 4.1.3)
  let liveEl = null;
  function announce(msg) {
    if (!document.body || !msg) return;
    if (!liveEl) {
      liveEl = document.createElement('div');
      liveEl.id = 'cw-a11y-live';
      liveEl.setAttribute('aria-live', 'polite');
      liveEl.setAttribute('aria-atomic', 'true');
      document.body.appendChild(liveEl);
    }
    liveEl.textContent = '';
    requestAnimationFrame(() => {
      if (liveEl) liveEl.textContent = msg;
    });
  }

  // 1. Floating Code Copy Pill (Zero React DOM mutation)
  let copyBtn = null;
  let activeCode = null;
  let hideTimer = null;
  let copiedTimer = null;

  function ensureCopyBtn() {
    if (copyBtn || !document.body) return copyBtn;
    copyBtn = document.createElement('button');
    copyBtn.id = 'cw-code-copy-btn';
    copyBtn.type = 'button';
    copyBtn.textContent = 'コピー';
    copyBtn.setAttribute('aria-label', 'コードブロックをコピー');
    copyBtn.hidden = true;

    copyBtn.addEventListener('click', async () => {
      if (!activeCode) return;
      try {
        await navigator.clipboard.writeText(activeCode.innerText);
        copyBtn.textContent = 'コピー済み ✓';
        copyBtn.dataset.copied = 'true';
        announce('コードをクリップボードにコピーしました');
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => {
          if (!copyBtn) return;
          copyBtn.textContent = 'コピー';
          delete copyBtn.dataset.copied;
        }, 1400);
      } catch {
        copyBtn.textContent = 'コピー';
      }
    });

    copyBtn.addEventListener('pointerenter', () => clearTimeout(hideTimer));
    copyBtn.addEventListener('pointerleave', scheduleHide);
    getOverlayHost().appendChild(copyBtn);
    return copyBtn;
  }

  function positionCopyBtn(codeEl) {
    const btn = ensureCopyBtn();
    if (!btn) return;
    const r = codeEl.getBoundingClientRect();
    const tl = document.getElementById('_timeLine');
    const tr = tl ? tl.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    if (r.width < 40 || r.height < 20 || r.bottom < tr.top + 12 || r.top > tr.bottom - 12) {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    const bw = btn.offsetWidth || 54;
    btn.style.top = `${Math.max(Math.round(tr.top + 8), Math.round(r.top + 8))}px`;
    btn.style.left = `${Math.round(r.right - bw - 8)}px`;
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (copyBtn) copyBtn.hidden = true;
      activeCode = null;
    }, 120);
  }

  function handlePointerOnCode(e) {
    const code = e.target?.closest?.('code[data-cwopen="[code]"]');
    if (code) {
      clearTimeout(hideTimer);
      if (activeCode !== code || copyBtn?.hidden) {
        activeCode = code;
        positionCopyBtn(code);
      }
    }
  }

  document.addEventListener('pointerover', handlePointerOnCode, { passive: true });
  document.addEventListener('pointermove', handlePointerOnCode, { passive: true });

  document.addEventListener(
    'pointerout',
    (e) => {
      const leavingCode = e.target?.closest?.('code[data-cwopen="[code]"]');
      if (!leavingCode) return;
      const into = e.relatedTarget;
      if (into === copyBtn || (into && leavingCode.contains(into))) return;
      scheduleHide();
    },
    { passive: true }
  );

  // 2. "Jump to Latest" Floating Pill when scrolled up in #_timeLine
  let jumpBtn = null;
  let jumpRaf = 0;

  function getTimelineScroller() {
    const tl = document.getElementById('_timeLine');
    if (!tl) return null;
    const inner = tl.firstElementChild;
    if (inner && inner.scrollHeight > inner.clientHeight + 4) return inner;
    return tl;
  }

  function ensureJumpBtn() {
    if (jumpBtn || !document.body) return jumpBtn;
    jumpBtn = document.createElement('button');
    jumpBtn.id = 'cw-jump-latest';
    jumpBtn.type = 'button';
    jumpBtn.textContent = '↓ 最新へ';
    jumpBtn.setAttribute('aria-label', '最新のメッセージへ移動');
    jumpBtn.hidden = true;

    jumpBtn.addEventListener('click', () => {
      const scroller = getTimelineScroller();
      if (!scroller) return;
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
      announce('最新のメッセージへ移動しました');
    });

    getOverlayHost().appendChild(jumpBtn);
    return jumpBtn;
  }

  function updateJumpBtn() {
    jumpRaf = 0;
    const tl = document.getElementById('_timeLine');
    const scroller = getTimelineScroller();
    if (!tl || !scroller) {
      if (jumpBtn) jumpBtn.hidden = true;
      return;
    }
    const distFromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    if (distFromBottom > 72) {
      const btn = ensureJumpBtn();
      if (!btn) return;
      const r = tl.getBoundingClientRect();
      if (r.width < 120 || r.height < 120) {
        btn.hidden = true;
        return;
      }
      btn.hidden = false;
      const bw = btn.offsetWidth || 82;
      const bh = btn.offsetHeight || 28;
      btn.style.top = `${Math.round(r.bottom - bh - 14)}px`;
      btn.style.left = `${Math.round(r.right - bw - 18)}px`;
    } else if (jumpBtn) {
      jumpBtn.hidden = true;
    }
  }

  function scheduleJumpCheck() {
    if (!jumpRaf) jumpRaf = requestAnimationFrame(updateJumpBtn);
  }

  document.addEventListener(
    'scroll',
    (e) => {
      const t = e.target;
      if (t === document || t?.id === '_timeLine' || t?.parentElement?.id === '_timeLine') {
        if (activeCode && copyBtn && !copyBtn.hidden) {
          positionCopyBtn(activeCode);
        }
        scheduleJumpCheck();
      }
    },
    { capture: true, passive: true }
  );

  window.addEventListener(
    'resize',
    () => {
      scheduleJumpCheck();
      scheduleQuickJumpCheck();
    },
    { passive: true }
  );

  // 2b. Discoverable Quick Switcher Trigger & Own-Message Right-Align Tagging (Zero React DOM mutation for layout)
  let quickJumpBtn = null;
  let quickJumpRaf = 0;
  let cachedMyAid = null;
  let mineRaf = 0;

  function detectMyIdentity() {
    if (!cachedMyAid) {
      for (const script of document.querySelectorAll('script:not([src])')) {
        const m = script.textContent?.match(/\bMYID\s*=\s*['"](\d+)['"]/);
        if (m) {
          cachedMyAid = m[1];
          break;
        }
      }
    }
    const acctBtn = document.querySelector('[data-testid="global-header_account-menu_menu-button"]');
    const myName = acctBtn?.querySelector('div')?.textContent?.trim() || '';
    const myAvatar = acctBtn?.querySelector('img')?.src || '';
    return { myAid: cachedMyAid, myName, myAvatar };
  }

  function markOwnMessages() {
    mineRaf = 0;
    const tl = document.getElementById('_timeLine');
    if (!tl) return;
    const { myAid, myName, myAvatar } = detectMyIdentity();
    if (!myAid && !myName) return;

    let lastGroupIsMine = false;
    for (const msg of tl.querySelectorAll('._message')) {
      if (!msg.id) {
        lastGroupIsMine = false;
        if ('cwMine' in msg.dataset) delete msg.dataset.cwMine;
        continue;
      }

      const speaker = msg.querySelector('._speaker');
      let isMine;
      if (speaker) {
        const aid = speaker.querySelector('[data-aid]')?.getAttribute('data-aid') || '';
        const name = msg.querySelector('[data-testid="timeline_user-name"]')?.textContent?.trim() || '';
        const avatar = speaker.querySelector('img.userIconImage')?.src || '';
        if (myAid && aid) {
          isMine = aid === myAid;
        } else {
          isMine = Boolean(myName && name === myName && (!myAvatar || !avatar || avatar === myAvatar));
        }
        lastGroupIsMine = isMine;
      } else {
        isMine = lastGroupIsMine;
      }

      const nextVal = String(isMine);
      if (msg.dataset.cwMine !== nextVal) {
        msg.dataset.cwMine = nextVal;
      }
    }
  }

  function scheduleMineCheck() {
    if (!mineRaf) mineRaf = requestAnimationFrame(markOwnMessages);
  }

  function ensureQuickJumpBtn() {
    if (quickJumpBtn || !document.body) return quickJumpBtn;
    const btn = document.createElement('button');
    btn.id = 'cw-quick-jump-trigger';
    btn.type = 'button';
    const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || '');
    const shortcutLabel = isMac ? '⌘K' : 'Ctrl K';
    btn.setAttribute('aria-label', `${shortcutLabel} でチャットルームを素早く検索・切替`);
    btn.title = `チャット名で即座に移動 (${shortcutLabel})`;

    const label = document.createElement('span');
    label.className = 'cw-quick-jump__label';
    label.textContent = 'チャットを素早く切替';

    const kbd = document.createElement('kbd');
    kbd.className = 'cw-quick-jump__kbd';
    kbd.textContent = shortcutLabel;

    btn.append(label, kbd);
    btn.addEventListener('click', togglePalette);
    getOverlayHost().appendChild(btn);
    quickJumpBtn = btn;
    return btn;
  }

  function updateQuickJumpTrigger() {
    quickJumpRaf = 0;
    const container = document.getElementById('_roomListContainer');
    const zen = document.documentElement?.dataset?.cwZen === 'true';
    const rect = container?.getBoundingClientRect();
    const shouldShow = Boolean(container && !zen && rect && rect.width >= 180 && rect.height > 0);
    if (!shouldShow) {
      if (quickJumpBtn) quickJumpBtn.hidden = true;
      return;
    }
    const btn = ensureQuickJumpBtn();
    if (btn) btn.hidden = false;
  }

  function scheduleQuickJumpCheck() {
    if (!quickJumpRaf) quickJumpRaf = requestAnimationFrame(updateQuickJumpTrigger);
  }

  const mountQuickJumpObserver = () => {
    syncOverlayHosts();
    updateQuickJumpTrigger();
    markOwnMessages();
    if (document.documentElement) {
      new MutationObserver(() => {
        updateQuickJumpTrigger();
        scheduleJumpCheck();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-cw-zen'] });
    }
    const root = document.getElementById('root') || document.body;
    if (root) {
      const obs = new MutationObserver(() => {
        syncOverlayHosts();
        if (document.getElementById('_roomListContainer')) {
          if (!quickJumpBtn) updateQuickJumpTrigger();
          else scheduleQuickJumpCheck();
          scheduleJumpCheck();
        }
        if (document.getElementById('_timeLine')) {
          scheduleMineCheck();
        }
      });
      obs.observe(root, { childList: true, subtree: true });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountQuickJumpObserver, { once: true });
  } else {
    mountQuickJumpObserver();
  }

  // 3. Native <dialog> Top-Layer Quick Room Switcher (Cmd/Ctrl + K)
  let palette = null;
  let searchInput = null;
  let listEl = null;
  let entries = [];
  let selectedIdx = 0;

  function collectRooms() {
    const items = [...document.querySelectorAll('#_roomListArea li[role="tab"]')];
    return items.map((el) => {
      const titleEl = el.querySelector('p');
      const imgEl = el.querySelector('img[data-testid="room-list_room-icon"]');
      const unreadEl = el.querySelector('[data-testid*="unread"], [class*="unread"]');
      return {
        el,
        name: (titleEl?.textContent || el.textContent || '').trim(),
        avatar: imgEl?.src || '',
        selected: el.getAttribute('aria-selected') === 'true',
        unread: unreadEl?.textContent?.trim() || '',
      };
    });
  }

  function renderList(filter = '') {
    if (!listEl) return;
    const q = filter.trim().toLowerCase();
    const filtered = q
      ? entries.filter((item) => item.name.toLowerCase().includes(q))
      : entries;

    listEl.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement('li');
      empty.className = 'cw-palette__empty';
      empty.textContent = '該当するチャットがありません';
      listEl.appendChild(empty);
      selectedIdx = -1;
      return;
    }

    selectedIdx = Math.max(0, Math.min(selectedIdx, filtered.length - 1));

    filtered.forEach((item, idx) => {
      const li = document.createElement('li');
      li.className = 'cw-palette__item';
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(idx === selectedIdx));

      if (item.avatar) {
        const img = document.createElement('img');
        img.src = item.avatar;
        img.alt = '';
        li.appendChild(img);
      }

      const name = document.createElement('span');
      name.className = 'cw-palette__name';
      name.textContent = item.name;
      li.appendChild(name);

      if (item.unread) {
        const badge = document.createElement('span');
        badge.className = 'cw-palette__badge';
        badge.textContent = item.unread;
        li.appendChild(badge);
      } else if (item.selected) {
        const cur = document.createElement('span');
        cur.className = 'cw-palette__current';
        cur.textContent = '表示中';
        li.appendChild(cur);
      }

      li.addEventListener('click', () => {
        item.el.click();
        palette.close();
        announce(`${item.name} に切り替えました`);
        scheduleJumpCheck();
      });

      listEl.appendChild(li);
    });
  }

  function moveSelection(delta) {
    const opts = [...listEl.querySelectorAll('.cw-palette__item')];
    if (!opts.length) return;
    selectedIdx = (selectedIdx + delta + opts.length) % opts.length;
    opts.forEach((el, i) => {
      const active = i === selectedIdx;
      el.setAttribute('aria-selected', String(active));
      if (active) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function ensurePalette() {
    if (palette) return palette;
    palette = document.createElement('dialog');
    palette.id = 'cw-room-palette';
    palette.setAttribute('aria-label', 'チャットルームを切り替え');

    const head = document.createElement('div');
    head.className = 'cw-palette__head';

    searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'cw-palette__input';
    searchInput.placeholder = 'チャット名で検索…';
    searchInput.setAttribute('aria-label', 'チャットルームを絞り込み');

    const kbd = document.createElement('kbd');
    kbd.className = 'cw-palette__kbd';
    kbd.textContent = 'ESC';

    head.append(searchInput, kbd);

    listEl = document.createElement('ul');
    listEl.className = 'cw-palette__list';
    listEl.setAttribute('role', 'listbox');

    palette.append(head, listEl);

    searchInput.addEventListener('input', () => {
      selectedIdx = 0;
      renderList(searchInput.value);
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveSelection(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveSelection(-1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const active = listEl.querySelector('.cw-palette__item[aria-selected="true"]');
        active?.click();
      }
    });

    palette.addEventListener('click', (e) => {
      if (e.target === palette) palette.close();
    });

    document.body.appendChild(palette);
    return palette;
  }

  function togglePalette() {
    const dlg = ensurePalette();
    if (dlg.open) {
      dlg.close();
      return;
    }
    entries = collectRooms();
    selectedIdx = 0;
    searchInput.value = '';
    renderList('');
    dlg.showModal();
    searchInput.focus();
  }

  async function toggleZenMode() {
    const next = document.documentElement.dataset.cwZen !== 'true';
    document.documentElement.dataset.cwZen = String(next);
    scheduleQuickJumpCheck();
    scheduleJumpCheck();
    try {
      await chrome.storage.sync.set({ zen: next });
    } catch {}
    announce(next ? '集中モードをオンにしました' : '集中モードをオフにしました');
  }

  function isEditableTarget(target) {
    if (!target) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  document.addEventListener(
    'keydown',
    (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && !e.altKey && !e.shiftKey && (e.code === 'KeyK' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        togglePalette();
        return;
      }
      if (
        mod &&
        !e.altKey &&
        !e.shiftKey &&
        (e.code === 'Backslash' || e.code === 'IntlYen' || e.code === 'IntlRo' || e.key === '\\' || e.key === '¥')
      ) {
        e.preventDefault();
        toggleZenMode();
        return;
      }
      if (mod || e.altKey || isEditableTarget(e.target) || palette?.open) return;
      if (e.key === '/') {
        const search = document.querySelector('#_headerSearch input');
        if (search) {
          e.preventDefault();
          search.focus();
        }
      } else if (e.key === 'i') {
        const composer = document.getElementById('_chatText');
        if (composer) {
          e.preventDefault();
          composer.focus();
        }
      }
    },
    true
  );
})();
