// ============================================================================
// 메이드보카 (MadeVoca) 3파츠 자유 코디 · 인형탈 · 바닥소품 UI (avatar-ui.js v9)
// - 단일 1줄 세그먼트 탭: [ 모자 | 의상 | 소품 | 도감·배경 | 소환 ]
// - 무대 좌측 원형 퀵 아이콘: [ 표정(11종 무료) · 기본모습 · 랜덤조합 · 정면초기화 ]
// - 인형탈(ONESIE_FACE) 착용 시 모자 자동 해제 및 모자 클릭 시 일반 머리 즉시 복귀 지원
// ============================================================================
(function () {
  'use strict';

  const RARITY_DOT_COLOR = {
    COMMON:   '#94A3B8',
    UNCOMMON: '#3B82A6',
    RARE:     '#0284C7',
    ELITE:    '#8B5CF6',
    LEGEND:   '#EAB308'
  };

  const RARITY_RANK = { LEGEND: 5, ELITE: 4, RARE: 3, UNCOMMON: 2, COMMON: 1 };

  const avatarState = {
    loadedUserId: '',
    sqlReady: true,
    spentXp: 0,
    tickets: 1,
    guaranteeTickets: 0,
    dupStamp: 0,
    dailyAdTicketClaimed: false,
    adTicketDateKst: '',
    adTicketSqlReady: true,
    equipped: {},
    previewEquipped: null,
    ownedMap: {},
    activeMode: 'OUTFIT',      // 'HAT' | 'OUTFIT' | 'HAND' | 'CODEX' | 'ROULETTE' | 'EXPR'
    lastWardrobeMode: 'OUTFIT',
    isBusy: false,
    lastSpinResults: [],
    lastBonusRewards: [],
    lastUnlockedBgs: [],
    studio25d: null,
    mounting25d: false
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

  function svgIcon(name, size) {
    const sz = size || 16;
    if (typeof window.getLineIcon === 'function') {
      return window.getLineIcon(name, sz);
    }
    return '';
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
    const total = getTotalEarnedXpNow();
    const clampedSpent = Math.max(0, Math.min(total, Number(avatarState.spentXp) || 0));
    return Math.max(0, total - clampedSpent);
  }

  function getTodayKstDateStr() {
    if (typeof window.getNowKST === 'function') {
      const k = window.getNowKST();
      if (k && k.date) return String(k.date);
    }
    const now = new Date();
    const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    return kst.toISOString().slice(0, 10);
  }

  function getMidnightCountdownLocal() {
    if (typeof window.getKstMidnightCountdownStr === 'function') {
      return window.getKstMidnightCountdownStr();
    }
    const kstMs = Date.now() + 9 * 60 * 60 * 1000;
    const remainSec = Math.max(0, Math.floor((86400000 - (kstMs % 86400000)) / 1000));
    const hh = String(Math.floor(remainSec / 3600)).padStart(2, '0');
    const mm = String(Math.floor((remainSec % 3600) / 60)).padStart(2, '0');
    const ss = String(remainSec % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  function getLocalDailyAdClaimKey(todayStr) {
    const uid = (typeof myUser !== 'undefined' && myUser && myUser.userId)
      ? String(myUser.userId).toLowerCase().trim()
      : 'guest';
    return `madevoca_daily_summon_ad_v65_${uid}_${todayStr}`;
  }

  function markDailyAdTicketClaimedLocal(todayStr) {
    const d = todayStr || getTodayKstDateStr();
    avatarState.adTicketDateKst = d;
    avatarState.dailyAdTicketClaimed = true;
    try {
      localStorage.setItem(getLocalDailyAdClaimKey(d), '1');
    } catch (e) {}
  }

  function isDailyAdTicketClaimedToday() {
    const today = getTodayKstDateStr();
    if (avatarState.adTicketDateKst && avatarState.adTicketDateKst !== today) {
      // 자정(KST 00:00) 경과 시 즉시 새 날짜로 리셋
      avatarState.adTicketDateKst = today;
      avatarState.dailyAdTicketClaimed = false;
    }
    if (avatarState.dailyAdTicketClaimed && avatarState.adTicketDateKst === today) {
      return true;
    }
    try {
      if (localStorage.getItem(getLocalDailyAdClaimKey(today)) === '1') {
        avatarState.adTicketDateKst = today;
        avatarState.dailyAdTicketClaimed = true;
        return true;
      }
    } catch (e) {}
    return false;
  }

  function canWatchDailyAdForSummonTicket() {
    const tickets = Math.max(0, Number(avatarState.tickets) || 0);
    return tickets === 0 && !isDailyAdTicketClaimedToday();
  }

  async function syncDailyAdTicketStatusFromServer() {
    if (typeof myUser === 'undefined' || !myUser || !myUser.userId || typeof sb === 'undefined') return;
    const today = getTodayKstDateStr();
    try {
      const { data, error } = await sb.rpc('get_my_daily_ad_ticket_status');
      if (error) {
        const msg = String(error.message || error.code || '');
        if (msg.includes('PGRST202') || msg.includes('get_my_daily_ad_ticket_status')) {
          avatarState.adTicketSqlReady = false;
        }
        return;
      }
      if (data) {
        avatarState.adTicketSqlReady = true;
        const serverDay = String(data.todayKst || today);
        avatarState.adTicketDateKst = serverDay;
        avatarState.dailyAdTicketClaimed = Boolean(data.adClaimedToday);
        if (avatarState.dailyAdTicketClaimed) {
          try { localStorage.setItem(getLocalDailyAdClaimKey(serverDay), '1'); } catch (e) {}
        }
        if (data.tickets != null && !Number.isNaN(Number(data.tickets))) {
          avatarState.tickets = Math.max(0, Number(data.tickets));
        }
      }
    } catch (e) {}
  }

  function isItemOwned(itemId) {
    if (!itemId) return true;
    const eng = getEngine();
    if (eng && eng.EXPR_MAP && eng.EXPR_MAP[itemId]) return true;
    if ((avatarState.ownedMap[itemId] || 0) > 0) return true;
    // 도감 3/3 달성 시 배경은 로컬에서도 즉시 해금 판정 보장
    if (itemId.endsWith('_bg')) {
      const tk = itemId.replace(/_bg$/, '');
      return getThemeOwnedPartCount(tk) >= 3;
    }
    return false;
  }

  function getThemeOwnedPartCount(themeKey) {
    let cnt = 0;
    if ((avatarState.ownedMap[`${themeKey}_hat`] || 0) > 0) cnt += 1;
    if ((avatarState.ownedMap[`${themeKey}_outfit`] || 0) > 0) cnt += 1;
    if ((avatarState.ownedMap[`${themeKey}_hand`] || 0) > 0) cnt += 1;
    return cnt;
  }

  function isThemeBgUnlocked(themeKey) {
    return (avatarState.ownedMap[`${themeKey}_bg`] || 0) > 0 || getThemeOwnedPartCount(themeKey) >= 3;
  }

  function getCollectionProgressStats() {
    const eng = getEngine();
    if (!eng || !Array.isArray(eng.THEMES)) {
      return { ownedParts: 0, totalParts: 30, unlockedBgs: 0, totalBgs: 10 };
    }
    let ownedParts = 0;
    let unlockedBgs = 0;
    eng.THEMES.forEach((th) => {
      ownedParts += getThemeOwnedPartCount(th.key);
      if (isThemeBgUnlocked(th.key)) unlockedBgs += 1;
    });
    return {
      ownedParts,
      totalParts: eng.THEMES.length * 3,
      unlockedBgs,
      totalBgs: eng.THEMES.length
    };
  }

  window.getMyAvatarCollectionCount = function () {
    const s = getCollectionProgressStats();
    return Math.max(0, (Number(s.ownedParts) || 0) + (Number(s.unlockedBgs) || 0));
  };

  function normalizeEquippedObj(rawEq) {
    const eng = getEngine();
    if (eng && typeof eng.normalizeEquippedParts === 'function') {
      return eng.normalizeEquippedParts(rawEq);
    }
    return (rawEq && typeof rawEq === 'object') ? { ...rawEq } : {};
  }

  function hasAnyUnownedInEq(eqObj) {
    if (!eqObj || typeof eqObj !== 'object') return false;
    const slots = ['hat', 'outfit', 'hand', 'bg'];
    for (let i = 0; i < slots.length; i++) {
      const id = eqObj[slots[i]];
      if (id && !isItemOwned(id)) return true;
    }
    return false;
  }

  function getDisplayEquipped() {
    return avatarState.previewEquipped || avatarState.equipped || {};
  }

  window.getMyEquippedAvatar = function () {
    return { ...(avatarState.equipped || {}) };
  };

  window.getMyAvailableXpForShop = getAvailableExchangeXp;

  // [v38] 통합 스냅샷 및 스트릭 방어권 구매 시 의상실 지갑(spentXp · tickets) 실시간 동기화
  window.applyAvatarServerSnapshot = function (snap) {
    if (!snap || typeof snap !== 'object') return;
    if (snap.spentXp != null && !Number.isNaN(Number(snap.spentXp))) {
      avatarState.spentXp = Math.max(0, Number(snap.spentXp));
    }
    if (snap.tickets != null && !Number.isNaN(Number(snap.tickets))) {
      avatarState.tickets = Math.max(0, Number(snap.tickets));
    }
    if (snap.guaranteeTickets != null && !Number.isNaN(Number(snap.guaranteeTickets))) {
      avatarState.guaranteeTickets = Math.max(0, Number(snap.guaranteeTickets));
    }
    if (snap.dupStamp != null && !Number.isNaN(Number(snap.dupStamp))) {
      avatarState.dupStamp = Math.max(0, Math.min(9, Number(snap.dupStamp)));
    }
    refreshAllAvatarWidgets();
    if (window.isAvatarStudioOpen()) {
      renderStudioActivePane();
    }
  };

  window.forceSyncAvatarState = function () {
    return syncAvatarStateFromServer(true);
  };

  function getCameraPresetForMode(mode) {
    if (mode === 'ROULETTE') return 'ROULETTE';
    if (mode === 'HAT') return 'HAT';
    if (mode === 'EXPR') return 'HEAD';
    if (mode === 'CODEX') return 'BG';
    if (mode === 'HAND') return 'HAND';
    if (mode === 'OUTFIT') return 'OUTFIT';
    return 'FULL';
  }

  function normalizeModeInput(raw) {
    const v = String(raw || '').toUpperCase();
    if (v === 'ROULETTE' || v === 'SUMMON') return 'ROULETTE';
    if (v === 'HAT') return 'HAT';
    if (v === 'HAND' || v === 'TOOL') return 'HAND';
    if (v === 'CODEX' || v === 'BG') return 'CODEX';
    if (v === 'EXPR') return 'EXPR';
    // 'OUTFIT', 'COSTUME', 'CLOSET' 또는 빈 값 -> 기본 'OUTFIT'
    return 'OUTFIT';
  }

  function playAtelierChime(mode) {
    if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
    if (window.MadeVocaSfx && typeof window.MadeVocaSfx.play === 'function') {
      const key = (mode === 'EXCHANGE') ? 'TICKET' : 'EQUIP';
      window.MadeVocaSfx.play(key);
    }
  }

  // --------------------------------------------------------------------------
  // 스타일시트 로드 보장 & 미니멀 의상실 모달 DOM 1회 주입
  // --------------------------------------------------------------------------
  function ensureAvatarCssLoaded() {
    if (document.getElementById('mvAvatarUiExternalCss')) return;
    const existing = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .some((el) => (el.getAttribute('href') || '').includes('avatar-ui.css'));
    if (existing) return;
    const link = document.createElement('link');
    link.id = 'mvAvatarUiExternalCss';
    link.rel = 'stylesheet';
    link.href = './avatar-ui.css?v=20261215_set93';
    document.head.appendChild(link);
  }

  function injectAvatarStudioOnce() {
    ensureAvatarCssLoaded();
    if (document.getElementById('mvAvatarStudioModal')) return;

    const icSmile = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#3B82A6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2"/><line x1="9" y1="9.5" x2="9.01" y2="9.5"/><line x1="15" y1="9.5" x2="15.01" y2="9.5"/></svg>';
    const icHanger = svgIcon('hanger', 17) || '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#3B82A6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6a2 2 0 1 0-2-2c0 1.1.9 2 2 2v2l8.4 5.2A1.5 1.5 0 0 1 19.6 16H4.4a1.5 1.5 0 0 1-.8-2.8L12 8"/></svg>';
    const icShuffle = svgIcon('shuffle', 16) || '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3B82A6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>';
    const icRefresh = svgIcon('refresh', 16) || '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3B82A6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/></svg>';

    const studio = document.createElement('div');
    studio.className = 'mv-fullscreen-studio';
    studio.id = 'mvAvatarStudioModal';
    studio.onclick = function (e) { if (e.target === studio) window.closeAvatarStudio(); };
    studio.innerHTML = `
      <div class="mv-studio-shell" id="mvStudioShell">
        <div class="mv-3d-stage-area">
          <div id="mv3DViewportHost"></div>

          <div class="mv-3d-top-hud">
            <button type="button" class="mv-hud-glass-pill" onclick="closeAvatarStudio()">
              <span>←</span><span id="mvHudStageTitle">의상실</span>
            </button>
            <button type="button" class="mv-hud-wallet-btn" onclick="switchAvatarStudioMode('ROULETTE')">
              <span id="mvStudioHdrGuaranteeWrap" style="display:none; color:#B45309;">확정 <strong id="mvStudioHdrGuarantee" style="color:#B45309;">1</strong> · </span>
              <span>티켓 <strong id="mvStudioHdrTickets">1</strong></span>
              <span>·</span>
              <span title="티켓 교환에 사용할 수 있는 경험치">교환 가능 <strong id="mvStudioHdrXp">0</strong> XP</span>
            </button>
          </div>

          <div class="mv-left-quick-rail">
            <button type="button" id="mvQuickBtnExpr" class="mv-quick-icon-btn" onclick="toggleStudioExprQuick()" title="표정 바꾸기 (11종 무료)">${icSmile}</button>
            <button type="button" id="mvQuickBtnHide" class="mv-quick-icon-btn" onclick="toggleStudioHideClothes()" title="기본 모습 보기">${icHanger}</button>
            <button type="button" class="mv-quick-icon-btn" onclick="randomizeStudioOutfit()" title="랜덤 자유 코디">${icShuffle}</button>
            <button type="button" class="mv-quick-icon-btn" onclick="resetStudioCamera()" title="정면 초기화">${icRefresh}</button>
          </div>

          <div id="mvStageBottomHint" class="mv-stage-bottom-pill">미보유 피팅 미리보기 중</div>
        </div>

        <div class="mv-wardrobe-sheet">
          <div class="mv-seg-tabs">
            <button type="button" id="mvSegHat" class="mv-seg-tab" onclick="switchAvatarStudioMode('HAT')">모자</button>
            <button type="button" id="mvSegOutfit" class="mv-seg-tab active" onclick="switchAvatarStudioMode('OUTFIT')">의상</button>
            <button type="button" id="mvSegHand" class="mv-seg-tab" onclick="switchAvatarStudioMode('HAND')">소품</button>
            <button type="button" id="mvSegCodex" class="mv-seg-tab" onclick="switchAvatarStudioMode('CODEX')">도감·배경</button>
            <button type="button" id="mvSegRoulette" class="mv-seg-tab" onclick="switchAvatarStudioMode('ROULETTE')">소환</button>
          </div>

          <div class="mv-studio-scroll-body" id="mvStudioBody"></div>
          <div id="mvStudioFooterWrap"></div>
        </div>
      </div>
    `;
    document.body.appendChild(studio);

    const rateModal = document.createElement('div');
    rateModal.className = 'modal-overlay';
    rateModal.id = 'mvGachaRateModal';
    rateModal.style.zIndex = '660';
    rateModal.onclick = function (e) { if (e.target === rateModal) rateModal.classList.remove('open'); };
    rateModal.innerHTML = `
      <div class="bottom-sheet">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <div style="font-size:16px; font-weight:800;">코스튬 소환 규칙 · 확률 안내</div>
          <button type="button" onclick="document.getElementById('mvGachaRateModal').classList.remove('open')" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px; font-size:12px; color:var(--text-main); margin-bottom:12px;">
          <div style="background:var(--surface-muted, #F3F1EC); padding:9px 12px; border-radius:11px; display:flex; justify-content:space-between; align-items:center;">
            <strong>코스튬 30종 (모자·의상·소품)</strong><span style="color:var(--text-sub);">테마 자유 조합</span>
          </div>
          <div style="background:var(--surface-muted, #F3F1EC); padding:9px 12px; border-radius:11px; display:flex; justify-content:space-between; align-items:center;">
            <strong>테마 3종(3/3) 수집 완성</strong><span style="color:var(--primary-dark); font-weight:700;">전용 배경 무료 해금</span>
          </div>
          <div style="background:var(--surface-muted, #F3F1EC); padding:9px 12px; border-radius:11px; display:flex; justify-content:space-between; align-items:center;">
            <strong>중복 10회 달성 보너스</strong><span style="color:#B45309; font-weight:800;">코스튬 확정 소환권 +1장</span>
          </div>
          <div style="background:var(--surface-muted, #F3F1EC); padding:9px 12px; border-radius:11px; display:flex; justify-content:space-between; align-items:center;">
            <strong>보유 티켓 0장일 때 (1일 1회)</strong><span style="color:var(--primary-dark); font-weight:800;">광고 시청 시 티켓 +1장</span>
          </div>
          <div style="font-size:11px; color:var(--text-muted); text-align:right; padding-right:2px;">※ 티켓 교환 시 누적 레벨·주간리그 XP는 차감되지 않아요</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px; font-size:12.5px; margin-bottom:16px;">
          <div style="display:flex; justify-content:space-between; padding:9px 13px; border-radius:12px; background:#FEF9C3; color:#92400E; font-weight:800;">
            <span>전설 (황실 성기사 · 은하수 신화)</span><span>1.5%</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:9px 13px; border-radius:12px; background:#F5F3FF; color:#6D28D9; font-weight:800;">
            <span>엘리트 (별빛 마법사 · 사이버 러너)</span><span>5.5%</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:9px 13px; border-radius:12px; background:#E0F2FE; color:#0369A1; font-weight:800;">
            <span>레어 (왕국 기사단 · 성균관 선비)</span><span>15.0%</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:9px 13px; border-radius:12px; background:#EEF5F9; color:#2C6786; font-weight:800;">
            <span>고급 (캠프파이어 · 북카페)</span><span>28.0%</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:9px 13px; border-radius:12px; background:#F3F1EC; color:#475569; font-weight:800;">
            <span>일반 (데일리룩 · 하이스쿨)</span><span>50.0%</span>
          </div>
        </div>
        <div style="display:flex; gap:8px;">
          <button type="button" class="action-btn" style="margin:0; width:40%; padding:13px 10px; font-size:13px; background:var(--surface-muted, #F3F1EC); color:var(--text-main);" onclick="document.getElementById('mvGachaRateModal').classList.remove('open'); if(window.MadeVocaSummonTutorial && typeof window.MadeVocaSummonTutorial.startManualReplay === 'function') window.MadeVocaSummonTutorial.startManualReplay();">가이드 보기</button>
          <button type="button" class="action-btn btn-primary" style="margin:0; flex:1; padding:13px 10px; font-size:13.5px;" onclick="document.getElementById('mvGachaRateModal').classList.remove('open')">확인</button>
        </div>
      </div>
    `;
    document.body.appendChild(rateModal);
  }

  // --------------------------------------------------------------------------
  // 관절 스튜디오 무대 마운트 및 상태 반영
  // --------------------------------------------------------------------------
  async function ensureStudioSceneMounted() {
    if (avatarState.studio25d || avatarState.mounting25d) return avatarState.studio25d;
    const host = document.getElementById('mv3DViewportHost');
    if (!host || !window.MadeVoca25DStudio || typeof window.MadeVoca25DStudio.mountStudioScene !== 'function') {
      return null;
    }
    avatarState.mounting25d = true;
    try {
      const api = await window.MadeVoca25DStudio.mountStudioScene(host, getDisplayEquipped());
      avatarState.studio25d = api;
      if (api) {
        api.setCameraFocus(getCameraPresetForMode(avatarState.activeMode));
        syncQuickRailState();
      }
      return api;
    } catch (e) {
      const eng = getEngine();
      if (eng && host) {
        host.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">${eng.renderAvatar(getDisplayEquipped(), { size: 200, animate: true, showBg: true, fullBody: true })}</div>`;
      }
      return null;
    } finally {
      avatarState.mounting25d = false;
    }
  }

  function syncSceneEquipped(celebrateFlag) {
    const eq = getDisplayEquipped();
    if (avatarState.studio25d) {
      avatarState.studio25d.updateEquipped(eq, { celebrate: Boolean(celebrateFlag) });
    }
    updatePreviewPill();
  }

  function syncQuickRailState() {
    const hideBtn = document.getElementById('mvQuickBtnHide');
    if (hideBtn && avatarState.studio25d) {
      hideBtn.classList.toggle('active', avatarState.studio25d.getHideClothes());
    }
    const exprBtn = document.getElementById('mvQuickBtnExpr');
    if (exprBtn) {
      exprBtn.classList.toggle('active', avatarState.activeMode === 'EXPR');
    }
  }

  function updatePreviewPill() {
    const pill = document.getElementById('mvStageBottomHint');
    if (!pill) return;
    pill.classList.toggle('show', Boolean(avatarState.previewEquipped));
  }

  window.toggleStudioExprQuick = function () {
    if (avatarState.isBusy) return;
    if (avatarState.activeMode === 'EXPR') {
      window.switchAvatarStudioMode(avatarState.lastWardrobeMode || 'OUTFIT');
    } else {
      window.switchAvatarStudioMode('EXPR');
    }
  };

  window.toggleStudioLookAtMe = function () {
    if (!avatarState.studio25d) return;
    avatarState.studio25d.setLookAtMe(!avatarState.studio25d.getLookAtMe());
  };

  window.toggleStudioHideClothes = function () {
    if (!avatarState.studio25d) return;
    avatarState.studio25d.setHideClothes(!avatarState.studio25d.getHideClothes());
    syncQuickRailState();
  };

  window.resetStudioCamera = function () {
    if (!avatarState.studio25d) return;
    avatarState.studio25d.resetRotation();
    avatarState.studio25d.setCameraFocus(getCameraPresetForMode(avatarState.activeMode));
  };

  // 보유한 모자·의상·도구·배경·표정을 자유롭게 섞어주는 랜덤 코디 (보유분 없을 시 30종 프리뷰)
  window.randomizeStudioOutfit = async function () {
    const eng = getEngine();
    if (!eng) return;
    if (avatarState.studio25d && avatarState.studio25d.getHideClothes()) {
      avatarState.studio25d.setHideClothes(false);
      syncQuickRailState();
    }

    const exprList = eng.EXPRESSIONS || [];
    const randExpr = exprList.length > 0 ? exprList[Math.floor(Math.random() * exprList.length)].itemId : 'expr_default';

    const ownedHats = (eng.HATS || []).filter((it) => isItemOwned(it.itemId));
    const ownedOutfits = (eng.OUTFITS || []).filter((it) => isItemOwned(it.itemId));
    const ownedHands = (eng.HANDS || []).filter((it) => isItemOwned(it.itemId));
    const ownedBgs = (eng.BACKGROUNDS || []).filter((it) => isItemOwned(it.itemId));

    playAtelierChime('RANDOM');

    const checkOnesie = (oid) => Boolean(oid && typeof eng.isOnesieOutfit === 'function' && eng.isOnesieOutfit(oid));

    if (ownedHats.length > 0 || ownedOutfits.length > 0 || ownedHands.length > 0 || ownedBgs.length > 0) {
      const nextEq = { expr: randExpr };
      if (ownedOutfits.length > 0) nextEq.outfit = ownedOutfits[Math.floor(Math.random() * ownedOutfits.length)].itemId;
      if (ownedHats.length > 0 && !checkOnesie(nextEq.outfit)) {
        nextEq.hat = ownedHats[Math.floor(Math.random() * ownedHats.length)].itemId;
      }
      if (ownedHands.length > 0) nextEq.hand = ownedHands[Math.floor(Math.random() * ownedHands.length)].itemId;
      if (ownedBgs.length > 0) nextEq.bg = ownedBgs[Math.floor(Math.random() * ownedBgs.length)].itemId;

      avatarState.previewEquipped = null;
      await persistEquippedToServer(nextEq, '', true);
    } else {
      const pickRand = (arr) => arr[Math.floor(Math.random() * arr.length)].itemId;
      const pickedOut = pickRand(eng.OUTFITS);
      const prevObj = {
        expr: randExpr,
        outfit: pickedOut,
        hand: pickRand(eng.HANDS)
      };
      if (!checkOnesie(pickedOut)) prevObj.hat = pickRand(eng.HATS);
      avatarState.previewEquipped = prevObj;
      syncSceneEquipped(true);
      renderStudioActivePane();
    }

    if (avatarState.studio25d) {
      avatarState.studio25d.setCameraFocus('FULL');
      avatarState.studio25d.triggerReaction('SPIN');
    }
  };

  // --------------------------------------------------------------------------
  // 메인 상단 아이콘 & 활동·기록 배너
  // --------------------------------------------------------------------------
  function ensureAvatarEntryPoints() {
    injectAvatarStudioOnce();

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
        btn.title = '의상실';
        btn.onclick = function () { window.openAvatarStudio('OUTFIT'); };
        btn.innerHTML = `<div id="mvHeaderAvatarSvg"></div><span id="mvHeaderAvatarDot" class="mv-header-avatar-dot"></span>`;
        topNav.insertBefore(wrap, titleBlock);
        wrap.appendChild(btn);
        wrap.appendChild(titleBlock);
      }
    }

    const quizPane = document.getElementById('tab-quiz');
    const gamifyCard = quizPane ? quizPane.querySelector('.gamify-card') : null;
    if (quizPane && gamifyCard) {
      let stageCard = document.getElementById('mvMascotStageCard');
      if (!stageCard) {
        stageCard = document.createElement('div');
        stageCard.id = 'mvMascotStageCard';
        stageCard.className = 'mv-mascot-stage-card';
        stageCard.innerHTML = `
          <div class="mv-mascot-stage-figure" onclick="openAvatarStudio('OUTFIT')" title="의상실 열기">
            <div id="mvQuizStageMascot"></div>
          </div>
          <div class="mv-mascot-stage-info">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:15px; font-weight:800; color:var(--text-main);">의상실</span>
              <span style="font-size:12px; font-weight:700; color:var(--text-muted);" id="mvStageCodexPct">파츠 0 / 30</span>
            </div>
            <div class="mv-stage-meta-row">
              <span class="mv-stage-chip gold" id="mvStageGuaranteePill" style="display:none;">확정 티켓 1</span>
              <span class="mv-stage-chip accent" id="mvStageTicketPill">티켓 1</span>
              <span class="mv-stage-chip" id="mvStageAvailXpPill" title="코스튬 소환권 교환에 사용할 수 있는 잔여 경험치">교환 가능 0 XP</span>
            </div>
            <div class="mv-stage-btn-row">
              <button type="button" class="mv-stage-btn closet" onclick="openAvatarStudio('OUTFIT')">꾸미기</button>
              <button type="button" class="mv-stage-btn roulette" onclick="openAvatarStudio('ROULETTE')">소환</button>
            </div>
          </div>
        `;
      }
      // [v41] 레벨 카드(.gamify-card)가 항상 의상실 카드(#mvMascotStageCard) 바로 위에 오도록 위치 고정
      if (gamifyCard.nextElementSibling !== stageCard) {
        gamifyCard.insertAdjacentElement('afterend', stageCard);
      }
    }
  }

  function refreshAllAvatarWidgets() {
    const eng = getEngine();
    if (!eng) return;
    ensureAvatarEntryPoints();

    const eq = avatarState.equipped || {};
    const availXp = getAvailableExchangeXp();
    const tickets = Math.max(0, Number(avatarState.tickets) || 0);
    const guaranteeTickets = Math.max(0, Number(avatarState.guaranteeTickets) || 0);
    const stats = getCollectionProgressStats();
    const adReadyNow = canWatchDailyAdForSummonTicket();
    const hasAction = (tickets > 0 || guaranteeTickets > 0 || availXp >= 50 || adReadyNow);

    const headerSvg = document.getElementById('mvHeaderAvatarSvg');
    if (headerSvg) {
      headerSvg.innerHTML = eng.renderAvatar(eq, { size: 38, animate: false, showBg: true });
    }
    const headerDot = document.getElementById('mvHeaderAvatarDot');
    if (headerDot) headerDot.classList.toggle('show', hasAction);

    const stageFig = document.getElementById('mvQuizStageMascot');
    if (stageFig) {
      stageFig.innerHTML = eng.renderAvatar(eq, { size: 86, animate: true, showBg: true });
    }
    const codexPill = document.getElementById('mvStageCodexPct');
    if (codexPill) codexPill.innerText = `파츠 ${stats.ownedParts} / ${stats.totalParts}`;
    const guarPill = document.getElementById('mvStageGuaranteePill');
    if (guarPill) {
      guarPill.style.display = guaranteeTickets > 0 ? 'inline-flex' : 'none';
      guarPill.innerText = `확정 티켓 ${guaranteeTickets}`;
    }
    const ticketPill = document.getElementById('mvStageTicketPill');
    if (ticketPill) ticketPill.innerText = adReadyNow ? '티켓 0 · 광고 +1' : `티켓 ${tickets}`;
    const xpPill = document.getElementById('mvStageAvailXpPill');
    if (xpPill) xpPill.innerText = `교환 가능 ${availXp} XP`;

    const hdrGuarWrap = document.getElementById('mvStudioHdrGuaranteeWrap');
    const hdrGuar = document.getElementById('mvStudioHdrGuarantee');
    if (hdrGuarWrap) hdrGuarWrap.style.display = guaranteeTickets > 0 ? 'inline' : 'none';
    if (hdrGuar) hdrGuar.innerText = `${guaranteeTickets}`;
    const hdrTickets = document.getElementById('mvStudioHdrTickets');
    if (hdrTickets) hdrTickets.innerText = `${tickets}`;
    const hdrXp = document.getElementById('mvStudioHdrXp');
    if (hdrXp) hdrXp.innerText = `${availXp}`;
    const profMini = document.getElementById('mvProfileMiniAvatar');
    if (profMini) {
      profMini.innerHTML = eng.renderAvatar(eq, { size: 52, animate: false, showBg: true });
    }
  }

  // --------------------------------------------------------------------------
  // 수파베이스 서버 동기화 & 모드 전환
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
        avatarState.spentXp = Math.max(0, Number(data.spentXp) || 0);
        avatarState.tickets = Math.max(0, Number(data.tickets != null ? data.tickets : 1));
        avatarState.guaranteeTickets = Math.max(0, Number(data.guaranteeTickets) || 0);
        avatarState.dupStamp = Math.max(0, Math.min(9, Number(data.dupStamp) || 0));
        if (typeof myUser !== 'undefined' && myUser) {
          myUser.spentXp = avatarState.spentXp;
        }

        avatarState.ownedMap = {};
        if (Array.isArray(data.owned)) {
          data.owned.forEach((row) => {
            if (row && row.itemId) avatarState.ownedMap[row.itemId] = Number(row.count) || 1;
          });
        }

        // 혹시 서버에 아직 7번 SQL 패치가 안 돌았을 때 구버전 조각 보유분을 클라이언트에서도 안전 호환
        const eng = getEngine();
        if (eng && Array.isArray(eng.THEMES)) {
          eng.THEMES.forEach((th) => {
            if ((avatarState.ownedMap[`${th.key}_costume`] || 0) > 0) {
              avatarState.ownedMap[`${th.key}_hat`] = Math.max(1, avatarState.ownedMap[`${th.key}_hat`] || 0);
              avatarState.ownedMap[`${th.key}_outfit`] = Math.max(1, avatarState.ownedMap[`${th.key}_outfit`] || 0);
              avatarState.ownedMap[`${th.key}_hand`] = Math.max(1, avatarState.ownedMap[`${th.key}_hand`] || 0);
              avatarState.ownedMap[`${th.key}_bg`] = Math.max(1, avatarState.ownedMap[`${th.key}_bg`] || 0);
            }
          });
        }

        avatarState.equipped = normalizeEquippedObj(data.equipped);
        try {
          const savedLocalExpr = localStorage.getItem('madevoca_expr_' + myUser.userId);
          if (!avatarState.equipped.expr && savedLocalExpr) {
            avatarState.equipped.expr = savedLocalExpr;
          }
        } catch (e) {}

        avatarState.dailyAdTicketClaimed = false;
        avatarState.adTicketDateKst = getTodayKstDateStr();
        isDailyAdTicketClaimedToday();
        await syncDailyAdTicketStatusFromServer();
      }
    } catch (err) {
      avatarState.sqlReady = false;
      avatarState.loadedUserId = myUser.userId;
    }
    refreshAllAvatarWidgets();
  }

  window.isAvatarStudioOpen = function () {
    const m = document.getElementById('mvAvatarStudioModal');
    return Boolean(m && m.classList.contains('open'));
  };

  window.openAvatarStudio = async function (modeName) {
    injectAvatarStudioOnce();
    avatarState.previewEquipped = null;
    if (modeName) {
      const next = normalizeModeInput(modeName);
      avatarState.activeMode = next;
      if (next !== 'ROULETTE' && next !== 'EXPR') avatarState.lastWardrobeMode = next;
    }

    document.body.classList.add('mv-studio-open');
    const modal = document.getElementById('mvAvatarStudioModal');
    if (modal) modal.classList.add('open');

    await syncAvatarStateFromServer(true);
    renderStudioActivePane();

    {
      const api = await ensureStudioSceneMounted();
      if (api) {
        api.resize();
        api.updateEquipped(getDisplayEquipped(), { celebrate: false });
        api.setCameraFocus(getCameraPresetForMode(avatarState.activeMode));
      }
    }
  };

  window.closeAvatarStudio = function () {
    if (avatarState.isBusy) return;
    avatarState.previewEquipped = null;
    if (avatarState.studio25d) {
      avatarState.studio25d.dispose();
      avatarState.studio25d = null;
    }
    const modal = document.getElementById('mvAvatarStudioModal');
    if (modal) modal.classList.remove('open');
    document.body.classList.remove('mv-studio-open');
    refreshAllAvatarWidgets();
  };

  window.confirmAndCloseStudio = function () {
    playAtelierChime('EQUIP');
    window.closeAvatarStudio();
  };

  window.switchAvatarStudioMode = async function (modeName) {
    if (avatarState.isBusy) return;
    const nextMode = normalizeModeInput(modeName);
    if (nextMode !== 'ROULETTE' && nextMode !== 'EXPR') {
      avatarState.lastWardrobeMode = nextMode;
    }
    avatarState.activeMode = nextMode;
    if (nextMode === 'ROULETTE') avatarState.previewEquipped = null;

    renderStudioActivePane();

    {
      const api = await ensureStudioSceneMounted();
      if (api) {
        if (avatarState.studio25d) {
          avatarState.studio25d.setCameraFocus(getCameraPresetForMode(nextMode));
        }
        [35, 260].forEach((delayMs) => {
          setTimeout(() => {
            if (avatarState.studio25d) {
              avatarState.studio25d.resize();
              if (delayMs === 35) {
                avatarState.studio25d.updateEquipped(getDisplayEquipped(), { celebrate: false });
              }
              avatarState.studio25d.setCameraFocus(getCameraPresetForMode(avatarState.activeMode));
            }
          }, delayMs);
        });
      }
    }
  };

  window.switchAvatarStudioTab = window.switchAvatarStudioMode;
  window.selectClosetSlot = function (slotKey) {
    window.switchAvatarStudioMode(slotKey);
  };

  function updateSegmentedTabBar() {
    const mode = avatarState.activeMode;
    const shell = document.getElementById('mvStudioShell');
    if (shell) shell.classList.toggle('mode-sub', mode === 'ROULETTE');

    const hudTitle = document.getElementById('mvHudStageTitle');
    if (hudTitle) {
      hudTitle.innerText = mode === 'ROULETTE' ? '코스튬 소환' : '의상실';
    }

    const map = {
      HAT:      'mvSegHat',
      OUTFIT:   'mvSegOutfit',
      HAND:     'mvSegHand',
      CODEX:    'mvSegCodex',
      ROULETTE: 'mvSegRoulette'
    };
    Object.keys(map).forEach((k) => {
      const el = document.getElementById(map[k]);
      if (el) el.classList.toggle('active', k === mode);
    });
  }

  function renderStudioActivePane() {
    const body = document.getElementById('mvStudioBody');
    const footerWrap = document.getElementById('mvStudioFooterWrap');
    const eng = getEngine();
    if (!body || !eng) return;

    refreshAllAvatarWidgets();
    updateSegmentedTabBar();
    syncQuickRailState();
    updatePreviewPill();

    const mode = avatarState.activeMode;
    if (mode === 'ROULETTE') {
      if (footerWrap) footerWrap.innerHTML = '';
      renderRoulettePane(body, eng);
      return;
    }

    if (mode === 'HAT') {
      renderPartSlotGrid(body, eng, 'hat', eng.HATS || []);
    } else if (mode === 'OUTFIT') {
      renderPartSlotGrid(body, eng, 'outfit', eng.OUTFITS || []);
    } else if (mode === 'HAND') {
      renderPartSlotGrid(body, eng, 'hand', eng.HANDS || []);
    } else if (mode === 'CODEX') {
      renderCodexAndBgPane(body, eng);
    } else if (mode === 'EXPR') {
      renderExprGrid(body, eng);
    }

    const isPreviewing = Boolean(avatarState.previewEquipped);
    if (footerWrap) {
      footerWrap.innerHTML = isPreviewing
        ? `<div class="mv-wardrobe-footer">
             <button type="button" class="mv-btn-sub-ghost" onclick="clearAvatarPreview()">원래대로</button>
             <button type="button" class="mv-btn-done-primary" onclick="switchAvatarStudioMode('ROULETTE')">소환하러 가기</button>
           </div>`
        : `<div class="mv-wardrobe-footer">
             <button type="button" class="mv-btn-sub-ghost" onclick="resetAllAvatarParts()">초기화</button>
             <button type="button" class="mv-btn-done-primary" onclick="confirmAndCloseStudio()">완료</button>
           </div>`;
    }
  }

  // --------------------------------------------------------------------------
  // [탭 1~3] 모자(hat) · 의상(outfit) · 도구(hand) 3열 미니멀 그리드
  // --------------------------------------------------------------------------
  function renderPartSlotGrid(body, eng, slotKey, partList) {
    const displayEq = getDisplayEquipped();
    const realSlotId = (avatarState.equipped || {})[slotKey] || '';
    const shownSlotId = displayEq[slotKey] || '';

    const sortedParts = [...partList].sort((a, b) => {
      const aOwn = isItemOwned(a.itemId) ? 1 : 0;
      const bOwn = isItemOwned(b.itemId) ? 1 : 0;
      if (aOwn !== bOwn) return bOwn - aOwn;
      const rDiff = (RARITY_RANK[b.rarity] || 0) - (RARITY_RANK[a.rarity] || 0);
      if (rDiff !== 0) return rDiff;
      return (a.themeOrder || 0) - (b.themeOrder || 0);
    });

    const noneIcon = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><line x1="6.4" y1="6.4" x2="17.6" y2="17.6"/></svg>';
    const defaultCardHtml = `
      <div class="mv-item-card ${!shownSlotId ? 'equipped' : ''}" onclick="unequipAvatarSlot('${slotKey}')">
        ${!shownSlotId ? '<span class="mv-item-check">✓</span>' : ''}
        <div class="mv-item-visual">${noneIcon}</div>
        <div class="mv-item-title">착용 안 함</div>
      </div>
    `;

    const cardsHtml = sortedParts.map((it) => {
      const owned = isItemOwned(it.itemId);
      const isSelectedNow = (shownSlotId === it.itemId);
      const isRealEq = owned && isSelectedNow && (!avatarState.previewEquipped || realSlotId === it.itemId);
      const isPrevSel = isSelectedNow && !isRealEq;
      const dotCol = RARITY_DOT_COLOR[it.rarity] || '#94A3B8';

      let badgeHtml = '';
      if (isRealEq) badgeHtml = '<span class="mv-item-check">✓</span>';
      else if (isPrevSel) badgeHtml = '<span class="mv-item-check" style="background:#EAB308;">✓</span>';

      const isOnesieItem = (slotKey === 'outfit' && typeof eng.isOnesieOutfit === 'function' && eng.isOnesieOutfit(it.itemId));
      const onesieTagHtml = isOnesieItem ? '<span class="mv-onesie-tag">올인원</span>' : '';

      return `
        <div class="mv-item-card ${owned ? '' : 'dimmed'} ${isRealEq ? 'equipped' : ''} ${isPrevSel ? 'preview-sel' : ''}" onclick="onClickPartCard('${slotKey}', '${it.itemId}')">
          <span class="mv-rarity-dot" style="background:${dotCol};"></span>
          ${onesieTagHtml}
          ${badgeHtml}
          <div class="mv-item-visual">${eng.renderPartThumb(it.itemId, 66)}</div>
          <div class="mv-item-title">${esc(it.shortName || it.itemName)}</div>
        </div>
      `;
    }).join('');

    body.innerHTML = `<div class="mv-clean-grid-3">${defaultCardHtml}${cardsHtml}</div>`;
  }

  // --------------------------------------------------------------------------
  // [탭 4] 도감 · 배경 (테마 3/3 수집 현황 + 완성 시 전용 배경 무료 해금)
  // --------------------------------------------------------------------------
  function renderCodexAndBgPane(body, eng) {
    const stats = getCollectionProgressStats();
    const displayEq = getDisplayEquipped();
    const realBgId = (avatarState.equipped || {}).bg || '';
    const shownBgId = displayEq.bg || '';

    const sortedThemes = [...(eng.THEMES || [])].sort((a, b) => {
      const aUn = isThemeBgUnlocked(a.key) ? 1 : 0;
      const bUn = isThemeBgUnlocked(b.key) ? 1 : 0;
      if (aUn !== bUn) return bUn - aUn;
      const aCnt = getThemeOwnedPartCount(a.key);
      const bCnt = getThemeOwnedPartCount(b.key);
      if (aCnt !== bCnt) return bCnt - aCnt;
      return (a.order || 0) - (b.order || 0);
    });

    const lockSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#3B82A6" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

    const rowsHtml = sortedThemes.map((th) => {
      const hatId = `${th.key}_hat`;
      const outfitId = `${th.key}_outfit`;
      const handId = `${th.key}_hand`;
      const bgId = `${th.key}_bg`;

      const hasHat = isItemOwned(hatId);
      const hasOutfit = isItemOwned(outfitId);
      const hasHand = isItemOwned(handId);
      const pCnt = (hasHat ? 1 : 0) + (hasOutfit ? 1 : 0) + (hasHand ? 1 : 0);
      const bgUnlocked = isThemeBgUnlocked(th.key);

      const isBgSelected = (shownBgId === bgId);
      const isBgRealEq = bgUnlocked && isBgSelected && (!avatarState.previewEquipped || realBgId === bgId);
      const isBgPrev = isBgSelected && !isBgRealEq;
      const dotCol = RARITY_DOT_COLOR[th.rarity] || '#94A3B8';

      const slotMini = (slotKey, itemId, ownedFlag) => {
        const eqNow = (displayEq[slotKey] === itemId);
        return `
          <div class="mv-codex-part-slot ${ownedFlag ? 'owned' : 'missing'} ${eqNow ? 'equipped' : ''}" onclick="onClickPartCard('${slotKey}', '${itemId}')" title="${esc(eng.CATALOG_MAP[itemId] ? eng.CATALOG_MAP[itemId].itemName : '')}">
            ${eng.renderPartThumb(itemId, 34)}
          </div>
        `;
      };

      const actionBtnHtml = bgUnlocked
        ? `<button type="button" class="mv-codex-act-btn ${isBgRealEq ? '' : 'primary'}" onclick="onClickBgCard('${bgId}')">${isBgRealEq ? '배경 해제' : '배경 적용'}</button>`
        : `<button type="button" class="mv-codex-act-btn" onclick="previewFullThemeSet('${th.key}')">세트 피팅</button>`;

      return `
        <div class="mv-codex-card ${bgUnlocked ? 'unlocked' : ''} ${isBgRealEq ? 'bg-equipped' : ''} ${isBgPrev ? 'bg-preview' : ''}">
          <div class="mv-codex-bg-box ${bgUnlocked ? '' : 'locked'}" onclick="onClickBgCard('${bgId}')" title="${esc(th.bgShort || th.bgName)}">
            ${eng.renderPartThumb(bgId, 64)}
            ${!bgUnlocked ? `<div class="mv-codex-bg-lock"><div class="mv-codex-bg-lock-circle">${lockSvg}</div></div>` : ''}
          </div>

          <div class="mv-codex-main">
            <div class="mv-codex-head">
              <div class="mv-codex-title-wrap">
                <span class="mv-codex-dot" style="background:${dotCol};"></span>
                <span class="mv-codex-title">${esc(th.shortName || th.name)} · ${esc(th.bgShort || '배경')}</span>
              </div>
              <span class="mv-codex-status ${bgUnlocked ? 'done' : ''}">${bgUnlocked ? '배경 해금 ✓' : `${pCnt} / 3`}</span>
            </div>

            <div class="mv-codex-bottom-row">
              <div class="mv-codex-parts-row">
                ${slotMini('hat', hatId, hasHat)}
                ${slotMini('outfit', outfitId, hasOutfit)}
                ${slotMini('hand', handId, hasHand)}
              </div>
              ${actionBtnHtml}
            </div>
          </div>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div class="mv-codex-summary-bar">
        <span>파츠 <strong>${stats.ownedParts}/${stats.totalParts}</strong> · 해금 배경 <strong>${stats.unlockedBgs}/${stats.totalBgs}</strong></span>
        <button type="button" class="mv-codex-bg-reset-btn ${!shownBgId ? 'active' : ''}" onclick="unequipAvatarSlot('bg')">기본 배경</button>
      </div>
      <div class="mv-codex-list">${rowsHtml}</div>
    `;
  }

  // --------------------------------------------------------------------------
  // [퀵 패널] 표정 선택 (좌측 얼굴 아이콘 클릭 시 4열 오픈 · 11종 무료)
  // --------------------------------------------------------------------------
  function renderExprGrid(body, eng) {
    const displayEq = getDisplayEquipped();
    const curExprId = displayEq.expr || 'expr_default';
    const backMode = avatarState.lastWardrobeMode || 'OUTFIT';

    const exprCards = (eng.EXPRESSIONS || []).map((ex) => {
      const isEq = (curExprId === ex.itemId);
      return `
        <div class="mv-item-card compact ${isEq ? 'equipped' : ''}" onclick="selectAvatarExpression('${ex.itemId}')">
          ${isEq ? '<span class="mv-item-check">✓</span>' : ''}
          <div class="mv-item-visual">${eng.renderPartThumb(ex.itemId, 50)}</div>
          <div class="mv-item-title">${esc(ex.shortName || ex.name)}</div>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div class="mv-expr-bar-top">
        <span style="font-size:12.5px; font-weight:800; color:var(--text-sub);">표정 선택 (11종 무료)</span>
        <button type="button" class="mv-mini-back-chip" onclick="switchAvatarStudioMode('${backMode}')">돌아가기</button>
      </div>
      <div class="mv-clean-grid-4">${exprCards}</div>
    `;
  }

  // --------------------------------------------------------------------------
  // 파츠 · 배경 · 표정 장착 및 자유 조합 미리보기 핸들러
  // --------------------------------------------------------------------------
  window.onClickPartCard = async function (slotKey, itemId) {
    const eng = getEngine();
    if (!eng || !eng.CATALOG_MAP || !eng.CATALOG_MAP[itemId]) return;

    if (avatarState.studio25d && avatarState.studio25d.getHideClothes()) {
      avatarState.studio25d.setHideClothes(false);
    }

    const owned = isItemOwned(itemId);
    const curBase = { ...(getDisplayEquipped()) };

    let autoToast = '';
    if (curBase[slotKey] === itemId) {
      delete curBase[slotKey];
    } else {
      curBase[slotKey] = itemId;
      if (slotKey === 'outfit' && typeof eng.isOnesieOutfit === 'function' && eng.isOnesieOutfit(itemId)) {
        if (curBase.hat) {
          delete curBase.hat;
          autoToast = '올인원 의상 착용으로 모자가 해제되었어요';
        }
      } else if (slotKey === 'hat' && curBase.outfit && typeof eng.isOnesieOutfit === 'function' && eng.isOnesieOutfit(curBase.outfit)) {
        delete curBase.outfit;
        autoToast = '모자 착용을 위해 올인원 의상이 해제되었어요';
      }
    }

    playAtelierChime('EQUIP');
    if (autoToast && (!owned || hasAnyUnownedInEq(curBase)) && typeof window.showToast === 'function') {
      window.showToast(autoToast);
    }

    if (!owned || hasAnyUnownedInEq(curBase)) {
      avatarState.previewEquipped = curBase;
      syncSceneEquipped(true);
      renderStudioActivePane();
      return;
    }

    avatarState.previewEquipped = null;
    await persistEquippedToServer(curBase, autoToast, true);
  };

  window.onClickBgCard = async function (bgItemId) {
    const eng = getEngine();
    if (!eng || !eng.CATALOG_MAP || !eng.CATALOG_MAP[bgItemId]) return;

    if (avatarState.studio25d && avatarState.studio25d.getHideClothes()) {
      avatarState.studio25d.setHideClothes(false);
    }

    const owned = isItemOwned(bgItemId);
    const curBase = { ...(getDisplayEquipped()) };

    if (curBase.bg === bgItemId) delete curBase.bg;
    else curBase.bg = bgItemId;

    playAtelierChime('EQUIP');

    if (!owned || hasAnyUnownedInEq(curBase)) {
      avatarState.previewEquipped = curBase;
      syncSceneEquipped(true);
      renderStudioActivePane();
      return;
    }

    avatarState.previewEquipped = null;
    await persistEquippedToServer(curBase, '', true);
  };

  window.previewFullThemeSet = function (themeKey) {
    const eng = getEngine();
    if (!eng || !eng.THEME_MAP || !eng.THEME_MAP[themeKey]) return;
    if (avatarState.studio25d && avatarState.studio25d.getHideClothes()) {
      avatarState.studio25d.setHideClothes(false);
    }

    const baseExpr = (getDisplayEquipped().expr) || 'expr_default';
    const outId = `${themeKey}_outfit`;
    const isOutOnesie = (typeof eng.isOnesieOutfit === 'function' && eng.isOnesieOutfit(outId));
    const fullSet = {
      expr: baseExpr,
      outfit: outId,
      hand: `${themeKey}_hand`,
      bg: `${themeKey}_bg`
    };
    if (!isOutOnesie) fullSet.hat = `${themeKey}_hat`;

    playAtelierChime('EQUIP');
    if (hasAnyUnownedInEq(fullSet)) {
      avatarState.previewEquipped = fullSet;
      syncSceneEquipped(true);
      if (avatarState.studio25d) avatarState.studio25d.setCameraFocus('FULL');
      renderStudioActivePane();
    } else {
      avatarState.previewEquipped = null;
      persistEquippedToServer(fullSet, '테마 세트 착용 완료', true);
    }
  };

  window.selectAvatarExpression = async function (exprId) {
    const eng = getEngine();
    if (!eng || !eng.EXPR_MAP || !eng.EXPR_MAP[exprId]) return;

    try {
      if (typeof myUser !== 'undefined' && myUser && myUser.userId) {
        localStorage.setItem('madevoca_expr_' + myUser.userId, exprId);
      }
    } catch (e) {}

    if (avatarState.previewEquipped) {
      avatarState.previewEquipped = { ...avatarState.previewEquipped, expr: exprId };
      avatarState.equipped = { ...(avatarState.equipped || {}), expr: exprId };
      playAtelierChime('EQUIP');
      syncSceneEquipped(true);
      renderStudioActivePane();
      if (typeof sb !== 'undefined' && avatarState.sqlReady) {
        sb.rpc('save_avatar_equipped', { p_equipped: normalizeEquippedObj(avatarState.equipped) }).catch(() => {});
      }
      return;
    }

    const nextEq = { ...(avatarState.equipped || {}), expr: exprId };
    playAtelierChime('EQUIP');
    await persistEquippedToServer(nextEq, '', true);
  };

  window.clearAvatarPreview = function () {
    avatarState.previewEquipped = null;
    syncSceneEquipped(false);
    renderStudioActivePane();
  };

  window.unequipAvatarSlot = async function (slotKey) {
    if (avatarState.previewEquipped) {
      const nextPrev = { ...avatarState.previewEquipped };
      delete nextPrev[slotKey];
      playAtelierChime('EQUIP');
      if (hasAnyUnownedInEq(nextPrev)) {
        avatarState.previewEquipped = nextPrev;
        syncSceneEquipped(false);
        renderStudioActivePane();
      } else {
        avatarState.previewEquipped = null;
        await persistEquippedToServer(nextPrev, '', false);
      }
      return;
    }

    const nextEq = { ...(avatarState.equipped || {}) };
    delete nextEq[slotKey];
    playAtelierChime('EQUIP');
    await persistEquippedToServer(nextEq, '', false);
  };

  window.resetAllAvatarParts = async function () {
    avatarState.previewEquipped = null;
    if (avatarState.studio25d && typeof avatarState.studio25d.setHideClothes === 'function') {
      avatarState.studio25d.setHideClothes(false);
    }
    playAtelierChime('EQUIP');
    await persistEquippedToServer({ expr: 'expr_default' }, '기본 모습으로 초기화되었어요.', false);
    const api = await ensureStudioSceneMounted();
    if (api) {
      api.updateEquipped({ expr: 'expr_default' }, { celebrate: false });
      api.resize();
    }
  };

  async function persistEquippedToServer(nextEq, toastMsg, celebrateFlag) {
    const cleanLocal = normalizeEquippedObj(nextEq);
    avatarState.equipped = cleanLocal;
    syncSceneEquipped(celebrateFlag);
    refreshAllAvatarWidgets();
    if (window.isAvatarStudioOpen()) renderStudioActivePane();

    if (typeof sb !== 'undefined' && avatarState.sqlReady) {
      try {
        const chosenExpr = cleanLocal.expr || '';
        const { data, error } = await sb.rpc('save_avatar_equipped', { p_equipped: cleanLocal });
        if (!error && data && data.equipped) {
          avatarState.equipped = normalizeEquippedObj(data.equipped);
          if (chosenExpr && !avatarState.equipped.expr) {
            avatarState.equipped.expr = chosenExpr;
          }
          refreshAllAvatarWidgets();
        }
      } catch (e) {}
    }
    if (toastMsg && typeof window.showToast === 'function') {
      window.showToast(toastMsg);
    }
    if (typeof window.invalidateLeagueCache === 'function') {
      window.invalidateLeagueCache(true);
    } else if (typeof currentMainTabName !== 'undefined' && currentMainTabName === 'rank' && typeof window.loadRanking === 'function') {
      window.loadRanking();
    }
  }

  // --------------------------------------------------------------------------
  // [탭 5] 소환 (30종 부위별 파츠 소환 + 10중복 미보유 파츠 확정 + 티켓 교환)
  // --------------------------------------------------------------------------
  window.openGachaRateGuide = function () {
    const m = document.getElementById('mvGachaRateModal');
    if (m) m.classList.add('open');
  };

  function renderRoulettePane(body, eng) {
    const availXp = getAvailableExchangeXp();
    const tickets = Math.max(0, Number(avatarState.tickets) || 0);
    const guaranteeTickets = Math.max(0, Number(avatarState.guaranteeTickets) || 0);
    const stamp = Math.max(0, Math.min(9, Number(avatarState.dupStamp) || 0));
    const colStats = getCollectionProgressStats();
    const allPartsOwned = (colStats.ownedParts >= colStats.totalParts);
    const isGuaranteeReady = (guaranteeTickets >= 1);

    if (window.MadeVocaGacha && typeof window.MadeVocaGacha.preloadVideos === 'function') {
      window.MadeVocaGacha.preloadVideos(isGuaranteeReady);
    }

    let recentHtml = '';
    const combinedRecent = [].concat(
      (avatarState.lastUnlockedBgs || []).map((u) => ({ ...u, _kind: 'BG_UNLOCK' })),
      (avatarState.lastBonusRewards || []).map((b) => ({ ...b, _kind: 'BONUS' })),
      avatarState.lastSpinResults || []
    );

    if (combinedRecent.length > 0) {
      const cards = combinedRecent.map((res) => {
        const catItem = (eng.CATALOG_MAP && res.itemId) ? eng.CATALOG_MAP[res.itemId] : null;
        const shortLabel = catItem ? (catItem.shortName || catItem.itemName) : (res.itemName || '');
        const eqNow = (avatarState.equipped && (
          avatarState.equipped.hat === res.itemId ||
          avatarState.equipped.outfit === res.itemId ||
          avatarState.equipped.hand === res.itemId ||
          avatarState.equipped.bg === res.itemId
        ));

        return `
          <div class="mv-item-card compact ${eqNow ? 'equipped' : ''}" onclick="equipFromSpinResult('${res.itemId}')">
            ${eqNow ? '<span class="mv-item-check">✓</span>' : ''}
            <div class="mv-item-visual">${eng.renderPartThumb(res.itemId, 46)}</div>
            <div class="mv-item-title" style="font-size:10px;">${esc(shortLabel)}</div>
          </div>
        `;
      }).join('');

      recentHtml = `
        <div style="margin-top:2px;">
          <div style="font-size:12px; font-weight:800; color:var(--text-sub); margin-bottom:7px;">최근 획득 (터치 시 바로 착용)</div>
          <div class="mv-clean-grid-4">${cards}</div>
        </div>
      `;
    }

    const adClaimedToday = isDailyAdTicketClaimedToday();
    // [v65 규칙] 보유 티켓이 0장이고 오늘 아직 광고 소환권을 안 받았을 때만 [광고 보고 1회] 버튼으로 전환!
    // 티켓을 1장 이상 보유(또는 XP로 티켓 교환)하면 즉시 [광고 보고 1회]는 해제되고 원래의 [1회 · 티켓 1] 버튼이 표시됩니다.
    const showAdSummonOneBtn = (tickets === 0 && !adClaimedToday);

    body.innerHTML = `
      <div class="mv-summon-clean-card">
        <div class="mv-summon-head-row">
          <span style="font-size:14.5px; font-weight:800; color:var(--text-main);">코스튬 소환</span>
          <div style="display:inline-flex; align-items:center; gap:6px;">
            <button type="button" class="mv-info-icon-btn" onclick="openGachaRateGuide()" title="규칙·확률 안내">?</button>
          </div>
        </div>

        <div class="mv-summon-emblem-stage">
          <img
            src="./assets/avatar/summon_circle.webp?v=20261215_set93"
            alt="코스튬 소환진"
            class="mv-summon-emblem-img"
            width="112"
            height="112"
            decoding="async"
          />
        </div>

        <div class="mv-summon-cta-grid">
          ${showAdSummonOneBtn
            ? `<button type="button" id="mvBtnAdSummonOne" class="mv-summon-btn one ad-mode" ${avatarState.isBusy ? 'disabled' : ''} onclick="watchAdForDailySummonTicket()">
                 <span class="mv-ad-pill-mini">AD</span><span>광고 보고 1회</span>
               </button>`
            : `<button type="button" class="mv-summon-btn one" ${tickets < 1 || avatarState.isBusy ? 'disabled' : ''} onclick="spinMascotRoulette(1)">
                 1회 · 티켓 1
               </button>`
          }
          <button type="button" class="mv-summon-btn ten" ${tickets < 10 || avatarState.isBusy ? 'disabled' : ''} onclick="spinMascotRoulette(10)">
            10회 · 티켓 10
          </button>
        </div>
        ${tickets === 0
          ? `<div class="mv-summon-daily-ad-hint">${showAdSummonOneBtn ? '오늘 무료 광고 시청으로 소환권 +1장을 받을 수 있어요 (1일 1회)' : `오늘 무료 광고 소환권 수령 완료 (1/1 · 초기화까지 <strong class="mv-midnight-timer" data-mv-midnight-timer="1">${getMidnightCountdownLocal()}</strong>)`}</div>`
          : ''}
      </div>

      <div class="mv-guarantee-card ${isGuaranteeReady ? 'ready' : ''}">
        <div class="mv-guarantee-top">
          <div class="mv-guarantee-title-wrap">
            <span>코스튬 확정 소환</span>
            ${isGuaranteeReady ? `<span class="mv-guarantee-count-pill">확정 티켓 ${guaranteeTickets}장</span>` : ''}
          </div>
          <span class="mv-pity-dots">
            ${(isGuaranteeReady && stamp === 0)
              ? `${Array.from({ length: 10 }).map(() => '<span class="mv-pity-dot ready-gold"></span>').join('')}
                 <strong style="margin-left:3px; color:#B45309;">10/10</strong>`
              : `${Array.from({ length: 10 }).map((_, idx) => `<span class="mv-pity-dot ${stamp >= (idx + 1) ? 'on' : ''}"></span>`).join('')}
                 <strong style="margin-left:3px; color:var(--text-main);">${isGuaranteeReady ? `+${stamp}/10` : `${stamp}/10`}</strong>`
            }
          </span>
        </div>
        <button
          type="button"
          class="mv-guarantee-use-btn ${isGuaranteeReady ? 'ready' : ''}"
          ${!isGuaranteeReady || avatarState.isBusy ? 'disabled' : ''}
          onclick="spinGuaranteeRoulette()"
        >
          ${isGuaranteeReady
            ? (allPartsOwned
                ? `전체 수집 완료 · 일반 티켓 환급 (+1장)`
                : `코스튬 확정 소환하기 (${guaranteeTickets}장)`)
            : (allPartsOwned
                ? `전체 코스튬(30/30) 수집 완료 ✓`
                : `중복 ${10 - stamp}회 더 모으면 확정 소환 활성화`)}
        </button>
      </div>

      <div class="mv-exchange-clean-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:13px; font-weight:800; color:var(--text-main);">티켓 교환</span>
          <span style="font-size:12px; font-weight:700; color:var(--primary-dark);">교환 가능 ${availXp} XP</span>
        </div>
        <div class="mv-exchange-btn-row">
          <button type="button" class="mv-xp-pack-btn" ${availXp < 50 || avatarState.isBusy ? 'disabled' : ''} onclick="buyRouletteTickets(1)">
            1장 · 50 XP
          </button>
          <button type="button" class="mv-xp-pack-btn best" ${availXp < 400 || avatarState.isBusy ? 'disabled' : ''} onclick="buyRouletteTickets(10)">
            10장 · 400 XP <span style="font-size:10.5px; color:var(--primary);">-20%</span>
          </button>
        </div>
      </div>

      ${recentHtml}
    `;
  }

  // [v65 신규] 보유 티켓 0장일 때 하루 1회 전면 광고 시청 -> 티켓 +1장 지급 -> [1회 · 티켓 1] 버튼 즉시 활성화 (2번 방식)
  window.watchAdForDailySummonTicket = async function () {
    if (avatarState.isBusy) return;
    if (!avatarState.sqlReady) {
      if (typeof window.showToast === 'function') window.showToast('의상실 정보를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');
      return;
    }

    const curTickets = Math.max(0, Number(avatarState.tickets) || 0);
    if (curTickets >= 1) {
      renderStudioActivePane();
      return;
    }
    if (isDailyAdTicketClaimedToday()) {
      if (typeof window.showToast === 'function') {
        window.showToast(`오늘 무료 광고 소환권(1일 1회)을 이미 받았습니다. (초기화까지 ${getMidnightCountdownLocal()})`);
      }
      renderStudioActivePane();
      return;
    }

    avatarState.isBusy = true;
    const adBtn = document.getElementById('mvBtnAdSummonOne');
    if (adBtn) {
      adBtn.disabled = true;
      adBtn.innerHTML = '<span>광고 준비 중...</span>';
    }

    try {
      // 1) 광고 재생 전 서버 상태 선검증 (타 기기 수령 여부 및 v65 SQL 패치 적용 여부 확인 -> 헛광고 시청 원천 방지)
      const { data: preData, error: preErr } = await sb.rpc('get_my_daily_ad_ticket_status');
      if (preErr) {
        const errTxt = String(preErr.message || preErr.code || '');
        if (errTxt.includes('PGRST202') || errTxt.includes('get_my_daily_ad_ticket_status')) {
          avatarState.adTicketSqlReady = false;
          console.warn('[MadeVoca Daily Ad Ticket RPC]', errTxt); if (typeof window.showToast === 'function') window.showToast('무료 광고 소환권 서버와 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.');
          return;
        }
        throw preErr;
      }

      if (preData) {
        const srvTickets = Math.max(0, Number(preData.tickets) || 0);
        if (srvTickets > 0) {
          avatarState.tickets = srvTickets;
          if (typeof window.showToast === 'function') {
            window.showToast(`보유 중인 소환권(${srvTickets}장)이 확인되어 소환 버튼이 활성화되었습니다.`);
          }
          return;
        }
        if (preData.adClaimedToday) {
          markDailyAdTicketClaimedLocal(String(preData.todayKst || getTodayKstDateStr()));
          if (typeof window.showToast === 'function') {
            window.showToast('오늘 무료 광고 소환권(1일 1회)을 이미 받았습니다.');
          }
          return;
        }
      }

      // 2) 전면 보상형 광고 실행 (안드로이드 앱: AdMob 전면 보상형 / 웹: AdSense 보상형 & 보너스 시트)
      if (typeof window.triggerSummonTicketRewardedAd !== 'function') {
        if (typeof window.showToast === 'function') window.showToast('광고 모듈을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');
        return;
      }
      const adWatchedOk = await window.triggerSummonTicketRewardedAd();
      if (!adWatchedOk) {
        return;
      }

      // 3) 광고 시청 완료 -> 서버 원장에 1일 1회 기록 및 소환권 +1장 지급
      const { data: claimData, error: claimErr } = await sb.rpc('claim_daily_ad_summon_ticket');
      if (claimErr) throw claimErr;

      if (claimData && claimData.ok) {
        avatarState.tickets = Math.max(1, Number(claimData.tickets) || 1);
        markDailyAdTicketClaimedLocal(getTodayKstDateStr());
        playAtelierChime('EXCHANGE');
        if (typeof window.notifyGlobalXpChanged === 'function') {
          window.notifyGlobalXpChanged('avatar_ad_ticket');
        }
        if (typeof window.showToast === 'function') {
          window.showToast('소환권 +1장 지급 완료! [1회 · 티켓 1] 버튼을 눌러 소환해 보세요.');
        }
      } else {
        const reason = String((claimData && claimData.reason) || '');
        if (claimData && claimData.tickets != null) {
          avatarState.tickets = Math.max(0, Number(claimData.tickets) || 0);
        }
        if (reason === 'DAILY_LIMIT_REACHED' || (claimData && claimData.adClaimedToday)) {
          markDailyAdTicketClaimedLocal(getTodayKstDateStr());
          if (typeof window.showToast === 'function') {
            window.showToast('오늘 무료 광고 소환권(1일 1회)을 이미 받았습니다.');
          }
        } else if (reason === 'ALREADY_HAS_TICKETS') {
          if (typeof window.showToast === 'function') {
            window.showToast('보유 중인 소환권이 있어 [1회 · 티켓 1] 버튼으로 전환되었습니다.');
          }
        }
      }
    } catch (err) {
      console.warn('[MadeVoca] 일일 광고 소환권 지급 오류:', err);
      if (typeof window.showToast === 'function') window.showToast('광고 소환권 지급 중 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      avatarState.isBusy = false;
      refreshAllAvatarWidgets();
      renderStudioActivePane();
    }
  };

  window.buyRouletteTickets = async function (packCount) {
    if (avatarState.isBusy) return;
    if (!avatarState.sqlReady) {
      if (typeof window.showToast === 'function') window.showToast('의상실 정보를 동기화하는 중입니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    const cost = packCount === 10 ? 400 : 50;
    const avail = getAvailableExchangeXp();
    if (avail < cost) {
      if (typeof window.showToast === 'function') window.showToast(`가용 XP가 부족합니다 (${avail} / ${cost} XP)`);
      return;
    }

    try {
      avatarState.isBusy = true;
      const { data, error } = await sb.rpc('exchange_xp_for_tickets', { p_pack: packCount });
      if (error) throw error;
      if (data) {
        avatarState.tickets = Math.max(0, Number(data.tickets) || 0);
        avatarState.spentXp = Math.max(0, Number(data.spentXp != null ? data.spentXp : avatarState.spentXp));
        if (typeof myUser !== 'undefined' && myUser) {
          myUser.spentXp = avatarState.spentXp;
        }
        playAtelierChime('EXCHANGE');
        if (typeof window.notifyGlobalXpChanged === 'function') {
          window.notifyGlobalXpChanged('avatar');
        }
        if (typeof window.renderStreakFreezeCard === 'function') window.renderStreakFreezeCard();
        if (typeof window.showToast === 'function') {
          window.showToast(`티켓 ${packCount}장 교환 완료`);
        }
      }
    } catch (err) {
      console.warn('[MadeVoca Ticket Exchange]', err); if (typeof window.showToast === 'function') window.showToast('티켓 교환 중 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      avatarState.isBusy = false;
      refreshAllAvatarWidgets();
      renderStudioActivePane();
      if (window.MadeVocaAchievements && typeof window.MadeVocaAchievements.notifyProgressChanged === 'function') {
        window.MadeVocaAchievements.notifyProgressChanged('avatar_spin');
      }
    }
  };

  window.spinMascotRoulette = async function (spinCount) {
    if (avatarState.isBusy) return;
    if (!avatarState.sqlReady) {
      if (typeof window.showToast === 'function') window.showToast('의상실 정보를 동기화하는 중입니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    if ((Number(avatarState.tickets) || 0) < spinCount) {
      if (typeof window.showToast === 'function') window.showToast('보유 티켓이 부족합니다.');
      return;
    }

    avatarState.isBusy = true;
    renderStudioActivePane();

    // [v39 핵심 수정] await 네트워크 대기 전에 클릭 제스처 안에서 소환 무대 & 비디오 재생 권한을 즉시 활성화!
    if (window.MadeVocaGacha && typeof window.MadeVocaGacha.primeOnUserGesture === 'function') {
      window.MadeVocaGacha.primeOnUserGesture(spinCount);
    }

    try {
      const { data, error } = await sb.rpc('spin_avatar_roulette', { p_count: spinCount });
      if (error) throw error;

      // 만약 아직 서버에 구버전(5번 퍼즐 SQL)이 남아 있어 piece가 반환된 경우 안내
      const rawResults = Array.isArray(data && data.results) ? data.results : [];
      if (rawResults.some((r) => r && r.slot === 'piece')) {
        avatarState.isBusy = false;
        if (window.MadeVocaGacha && typeof window.MadeVocaGacha.cancelPendingStage === 'function') {
          window.MadeVocaGacha.cancelPendingStage();
        }
        await syncAvatarStateFromServer(true);
        renderStudioActivePane();
        console.warn('[MadeVoca Legacy Roulette Format]'); if (typeof window.showToast === 'function') window.showToast('소환 정보를 갱신했습니다. 다시 시도해 주세요.');
        return;
      }

      const bonusRewards = Array.isArray(data && data.bonusRewards) ? data.bonusRewards : [];
      const unlockedBgs = Array.isArray(data && data.unlockedBackgrounds) ? data.unlockedBackgrounds : [];
      const earnedGuarantee = Math.max(0, Number(data && data.earnedGuaranteeTickets) || 0);

      avatarState.tickets = Math.max(0, Number(data.tickets) || 0);
      if (data && data.guaranteeTickets != null) {
        avatarState.guaranteeTickets = Math.max(0, Number(data.guaranteeTickets) || 0);
      }
      avatarState.dupStamp = Math.max(0, Math.min(9, Number(data.dupStamp) || 0));
      avatarState.lastSpinResults = rawResults;
      avatarState.lastBonusRewards = bonusRewards;
      avatarState.lastUnlockedBgs = unlockedBgs;

      rawResults.forEach((r) => {
        if (r && r.itemId) avatarState.ownedMap[r.itemId] = (avatarState.ownedMap[r.itemId] || 0) + 1;
      });
      bonusRewards.forEach((b) => {
        if (b && b.itemId) avatarState.ownedMap[b.itemId] = (avatarState.ownedMap[b.itemId] || 0) + 1;
      });
      unlockedBgs.forEach((u) => {
        if (u && u.itemId) avatarState.ownedMap[u.itemId] = 1;
      });

      avatarState.isBusy = false;
      refreshAllAvatarWidgets();
      renderStudioActivePane();
      if (window.MadeVocaAchievements && typeof window.MadeVocaAchievements.notifyProgressChanged === 'function') {
        window.MadeVocaAchievements.notifyProgressChanged('avatar_spin');
      }

      const curStats = getCollectionProgressStats();
      const hasUnowned = (curStats.ownedParts < curStats.totalParts);

      if (window.MadeVocaGacha && typeof window.MadeVocaGacha.playSummonSequence === 'function') {
        window.MadeVocaGacha.playSummonSequence(rawResults, {
          isGuaranteeSpin: false,
          bonusRewards,
          unlockedBackgrounds: unlockedBgs,
          earnedGuaranteeTickets: earnedGuarantee,
          remainingGuaranteeTickets: avatarState.guaranteeTickets,
          hasUnownedParts: hasUnowned,
          refundedTickets: Number(data.refundedTickets) || 0,
          dupStamp: avatarState.dupStamp,
          remainingTickets: avatarState.tickets,
          equipped: { ...(avatarState.equipped || {}) },
          onEquip: function (itemId) {
            window.equipFromSpinResult(itemId);
          },
          onAgain: function (nextCount) {
            window.spinMascotRoulette(nextCount);
          },
          onUseGuarantee: function () {
            window.spinGuaranteeRoulette();
          },
          onClose: function () {
            if (window.MadeVocaSummonTutorial && typeof window.MadeVocaSummonTutorial.isActive === 'function' && window.MadeVocaSummonTutorial.isActive()) {
              window.switchAvatarStudioMode('ROULETTE');
              return;
            }
            const stNow = getCollectionProgressStats();
            if (unlockedBgs.length > 0) {
              window.switchAvatarStudioMode('CODEX');
            } else if (
              earnedGuarantee > 0 ||
              (avatarState.guaranteeTickets > 0 && stNow.ownedParts < stNow.totalParts) ||
              canWatchDailyAdForSummonTicket()
            ) {
              // 확정 티켓이 활성화되었거나 티켓 0장 도달로 [광고 보고 1회] 버튼이 켜진 경우 소환 탭 유지
              window.switchAvatarStudioMode('ROULETTE');
            } else if (rawResults.length === 1 && rawResults[0].slot) {
              window.switchAvatarStudioMode(rawResults[0].slot.toUpperCase());
            } else {
              window.switchAvatarStudioMode('OUTFIT');
            }
          }
        });
      }
    } catch (err) {
      avatarState.isBusy = false;
      if (window.MadeVocaGacha && typeof window.MadeVocaGacha.cancelPendingStage === 'function') {
        window.MadeVocaGacha.cancelPendingStage();
      }
      renderStudioActivePane();
      console.warn('[MadeVoca Roulette Spin]', err); if (typeof window.showToast === 'function') window.showToast('소환 처리 중 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    }
  };

  // [v43 신규] 중복 10회로 활성화된 '미보유 확정 티켓' 사용 -> 확정된 파츠의 등급(일반~레어 / 엘리트 / 전설) 전용 영상 재생 후 결과 표시!
  window.spinGuaranteeRoulette = async function () {
    if (avatarState.isBusy) return;
    if (!avatarState.sqlReady) {
      if (typeof window.showToast === 'function') window.showToast('의상실 정보를 동기화하는 중입니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    if ((Number(avatarState.guaranteeTickets) || 0) < 1) {
      if (typeof window.showToast === 'function') window.showToast('활성화된 코스튬 확정 소환 티켓이 없습니다.');
      return;
    }

    const preStats = getCollectionProgressStats();
    const allOwnedBefore = (preStats.ownedParts >= preStats.totalParts);

    avatarState.isBusy = true;
    renderStudioActivePane();

    // 미보유 파츠가 남아 있을 때만 클릭 동기 이벤트(0ms)에서 소환 무대 & 비디오 재생 권한 즉시 활성화
    if (!allOwnedBefore && window.MadeVocaGacha && typeof window.MadeVocaGacha.primeOnUserGesture === 'function') {
      window.MadeVocaGacha.primeOnUserGesture(1, { isGuarantee: true });
    }

    try {
      const { data, error } = await sb.rpc('spin_guarantee_ticket');
      if (error) throw error;

      const rawResults = Array.isArray(data && data.results) ? data.results : [];
      const unlockedBgs = Array.isArray(data && data.unlockedBackgrounds) ? data.unlockedBackgrounds : [];

      if (data && data.tickets != null) {
        avatarState.tickets = Math.max(0, Number(data.tickets) || 0);
      }
      if (data && data.guaranteeTickets != null) {
        avatarState.guaranteeTickets = Math.max(0, Number(data.guaranteeTickets) || 0);
      } else {
        avatarState.guaranteeTickets = Math.max(0, avatarState.guaranteeTickets - 1);
      }
      if (data && data.dupStamp != null) {
        avatarState.dupStamp = Math.max(0, Math.min(9, Number(data.dupStamp) || 0));
      }

      if (data && data.allCollected) {
        avatarState.isBusy = false;
        if (window.MadeVocaGacha && typeof window.MadeVocaGacha.cancelPendingStage === 'function') {
          window.MadeVocaGacha.cancelPendingStage();
        }
        refreshAllAvatarWidgets();
        renderStudioActivePane();
        playAtelierChime('EXCHANGE');
        if (typeof window.showToast === 'function') {
          window.showToast('30종 모든 코스튬을 이미 수집하여 일반 소환 티켓 +1장으로 환급되었어요!');
        }
        return;
      }

      avatarState.lastSpinResults = rawResults;
      avatarState.lastBonusRewards = [];
      avatarState.lastUnlockedBgs = unlockedBgs;

      rawResults.forEach((r) => {
        if (r && r.itemId) avatarState.ownedMap[r.itemId] = (avatarState.ownedMap[r.itemId] || 0) + 1;
      });
      unlockedBgs.forEach((u) => {
        if (u && u.itemId) avatarState.ownedMap[u.itemId] = 1;
      });

      avatarState.isBusy = false;
      refreshAllAvatarWidgets();
      renderStudioActivePane();
      if (window.MadeVocaAchievements && typeof window.MadeVocaAchievements.notifyProgressChanged === 'function') {
        window.MadeVocaAchievements.notifyProgressChanged('avatar_guarantee_spin');
      }

      const postStats = getCollectionProgressStats();
      const stillHasUnowned = (postStats.ownedParts < postStats.totalParts);

      if (window.MadeVocaGacha && typeof window.MadeVocaGacha.playSummonSequence === 'function') {
        window.MadeVocaGacha.playSummonSequence(rawResults, {
          isGuaranteeSpin: true,
          bonusRewards: [],
          unlockedBackgrounds: unlockedBgs,
          earnedGuaranteeTickets: 0,
          remainingGuaranteeTickets: avatarState.guaranteeTickets,
          hasUnownedParts: stillHasUnowned,
          refundedTickets: Number(data && data.refundedTickets) || 0,
          dupStamp: avatarState.dupStamp,
          remainingTickets: avatarState.tickets,
          equipped: { ...(avatarState.equipped || {}) },
          onEquip: function (itemId) {
            window.equipFromSpinResult(itemId);
          },
          onUseGuarantee: function () {
            window.spinGuaranteeRoulette();
          },
          onClose: function () {
            const stNow = getCollectionProgressStats();
            if (unlockedBgs.length > 0) {
              window.switchAvatarStudioMode('CODEX');
            } else if (avatarState.guaranteeTickets > 0 && stNow.ownedParts < stNow.totalParts) {
              window.switchAvatarStudioMode('ROULETTE');
            } else if (rawResults.length === 1 && rawResults[0].slot) {
              window.switchAvatarStudioMode(rawResults[0].slot.toUpperCase());
            } else {
              window.switchAvatarStudioMode('OUTFIT');
            }
          }
        });
      }
    } catch (err) {
      avatarState.isBusy = false;
      if (window.MadeVocaGacha && typeof window.MadeVocaGacha.cancelPendingStage === 'function') {
        window.MadeVocaGacha.cancelPendingStage();
      }
      renderStudioActivePane();
      const msg = String((err && err.message) || err || '');
      console.warn('[MadeVoca Guarantee Spin]', msg);
      if (typeof window.showToast === 'function') {
        window.showToast('확정 소환 처리 중 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    }
  };

  window.equipFromSpinResult = async function (itemId) {
    if (!itemId || !isItemOwned(itemId)) return;
    const eng = getEngine();
    const cat = (eng && eng.CATALOG_MAP) ? eng.CATALOG_MAP[itemId] : null;
    const slotKey = cat ? cat.slot : (
      itemId.endsWith('_hat') ? 'hat' :
      itemId.endsWith('_outfit') ? 'outfit' :
      itemId.endsWith('_hand') ? 'hand' :
      itemId.endsWith('_bg') ? 'bg' : ''
    );
    if (!slotKey) return;

    avatarState.previewEquipped = null;
    const nextEq = { ...(avatarState.equipped || {}), [slotKey]: itemId };
    if (eng && typeof eng.isOnesieOutfit === 'function') {
      if (slotKey === 'outfit' && eng.isOnesieOutfit(itemId)) delete nextEq.hat;
      else if (slotKey === 'hat' && nextEq.outfit && eng.isOnesieOutfit(nextEq.outfit)) delete nextEq.outfit;
    }
    playAtelierChime('EQUIP');
    const msg = slotKey === 'bg' ? '배경 적용 완료' : `${cat ? cat.shortName : '파츠'} 착용 완료`;
    await persistEquippedToServer(nextEq, msg, true);
  };

  // --------------------------------------------------------------------------
  // 앱 라이프사이클 훅 연결
  // --------------------------------------------------------------------------
  function hookAppLifecycleForAvatar() {
    ensureAvatarEntryPoints();

    if (!document.__mvStudioEscBound) {
      document.__mvStudioEscBound = true;
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        const uniMd = document.getElementById('mvUniversalActionModal');
        if (uniMd && uniMd.classList.contains('open')) {
          uniMd.classList.remove('open');
          return;
        }
        const rateMd = document.getElementById('mvGachaRateModal');
        if (rateMd && rateMd.classList.contains('open')) {
          rateMd.classList.remove('open');
          return;
        }
        if (window.MadeVocaGacha && typeof window.MadeVocaGacha.isOpen === 'function' && window.MadeVocaGacha.isOpen()) {
          return;
        }
        if (window.isAvatarStudioOpen()) {
          window.closeAvatarStudio();
        }
      });
    }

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

  window.addEventListener('mv:kst-midnight-rollover', function () {
    isDailyAdTicketClaimedToday();
    refreshAllAvatarWidgets();
    if (typeof window.isAvatarStudioOpen === 'function' && window.isAvatarStudioOpen() && avatarState.activeMode === 'ROULETTE' && !avatarState.isBusy) {
      renderStudioActivePane();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hookAppLifecycleForAvatar);
  } else {
    hookAppLifecycleForAvatar();
  }
})();
