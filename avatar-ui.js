// ============================================================================
// 메이드보카 (MadeVoca) 캐릭터 스튜디오 · 룰렛 · 10테마 도감 UI 모듈 (avatar-ui.js)
// - 티켓 교환(1회 50 XP / 10회 400 XP, 레벨·주간리그 XP 차감 없음)
// - 중복 아이템 3회 누적 시 이용권 +1장 자동 환급
// - 5부위 옷장 코디 & 10대 테마(50종) 수집 도감
// ============================================================================
(function () {
  'use strict';

  const avatarState = {
    loadedUserId: '',
    sqlReady: true,
    spentXp: 0,
    tickets: 1,
    dupStamp: 0,
    equipped: {},
    previewEquipped: null,
    ownedMap: {}, // itemId -> count
    activeTab: 'CLOSET', // 'CLOSET' | 'ROULETTE' | 'CODEX'
    activeSlot: 'outfit',
    codexRarityFilter: 'ALL',
    isSpinning: false,
    wheelDeg: 0,
    lastSpinResults: [],
    lastRefunded: 0
  };

  function esc(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getEngine() {
    return window.MadeVocaAvatar || null;
  }

  function getTotalEarnedXpNow() {
    if (typeof window.getMyTotalXp === 'function') {
      return Math.max(0, Number(window.getMyTotalXp()) || 0);
    }
    return 0;
  }

  function getAvailableExchangeXp() {
    return Math.max(0, getTotalEarnedXpNow() - (Number(avatarState.spentXp) || 0));
  }

  function getOwnedTotalUniqueCount() {
    return Object.keys(avatarState.ownedMap).filter((k) => (avatarState.ownedMap[k] || 0) > 0).length;
  }

  window.getMyEquippedAvatar = function () {
    return { ...(avatarState.equipped || {}) };
  };

  window.getMyAvailableXpForShop = getAvailableExchangeXp;

  // --------------------------------------------------------------------------
  // 효과음 연출 (룰렛 회전 틱 & 등급별 팡파르)
  // --------------------------------------------------------------------------
  function playGachaSound(rarityKey) {
    if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const notesMap = {
        COMMON:   [523.25, 659.25],
        UNCOMMON: [523.25, 659.25, 783.99],
        RARE:     [587.33, 739.99, 880.0, 1174.66],
        ELITE:    [523.25, 659.25, 783.99, 987.77, 1318.51],
        LEGEND:   [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
      };
      const seq = notesMap[rarityKey] || notesMap.COMMON;
      seq.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = rarityKey === 'LEGEND' || rarityKey === 'ELITE' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.075);
        gain.gain.setValueAtTime(0.15, ctx.currentTime + idx * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.075 + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.075);
        osc.stop(ctx.currentTime + idx * 0.075 + 0.32);
      });
    } catch (e) {}
  }

  // --------------------------------------------------------------------------
  // 스타일 & 스튜디오 모달 DOM 1회 주입
  // --------------------------------------------------------------------------
  function injectAvatarStudioOnce() {
    if (document.getElementById('mvAvatarUiStyle')) return;

    const styleEl = document.createElement('style');
    styleEl.id = 'mvAvatarUiStyle';
    styleEl.textContent = `
      /* 상단 네비바 미니 마스코트 진입 버튼 */
      .mv-nav-brand-wrap {
        display: flex; align-items: center; gap: 10px;
      }
      .mv-header-avatar-btn {
        width: 38px; height: 38px; border-radius: 13px; border: none;
        background: var(--surface); box-shadow: var(--shadow-card, 0 4px 20px rgba(25,31,40,0.04));
        padding: 2px; cursor: pointer; position: relative;
        display: flex; align-items: center; justify-content: center; overflow: hidden;
        transition: transform 0.12s ease;
      }
      .mv-header-avatar-btn:active { transform: scale(0.93); }
      .mv-header-avatar-dot {
        position: absolute; top: 3px; right: 3px; width: 7px; height: 7px;
        border-radius: 50%; background: #EF4444; display: none;
      }
      .mv-header-avatar-dot.show { display: block; }

      /* 활동·기록 탭 상단 내 마스코트 스테이지 카드 */
      .mv-mascot-stage-card {
        background: var(--surface); border-radius: 22px;
        box-shadow: var(--shadow-card, 0 4px 20px rgba(25,31,40,0.035));
        padding: 16px 16px 15px; margin-bottom: 12px;
        display: flex; align-items: center; gap: 15px;
      }
      .mv-mascot-stage-figure {
        width: 104px; height: 114px; border-radius: 18px;
        background: var(--surface-muted, #F3F1EC);
        display: flex; align-items: center; justify-content: center;
        flex-shrink: 0; overflow: hidden; cursor: pointer; position: relative;
      }
      .mv-mascot-stage-info {
        flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px;
      }
      .mv-stage-pill-row {
        display: flex; flex-wrap: wrap; align-items: center; gap: 5px;
      }
      .mv-stage-chip {
        font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 99px;
        background: var(--surface-muted, #F3F1EC); color: var(--text-sub);
      }
      .mv-stage-chip.ticket {
        background: #FEF3C7; color: #B45309;
      }
      .mv-stage-btn-row {
        display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 2px;
      }
      .mv-stage-btn {
        padding: 10px 8px; border-radius: 12px; border: none;
        font-size: 12.5px; font-weight: 800; cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 4px;
        position: relative; transition: transform 0.12s ease;
      }
      .mv-stage-btn:active { transform: scale(0.97); }
      .mv-stage-btn.closet {
        background: var(--surface-muted, #F3F1EC); color: var(--text-main);
      }
      .mv-stage-btn.roulette {
        background: var(--primary); color: #FFFFFF;
        box-shadow: 0 4px 12px rgba(59, 130, 166, 0.22);
      }

      /* 스튜디오 모달 내부 레이아웃 */
      #mvAvatarStudioModal .bottom-sheet {
        max-height: 92dvh !important;
        padding: 12px 18px calc(24px + var(--safe-bottom)) !important;
        display: flex; flex-direction: column;
      }
      .mv-studio-tabs {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px;
        background: var(--surface-muted, #F3F1EC); padding: 4px;
        border-radius: 13px; margin-bottom: 12px; flex-shrink: 0;
      }
      .mv-studio-tab {
        padding: 8.5px 6px; border: none; border-radius: 10px;
        background: transparent; font-size: 12.5px; font-weight: 700;
        color: var(--text-sub); cursor: pointer;
      }
      .mv-studio-tab.active {
        background: var(--surface); color: var(--primary); font-weight: 800;
        box-shadow: 0 2px 6px rgba(25, 31, 40, 0.06);
      }
      .mv-studio-body {
        flex: 1; overflow-y: auto; padding-right: 2px;
      }

      /* 옷장 상단 프리뷰 스테이지 */
      .mv-closet-preview-box {
        background: var(--surface-muted, #F3F1EC); border-radius: 20px;
        padding: 14px 16px; margin-bottom: 12px;
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
      }
      .mv-slot-bar {
        display: flex; gap: 6px; overflow-x: auto; padding-bottom: 8px;
        scrollbar-width: none;
      }
      .mv-slot-bar::-webkit-scrollbar { display: none; }
      .mv-slot-chip {
        border: none; border-radius: 99px; padding: 7px 13px;
        background: var(--surface-muted, #F3F1EC); color: var(--text-sub);
        font-size: 12px; font-weight: 700; white-space: nowrap; cursor: pointer;
      }
      .mv-slot-chip.active {
        background: var(--text-main); color: #FFFFFF; font-weight: 800;
      }

      /* 파츠 그리드 (옷장 & 룰렛 결과) */
      .mv-part-grid {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
        padding-bottom: 8px;
      }
      .mv-part-card {
        background: var(--surface-muted, #F3F1EC); border-radius: 16px;
        padding: 10px 7px 9px; text-align: center; cursor: pointer;
        position: relative; border: 1.8px solid transparent;
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        transition: transform 0.1s ease, border-color 0.15s ease;
      }
      .mv-part-card:active { transform: scale(0.97); }
      .mv-part-card.equipped {
        background: var(--primary-soft); border-color: var(--primary);
      }
      .mv-part-card.locked {
        opacity: 0.48;
      }
      .mv-part-thumb {
        width: 58px; height: 58px; border-radius: 13px; background: var(--surface);
        display: flex; align-items: center; justify-content: center; overflow: hidden;
      }
      .mv-rarity-tag {
        font-size: 9.5px; font-weight: 800; padding: 1.5px 6px; border-radius: 99px;
      }
      .mv-part-name {
        font-size: 11px; font-weight: 700; color: var(--text-main);
        line-height: 1.25; word-break: keep-all;
      }
      .mv-part-Corner-badge {
        position: absolute; top: 6px; right: 6px;
        font-size: 9.5px; font-weight: 800; padding: 1.5px 5px; border-radius: 6px;
        background: var(--primary); color: #FFFFFF;
      }

      /* 룰렛 탭 */
      .mv-roulette-wallet {
        background: var(--surface-muted, #F3F1EC); border-radius: 18px;
        padding: 13px 14px; margin-bottom: 10px;
      }
      .mv-exchange-grid {
        display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 10px;
      }
      .mv-exchange-btn {
        border: none; border-radius: 12px; padding: 10px 8px;
        background: var(--surface); color: var(--text-main);
        font-size: 12px; font-weight: 800; cursor: pointer;
        box-shadow: 0 2px 6px rgba(25, 31, 40, 0.04);
      }
      .mv-exchange-btn.pack10 {
        background: #FFFBEB; color: #92400E;
        box-shadow: inset 0 0 0 1.4px #FCD34D;
      }
      .mv-exchange-btn:disabled { opacity: 0.45; cursor: not-allowed; }

      .mv-stamp-bar {
        background: var(--surface-muted, #F3F1EC); border-radius: 14px;
        padding: 9px 13px; margin-bottom: 10px;
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
        font-size: 11.5px; font-weight: 700; color: var(--text-sub);
      }
      .mv-stamp-dots {
        display: inline-flex; align-items: center; gap: 5px;
      }
      .mv-stamp-dot {
        width: 14px; height: 14px; border-radius: 50%;
        background: #E2E8F0; display: inline-block;
      }
      .mv-stamp-dot.filled {
        background: #F59E0B; box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.2);
      }

      .mv-wheel-stage {
        background: radial-gradient(circle at 50% 45%, #1E293B 0%, #0F172A 85%);
        border-radius: 22px; padding: 18px 14px 16px; text-align: center;
        color: #F8FAFC; margin-bottom: 12px; position: relative; overflow: hidden;
      }
      .mv-wheel-wrap {
        width: 144px; height: 144px; margin: 4px auto 12px; position: relative;
        display: flex; align-items: center; justify-content: center;
      }
      .mv-wheel-pointer {
        position: absolute; top: -6px; left: 50%; transform: translateX(-50%);
        z-index: 4; font-size: 18px; color: #FACC15; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));
      }
      .mv-wheel-disc {
        width: 136px; height: 136px; border-radius: 50%;
        transition: transform 1.45s cubic-bezier(0.15, 0.9, 0.22, 1);
      }
      .mv-spin-btn-row {
        display: grid; grid-template-columns: 1fr 1.15fr; gap: 8px; margin-top: 8px;
      }
      .mv-spin-btn {
        border: none; border-radius: 13px; padding: 12.5px 10px;
        font-size: 13px; font-weight: 800; cursor: pointer;
      }
      .mv-spin-btn.one {
        background: rgba(255, 255, 255, 0.14); color: #FFFFFF;
      }
      .mv-spin-btn.ten {
        background: linear-gradient(90deg, #F59E0B, #D97706); color: #0F172A;
      }
      .mv-spin-btn:disabled { opacity: 0.45; cursor: not-allowed; }

      /* 10대 테마 도감 카드 */
      .mv-theme-card {
        background: var(--surface-muted, #F3F1EC); border-radius: 18px;
        padding: 13px 12px; margin-bottom: 10px;
      }
      .mv-theme-part-row {
        display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; margin-top: 9px;
      }
      .mv-theme-part-cell {
        background: var(--surface); border-radius: 12px; padding: 6px 3px 5px;
        text-align: center; cursor: pointer; position: relative;
        display: flex; flex-direction: column; align-items: center; gap: 3px;
      }
      .mv-theme-part-cell.unowned {
        opacity: 0.38; filter: grayscale(0.85);
      }
      .mv-theme-part-cell.equipped {
        box-shadow: inset 0 0 0 1.6px var(--primary);
        background: var(--primary-soft);
      }
    `;
    document.head.appendChild(styleEl);

    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'mvAvatarStudioModal';
    modal.onclick = function (e) { if (e.target === modal) window.closeAvatarStudio(); };
    modal.innerHTML = `
      <div class="bottom-sheet">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-shrink:0;">
          <div style="font-size:17px; font-weight:800;">마스코트 스튜디오</div>
          <button type="button" onclick="closeAvatarStudio()" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
        </div>

        <div class="mv-studio-tabs">
          <button type="button" id="mvTabCloset" class="mv-studio-tab active" onclick="switchAvatarStudioTab('CLOSET')">👗 옷장</button>
          <button type="button" id="mvTabRoulette" class="mv-studio-tab" onclick="switchAvatarStudioTab('ROULETTE')">🎡 룰렛</button>
          <button type="button" id="mvTabCodex" class="mv-studio-tab" onclick="switchAvatarStudioTab('CODEX')">📖 도감</button>
        </div>

        <div class="mv-studio-body" id="mvStudioBody"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  // --------------------------------------------------------------------------
  // 상단 네비게이션 미니 아바타 버튼 & 활동·기록 탭 스테이지 카드 설치
  // --------------------------------------------------------------------------
  function ensureAvatarEntryPoints() {
    injectAvatarStudioOnce();

    // 1) 상단 네비바 왼쪽 미니 마스코트 버튼
    const topNav = document.querySelector('#screen-list .top-navbar');
    if (topNav && !document.getElementById('mvHeaderAvatarBtn')) {
      const titleBlock = topNav.firstElementChild;
      if (titleBlock) {
        const wrap = document.createElement('div');
        wrap.className = 'mv-nav-brand-wrap';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'mvHeaderAvatarBtn';
        btn.className = 'mv-header-avatar-btn';
        btn.title = '마스코트 꾸미기';
        btn.onclick = function () { window.openAvatarStudio('CLOSET'); };
        btn.innerHTML = `<div id="mvHeaderAvatarSvg"></div><span id="mvHeaderAvatarDot" class="mv-header-avatar-dot"></span>`;
        topNav.insertBefore(wrap, titleBlock);
        wrap.appendChild(btn);
        wrap.appendChild(titleBlock);
      }
    }

    // 2) 활동·기록 탭(#tab-quiz) 최상단 내 마스코트 스테이지 카드
    const quizPane = document.getElementById('tab-quiz');
    const gamifyCard = quizPane ? quizPane.querySelector('.gamify-card') : null;
    if (quizPane && gamifyCard && !document.getElementById('mvMascotStageCard')) {
      const stageCard = document.createElement('div');
      stageCard.id = 'mvMascotStageCard';
      stageCard.className = 'mv-mascot-stage-card';
      stageCard.innerHTML = `
        <div class="mv-mascot-stage-figure" id="mvQuizStageMascot" onclick="openAvatarStudio('CLOSET')" title="옷장 열기"></div>
        <div class="mv-mascot-stage-info">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:15px; font-weight:800; color:var(--text-main);">나의 마스코트</span>
            <span class="mv-stage-chip" id="mvStageCodexPct">도감 0/50</span>
          </div>
          <div class="mv-stage-pill-row">
            <span class="mv-stage-chip ticket" id="mvStageTicketPill">🎟️ 이용권 1장</span>
            <span class="mv-stage-chip" id="mvStageAvailXpPill">교환 가능 0 XP</span>
          </div>
          <div class="mv-stage-btn-row">
            <button type="button" class="mv-stage-btn closet" onclick="openAvatarStudio('CLOSET')">👗 옷장·도감</button>
            <button type="button" class="mv-stage-btn roulette" onclick="openAvatarStudio('ROULETTE')">🎡 룰렛 뽑기</button>
          </div>
        </div>
      `;
      gamifyCard.insertAdjacentElement('beforebegin', stageCard);
    }
  }

  function refreshAllAvatarWidgets() {
    const eng = getEngine();
    if (!eng) return;
    ensureAvatarEntryPoints();

    const eq = avatarState.equipped || {};
    const availXp = getAvailableExchangeXp();
    const tickets = Math.max(0, Number(avatarState.tickets) || 0);
    const ownedCnt = getOwnedTotalUniqueCount();
    const hasAction = (tickets > 0 || availXp >= 50);

    const headerSvg = document.getElementById('mvHeaderAvatarSvg');
    if (headerSvg) {
      headerSvg.innerHTML = eng.renderAvatar(eq, { size: 32, animate: false, showBg: true });
    }
    const headerDot = document.getElementById('mvHeaderAvatarDot');
    if (headerDot) headerDot.classList.toggle('show', hasAction);

    const stageFig = document.getElementById('mvQuizStageMascot');
    if (stageFig) {
      stageFig.innerHTML = eng.renderAvatar(eq, { size: 96, animate: true, showBg: true });
    }
    const codexPill = document.getElementById('mvStageCodexPct');
    if (codexPill) codexPill.innerText = `도감 ${ownedCnt}/50`;
    const ticketPill = document.getElementById('mvStageTicketPill');
    if (ticketPill) ticketPill.innerText = `🎟️ 이용권 ${tickets}장`;
    const xpPill = document.getElementById('mvStageAvailXpPill');
    if (xpPill) xpPill.innerText = `교환 가능 ${availXp} XP`;
  }

  // --------------------------------------------------------------------------
  // 수파베이스 서버 동기화 (get_my_avatar_state / exchange / spin / equip)
  // --------------------------------------------------------------------------
  async function syncAvatarStateFromServer(forceReload) {
    if (typeof myUser === 'undefined' || !myUser || !myUser.userId || typeof sb === 'undefined') {
      refreshAllAvatarWidgets();
      return;
    }
    if (!forceReload && avatarState.loadedUserId === myUser.userId) {
      refreshAllAvatarWidgets();
      return;
    }

    try {
      const { data, error } = await sb.rpc('get_my_avatar_state');
      if (error) throw error;
      if (data) {
        avatarState.loadedUserId = myUser.userId;
        avatarState.sqlReady = true;
        avatarState.spentXp = Number(data.spentXp) || 0;
        avatarState.tickets = Number(data.tickets != null ? data.tickets : 1);
        avatarState.dupStamp = Number(data.dupStamp) || 0;
        avatarState.equipped = (data.equipped && typeof data.equipped === 'object') ? data.equipped : {};
        avatarState.ownedMap = {};
        if (Array.isArray(data.owned)) {
          data.owned.forEach((row) => {
            if (row && row.itemId) avatarState.ownedMap[row.itemId] = Number(row.count) || 1;
          });
        }
      }
    } catch (err) {
      avatarState.sqlReady = false;
      avatarState.loadedUserId = myUser.userId;
    }
    refreshAllAvatarWidgets();
  }

  window.openAvatarStudio = async function (tabName) {
    injectAvatarStudioOnce();
    avatarState.previewEquipped = null;
    if (tabName) avatarState.activeTab = tabName;
    await syncAvatarStateFromServer(false);
    updateStudioTabButtons();
    renderStudioActivePane();
    const modal = document.getElementById('mvAvatarStudioModal');
    if (modal) modal.classList.add('open');
  };

  window.closeAvatarStudio = function () {
    if (avatarState.isSpinning) return;
    avatarState.previewEquipped = null;
    const modal = document.getElementById('mvAvatarStudioModal');
    if (modal) modal.classList.remove('open');
  };

  window.switchAvatarStudioTab = function (tabName) {
    if (avatarState.isSpinning) return;
    avatarState.activeTab = tabName;
    if (tabName !== 'CLOSET') avatarState.previewEquipped = null;
    updateStudioTabButtons();
    renderStudioActivePane();
  };

  function updateStudioTabButtons() {
    const map = { CLOSET: 'mvTabCloset', ROULETTE: 'mvTabRoulette', CODEX: 'mvTabCodex' };
    Object.keys(map).forEach((k) => {
      const btn = document.getElementById(map[k]);
      if (btn) btn.classList.toggle('active', k === avatarState.activeTab);
    });
  }

  function renderStudioActivePane() {
    const body = document.getElementById('mvStudioBody');
    const eng = getEngine();
    if (!body || !eng) return;

    if (avatarState.activeTab === 'CLOSET') {
      renderClosetPane(body, eng);
    } else if (avatarState.activeTab === 'ROULETTE') {
      renderRoulettePane(body, eng);
    } else {
      renderCodexPane(body, eng);
    }
  }

  // --------------------------------------------------------------------------
  // [탭 1] 👗 옷장 (5부위 코디 장착 & 실시간 미리보기)
  // --------------------------------------------------------------------------
  function renderClosetPane(body, eng) {
    const displayEq = avatarState.previewEquipped || avatarState.equipped || {};
    const isPreviewing = Boolean(avatarState.previewEquipped);
    const curSlot = avatarState.activeSlot || 'outfit';
    const slots = ['outfit', 'hat', 'face', 'hand', 'bg'];

    const rarityRank = { LEGEND: 5, ELITE: 4, RARE: 3, UNCOMMON: 2, COMMON: 1 };
    const slotItems = eng.CATALOG
      .filter((it) => it.slot === curSlot)
      .sort((a, b) => {
        const aOwn = (avatarState.ownedMap[a.itemId] || 0) > 0 ? 1 : 0;
        const bOwn = (avatarState.ownedMap[b.itemId] || 0) > 0 ? 1 : 0;
        if (aOwn !== bOwn) return bOwn - aOwn;
        return (rarityRank[b.rarity] || 0) - (rarityRank[a.rarity] || 0);
      });

    const curEquippedId = (avatarState.equipped || {})[curSlot] || '';

    const cardsHtml = slotItems.map((it) => {
      const cnt = avatarState.ownedMap[it.itemId] || 0;
      const owned = cnt > 0;
      const isEq = (curEquippedId === it.itemId) && !isPreviewing;
      const rMeta = eng.RARITY_META[it.rarity] || eng.RARITY_META.COMMON;
      return `
        <div class="mv-part-card ${isEq ? 'equipped' : ''} ${owned ? '' : 'locked'}" onclick="onClickClosetItem('${it.itemId}')">
          ${isEq ? '<span class="mv-part-Corner-badge">착용중</span>' : (!owned ? '<span class="mv-part-Corner-badge" style="background:#94A3B8;">미보유</span>' : '')}
          <div class="mv-part-thumb">${eng.renderPartThumb(it.itemId, 52)}</div>
          <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
          <div class="mv-part-name">${esc(it.itemName)}</div>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div class="mv-closet-preview-box">
        <div style="width:118px; height:130px; background:var(--surface); border-radius:18px; display:flex; align-items:center; justify-content:center; flex-shrink:0; overflow:hidden;">
          ${eng.renderAvatar(displayEq, { size: 112, animate: true, showBg: true })}
        </div>
        <div style="flex:1; min-width:0;">
          <div style="font-size:14.5px; font-weight:800; color:var(--text-main);">
            ${isPreviewing ? '✨ 미보유 파츠 미리보기' : '현재 착용 코디'}
          </div>
          <div style="font-size:12px; color:var(--text-sub); margin:4px 0 10px; line-height:1.45;">
            ${isPreviewing
              ? '룰렛에서 획득하면 정식 장착할 수 있어요.'
              : `보유 파츠 <strong>${getOwnedTotalUniqueCount()} / 50종</strong> · 터치 즉시 착용됩니다.`}
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${isPreviewing
              ? `<button type="button" class="mv-mini-action-btn" style="background:var(--surface); height:30px; padding:0 11px;" onclick="clearAvatarPreview()">원래 코디로</button>
                 <button type="button" class="mv-mini-action-btn" style="background:var(--primary); color:#fff; height:30px; padding:0 11px;" onclick="switchAvatarStudioTab('ROULETTE')">룰렛 가기 ›</button>`
              : `<button type="button" class="mv-mini-action-btn" style="background:var(--surface); height:30px; padding:0 11px;" onclick="resetAllAvatarParts()">기본 마스코트로 초기화</button>`
            }
          </div>
        </div>
      </div>

      <div class="mv-slot-bar">
        ${slots.map((sKey) => `
          <button type="button" class="mv-slot-chip ${curSlot === sKey ? 'active' : ''}" onclick="selectClosetSlot('${sKey}')">
            ${eng.SLOT_META[sKey].name}
          </button>
        `).join('')}
      </div>

      <div class="mv-part-grid">
        <div class="mv-part-card ${!curEquippedId && !isPreviewing ? 'equipped' : ''}" onclick="unequipAvatarSlot('${curSlot}')">
          <div class="mv-part-thumb" style="font-size:20px; color:var(--text-muted);">✕</div>
          <span class="mv-rarity-tag" style="background:#E2E8F0; color:#475569;">기본</span>
          <div class="mv-part-name">착용 안 함</div>
        </div>
        ${cardsHtml}
      </div>
    `;
  }

  window.selectClosetSlot = function (slotKey) {
    avatarState.activeSlot = slotKey;
    renderStudioActivePane();
  };

  window.clearAvatarPreview = function () {
    avatarState.previewEquipped = null;
    renderStudioActivePane();
  };

  window.onClickClosetItem = async function (itemId) {
    const eng = getEngine();
    const item = eng ? eng.getItem(itemId) : null;
    if (!item) return;

    const owned = (avatarState.ownedMap[itemId] || 0) > 0;
    if (!owned) {
      const baseEq = avatarState.previewEquipped || avatarState.equipped || {};
      avatarState.previewEquipped = { ...baseEq, [item.slot]: itemId };
      renderStudioActivePane();
      if (typeof window.showToast === 'function') {
        window.showToast(`'${item.itemName}' 미리보기 중 (룰렛에서 획득 가능)`);
      }
      return;
    }

    avatarState.previewEquipped = null;
    const nextEq = { ...(avatarState.equipped || {}) };
    if (nextEq[item.slot] === itemId) {
      delete nextEq[item.slot];
    } else {
      nextEq[item.slot] = itemId;
    }
    await persistEquippedToServer(nextEq, `'${item.itemName}' 코디가 반영되었습니다.`);
  };

  window.unequipAvatarSlot = async function (slotKey) {
    avatarState.previewEquipped = null;
    const nextEq = { ...(avatarState.equipped || {}) };
    delete nextEq[slotKey];
    await persistEquippedToServer(nextEq, '해당 부위 착용을 해제했습니다.');
  };

  window.resetAllAvatarParts = async function () {
    avatarState.previewEquipped = null;
    await persistEquippedToServer({}, '기본 마스코트 모습으로 초기화했습니다.');
  };

  async function persistEquippedToServer(nextEq, toastMsg) {
    avatarState.equipped = nextEq;
    refreshAllAvatarWidgets();
    renderStudioActivePane();

    if (typeof sb !== 'undefined' && avatarState.sqlReady) {
      try {
        const { data, error } = await sb.rpc('save_avatar_equipped', { p_equipped: nextEq });
        if (!error && data && data.equipped) {
          avatarState.equipped = data.equipped;
          refreshAllAvatarWidgets();
        }
      } catch (e) {}
    }
    if (toastMsg && typeof window.showToast === 'function') {
      window.showToast(toastMsg);
    }
    // 주간리그 탭이 열려 있다면 내 아바타 즉시 갱신
    if (typeof currentMainTabName !== 'undefined' && currentMainTabName === 'rank' && typeof window.loadRanking === 'function') {
      window.loadRanking();
    }
  }

  // --------------------------------------------------------------------------
  // [탭 2] 🎡 룰렛 (50 XP / 400 XP 교환 & 5등급 룰렛 & 중복 3회 자동 환급)
  // --------------------------------------------------------------------------
  function buildRuneWheelSvg(deg) {
    return `
      <svg class="mv-wheel-disc" id="mvRouletteWheelDisc" style="transform:rotate(${deg}deg);" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r="66" fill="#1E293B" stroke="#FACC15" stroke-width="3.5"/>
        <path d="M70,70 L70,6 A64,64 0 0,1 125,38 Z" fill="#64748B"/>
        <path d="M70,70 L125,38 A64,64 0 0,1 125,102 Z" fill="#15803D"/>
        <path d="M70,70 L125,102 A64,64 0 0,1 70,134 Z" fill="#0284C7"/>
        <path d="M70,70 L70,134 A64,64 0 0,1 15,102 Z" fill="#7E22CE"/>
        <path d="M70,70 L15,102 A64,64 0 0,1 15,38 Z" fill="#475569"/>
        <path d="M70,70 L15,38 A64,64 0 0,1 70,6 Z" fill="#F59E0B"/>
        <circle cx="70" cy="70" r="46" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1.5" stroke-dasharray="4 3"/>
        <circle cx="70" cy="70" r="20" fill="#0F172A" stroke="#FDE047" stroke-width="3"/>
        <text x="70" y="75" text-anchor="middle" font-size="14" fill="#FDE047" font-weight="900">★</text>
      </svg>
    `;
  }

  function renderRoulettePane(body, eng) {
    const availXp = getAvailableExchangeXp();
    const tickets = Math.max(0, Number(avatarState.tickets) || 0);
    const stamp = Math.max(0, Math.min(2, Number(avatarState.dupStamp) || 0));

    let resultsHtml = '';
    if (Array.isArray(avatarState.lastSpinResults) && avatarState.lastSpinResults.length > 0) {
      const refundNote = avatarState.lastRefunded > 0
        ? `<div style="background:#FEF3C7; color:#92400E; padding:9px 12px; border-radius:12px; font-size:12px; font-weight:800; margin-bottom:10px; text-align:center;">
             🎉 중복 3회 스탬프 완성! 룰렛 이용권 +${avatarState.lastRefunded}장이 자동 지급되었어요!
           </div>`
        : '';

      const cards = avatarState.lastSpinResults.map((res) => {
        const rMeta = eng.RARITY_META[res.rarity] || eng.RARITY_META.COMMON;
        const isEq = ((avatarState.equipped || {})[res.slot] === res.itemId);
        return `
          <div class="mv-part-card ${isEq ? 'equipped' : ''}" style="box-shadow:0 0 0 1.4px ${rMeta.border};" onclick="equipFromSpinResult('${res.itemId}')">
            <span class="mv-part-Corner-badge" style="background:${res.isDuplicate ? '#64748B' : '#EF4444'};">
              ${res.isDuplicate ? '중복+1' : 'NEW'}
            </span>
            <div class="mv-part-thumb">${eng.renderPartThumb(res.itemId, 50)}</div>
            <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
            <div class="mv-part-name">${esc(res.itemName)}</div>
            <div style="font-size:10px; font-weight:800; color:var(--primary);">${isEq ? '착용중 ✓' : '터치해 입기'}</div>
          </div>
        `;
      }).join('');

      resultsHtml = `
        <div style="margin-top:4px;">
          <div style="font-size:13.5px; font-weight:800; margin-bottom:8px;">최근 뽑기 결과</div>
          ${refundNote}
          <div class="mv-part-grid">${cards}</div>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="mv-roulette-wallet">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-size:11.5px; font-weight:700; color:var(--text-sub);">교환 가능 XP <span style="font-weight:500; color:var(--text-muted);">(레벨·리그 점수 유지)</span></div>
            <div style="font-size:18px; font-weight:800; color:var(--primary-dark); margin-top:2px;">${availXp} XP</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11.5px; font-weight:700; color:var(--text-sub);">보유 이용권</div>
            <div style="font-size:18px; font-weight:800; color:#B45309; margin-top:2px;">🎟️ ${tickets}장</div>
          </div>
        </div>

        <div class="mv-exchange-grid">
          <button type="button" class="mv-exchange-btn" ${availXp < 50 || avatarState.isSpinning ? 'disabled' : ''} onclick="buyRouletteTickets(1)">
            🎟️ 1장 교환 · 50 XP
          </button>
          <button type="button" class="mv-exchange-btn pack10" ${availXp < 400 || avatarState.isSpinning ? 'disabled' : ''} onclick="buyRouletteTickets(10)">
            🎟️ 10장 묶음 · 400 XP <span style="font-size:10px;">(20%↓)</span>
          </button>
        </div>
      </div>

      <div class="mv-stamp-bar">
        <span>♻️ 중복 3회마다 <strong>이용권 +1장</strong> 자동 변환</span>
        <span class="mv-stamp-dots">
          <span class="mv-stamp-dot ${stamp >= 1 ? 'filled' : ''}"></span>
          <span class="mv-stamp-dot ${stamp >= 2 ? 'filled' : ''}"></span>
          <span class="mv-stamp-dot"></span>
          <strong style="margin-left:3px; color:var(--text-main);">${stamp}/3</strong>
        </span>
      </div>

      <div class="mv-wheel-stage">
        <div style="font-size:11px; font-weight:700; color:#94A3B8;">10대 테마 · 50종 마스코트 코디 파츠</div>
        <div class="mv-wheel-wrap">
          <div class="mv-wheel-pointer">▼</div>
          ${buildRuneWheelSvg(avatarState.wheelDeg)}
        </div>
        <div style="font-size:10.5px; color:#CBD5E1; margin-bottom:8px;">
          일반 50% · 고급 28% · 레어 15% · 엘리트 5.5% · 전설 1.5%
        </div>
        <div class="mv-spin-btn-row">
          <button type="button" class="mv-spin-btn one" ${tickets < 1 || avatarState.isSpinning ? 'disabled' : ''} onclick="spinMascotRoulette(1)">
            1회 뽑기 (🎟️ 1)
          </button>
          <button type="button" class="mv-spin-btn ten" ${tickets < 10 || avatarState.isSpinning ? 'disabled' : ''} onclick="spinMascotRoulette(10)">
            10연속 뽑기 (🎟️ 10)
          </button>
        </div>
      </div>

      ${resultsHtml}
    `;
  }

  window.buyRouletteTickets = async function (packCount) {
    if (avatarState.isSpinning) return;
    if (!avatarState.sqlReady) {
      alert('수파베이스 SQL Editor에서 [1단계_캐릭터룰렛_도감_SQL패치.sql] (또는 v4 통합 SQL)을 먼저 실행해 주세요.');
      return;
    }
    const cost = packCount === 10 ? 400 : 50;
    const avail = getAvailableExchangeXp();
    if (avail < cost) {
      if (typeof window.showToast === 'function') window.showToast(`교환 가능 XP가 부족합니다 (${avail} / ${cost} XP)`);
      return;
    }

    try {
      const { data, error } = await sb.rpc('exchange_xp_for_tickets', { p_pack: packCount });
      if (error) throw error;
      if (data) {
        avatarState.tickets = Number(data.tickets) || 0;
        avatarState.spentXp = Number(data.spentXp) || avatarState.spentXp;
        playGachaSound('UNCOMMON');
        refreshAllAvatarWidgets();
        renderStudioActivePane();
        if (typeof window.renderStreakFreezeCard === 'function') window.renderStreakFreezeCard();
        if (typeof window.showToast === 'function') {
          window.showToast(`🎟️ 룰렛 이용권 ${packCount}장 교환 완료! (레벨·리그 XP 유지)`);
        }
      }
    } catch (err) {
      alert('이용권 교환 중 오류가 발생했습니다: ' + (err.message || err));
    }
  };

  window.spinMascotRoulette = async function (spinCount) {
    if (avatarState.isSpinning) return;
    if (!avatarState.sqlReady) {
      alert('수파베이스 SQL Editor에서 캐릭터 룰렛 SQL 패치를 먼저 실행해 주세요.');
      return;
    }
    if ((Number(avatarState.tickets) || 0) < spinCount) {
      if (typeof window.showToast === 'function') window.showToast('룰렛 이용권이 부족합니다. 위에서 XP로 교환해 보세요!');
      return;
    }

    avatarState.isSpinning = true;
    renderStudioActivePane();

    try {
      const { data, error } = await sb.rpc('spin_avatar_roulette', { p_count: spinCount });
      if (error) throw error;

      // 룬 원판 회전 애니메이션 시작
      avatarState.wheelDeg += 1080 + Math.floor(Math.random() * 360);
      const discEl = document.getElementById('mvRouletteWheelDisc');
      if (discEl) {
        discEl.style.transform = `rotate(${avatarState.wheelDeg}deg)`;
      }

      await new Promise((resolve) => setTimeout(resolve, 1480));

      const results = Array.isArray(data && data.results) ? data.results : [];
      avatarState.tickets = Number(data.tickets) || 0;
      avatarState.dupStamp = Number(data.dupStamp) || 0;
      avatarState.lastSpinResults = results;
      avatarState.lastRefunded = Number(data.refundedTickets) || 0;

      // 인벤토리 카운트 반영 & 최고 희귀도 판정
      const rankOrder = { COMMON: 1, UNCOMMON: 2, RARE: 3, ELITE: 4, LEGEND: 5 };
      let bestRarity = 'COMMON';
      results.forEach((r) => {
        if (r && r.itemId) {
          avatarState.ownedMap[r.itemId] = (avatarState.ownedMap[r.itemId] || 0) + 1;
          if ((rankOrder[r.rarity] || 1) > (rankOrder[bestRarity] || 1)) {
            bestRarity = r.rarity;
          }
        }
      });

      playGachaSound(bestRarity);
      if (bestRarity === 'LEGEND' || bestRarity === 'ELITE') {
        if (typeof window.fireConfetti === 'function') window.fireConfetti(bestRarity === 'LEGEND');
      }

      avatarState.isSpinning = false;
      refreshAllAvatarWidgets();
      renderStudioActivePane();

      if (avatarState.lastRefunded > 0 && typeof window.showToast === 'function') {
        window.showToast(`🎉 중복 3회 달성! 이용권 +${avatarState.lastRefunded}장 자동 환급!`);
      }
    } catch (err) {
      avatarState.isSpinning = false;
      renderStudioActivePane();
      alert('룰렛 추첨 중 오류가 발생했습니다: ' + (err.message || err));
    }
  };

  window.equipFromSpinResult = async function (itemId) {
    const eng = getEngine();
    const item = eng ? eng.getItem(itemId) : null;
    if (!item || !(avatarState.ownedMap[itemId] > 0)) return;
    const nextEq = { ...(avatarState.equipped || {}), [item.slot]: itemId };
    await persistEquippedToServer(nextEq, `'${item.itemName}' 바로 장착 완료!`);
  };

  // --------------------------------------------------------------------------
  // [탭 3] 📖 도감 (10대 테마 컬렉션 북 · 수집률 · 세트 착용 · 미리보기)
  // --------------------------------------------------------------------------
  function renderCodexPane(body, eng) {
    const ownedUnique = getOwnedTotalUniqueCount();
    const pct = Math.round((ownedUnique / 50) * 100);
    const curFilter = avatarState.codexRarityFilter || 'ALL';
    const rarities = ['ALL', 'COMMON', 'UNCOMMON', 'RARE', 'ELITE', 'LEGEND'];

    const themesHtml = eng.THEMES
      .filter((th) => curFilter === 'ALL' || th.rarity === curFilter)
      .map((th) => {
        const rMeta = eng.RARITY_META[th.rarity] || eng.RARITY_META.COMMON;
        const themeItems = ['hat', 'outfit', 'face', 'hand', 'bg'].map((s) => eng.getItem(`${th.key}_${s}`));
        const ownedInTheme = themeItems.filter((it) => it && (avatarState.ownedMap[it.itemId] || 0) > 0).length;
        const isComplete = (ownedInTheme === 5);

        const cellsHtml = themeItems.map((it) => {
          if (!it) return '';
          const cnt = avatarState.ownedMap[it.itemId] || 0;
          const owned = cnt > 0;
          const isEq = ((avatarState.equipped || {})[it.slot] === it.itemId);
          return `
            <div class="mv-theme-part-cell ${owned ? '' : 'unowned'} ${isEq ? 'equipped' : ''}" onclick="onClickCodexPart('${it.itemId}')" title="${esc(it.itemName)}">
              <div style="width:44px; height:44px; display:flex; align-items:center; justify-content:center; overflow:hidden;">
                ${eng.renderPartThumb(it.itemId, 42)}
              </div>
              <div style="font-size:9.5px; font-weight:800; color:var(--text-sub);">${eng.SLOT_META[it.slot].name}</div>
              <div style="font-size:9px; font-weight:700; color:${owned ? 'var(--primary-dark)' : 'var(--text-muted)'};">
                ${isEq ? '착용중' : (cnt > 1 ? `×${cnt}` : (owned ? '보유' : '미보유'))}
              </div>
            </div>
          `;
        }).join('');

        return `
          <div class="mv-theme-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <div style="display:flex; align-items:center; gap:6px; min-width:0;">
                <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
                <span style="font-size:14px; font-weight:800; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  ${esc(th.name)}
                </span>
              </div>
              <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                <span style="font-size:11px; font-weight:800; color:${isComplete ? '#B45309' : 'var(--text-sub)'};">
                  ${isComplete ? '✨ 완성 5/5' : `${ownedInTheme} / 5`}
                </span>
                ${ownedInTheme > 0
                  ? `<button type="button" class="mv-mini-action-btn" style="background:var(--surface); height:24px; font-size:10.5px;" onclick="equipThemeOwnedSet('${th.key}')">세트 입기</button>`
                  : `<button type="button" class="mv-mini-action-btn" style="background:var(--surface); height:24px; font-size:10.5px;" onclick="previewFullThemeSet('${th.key}')">입어보기</button>`
                }
              </div>
            </div>
            <div class="mv-theme-part-row">${cellsHtml}</div>
          </div>
        `;
      }).join('');

    body.innerHTML = `
      <div style="background:var(--surface-muted, #F3F1EC); border-radius:16px; padding:12px 14px; margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:6px;">
          <span style="font-size:13px; font-weight:800;">전체 의상 도감 수집률</span>
          <strong style="font-size:13.5px; color:var(--primary-dark);">${ownedUnique} / 50종 (${pct}%)</strong>
        </div>
        <div style="height:7px; border-radius:99px; background:#E2E8F0; overflow:hidden;">
          <div style="height:100%; width:${pct}%; background:var(--primary); border-radius:99px; transition:width 0.3s ease;"></div>
        </div>
      </div>

      <div class="mv-slot-bar" style="margin-bottom:4px;">
        ${rarities.map((rKey) => {
          const lbl = rKey === 'ALL' ? '전체 테마' : eng.RARITY_META[rKey].name;
          return `<button type="button" class="mv-slot-chip ${curFilter === rKey ? 'active' : ''}" onclick="setCodexRarityFilter('${rKey}')">${lbl}</button>`;
        }).join('')}
      </div>

      ${themesHtml}
    `;
  }

  window.setCodexRarityFilter = function (rKey) {
    avatarState.codexRarityFilter = rKey;
    renderStudioActivePane();
  };

  window.onClickCodexPart = async function (itemId) {
    const eng = getEngine();
    const item = eng ? eng.getItem(itemId) : null;
    if (!item) return;

    if ((avatarState.ownedMap[itemId] || 0) > 0) {
      const nextEq = { ...(avatarState.equipped || {}), [item.slot]: itemId };
      await persistEquippedToServer(nextEq, `[${item.themeName}] '${item.itemName}' 장착!`);
    } else {
      avatarState.previewEquipped = { ...(avatarState.equipped || {}), [item.slot]: itemId };
      avatarState.activeSlot = item.slot;
      avatarState.activeTab = 'CLOSET';
      updateStudioTabButtons();
      renderStudioActivePane();
      if (typeof window.showToast === 'function') {
        window.showToast(`'${item.itemName}' 피팅룸 미리보기`);
      }
    }
  };

  window.equipThemeOwnedSet = async function (themeKey) {
    const nextEq = { ...(avatarState.equipped || {}) };
    let cnt = 0;
    ['hat', 'outfit', 'face', 'hand', 'bg'].forEach((s) => {
      const id = `${themeKey}_${s}`;
      if ((avatarState.ownedMap[id] || 0) > 0) {
        nextEq[s] = id;
        cnt++;
      }
    });
    if (cnt > 0) {
      await persistEquippedToServer(nextEq, `보유 중인 테마 파츠 ${cnt}종을 일괄 장착했습니다!`);
    }
  };

  window.previewFullThemeSet = function (themeKey) {
    const previewEq = {};
    ['hat', 'outfit', 'face', 'hand', 'bg'].forEach((s) => {
      previewEq[s] = `${themeKey}_${s}`;
    });
    avatarState.previewEquipped = previewEq;
    avatarState.activeTab = 'CLOSET';
    updateStudioTabButtons();
    renderStudioActivePane();
    if (typeof window.showToast === 'function') {
      window.showToast('풀세트 미리보기 중입니다!');
    }
  };

  // --------------------------------------------------------------------------
  // 기존 앱 라이프사이클 훅 (로그인 · XP 변동 · 방어권 가용 XP 정합성 연동)
  // --------------------------------------------------------------------------
  function hookAppLifecycleForAvatar() {
    ensureAvatarEntryPoints();

    if (typeof window.setupUserView === 'function' && !window.setupUserView.__mvAvatarHooked) {
      const origSetup = window.setupUserView;
      const wrappedSetup = function () {
        const r = origSetup.apply(this, arguments);
        avatarState.loadedUserId = '';
        syncAvatarStateFromServer(true);
        return r;
      };
      wrappedSetup.__mvAvatarHooked = true;
      window.setupUserView = wrappedSetup;
    }

    if (typeof window.renderMyList === 'function' && !window.renderMyList.__mvAvatarHooked) {
      const origRenderList = window.renderMyList;
      const wrappedRenderList = function () {
        const r = origRenderList.apply(this, arguments);
        refreshAllAvatarWidgets();
        return r;
      };
      wrappedRenderList.__mvAvatarHooked = true;
      window.renderMyList = wrappedRenderList;
    }

    // 방어권 구매 버튼도 티켓 교환으로 쓴 XP를 제외한 '실제 가용 XP' 기준으로 안내 일치화
    if (typeof window.renderStreakFreezeCard === 'function' && !window.renderStreakFreezeCard.__mvAvatarFreezeHooked) {
      const origFreezeCard = window.renderStreakFreezeCard;
      const wrappedFreezeCard = function () {
        const r = origFreezeCard.apply(this, arguments);
        const btnBuy = document.getElementById('btnBuyFreezeXp');
        const freezes = (typeof myUser !== 'undefined' && myUser && myUser.streakFreezes != null) ? Number(myUser.streakFreezes) : 1;
        const availXp = getAvailableExchangeXp();
        if (btnBuy && freezes < 2) {
          if (availXp < 50) {
            btnBuy.disabled = true;
            btnBuy.innerText = `50 XP 충전 (${availXp} XP 가용)`;
          } else {
            btnBuy.disabled = false;
            btnBuy.innerText = '50 XP로 충전';
          }
        }
        return r;
      };
      wrappedFreezeCard.__mvAvatarFreezeHooked = true;
      window.renderStreakFreezeCard = wrappedFreezeCard;
    }

    if (typeof myUser !== 'undefined' && myUser && myUser.userId) {
      syncAvatarStateFromServer(true);
    } else {
      refreshAllAvatarWidgets();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hookAppLifecycleForAvatar);
  } else {
    hookAppLifecycleForAvatar();
  }
})();
