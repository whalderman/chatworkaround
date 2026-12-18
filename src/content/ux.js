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

  // 3. Timeline Row Taggers (cwMsgWrap, cwDate, cwSpeaker, cwMine, cwSystem, cwWide, cwToMention, cwTaskOnly, cwTaskState, cwLiveArrive)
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

  function setBoolDataset(el, key, flag) {
    if (!el) return;
    const val = flag ? 'true' : 'false';
    if (el.dataset[key] !== val) el.dataset[key] = val;
  }

  const taggedMessages = new WeakSet();
  const taggedSurfaces = new WeakSet();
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
    if (!msgEl) {
      if (rowEl.children.length === 1) {
        const w1 = rowEl.firstElementChild;
        const w2 = w1?.children.length === 1 ? w1.firstElementChild : null;
        const leaf = w2?.children.length === 1 ? w2.firstElementChild : null;
        const isDate = Boolean(leaf && leaf.tagName === 'SPAN' && leaf.children.length === 0);
        setDataset(rowEl, 'cwDate', isDate ? 'true' : '');
      }
      return;
    }

    setDataset(rowEl, 'cwMsgWrap', 'true');
    setDataset(rowEl, 'cwDate', '');
    if (taggedMessages.has(msgEl)) return;
    taggedMessages.add(msgEl);

    const speakerEl = msgEl.querySelector(':scope > div > ._speaker');
    setBoolDataset(msgEl, 'cwSpeaker', Boolean(speakerEl));

    const { myAid, myName, myAvatar } = identity;
    let isMine = false;
    if (myAid || myName) {
      if (!msgEl.id) {
        if ('cwMine' in msgEl.dataset) delete msgEl.dataset.cwMine;
      } else {
        if (speakerEl) {
          const aid = speakerEl.querySelector('[data-aid]')?.getAttribute('data-aid') || '';
          const name = msgEl.querySelector('[data-testid="timeline_user-name"]')?.textContent?.trim() || '';
          const avatar = speakerEl.querySelector('img.userIconImage')?.src || '';
          isMine = myAid && aid ? aid === myAid : Boolean(myName && name === myName && (!myAvatar || !avatar || avatar === myAvatar));
        } else {
          isMine = inheritPrevMine(rowEl);
        }
        setBoolDataset(msgEl, 'cwMine', isMine);
      }
    }

    const isSystem = Boolean(
      msgEl.querySelector('pre span[data-cwtag^="[dtext:"]') &&
        !msgEl.querySelector('.chatInfo, .chatQuote, [data-cwtag^="[dtext:task_"], [data-cwtag^="[dtext:file_"]')
    );
    setDataset(msgEl, 'cwSystem', isSystem ? 'true' : '');

    const isWide = Boolean(msgEl.querySelector('.chatInfo, .chatQuote, code[data-cwopen="[code]"]'));
    setDataset(msgEl, 'cwWide', isWide ? 'true' : '');

    const mentionSelector = myAid
      ? isMine
        ? `[data-cwtag="[To:${myAid}]"], [data-cwtag^="[rp aid=${myAid} "]`
        : `[data-cwtag="[To:${myAid}]"], [data-cwtag^="[rp aid=${myAid} "], [data-cwtag="[toall]"]`
      : '';
    const isMentionForMe = Boolean(
      mentionSelector &&
        [...msgEl.querySelectorAll(mentionSelector)].some((el) => !el.closest('.chatQuote'))
    );
    setDataset(msgEl, 'cwToMention', isMentionForMe ? 'true' : '');

    const pre = msgEl.querySelector('pre');
    if (
      pre &&
      pre.children.length === 1 &&
      pre.firstElementChild.classList.contains('chatInfo') &&
      pre.firstElementChild.querySelector('.chatInfoTaskArea')
    ) {
      setDataset(pre, 'cwTaskOnly', 'true');
    }

    for (const info of msgEl.querySelectorAll('.chatInfo')) {
      if (info.querySelector('[data-cwtag*="task_done"]')) {
        setDataset(info, 'cwTaskState', 'done');
      } else if (info.querySelector('[data-cwtag*="task_added"]')) {
        setDataset(info, 'cwTaskState', 'added');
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

  // 4. Portal, Dialog & Surface Internals Tagger (zero subtree:true, runs on mount/open)
  function tagOverdueTasks(rootEl) {
    for (const task of rootEl.querySelectorAll('._taskList')) {
      const isOverdue = Boolean(task.querySelector('.taskDateLimit__dueDate--limitOver, .taskDateLimit__dueTime--limitOver'));
      setDataset(task, 'cwOverdue', isOverdue ? 'true' : '');
    }
  }

  function hasNonSvgText(node) {
    for (const child of node.childNodes) {
      if (child.nodeType === 3 && child.nodeValue.trim()) return true;
      if (child.nodeType === 1 && child.tagName !== 'SVG' && child.tagName !== 'svg' && hasNonSvgText(child)) {
        return true;
      }
    }
    return false;
  }

  function tagSurfaceInternals(rootEl, force = false) {
    if (!rootEl || rootEl.nodeType !== 1 || (!force && taggedSurfaces.has(rootEl))) return;
    if (!force) taggedSurfaces.add(rootEl);

    for (const btn of rootEl.querySelectorAll('button')) {
      setBoolDataset(btn, 'cwBtnImg', Boolean(btn.querySelector('img')));
      const iconOnly =
        (btn.children.length === 1 && btn.firstElementChild.classList.contains('iconContainer')) ||
        (Boolean(btn.querySelector('svg')) && !hasNonSvgText(btn));
      setBoolDataset(btn, 'cwBtnIconOnly', iconOnly);
    }

    const dialogs = [];
    if (rootEl.matches('.dialogContainer, [role="dialog"], [data-cw-modal-card="true"]')) dialogs.push(rootEl);
    for (const dlg of rootEl.querySelectorAll('.dialogContainer, [role="dialog"], [data-cw-modal-card="true"]')) dialogs.push(dlg);
    for (const dlg of dialogs) {
      for (const child of dlg.children) {
        if (child.tagName !== 'DIV') continue;
        setBoolDataset(child, 'cwTablistHost', Boolean(child.querySelector(':scope > [role="tablist"]')));
        if (child === dlg.lastElementChild && child.querySelector('button')) {
          setDataset(child, 'cwFooterHost', 'true');
        }
      }
    }

    for (const btn of rootEl.querySelectorAll('div > button._showDescription')) {
      if (btn.parentElement) setDataset(btn.parentElement, 'cwDescRow', 'true');
    }

    for (const org of rootEl.querySelectorAll('.roomMemberTable__orgNameText')) {
      setDataset(org, 'cwEmptyOrg', org.querySelector(':scope > span:not(:empty)') ? '' : 'true');
    }

    for (const li of rootEl.querySelectorAll('li')) {
      setBoolDataset(li, 'cwHasControl', Boolean(li.querySelector(':scope > button, :scope > a, :scope > [role="button"]')));
      if (li.querySelector('[href="#icon_delete"]')) setDataset(li, 'cwDangerItem', 'true');
      if (li.querySelector('[data-testid="global-header_account-menu_logout"]')) setDataset(li, 'cwMenuSep', 'true');
    }

    for (const item of rootEl.querySelectorAll('li > button, li > a, [role="menuitem"]')) {
      if (item.querySelector('[href="#icon_delete"]')) setDataset(item, 'cwDangerItem', 'true');
    }

    const assigneePicker = rootEl.matches('[data-testid="assignee-picker"]')
      ? rootEl
      : rootEl.querySelector('[data-testid="assignee-picker"]');
    if (assigneePicker) {
      const popover = assigneePicker.closest('[role="presentation"]')?.parentElement;
      if (popover) setDataset(popover, 'cwAssigneePopover', 'true');
    }

    const reactionList = rootEl.matches('[data-testid="reaction-list"]')
      ? rootEl
      : rootEl.querySelector('[data-testid="reaction-list"]');
    if (reactionList?.parentElement) {
      setDataset(reactionList.parentElement, 'cwReactionMenu', 'quick');
    }

    const allReactionList = rootEl.matches('[data-testid="all-reaction-list"]')
      ? rootEl
      : rootEl.querySelector('[data-testid="all-reaction-list"]');
    if (allReactionList?.parentElement) {
      setDataset(allReactionList.parentElement, 'cwReactionMenu', 'all');
      const host = allReactionList.parentElement.parentElement;
      if (host && host.tagName === 'DIV' && !host.id) {
        setDataset(host, 'cwReactionHost', 'all');
      }
    }

    tagOverdueTasks(rootEl);
  }

  function tagPortalCards(el) {
    const menuCard = el.querySelector(':scope > div > div > ul:not([data-testid="reaction-list"]):not([data-testid="all-reaction-list"]) > li > button')?.closest('ul')?.parentElement;
    if (menuCard) setDataset(menuCard, 'cwPortalCard', 'menu');
    const btnCard = el.querySelector(':scope > div > div > div > div > button')?.parentElement?.parentElement?.parentElement;
    if (btnCard) setDataset(btnCard, 'cwPortalCard', 'buttons');
  }

  function isVisibleElement(el) {
    return Boolean(el && el.style.display !== 'none');
  }

  function watchModalVisibility(el) {
    if (!el || observedContainers.has(el)) return;
    observedContainers.add(el);
    new MutationObserver(() => {
      if (isVisibleElement(el)) tagSurfaceInternals(el, true);
      syncModalOverlayState();
    }).observe(el, { attributes: true, attributeFilter: ['style', 'class', 'open'] });
  }

  function tagBodyPortal(el) {
    if (!el || el.nodeType !== 1 || el.id === 'root' || el.tagName !== 'DIV') return;
    const portalType = el.querySelector('[role="menu"]')
      ? 'menu'
      : el.querySelector('[data-testid="profile-popup_user-name"]')
        ? 'profile'
        : '';
    setDataset(el, 'cwPortal', portalType);
    const isFileMenu =
      portalType === 'menu' &&
      Boolean(
        el.querySelector(
          'ul[role="menu"] > div[role="menu"] input[role="search"][name="search"], ul[role="menu"] > div[role="menu"] .tooktilList__item'
        )
      );
    setDataset(el, 'cwFileMenu', isFileMenu ? 'true' : '');
    tagPortalCards(el);
    tagSurfaceInternals(el);
  }

  function tagWrapperPortal(el) {
    if (
      !el ||
      el.nodeType !== 1 ||
      el.tagName !== 'DIV' ||
      el.id === '_globalHeader' ||
      el.id === '_content' ||
      el.id === 'RootModalsEntryPoint'
    ) {
      return false;
    }
    if (el.classList.contains('_cwDGBase') || el.classList.contains('_cwFWBase')) {
      watchModalVisibility(el);
      if (isVisibleElement(el)) {
        tagSurfaceInternals(el, true);
        return true;
      }
      return false;
    }

    const portalType = el.querySelector('[role="menu"]')
      ? 'menu'
      : el.querySelector('[data-testid="profile-popup_user-name"]')
        ? 'profile'
        : '';
    setDataset(el, 'cwPortal', portalType);
    const isFileMenu =
      portalType === 'menu' &&
      Boolean(
        el.querySelector(
          'ul[role="menu"] > div[role="menu"] input[role="search"][name="search"], ul[role="menu"] > div[role="menu"] .tooktilList__item'
        )
      );
    setDataset(el, 'cwFileMenu', isFileMenu ? 'true' : '');

    if (el.querySelector('[data-testid="backdrop"]')) {
      const card = el.querySelector('[role="presentation"] > div > div');
      if (card && !card.querySelector(':scope > .dialogContainer, :scope > [role="dialog"]')) {
        setDataset(card, 'cwModalCard', 'true');
      }
      tagSurfaceInternals(card || el);
      return true;
    }

    if (el.querySelector('[role="dialog"], .dialogContainer, ._cwFWBase')) {
      tagSurfaceInternals(el);
      return true;
    }

    if (el.querySelector('._cheatsheetKeyCommand')) {
      setDataset(el, 'cwCheatsheet', 'true');
      tagSurfaceInternals(el);
      return true;
    }

    tagPortalCards(el);
    tagSurfaceInternals(el);
    return false;
  }

  function tagContentPortal(el) {
    if (!el || el.nodeType !== 1 || el.tagName !== 'DIV' || el.id === '_sideContent' || el.id === '_mainContent') return;
    if (el.id === '_fileWindow') {
      watchModalVisibility(el);
      if (isVisibleElement(el)) tagSurfaceInternals(el, true);
      return;
    }
    if (el.querySelector('[data-testid="backdrop"]')) {
      const card = el.querySelector('[role="presentation"] > div > div');
      if (card) setDataset(card, 'cwModalCard', 'true');
      tagSurfaceInternals(card || el);
    }
  }

  function syncModalOverlayState() {
    const rootEl = document.documentElement;
    if (!rootEl) return;

    let modalOpen = false;
    const modalSelector = '[data-testid="backdrop"], [role="dialog"], .dialogContainer, ._cwFWBase, ._cwDGBase, ._cheatsheetKeyCommand';

    const modalEntry = document.getElementById('RootModalsEntryPoint');
    if (modalEntry && modalEntry.children.length > 0 && modalEntry.querySelector(modalSelector)) {
      modalOpen = true;
    }

    const fileWin = document.getElementById('_fileWindow');
    if (!modalOpen && fileWin) {
      watchModalVisibility(fileWin);
      if (isVisibleElement(fileWin)) modalOpen = true;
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
        if (child.dataset.cwCheatsheet === 'true' || child.querySelector(modalSelector)) {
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
        if (child.querySelector('[data-testid="backdrop"], [role="dialog"], .dialogContainer')) {
          modalOpen = true;
          break;
        }
      }
    }

    if (!modalOpen && document.body) {
      for (const child of document.body.children) {
        if (child.nodeType !== 1 || child.id === 'root' || child.style.display === 'none') continue;
        if (child.tagName === 'DIALOG') {
          watchModalVisibility(child);
          if (child.open) {
            modalOpen = true;
            break;
          }
          continue;
        }
        if (child.querySelector('[data-testid="backdrop"], [role="dialog"], .dialogContainer')) {
          modalOpen = true;
          break;
        }
      }
    }

    setBoolDataset(rootEl, 'cwModal', modalOpen);
  }

  function scanInitialSurfaces() {
    if (document.body) {
      for (const child of document.body.children) tagBodyPortal(child);
    }
    const wrapper = document.getElementById('_wrapper');
    if (wrapper) {
      for (const child of wrapper.children) tagWrapperPortal(child);
    }
    const modalEntry = document.getElementById('RootModalsEntryPoint');
    if (modalEntry) {
      for (const child of modalEntry.children) tagSurfaceInternals(child);
    }
    const content = document.getElementById('_content');
    if (content) {
      for (const child of content.children) tagContentPortal(child);
    }
    syncModalOverlayState();
  }

  // 5. Room List, Filter, Header, Composer & Right-Rail Shallow Taggers (zero subtree:true)
  const roomTabObserver = new MutationObserver((mutations) => {
    const tabs = new Set();
    for (const m of mutations) {
      const li = m.target.nodeType === 1 ? m.target.closest('li[role="tab"]') : null;
      if (li) tabs.add(li);
    }
    const ulsToResyncPins = new Set();
    for (const li of tabs) {
      const wasPinned = li.dataset.cwPinned === 'true';
      const isPinned = tagRoomTab(li);
      if (wasPinned !== isPinned && li.parentElement) {
        ulsToResyncPins.add(li.parentElement);
      }
    }
    for (const ul of ulsToResyncPins) syncRoomListTabs(ul);
  });

  function observeRoomTabInternals(li) {
    const nameWrap = li.querySelector('p')?.parentElement;
    if (nameWrap) {
      if (!observedContainers.has(nameWrap)) {
        observedContainers.add(nameWrap);
        roomTabObserver.observe(nameWrap, { childList: true });
      }
      const badgeList = nameWrap.querySelector(':scope > ul');
      if (badgeList && !observedContainers.has(badgeList)) {
        observedContainers.add(badgeList);
        roomTabObserver.observe(badgeList, { childList: true });
      }
    }
    const pinWrap = li.children[1];
    if (pinWrap && !observedContainers.has(pinWrap)) {
      observedContainers.add(pinWrap);
      roomTabObserver.observe(pinWrap, { attributes: true, attributeFilter: ['class'] });
    }
  }

  function tagRoomTab(li) {
    if (!li || li.nodeType !== 1 || li.tagName !== 'LI') return false;
    const hasPin = Boolean(li.querySelector('[href="#icon_pin"]'));
    const isUnpinnedHint = Boolean(li.querySelector('._showDescription [href="#icon_pin"]'));
    const isPinned = hasPin && !isUnpinnedHint;
    setDataset(li, 'cwPinned', isPinned ? 'true' : '');
    setDataset(li, 'cwMuted', li.querySelector('use[href="#icon_mute"]') ? 'true' : '');
    setDataset(li, 'cwUnread', li.querySelector('._unreadBadge') ? 'true' : '');
    observeRoomTabInternals(li);
    return isPinned;
  }

  function syncRoomListTabs(ul) {
    if (!ul || ul.nodeType !== 1) return;
    const prev = ul.previousElementSibling;
    if (prev && prev.tagName === 'DIV' && prev.children.length === 0) {
      setDataset(prev, 'cwCatLabel', 'true');
    }
    const tabs = [...ul.children].filter((c) => c.tagName === 'LI' && c.getAttribute('role') === 'tab');
    const pinStates = tabs.map((li) => tagRoomTab(li));
    for (let i = 0; i < tabs.length; i++) {
      const isLastPin = pinStates[i] && i + 1 < tabs.length && !pinStates[i + 1];
      setDataset(tabs[i], 'cwPinLast', isLastPin ? 'true' : '');
    }
  }

  function syncRoomListArea() {
    const area = document.getElementById('_roomListArea');
    if (!area) return;

    for (const btn of area.querySelectorAll('div[style*="border-bottom"] button')) {
      setBoolDataset(btn, 'cwBtnSvg', Boolean(btn.querySelector('svg')));
    }

    const roomList = document.getElementById('RoomList');
    if (roomList) {
      observeOnce(roomList, syncRoomListArea, { childList: true });
      for (const btn of roomList.querySelectorAll('button')) {
        if (btn.querySelector('[href="#icon_plus"]')) setDataset(btn, 'cwPlusBtn', 'true');
      }
      for (const child of roomList.children) {
        if (child.tagName === 'DIV') {
          observeOnce(child, syncRoomListArea, { childList: true });
        }
      }
    }

    for (const ul of area.querySelectorAll('ul[role="tablist"]')) {
      syncRoomListTabs(ul);
      observeOnce(ul, () => syncRoomListTabs(ul), { childList: true });
    }
  }

  function syncFadePopover(fadeEl) {
    if (!fadeEl || fadeEl.nodeType !== 1) return;
    if (fadeEl.parentElement) setDataset(fadeEl.parentElement, 'cwFadeHost', 'true');
    for (const row of fadeEl.querySelectorAll('div')) {
      if (row.querySelector(':scope > label') && row.querySelector('input[type="checkbox"]')) {
        setDataset(row, 'cwCheckRow', 'true');
      }
    }
  }

  function syncHeaderChrome() {
    const rightGroup = document.querySelector('#_globalHeader > div > div:nth-child(3)');
    if (!rightGroup) return;
    for (const child of rightGroup.children) {
      if (child.tagName !== 'DIV') continue;
      const shouldHide = Boolean(
        child.querySelector(
          '[data-testid="global-header_help-center_button"], [href="#icon_hint"], [data-testid="global-header_related-services"], [href="#icon_menuPlatform"]'
        )
      );
      setDataset(child, 'cwHide', shouldHide ? 'true' : '');
    }
  }

  let externalSyncQueued = false;

  function syncExternalWarning() {
    externalSyncQueued = false;
    const sendArea = document.getElementById('_chatSendArea');
    if (!sendArea) return;
    const roomHeader = document.getElementById('_roomHeader');
    const selector = '[href*="externalUser"], [aria-label*="組織外"], [data-tooltip*="組織外"]';
    const hasExternal = Boolean(sendArea.querySelector(selector) || roomHeader?.querySelector(selector));
    setDataset(sendArea, 'cwExternal', hasExternal ? 'true' : '');

    const sendBtn = sendArea.querySelector('[data-testid="timeline_send-message-button"]');
    const splitWrap = sendBtn?.parentElement;
    if (splitWrap) {
      const btnCount = [...splitWrap.children].filter((c) => c.tagName === 'BUTTON').length;
      setDataset(splitWrap, 'cwSplitSend', btnCount >= 2 ? 'true' : '');
    }
  }

  function scheduleExternalSync() {
    if (!externalSyncQueued) {
      externalSyncQueued = true;
      queueMicrotask(syncExternalWarning);
    }
  }

  function syncRightRail() {
    const mainEl = document.getElementById('_mainContent');
    const roomInfo = mainEl?.querySelector('.roomMainContent__roomInfo');
    if (!roomInfo) return;
    setDataset(roomInfo, 'cwHasSub', roomInfo.querySelector('#_subContent') ? 'true' : '');
  }

  function syncSubContentArea() {
    const subArea = document.getElementById('_subContentAreaContent');
    if (subArea) {
      for (const child of subArea.children) {
        if (
          child.tagName === 'DIV' &&
          child.id !== '_subRoomInfoArea' &&
          child.id !== '_roomTask' &&
          child.id !== '_subAiArea' &&
          child.id !== '_subJoinRequestArea'
        ) {
          setDataset(child, 'cwSubAction', child.querySelector('button, a') ? 'true' : '');
        }
      }
    }

    const roomTask = document.getElementById('_roomTask');
    if (!roomTask) return;
    for (const el of roomTask.querySelectorAll(':scope > div, :scope > div > div, :scope > div > div > div, ul')) {
      observeOnce(el, syncSubContentArea, { childList: true });
    }
    for (const task of roomTask.querySelectorAll('._taskList')) {
      const listWrap = task.closest('ul') || task.parentElement;
      if (listWrap) {
        setDataset(listWrap, 'cwTaskListWrap', 'true');
        observeOnce(listWrap, syncSubContentArea, { childList: true });
      }
      const dueTime = task.querySelector('time[data-same-day-or-expired="true"]');
      const isOverdue = Boolean(
        task.querySelector('.taskDateLimit__dueDate--limitOver, .taskDateLimit__dueTime--limitOver') ||
          (dueTime && /期限切れ|Overdue/i.test(dueTime.parentElement?.textContent || ''))
      );
      setDataset(task, 'cwOverdue', isOverdue ? 'true' : '');

      for (const btn of task.querySelectorAll('button')) {
        if (!btn.querySelector('svg, img')) setDataset(btn, 'cwBtnComplete', 'true');
      }
      for (const child of task.children) {
        if (child.tagName !== 'DIV') continue;
        if (child.querySelector('time')) {
          setDataset(child, 'cwTaskDue', 'true');
          for (const sub of child.children) {
            if (sub.tagName === 'DIV' && sub.querySelector(':scope > time')) {
              setDataset(sub, 'cwTaskDueInner', 'true');
            }
          }
        }
        if (child === task.lastElementChild && child.querySelector('button')) {
          setDataset(child, 'cwTaskActions', 'true');
        }
      }
    }
  }

  // 6. Discoverable Quick-Jump Trigger in Sidebar (#cw-quick-jump-trigger)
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
    const sideEl = document.getElementById('_sideContent');
    const isZen = document.documentElement?.dataset?.cwZen === 'true';
    const isFadeOpen = Boolean(container?.querySelector('.fade > div'));
    if (sideEl) setDataset(sideEl, 'cwFadeOpen', isFadeOpen ? 'true' : '');

    if (!container || isZen) {
      if (quickJumpBtn) quickJumpBtn.hidden = true;
      return;
    }
    const btn = ensureQuickJumpBtn();
    if (btn) {
      btn.hidden = false;
      setBoolDataset(btn, 'cwOccluded', isFadeOpen);
    }
  }

  function scheduleQuickJumpCheck() {
    if (!quickJumpRaf) {
      quickJumpRaf = requestAnimationFrame(syncQuickJump);
    }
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
    const railEl = mainEl?.querySelector('.roomMainContent__roomInfo[data-cw-has-sub="true"]');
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
    if (
      document.body &&
      observeOnce(
        document.body,
        (mutations) => {
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) tagBodyPortal(node);
          }
          syncModalOverlayState();
        },
        { childList: true }
      )
    ) {
      for (const child of document.body.children) tagBodyPortal(child);
    }

    const rootEl = document.getElementById('root');
    if (rootEl) {
      observeOnce(
        rootEl,
        (mutations) => {
          syncOverlayHosts();
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
              if (node.nodeType === 1 && node.id !== '_wrapper') tagSurfaceInternals(node);
            }
          }
          syncModalOverlayState();
        },
        { childList: true }
      );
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
              }
              if (tagWrapperPortal(node)) modalChanged = true;
            }
          }
          if (structureChanged) {
            attachScopedObservers();
            syncOverlayHosts();
            syncRightRail();
            mountResizers();
          }
          if (modalChanged || structureChanged) syncModalOverlayState();
        },
        { childList: true }
      )
    ) {
      for (const child of wrapperEl.children) tagWrapperPortal(child);
      syncModalOverlayState();
    }

    const modalEntry = document.getElementById('RootModalsEntryPoint');
    if (
      modalEntry &&
      observeOnce(
        modalEntry,
        (mutations) => {
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) tagSurfaceInternals(node);
          }
          syncModalOverlayState();
        },
        { childList: true }
      )
    ) {
      for (const child of modalEntry.children) tagSurfaceInternals(child);
      syncModalOverlayState();
    }

    const contentEl = document.getElementById('_content');
    if (
      contentEl &&
      observeOnce(
        contentEl,
        (mutations) => {
          let added = false;
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
              tagContentPortal(node);
              added = true;
            }
          }
          if (added) {
            attachScopedObservers();
            syncRightRail();
            mountResizers();
          }
          syncModalOverlayState();
        },
        { childList: true }
      )
    ) {
      for (const child of contentEl.children) tagContentPortal(child);
      syncModalOverlayState();
    }

    const globalHeader = document.getElementById('_globalHeader');
    if (globalHeader) {
      observeOnce(
        globalHeader,
        () => {
          syncHeaderChrome();
          scheduleExternalSync();
          attachScopedObservers();
        },
        { childList: true }
      ) && syncHeaderChrome();
    }

    const headerSearch = document.getElementById('_headerSearch');
    if (headerSearch) {
      observeOnce(
        headerSearch,
        (mutations) => {
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) tagSurfaceInternals(node);
          }
        },
        { childList: true }
      ) && tagSurfaceInternals(headerSearch);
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
        observeOnce(
          fadeEl,
          (mutations) => {
            for (const mutation of mutations) {
              for (const node of mutation.addedNodes) tagSurfaceInternals(node);
            }
            syncFadePopover(fadeEl);
            scheduleQuickJumpCheck();
          },
          { childList: true }
        ) && (syncFadePopover(fadeEl), tagSurfaceInternals(fadeEl));
      }
    }

    const roomListArea = document.getElementById('_roomListArea');
    if (roomListArea) {
      observeOnce(roomListArea, syncRoomListArea, { childList: true }) && syncRoomListArea();
      const firstWrapper = roomListArea.firstElementChild;
      if (firstWrapper) {
        observeOnce(firstWrapper, syncRoomListArea, { childList: true });
      }
    }

    const mainEl = document.getElementById('_mainContent');
    if (mainEl) {
      observeOnce(
        mainEl,
        () => {
          attachScopedObservers();
          syncRightRail();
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
          syncRightRail();
          attachScopedObservers();
          mountResizers();
        },
        { childList: true }
      ) && syncRightRail();
    }

    const subContent = document.getElementById('_subContent');
    if (subContent) {
      observeOnce(subContent, () => {
        attachScopedObservers();
        syncSubContentArea();
      }, { childList: true });
    }

    const subContentArea = document.getElementById('_subContentArea');
    if (subContentArea) {
      observeOnce(subContentArea, () => {
        attachScopedObservers();
        syncSubContentArea();
      }, { childList: true });
    }

    const subArea = document.getElementById('_subContentAreaContent');
    if (subArea) {
      observeOnce(
        subArea,
        () => {
          syncSubContentArea();
          attachScopedObservers();
        },
        { childList: true }
      ) && syncSubContentArea();
    }

    const roomTask = document.getElementById('_roomTask');
    if (roomTask) {
      observeOnce(
        roomTask,
        () => {
          syncSubContentArea();
          attachScopedObservers();
        },
        { childList: true }
      ) && syncSubContentArea();
    }

    const roomTaskHeader = document.getElementById('_roomTaskHeader');
    if (roomTaskHeader) {
      observeOnce(
        roomTaskHeader,
        (mutations) => {
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) tagSurfaceInternals(node);
          }
        },
        { childList: true }
      ) && tagSurfaceInternals(roomTaskHeader);
    }
  }

  function init() {
    syncOverlayHosts();
    syncHeaderChrome();
    syncExternalWarning();
    syncRoomListArea();
    syncRightRail();
    syncSubContentArea();
    scanInitialSurfaces();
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
            syncHeaderChrome();
            syncRoomListArea();
            syncRightRail();
            syncSubContentArea();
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
  let paletteIndicator = null;
  let entries = [];
  let selectedIdx = 0;

  function syncPaletteIndicator(immediate = false) {
    if (!paletteIndicator || !listEl) return;
    const active = listEl.querySelector('.cw-palette__item[aria-selected="true"]');
    if (!active) {
      paletteIndicator.style.opacity = '0';
      return;
    }
    if (immediate) paletteIndicator.dataset.cwSnap = 'true';
    paletteIndicator.style.transform = `translateY(${active.offsetTop}px)`;
    paletteIndicator.style.height = `${active.offsetHeight}px`;
    paletteIndicator.style.opacity = '1';
    if (immediate) {
      requestAnimationFrame(() => {
        if (paletteIndicator) delete paletteIndicator.dataset.cwSnap;
      });
    }
  }

  function setPaletteActiveIndex(nextIdx, scrollIntoView = false) {
    if (!listEl) return;
    const opts = [...listEl.querySelectorAll('.cw-palette__item')];
    if (!opts.length) return;
    selectedIdx = Math.max(0, Math.min(nextIdx, opts.length - 1));
    opts.forEach((el, i) => {
      const active = i === selectedIdx;
      el.setAttribute('aria-selected', String(active));
      if (active && scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    });
    syncPaletteIndicator(false);
  }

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
    if (!paletteIndicator) {
      paletteIndicator = document.createElement('div');
      paletteIndicator.className = 'cw-palette__indicator';
      paletteIndicator.setAttribute('aria-hidden', 'true');
    }
    listEl.replaceChildren(paletteIndicator);

    if (!filtered.length) {
      const empty = document.createElement('li');
      empty.className = 'cw-palette__empty';
      empty.textContent = '該当するチャットがありません';
      listEl.appendChild(empty);
      selectedIdx = -1;
      syncPaletteIndicator(true);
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

      li.addEventListener('pointerenter', () => {
        if (selectedIdx !== idx) setPaletteActiveIndex(idx, false);
      });

      li.addEventListener('click', () => {
        item.el.click();
        palette.close();
        announce(`${item.name} に切り替えました`);
        scheduleJumpCheck();
      });

      listEl.appendChild(li);
    });
    syncPaletteIndicator(true);
  }

  function movePaletteSelection(delta) {
    const opts = [...listEl.querySelectorAll('.cw-palette__item')];
    if (!opts.length) return;
    const nextIdx = (selectedIdx + delta + opts.length) % opts.length;
    setPaletteActiveIndex(nextIdx, true);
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
    palette.addEventListener('close', syncModalOverlayState);
    palette.addEventListener('cancel', syncModalOverlayState);

    document.body.appendChild(palette);
    return palette;
  }

  function togglePalette() {
    const dlg = ensurePalette();
    if (dlg.open) {
      dlg.close();
      syncModalOverlayState();
      return;
    }
    entries = collectRooms();
    selectedIdx = 0;
    searchInput.value = '';
    renderPaletteList('');
    dlg.showModal();
    syncModalOverlayState();
    syncPaletteIndicator(true);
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
