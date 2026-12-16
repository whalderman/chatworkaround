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

  // 1. Floating Code Copy Pill (CSS Anchor Positioned to active [code] block)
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
    copyBtn.addEventListener('pointerleave', scheduleHideCopyBtn);
    getOverlayHost().appendChild(copyBtn);
    return copyBtn;
  }

  function setActiveCode(codeEl) {
    if (activeCode && activeCode !== codeEl) {
      delete activeCode.dataset.cwCopyTarget;
    }
    activeCode = codeEl || null;
    if (activeCode) {
      activeCode.dataset.cwCopyTarget = 'true';
      const btn = ensureCopyBtn();
      if (btn) btn.hidden = false;
    } else if (copyBtn) {
      copyBtn.hidden = true;
    }
  }

  function scheduleHideCopyBtn() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      setActiveCode(null);
    }, 120);
  }

  function handlePointerOnCode(e) {
    const code = e.target?.closest?.('code[data-cwopen="[code]"]');
    if (code) {
      clearTimeout(hideTimer);
      if (activeCode !== code || copyBtn?.hidden) {
        setActiveCode(code);
      }
    }
  }

  document.addEventListener('pointerover', handlePointerOnCode, { passive: true });
  document.addEventListener(
    'pointerout',
    (e) => {
      const leavingCode = e.target?.closest?.('code[data-cwopen="[code]"]');
      if (!leavingCode) return;
      const into = e.relatedTarget;
      if (into === copyBtn || (into && leavingCode.contains(into))) return;
      scheduleHideCopyBtn();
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
      const nativeBtn = document.querySelector(
        '#_timeLine button[aria-label="最新メッセージに移動する"], #_timeLine button[aria-label="Move to latest message"]'
      );
      if (nativeBtn) nativeBtn.click();
      const scroller = getTimelineScroller();
      if (scroller) scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
      announce('最新のメッセージへ移動しました');
    });

    getOverlayHost().appendChild(jumpBtn);
    return jumpBtn;
  }

  function updateJumpBtn() {
    jumpRaf = 0;
    const scroller = getTimelineScroller();
    if (!scroller) {
      if (jumpBtn && !jumpBtn.hidden) jumpBtn.hidden = true;
      return;
    }
    const distFromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    if (distFromBottom > 72) {
      const btn = ensureJumpBtn();
      if (btn && btn.hidden) btn.hidden = false;
    } else if (jumpBtn && !jumpBtn.hidden) {
      jumpBtn.hidden = true;
    }
  }

  function scheduleJumpCheck() {
    if (!jumpRaf) {
      jumpRaf = requestAnimationFrame(updateJumpBtn);
    }
  }

  document.addEventListener(
    'scroll',
    (e) => {
      const target = e.target;
      if (target === document || target?.id === '_timeLine' || target?.parentElement?.id === '_timeLine') {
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

  // 3. Timeline Own-Message Detection (data-cw-mine) & Live Arrival Animation
  let cachedMyAid = null;

  function getMyIdentity() {
    if (!cachedMyAid) {
      for (const script of document.querySelectorAll('script:not([src])')) {
        const match = script.textContent?.match(/\bMYID\s*=\s*['"](\d+)['"]/);
        if (match) {
          cachedMyAid = match[1];
          break;
        }
      }
    }
    const btn = document.querySelector('[data-testid="global-header_account-menu_menu-button"]');
    const myName = btn?.querySelector('div')?.textContent?.trim() || '';
    const myAvatar = btn?.querySelector('img')?.src || '';
    return { myAid: cachedMyAid, myName, myAvatar };
  }

  function setDataset(el, key, value) {
    if (!el) return;
    if (value) {
      if (el.dataset[key] !== value) el.dataset[key] = value;
    } else if (key in el.dataset) {
      delete el.dataset[key];
    }
  }

  const taggedMessages = new WeakSet();
  const observedContainers = new WeakSet();
  const roomMaxSeenMid = new Map();
  let currentRoomId = '';
  let maxSeenMid = 0n;

  function getCurrentRoomId() {
    const hashMatch = location.hash?.match(/rid(\d+)/);
    if (hashMatch) return hashMatch[1];
    const activeTab = document.querySelector('#_roomListArea li[role="tab"][aria-selected="true"]');
    return (activeTab && (activeTab.dataset.rid || activeTab.getAttribute('data-rid') || activeTab.id)) || '';
  }

  function parseMessageId(msgEl) {
    const match = (msgEl.dataset?.mid || msgEl.id || '').match(/(\d+)$/);
    if (!match) return 0n;
    try {
      return BigInt(match[1]);
    } catch {
      return 0n;
    }
  }

  function clearLiveArrive(msgEl) {
    if (msgEl && 'cwLiveArrive' in msgEl.dataset) {
      delete msgEl.dataset.cwLiveArrive;
    }
  }

  function triggerLiveArrive(msgEl) {
    msgEl.dataset.cwLiveArrive = 'true';
    const done = () => clearLiveArrive(msgEl);
    msgEl.addEventListener('animationend', done, { once: true });
    setTimeout(done, 220);
  }

  function inheritPrevMine(wrapEl) {
    let prev = wrapEl.previousElementSibling;
    while (prev) {
      const prevMsg = prev.querySelector(':scope > ._message');
      if (prevMsg && 'cwMine' in prevMsg.dataset) {
        return prevMsg.dataset.cwMine === 'true';
      }
      prev = prev.previousElementSibling;
    }
    return false;
  }

  function processTimelineRow(rowEl, identity, allowLiveArrive) {
    if (!rowEl || rowEl.nodeType !== 1 || rowEl.tagName !== 'DIV') return;
    const msgEl = rowEl.querySelector(':scope > ._message');
    if (!msgEl || taggedMessages.has(msgEl)) return;
    taggedMessages.add(msgEl);

    const speakerEl = msgEl.querySelector(':scope > div > ._speaker');
    const { myAid, myName, myAvatar } = identity;
    if (myAid || myName) {
      if (!msgEl.id) {
        if ('cwMine' in msgEl.dataset) delete msgEl.dataset.cwMine;
      } else {
        let isMine;
        if (speakerEl) {
          const aid = speakerEl.querySelector('[data-aid]')?.getAttribute('data-aid') || '';
          const name = msgEl.querySelector('[data-testid="timeline_user-name"]')?.textContent?.trim() || '';
          const avatar = speakerEl.querySelector('img.userIconImage')?.src || '';
          isMine = myAid && aid ? aid === myAid : Boolean(myName && name === myName && (!myAvatar || !avatar || avatar === myAvatar));
        } else {
          isMine = inheritPrevMine(rowEl);
        }
        const val = String(isMine);
        if (msgEl.dataset.cwMine !== val) msgEl.dataset.cwMine = val;
      }
    }

    if (msgEl.id) {
      const mid = parseMessageId(msgEl);
      if (allowLiveArrive && mid > 0n && mid > maxSeenMid) {
        maxSeenMid = mid;
        if (currentRoomId) roomMaxSeenMid.set(currentRoomId, maxSeenMid);
        triggerLiveArrive(msgEl);
      } else if (mid > maxSeenMid) {
        maxSeenMid = mid;
        if (currentRoomId) roomMaxSeenMid.set(currentRoomId, maxSeenMid);
      }
    }
  }

  function scanTimeline(listEl) {
    if (!listEl) return;
    const rid = getCurrentRoomId();
    if (rid !== currentRoomId) {
      currentRoomId = rid;
      maxSeenMid = roomMaxSeenMid.get(rid) || 0n;
    }
    const identity = getMyIdentity();
    for (const child of listEl.children) {
      processTimelineRow(child, identity, false);
    }
  }

  function onTimelineMutations(mutations) {
    const rid = getCurrentRoomId();
    const roomChanged = rid !== currentRoomId;
    if (roomChanged) {
      currentRoomId = rid;
      maxSeenMid = roomMaxSeenMid.get(rid) || 0n;
    }

    let addedCount = 0;
    for (const mutation of mutations) addedCount += mutation.addedNodes.length;
    if (addedCount === 0) return;

    const allowLiveArrive = !roomChanged && addedCount <= 2;
    const identity = getMyIdentity();
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === 1) processTimelineRow(node, identity, allowLiveArrive);
      }
    }
    scheduleJumpCheck();
  }

  let observedTimelineList = null;
  let timelineListObserver = null;

  function attachTimelineObserver(timelineEl) {
    const listEl = timelineEl?.firstElementChild;
    if (!listEl || listEl === observedTimelineList) return;
    if (timelineListObserver) {
      timelineListObserver.disconnect();
      timelineListObserver = null;
    }
    observedTimelineList = listEl;
    timelineListObserver = new MutationObserver(onTimelineMutations);
    timelineListObserver.observe(listEl, { childList: true });
    scanTimeline(listEl);
  }

  // 4. External-User Room Warning (data-cw-external)
  let externalSyncQueued = false;

  function syncExternalWarning() {
    externalSyncQueued = false;
    const sendArea = document.getElementById('_chatSendArea');
    if (!sendArea) return;
    const roomHeader = document.getElementById('_roomHeader');
    const selector = '[href*="externalUser"], [aria-label*="組織外"], [data-tooltip*="組織外"]';
    const hasExternal = Boolean(sendArea.querySelector(selector) || roomHeader?.querySelector(selector));
    setDataset(sendArea, 'cwExternal', hasExternal ? 'true' : '');
  }

  function scheduleExternalSync() {
    if (!externalSyncQueued) {
      externalSyncQueued = true;
      queueMicrotask(syncExternalWarning);
    }
  }

  // 5. Discoverable Quick-Jump Trigger in Sidebar (#cw-quick-jump-trigger)
  let quickJumpBtn = null;
  let quickJumpRaf = 0;

  function ensureQuickJumpBtn() {
    if (quickJumpBtn || !document.body) return quickJumpBtn;
    const btn = document.createElement('button');
    btn.id = 'cw-quick-jump-trigger';
    btn.type = 'button';
    const shortcut = /Mac|iPhone|iPad/i.test(navigator.platform || '') ? '⌘K' : 'Ctrl K';
    btn.setAttribute('aria-label', `${shortcut} でチャットルームを素早く検索・切替`);
    btn.title = `チャット名で即座に移動 (${shortcut})`;

    const label = document.createElement('span');
    label.className = 'cw-quick-jump__label';
    label.textContent = 'チャットを素早く切替';

    const kbd = document.createElement('kbd');
    kbd.className = 'cw-quick-jump__kbd';
    kbd.textContent = shortcut;

    btn.append(label, kbd);
    btn.addEventListener('click', togglePalette);
    getOverlayHost().appendChild(btn);
    quickJumpBtn = btn;
    return btn;
  }

  function syncQuickJump() {
    quickJumpRaf = 0;
    const container = document.getElementById('_roomListContainer');
    const isZen = document.documentElement?.dataset?.cwZen === 'true';
    if (!container || isZen) {
      if (quickJumpBtn) quickJumpBtn.hidden = true;
      return;
    }
    const btn = ensureQuickJumpBtn();
    if (btn) {
      btn.hidden = false;
      const occluded = container.querySelector('.fade > div') ? 'true' : 'false';
      if (btn.dataset.cwOccluded !== occluded) btn.dataset.cwOccluded = occluded;
    }
  }

  function scheduleQuickJumpCheck() {
    if (!quickJumpRaf) {
      quickJumpRaf = requestAnimationFrame(syncQuickJump);
    }
  }

  // 6. Modal Overlay Suppression (data-cw-modal keeps floating pills behind legacy modals)
  function isVisibleElement(el) {
    return Boolean(el && el.style.display !== 'none');
  }

  function watchModalVisibility(el) {
    if (!el || observedContainers.has(el)) return;
    observedContainers.add(el);
    new MutationObserver(syncModalOverlayState).observe(el, {
      attributes: true,
      attributeFilter: ['style', 'class'],
    });
  }

  function syncModalOverlayState() {
    const rootEl = document.documentElement;
    if (!rootEl) return;

    let modalOpen = false;
    const modalEntry = document.getElementById('RootModalsEntryPoint');
    if (modalEntry && modalEntry.children.length > 0 && modalEntry.querySelector('[data-testid="backdrop"], [role="dialog"], .dialogContainer')) {
      modalOpen = true;
    }

    const wrapper = document.getElementById('_wrapper');
    if (!modalOpen && wrapper) {
      for (const child of wrapper.children) {
        if (
          child.tagName !== 'DIV' ||
          child.id === '_globalHeader' ||
          child.id === '_content' ||
          child.id === 'RootModalsEntryPoint' ||
          child.style.display === 'none' ||
          child.id === '_progressDialog' ||
          child.id === '_memberDetailDialog' ||
          child.id === '_roomMemberEditDialog'
        ) {
          continue;
        }
        if (child.classList.contains('_cwDGBase') || child.classList.contains('_cwFWBase')) {
          watchModalVisibility(child);
          if (isVisibleElement(child)) {
            modalOpen = true;
            break;
          }
          continue;
        }
        if (child.querySelector('[data-testid="backdrop"], [role="dialog"], .dialogContainer, ._cwFWBase')) {
          modalOpen = true;
          break;
        }
      }
    }

    const content = document.getElementById('_content');
    if (!modalOpen && content) {
      for (const child of content.children) {
        if (child.tagName !== 'DIV' || child.id === '_sideContent' || child.id === '_mainContent') continue;
        if (child.id === '_fileWindow') {
          watchModalVisibility(child);
          if (isVisibleElement(child)) {
            modalOpen = true;
            break;
          }
          continue;
        }
        if (child.querySelector('[data-testid="backdrop"]')) {
          modalOpen = true;
          break;
        }
      }
    }

    const val = modalOpen ? 'true' : 'false';
    if (rootEl.dataset.cwModal !== val) rootEl.dataset.cwModal = val;
  }

  // 7. Draggable Sidebar / Right-Rail Resizers & Right-Rail Collapse Toggle
  function mountResizers() {
    const contentEl = document.getElementById('_content');
    const sideEl = document.getElementById('_sideContent');
    if (contentEl && sideEl && !document.getElementById('cw-side-resizer')) {
      const handle = document.createElement('div');
      handle.id = 'cw-side-resizer';
      handle.className = 'cw-resize-handle cw-resize-handle--side';
      handle.setAttribute('role', 'separator');
      handle.setAttribute('aria-orientation', 'vertical');
      handle.setAttribute('aria-label', 'チャット一覧の幅を変更（ダブルクリックでリセット）');
      handle.title = 'ドラッグで幅を変更 / ダブルクリックで初期幅に戻す';

      let startX = 0;
      let startWidth = 256;
      const clamp = (w) => Math.min(380, Math.max(190, Math.round(w)));
      const isMirrored = () => document.documentElement.dataset.cwLayout === 'mirrored';
      const computeWidth = (dx) => clamp(startWidth + (isMirrored() ? -dx : dx));

      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        startX = e.clientX;
        startWidth = sideEl.getBoundingClientRect().width || 256;
        document.documentElement.dataset.cwResizing = 'true';
        handle.classList.add('cw-resize-handle--active');
        handle.setPointerCapture(e.pointerId);
      });

      handle.addEventListener('pointermove', (e) => {
        if (!handle.hasPointerCapture(e.pointerId)) return;
        document.documentElement.style.setProperty('--cw-side-w', `${computeWidth(e.clientX - startX)}px`);
      });

      const finishSideResize = (e) => {
        if (!handle.hasPointerCapture(e.pointerId)) return;
        handle.releasePointerCapture(e.pointerId);
        delete document.documentElement.dataset.cwResizing;
        handle.classList.remove('cw-resize-handle--active');
        const width = computeWidth(e.clientX - startX);
        document.documentElement.style.setProperty('--cw-side-w', `${width}px`);
        try {
          chrome.storage.sync.set({ sideWidth: width });
        } catch {}
        scheduleQuickJumpCheck();
      };

      handle.addEventListener('pointerup', finishSideResize);
      handle.addEventListener('pointercancel', finishSideResize);
      handle.addEventListener('dblclick', () => {
        try {
          chrome.storage.sync.set({ sideWidth: null });
        } catch {}
        announce('サイドバーの幅を初期値に戻しました');
        scheduleQuickJumpCheck();
      });
      contentEl.appendChild(handle);
    }

    const mainEl = document.getElementById('_mainContent');
    const railEl = mainEl?.querySelector('.roomMainContent__roomInfo:has(#_subContent)');
    if (mainEl && railEl && !document.getElementById('cw-rail-resizer')) {
      const handle = document.createElement('div');
      handle.id = 'cw-rail-resizer';
      handle.className = 'cw-resize-handle cw-resize-handle--rail';
      handle.setAttribute('role', 'separator');
      handle.setAttribute('aria-orientation', 'vertical');
      handle.setAttribute('aria-label', '概要・タスクパネルの幅を変更（ダブルクリックでリセット）');
      handle.title = 'ドラッグで幅を変更 / ダブルクリックで初期幅に戻す';

      let startX = 0;
      let startWidth = 316;
      const clamp = (w) => Math.min(560, Math.max(230, Math.round(w)));
      const isMirrored = () => document.documentElement.dataset.cwLayout === 'mirrored';
      const computeWidth = (dx) => clamp(startWidth + (isMirrored() ? dx : -dx));

      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        startX = e.clientX;
        startWidth = railEl.getBoundingClientRect().width || 316;
        document.documentElement.dataset.cwResizing = 'true';
        handle.classList.add('cw-resize-handle--active');
        handle.setPointerCapture(e.pointerId);
      });

      handle.addEventListener('pointermove', (e) => {
        if (!handle.hasPointerCapture(e.pointerId)) return;
        document.documentElement.style.setProperty('--cw-rail-w', `${computeWidth(e.clientX - startX)}px`);
      });

      const finishRailResize = (e) => {
        if (!handle.hasPointerCapture(e.pointerId)) return;
        handle.releasePointerCapture(e.pointerId);
        delete document.documentElement.dataset.cwResizing;
        handle.classList.remove('cw-resize-handle--active');
        const width = computeWidth(e.clientX - startX);
        document.documentElement.style.setProperty('--cw-rail-w', `${width}px`);
        try {
          chrome.storage.sync.set({ railWidth: width });
        } catch {}
      };

      handle.addEventListener('pointerup', finishRailResize);
      handle.addEventListener('pointercancel', finishRailResize);
      handle.addEventListener('dblclick', () => {
        try {
          chrome.storage.sync.set({ railWidth: null });
        } catch {}
        announce('右パネルの幅を初期値に戻しました');
      });

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'cw-rail-toggle';
      toggleBtn.setAttribute('aria-label', '概要・タスクパネルを折りたたみ / 展開 (Alt+])');
      toggleBtn.title = '概要・タスクパネルを切替 (Alt+])';
      toggleBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleRailCollapsed();
      });

      handle.appendChild(toggleBtn);
      mainEl.appendChild(handle);
    }
  }

  // 8. Scoped Observers (zero permanent subtree:true observers)
  function observeOnce(el, callback, options) {
    if (!el || observedContainers.has(el)) return false;
    observedContainers.add(el);
    new MutationObserver(callback).observe(el, options);
    return true;
  }

  function attachScopedObservers() {
    const rootEl = document.getElementById('root');
    if (rootEl) {
      observeOnce(rootEl, syncOverlayHosts, { childList: true });
    }

    const wrapperEl = document.getElementById('_wrapper');
    if (
      wrapperEl &&
      observeOnce(
        wrapperEl,
        (mutations) => {
          let structureChanged = false;
          let modalChanged = false;
          const wasModalOpen = document.documentElement?.dataset?.cwModal === 'true';
          for (const mutation of mutations) {
            if (wasModalOpen && mutation.removedNodes.length > 0) modalChanged = true;
            for (const node of mutation.addedNodes) {
              if (node.nodeType !== 1) continue;
              if (node.id === '_content' || node.id === '_globalHeader' || node.id === 'RootModalsEntryPoint') {
                structureChanged = true;
              } else {
                modalChanged = true;
                if (node.classList.contains('_cwDGBase') || node.classList.contains('_cwFWBase')) {
                  watchModalVisibility(node);
                }
              }
            }
          }
          if (structureChanged) {
            attachScopedObservers();
            syncOverlayHosts();
            mountResizers();
          }
          if (modalChanged || structureChanged) syncModalOverlayState();
        },
        { childList: true }
      )
    ) {
      for (const child of wrapperEl.children) {
        if (child.classList.contains('_cwDGBase') || child.classList.contains('_cwFWBase')) {
          watchModalVisibility(child);
        }
      }
      syncModalOverlayState();
    }

    const modalEntry = document.getElementById('RootModalsEntryPoint');
    if (modalEntry) {
      observeOnce(modalEntry, syncModalOverlayState, { childList: true }) && syncModalOverlayState();
    }

    const contentEl = document.getElementById('_content');
    if (contentEl) {
      observeOnce(
        contentEl,
        (mutations) => {
          let added = false;
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
              if (node.nodeType === 1 && node.id === '_fileWindow') watchModalVisibility(node);
              added = true;
            }
          }
          if (added) {
            attachScopedObservers();
            mountResizers();
          }
          syncModalOverlayState();
        },
        { childList: true }
      ) && syncModalOverlayState();
    }

    const sideEl = document.getElementById('_sideContent');
    if (sideEl) {
      observeOnce(
        sideEl,
        () => {
          attachScopedObservers();
          scheduleQuickJumpCheck();
        },
        { childList: true }
      );
    }

    const roomListContainer = document.getElementById('_roomListContainer');
    if (roomListContainer) {
      observeOnce(
        roomListContainer,
        () => {
          attachScopedObservers();
          scheduleQuickJumpCheck();
        },
        { childList: true }
      ) && syncQuickJump();

      const fadeEl = roomListContainer.querySelector('.fade');
      if (fadeEl) {
        observeOnce(fadeEl, scheduleQuickJumpCheck, { childList: true });
      }
    }

    const mainEl = document.getElementById('_mainContent');
    if (mainEl) {
      observeOnce(
        mainEl,
        () => {
          attachScopedObservers();
          mountResizers();
          scheduleExternalSync();
        },
        { childList: true }
      );
    }

    const roomHeader = document.getElementById('_roomHeader');
    if (roomHeader) {
      observeOnce(roomHeader, scheduleExternalSync, { childList: true }) && scheduleExternalSync();
    }

    const timelineEl = document.getElementById('_timeLine');
    if (timelineEl) {
      if (
        observeOnce(
          timelineEl,
          () => {
            attachTimelineObserver(timelineEl);
            scheduleJumpCheck();
            scheduleExternalSync();
            attachScopedObservers();
          },
          { childList: true }
        )
      ) {
        attachTimelineObserver(timelineEl);
        scheduleJumpCheck();
      } else {
        attachTimelineObserver(timelineEl);
      }
    }

    const sendArea = document.getElementById('_chatSendArea');
    if (sendArea) {
      observeOnce(
        sendArea,
        () => {
          scheduleExternalSync();
          attachScopedObservers();
        },
        { childList: true }
      ) && scheduleExternalSync();
      const firstChild = sendArea.firstElementChild;
      if (firstChild) observeOnce(firstChild, scheduleExternalSync, { childList: true });
    }

    const roomInfo = mainEl?.querySelector('.roomMainContent__roomInfo');
    if (roomInfo) {
      observeOnce(
        roomInfo,
        () => {
          attachScopedObservers();
          mountResizers();
        },
        { childList: true }
      );
    }
  }

  function init() {
    syncOverlayHosts();
    syncExternalWarning();
    syncModalOverlayState();
    syncQuickJump();
    mountResizers();
    attachScopedObservers();

    if (document.documentElement) {
      new MutationObserver(() => {
        syncQuickJump();
        scheduleJumpCheck();
      }).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-cw-zen', 'data-cw-layout'],
      });
    }

    const isAppMounted = () =>
      Boolean(
        document.getElementById('_wrapper') &&
          document.getElementById('_sideContent') &&
          document.getElementById('_mainContent') &&
          document.getElementById('_timeLine')
      );

    if (!isAppMounted()) {
      const bootTarget = document.getElementById('root') || document.body;
      if (bootTarget) {
        const bootObserver = new MutationObserver(() => {
          attachScopedObservers();
          if (isAppMounted()) {
            mountResizers();
            syncQuickJump();
            syncExternalWarning();
            syncModalOverlayState();
            bootObserver.disconnect();
          }
        });
        bootObserver.observe(bootTarget, { childList: true, subtree: true });
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  // 9. Quick Room Switcher Palette (Cmd/Ctrl+K)
  let palette = null;
  let searchInput = null;
  let listEl = null;
  let entries = [];
  let selectedIdx = 0;

  function collectRooms() {
    return [...document.querySelectorAll('#_roomListArea li[role="tab"]')].map((el) => {
      const nameEl = el.querySelector('p');
      const avatarEl = el.querySelector('img[data-testid="room-list_room-icon"]');
      const badgeEl = el.querySelector('[data-testid*="unread"], [class*="unread"]');
      return {
        el,
        name: (nameEl?.textContent || el.textContent || '').trim(),
        avatar: avatarEl?.src || '',
        selected: el.getAttribute('aria-selected') === 'true',
        unread: badgeEl?.textContent?.trim() || '',
      };
    });
  }

  function renderPaletteList(query = '') {
    if (!listEl) return;
    const q = query.trim().toLowerCase();
    const filtered = q ? entries.filter((item) => item.name.toLowerCase().includes(q)) : entries;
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

  function movePaletteSelection(delta) {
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
      renderPaletteList(searchInput.value);
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        movePaletteSelection(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        movePaletteSelection(-1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        listEl.querySelector('.cw-palette__item[aria-selected="true"]')?.click();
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
    renderPaletteList('');
    dlg.showModal();
    searchInput.focus();
  }

  // 10. Mode Toggles & Global Keyboard Shortcuts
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

  async function toggleRailCollapsed() {
    const next = document.documentElement.dataset.cwRailCollapsed !== 'true';
    document.documentElement.dataset.cwRailCollapsed = String(next);
    scheduleJumpCheck();
    try {
      await chrome.storage.sync.set({ railCollapsed: next });
    } catch {}
    announce(next ? '概要・タスクパネルを折りたたみました' : '概要・タスクパネルを展開しました');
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
      if (e.altKey && !mod && !e.shiftKey && (e.code === 'BracketRight' || e.key === ']')) {
        e.preventDefault();
        toggleRailCollapsed();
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
