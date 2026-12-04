// ============================================================================
// 메이드보카 (MadeVoca) 웜 미니멀 의상실 · 소환 UI (avatar-ui.js v7)
// - 단일 1줄 세그먼트 탭 ([ 코스튬 | 배경 | 표정 | 소환 ]) 통합
// - 과도한 안내 문구 · 등급 배지 · 컬러 이모지 전면 제거 & #3B82A6 라인 아이콘 통일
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

  const avatarState = {
    loadedUserId: '',
    sqlReady: true,
    spentXp: 0,
    tickets: 1,
    dupStamp: 0,
    equipped: {},
    previewEquipped: null,
    ownedMap: {},
    activeMode: 'COSTUME', // 'COSTUME' | 'BG' | 'EXPR' | 'ROULETTE'
    isBusy: false,
    lastSpinResults: [],
    lastBonusRewards: [],
    lastUnlockedCostumes: [],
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
    return Math.max(0, getTotalEarnedXpNow() - (Number(avatarState.spentXp) || 0));
  }

  function getThemeOwnedPieces(themeKey) {
    if ((avatarState.ownedMap[`${themeKey}_costume`] || 0) > 0) {
      return [1, 2, 3, 4, 5, 6, 7, 8, 9];
    }
    const arr = [];
    for (let p = 1; p <= 9; p++) {
      if ((avatarState.ownedMap[`${themeKey}_piece_${p}`] || 0) > 0) arr.push(p);
    }
    return arr;
  }

  function isCostumeUnlocked(themeKey) {
    return (avatarState.ownedMap[`${themeKey}_costume`] || 0) > 0 || getThemeOwnedPieces(themeKey).length >= 9;
  }

  function isBgUnlocked(themeKey) {
    return (avatarState.ownedMap[`${themeKey}_bg`] || 0) > 0;
  }

  function buildOwnedPieceMapForGacha() {
    const eng = getEngine();
    const map = {};
    if (!eng || !Array.isArray(eng.THEMES)) return map;
    eng.THEMES.forEach((th) => { map[th.key] = getThemeOwnedPieces(th.key); });
    return map;
  }

  function getCollectionProgressStats() {
    const eng = getEngine();
    if (!eng || !Array.isArray(eng.THEMES)) {
      return { unlockedCostumes: 0, unlockedBgs: 0, totalPieces: 0 };
    }
    let unlockedCostumes = 0;
    let unlockedBgs = 0;
    let totalPieces = 0;
    eng.THEMES.forEach((th) => {
      const pcs = getThemeOwnedPieces(th.key);
      totalPieces += pcs.length;
      if (isCostumeUnlocked(th.key)) unlockedCostumes += 1;
      if (isBgUnlocked(th.key)) unlockedBgs += 1;
    });
    return { unlockedCostumes, unlockedBgs, totalPieces };
  }

  function normalizeEquippedObj(rawEq) {
    const eq = (rawEq && typeof rawEq === 'object') ? { ...rawEq } : {};
    const out = {};
    if (eq.expr && typeof eq.expr === 'string') out.expr = eq.expr;
    if (eq.bg && typeof eq.bg === 'string') out.bg = eq.bg;
    if (eq.costume && typeof eq.costume === 'string') {
      out.costume = eq.costume;
    } else if (eq.outfit && typeof eq.outfit === 'string') {
      const tk = eq.outfit.replace(/_outfit$/, '');
      if (isCostumeUnlocked(tk)) out.costume = `${tk}_costume`;
    }
    return out;
  }

  function getDisplayEquipped() {
    return avatarState.previewEquipped || avatarState.equipped || {};
  }

  window.getMyEquippedAvatar = function () {
    return { ...(avatarState.equipped || {}) };
  };

  window.getMyAvailableXpForShop = getAvailableExchangeXp;

  function getCameraPresetForMode(mode) {
    if (mode === 'EXPR') return 'HEAD';
    if (mode === 'BG') return 'BG';
    return 'FULL';
  }

  function normalizeModeInput(raw) {
    const v = String(raw || '').toUpperCase();
    if (v === 'ROULETTE') return 'ROULETTE';
    if (v === 'BG') return 'BG';
    if (v === 'EXPR') return 'EXPR';
    return 'COSTUME';
  }

  function playAtelierChime(mode) {
    if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const map = {
        EQUIP:    [523.25, 659.25, 783.99],
        RANDOM:   [440.0, 554.37, 659.25],
        EXCHANGE: [523.25, 659.25, 783.99, 1046.5]
      };
      (map[mode] || map.EQUIP).forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = ctx.currentTime + idx * 0.05;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    } catch (e) {}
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
    link.href = './avatar-ui.css?v=20261204_mot16';
    document.head.appendChild(link);
  }

  function injectAvatarStudioOnce() {
    ensureAvatarCssLoaded();
    if (document.getElementById('mvAvatarStudioModal')) return;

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
              <span>티켓 <strong id="mvStudioHdrTickets">1</strong></span>
              <span>·</span>
              <span><strong id="mvStudioHdrXp">0</strong> XP</span>
            </button>
          </div>

          <div class="mv-left-quick-rail">
            <button type="button" id="mvQuickBtnHide" class="mv-quick-icon-btn" onclick="toggleStudioHideClothes()" title="기본 모습 보기">${icHanger}</button>
            <button type="button" class="mv-quick-icon-btn" onclick="randomizeStudioOutfit()" title="랜덤 코디">${icShuffle}</button>
            <button type="button" class="mv-quick-icon-btn" onclick="resetStudioCamera()" title="정면 초기화">${icRefresh}</button>
          </div>

          <div id="mvStageBottomHint" class="mv-stage-bottom-pill">미리보기 중</div>
        </div>

        <div class="mv-wardrobe-sheet">
          <div class="mv-seg-tabs">
            <button type="button" id="mvSegCostume" class="mv-seg-tab active" onclick="switchAvatarStudioMode('COSTUME')">코스튬</button>
            <button type="button" id="mvSegBg" class="mv-seg-tab" onclick="switchAvatarStudioMode('BG')">배경</button>
            <button type="button" id="mvSegExpr" class="mv-seg-tab" onclick="switchAvatarStudioMode('EXPR')">표정</button>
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
          <div style="font-size:16px; font-weight:800;">소환 규칙 · 확률 안내</div>
          <button type="button" onclick="document.getElementById('mvGachaRateModal').classList.remove('open')" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
        </div>
        <div style="font-size:12.5px; color:var(--text-sub); background:var(--surface-muted, #F3F1EC); padding:12px 14px; border-radius:14px; margin-bottom:12px; line-height:1.6;">
          • <strong>코스튬:</strong> 테마별 <strong>9조각</strong>을 모두 모으면 완성됩니다.<br>
          • <strong>배경:</strong> 조각 없이 <strong>한 번에 해금</strong>됩니다.<br>
          • <strong>중복 보너스:</strong> 중복 <strong>5회</strong>마다 미보유 조각 1개를 확정 지급합니다.<br>
          • 티켓 교환 시 누적 레벨·주간리그 XP는 차감되지 않습니다.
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
            <span>고급 (캠핑 판초 · 북카페 앞치마)</span><span>28.0%</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:9px 13px; border-radius:12px; background:#F3F1EC; color:#475569; font-weight:800;">
            <span>일반 (데일리 후드 · 하이스쿨 교복)</span><span>50.0%</span>
          </div>
        </div>
        <button type="button" class="action-btn btn-primary" onclick="document.getElementById('mvGachaRateModal').classList.remove('open')">확인</button>
      </div>
    `;
    document.body.appendChild(rateModal);
  }

  // --------------------------------------------------------------------------
  // 2.5D 무대 마운트 및 상태 반영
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
        host.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">${eng.renderAvatar(getDisplayEquipped(), { size: 200, animate: true, showBg: true })}</div>`;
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
  }

  function updatePreviewPill() {
    const pill = document.getElementById('mvStageBottomHint');
    if (!pill) return;
    pill.classList.toggle('show', Boolean(avatarState.previewEquipped));
  }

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

  window.randomizeStudioOutfit = async function () {
    const eng = getEngine();
    if (!eng) return;
    if (avatarState.studio25d && avatarState.studio25d.getHideClothes()) {
      avatarState.studio25d.setHideClothes(false);
      syncQuickRailState();
    }

    const exprList = eng.EXPRESSIONS || [];
    const randExpr = exprList.length > 0 ? exprList[Math.floor(Math.random() * exprList.length)].itemId : 'expr_default';
    const unlockedCos = eng.THEMES.filter((t) => isCostumeUnlocked(t.key));
    const unlockedBgs = eng.THEMES.filter((t) => isBgUnlocked(t.key));

    playAtelierChime('RANDOM');
    if (unlockedCos.length > 0 || unlockedBgs.length > 0) {
      const nextEq = { expr: randExpr };
      if (unlockedCos.length > 0) {
        nextEq.costume = `${unlockedCos[Math.floor(Math.random() * unlockedCos.length)].key}_costume`;
      }
      if (unlockedBgs.length > 0) {
        nextEq.bg = `${unlockedBgs[Math.floor(Math.random() * unlockedBgs.length)].key}_bg`;
      }
      avatarState.previewEquipped = null;
      await persistEquippedToServer(nextEq, '', true);
    } else {
      const randTheme = eng.THEMES[Math.floor(Math.random() * eng.THEMES.length)];
      const randBgTheme = eng.THEMES[Math.floor(Math.random() * eng.THEMES.length)];
      avatarState.previewEquipped = {
        expr: randExpr,
        costume: `${randTheme.key}_costume`,
        bg: `${randBgTheme.key}_bg`
      };
      syncSceneEquipped(true);
      renderStudioActivePane();
    }
    if (avatarState.studio25d) {
      avatarState.studio25d.setCameraFocus('FULL');
      avatarState.studio25d.triggerReaction('SPIN');
    }
  };

  // --------------------------------------------------------------------------
  // 메인 상단 아이콘 & 활동·기록 배너 (앱 공통 #FFFFFF 미니멀 카드 통일)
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
        btn.onclick = function () { window.openAvatarStudio('COSTUME'); };
        btn.innerHTML = `<div id="mvHeaderAvatarSvg"></div><span id="mvHeaderAvatarDot" class="mv-header-avatar-dot"></span>`;
        topNav.insertBefore(wrap, titleBlock);
        wrap.appendChild(btn);
        wrap.appendChild(titleBlock);
      }
    }

    const quizPane = document.getElementById('tab-quiz');
    const gamifyCard = quizPane ? quizPane.querySelector('.gamify-card') : null;
    if (quizPane && gamifyCard && !document.getElementById('mvMascotStageCard')) {
      const stageCard = document.createElement('div');
      stageCard.id = 'mvMascotStageCard';
      stageCard.className = 'mv-mascot-stage-card';
      stageCard.innerHTML = `
        <div class="mv-mascot-stage-figure" onclick="openAvatarStudio('COSTUME')" title="의상실 열기">
          <div id="mvQuizStageMascot"></div>
        </div>
        <div class="mv-mascot-stage-info">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:15px; font-weight:800; color:var(--text-main);">의상실</span>
            <span style="font-size:12px; font-weight:700; color:var(--text-muted);" id="mvStageCodexPct">0 / 20</span>
          </div>
          <div class="mv-stage-meta-row">
            <span class="mv-stage-chip accent" id="mvStageTicketPill">티켓 1</span>
            <span class="mv-stage-chip" id="mvStageAvailXpPill">0 XP</span>
          </div>
          <div class="mv-stage-btn-row">
            <button type="button" class="mv-stage-btn closet" onclick="openAvatarStudio('COSTUME')">꾸미기</button>
            <button type="button" class="mv-stage-btn roulette" onclick="openAvatarStudio('ROULETTE')">소환</button>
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
    const stats = getCollectionProgressStats();
    const completedTotal = stats.unlockedCostumes + stats.unlockedBgs;
    const hasAction = (tickets > 0 || availXp >= 50);

    const headerSvg = document.getElementById('mvHeaderAvatarSvg');
    if (headerSvg) {
      headerSvg.innerHTML = eng.renderAvatar(eq, { size: 32, animate: false, showBg: true });
    }
    const headerDot = document.getElementById('mvHeaderAvatarDot');
    if (headerDot) headerDot.classList.toggle('show', hasAction);

    const stageFig = document.getElementById('mvQuizStageMascot');
    if (stageFig) {
      stageFig.innerHTML = eng.renderAvatar(eq, { size: 80, animate: true, showBg: true });
    }
    const codexPill = document.getElementById('mvStageCodexPct');
    if (codexPill) codexPill.innerText = `${completedTotal} / 20`;
    const ticketPill = document.getElementById('mvStageTicketPill');
    if (ticketPill) ticketPill.innerText = `티켓 ${tickets}`;
    const xpPill = document.getElementById('mvStageAvailXpPill');
    if (xpPill) xpPill.innerText = `${availXp} XP`;

    const hdrTickets = document.getElementById('mvStudioHdrTickets');
    if (hdrTickets) hdrTickets.innerText = `${tickets}`;
    const hdrXp = document.getElementById('mvStudioHdrXp');
    if (hdrXp) hdrXp.innerText = `${availXp}`;
  }

  // --------------------------------------------------------------------------
  // 수파베이스 상태 동기화 & 모드 전환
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

        avatarState.ownedMap = {};
        if (Array.isArray(data.owned)) {
          data.owned.forEach((row) => {
            if (row && row.itemId) avatarState.ownedMap[row.itemId] = Number(row.count) || 1;
          });
        }

        avatarState.equipped = normalizeEquippedObj(data.equipped);
        try {
          const savedLocalExpr = localStorage.getItem('madevoca_expr_' + myUser.userId);
          if (!avatarState.equipped.expr && savedLocalExpr) {
            avatarState.equipped.expr = savedLocalExpr;
          }
        } catch (e) {}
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
    if (modeName) avatarState.activeMode = normalizeModeInput(modeName);

    const modal = document.getElementById('mvAvatarStudioModal');
    if (modal) modal.classList.add('open');

    await syncAvatarStateFromServer(false);
    renderStudioActivePane();

    if (avatarState.activeMode !== 'ROULETTE') {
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
    refreshAllAvatarWidgets();
  };

  window.confirmAndCloseStudio = function () {
    playAtelierChime('EQUIP');
    window.closeAvatarStudio();
  };

  window.switchAvatarStudioMode = async function (modeName) {
    if (avatarState.isBusy) return;
    const nextMode = normalizeModeInput(modeName);
    avatarState.activeMode = nextMode;
    if (nextMode === 'ROULETTE') avatarState.previewEquipped = null;

    renderStudioActivePane();

    if (nextMode !== 'ROULETTE') {
      const api = await ensureStudioSceneMounted();
      if (api) {
        setTimeout(() => {
          if (avatarState.studio25d) {
            avatarState.studio25d.resize();
            avatarState.studio25d.updateEquipped(getDisplayEquipped(), { celebrate: false });
            avatarState.studio25d.setCameraFocus(getCameraPresetForMode(nextMode));
          }
        }, 35);
      }
    }
  };

  // 기존 호출부 완벽 호환 별칭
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
      hudTitle.innerText = mode === 'ROULETTE' ? '소환' : '의상실';
    }

    const map = {
      COSTUME: 'mvSegCostume',
      BG:      'mvSegBg',
      EXPR:    'mvSegExpr',
      ROULETTE:'mvSegRoulette'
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

    if (mode === 'COSTUME') {
      renderCostumeGrid(body, eng);
    } else if (mode === 'BG') {
      renderBgGrid(body, eng);
    } else {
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
  // [탭 1] 코스튬 (3열 심플 비주얼 그리드: 짧은 이름 + 3×3 퍼즐 + 슬림 바)
  // --------------------------------------------------------------------------
  function renderCostumeGrid(body, eng) {
    const displayEq = getDisplayEquipped();
    const isPreviewing = Boolean(avatarState.previewEquipped);
    const realCosId = (avatarState.equipped || {}).costume || '';
    const shownCosId = displayEq.costume || '';
    const curExpr = displayEq.expr || 'expr_default';

    const rarityRank = { LEGEND: 5, ELITE: 4, RARE: 3, UNCOMMON: 2, COMMON: 1 };
    const sortedThemes = [...eng.THEMES].sort((a, b) => {
      const aUn = isCostumeUnlocked(a.key) ? 1 : 0;
      const bUn = isCostumeUnlocked(b.key) ? 1 : 0;
      if (aUn !== bUn) return bUn - aUn;
      const aCnt = getThemeOwnedPieces(a.key).length;
      const bCnt = getThemeOwnedPieces(b.key).length;
      if (aCnt !== bCnt) return bCnt - aCnt;
      return (rarityRank[b.rarity] || 0) - (rarityRank[a.rarity] || 0);
    });

    const defaultCardHtml = `
      <div class="mv-item-card ${!shownCosId ? 'equipped' : ''}" onclick="unequipAvatarSlot('costume')">
        ${!shownCosId ? '<span class="mv-item-check">✓</span>' : ''}
        <div class="mv-item-visual">
          ${eng.renderAvatar({ expr: curExpr }, { size: 68, animate: false, showBg: false })}
        </div>
        <div class="mv-item-title">기본</div>
        <div class="mv-slim-bar done"><div style="width:100%;"></div></div>
      </div>
    `;

    const cardsHtml = sortedThemes.map((th) => {
      const cosId = `${th.key}_costume`;
      const pieceArr = getThemeOwnedPieces(th.key);
      const pCnt = pieceArr.length;
      const unlocked = isCostumeUnlocked(th.key);
      const isRealEq = (realCosId === cosId) && !isPreviewing;
      const isPrevSel = isPreviewing && (shownCosId === cosId);
      const pct = Math.round((pCnt / 9) * 100);
      const dotCol = RARITY_DOT_COLOR[th.rarity] || '#94A3B8';

      let rightTopHtml = '';
      if (isRealEq) rightTopHtml = '<span class="mv-item-check">✓</span>';
      else if (isPrevSel) rightTopHtml = '<span class="mv-item-check" style="background:#EAB308;">✓</span>';
      else if (unlocked) rightTopHtml = '<span class="mv-item-frac" style="color:var(--primary);">완성</span>';
      else rightTopHtml = `<span class="mv-item-frac">${pCnt}/9</span>`;

      const visualHtml = unlocked
        ? eng.renderPartThumb(cosId, 82)
        : eng.renderPuzzleBoard(th.key, pieceArr, 64);

      return `
        <div class="mv-item-card ${isRealEq ? 'equipped' : ''} ${isPrevSel ? 'preview-sel' : ''}" onclick="onClickCostumeCard('${th.key}')">
          <span class="mv-rarity-dot" style="background:${dotCol};"></span>
          ${rightTopHtml}
          <div class="mv-item-visual">${visualHtml}</div>
          <div class="mv-item-title">${esc(th.shortName || th.name)}</div>
          <div class="mv-slim-bar ${unlocked ? 'done' : ''}"><div style="width:${unlocked ? 100 : pct}%;"></div></div>
        </div>
      `;
    }).join('');

    body.innerHTML = `<div class="mv-clean-grid-3">${defaultCardHtml}${cardsHtml}</div>`;
  }

  // --------------------------------------------------------------------------
  // [탭 2] 배경 (3열 심플 그리드)
  // --------------------------------------------------------------------------
  function renderBgGrid(body, eng) {
    const displayEq = getDisplayEquipped();
    const isPreviewing = Boolean(avatarState.previewEquipped);
    const realBgId = (avatarState.equipped || {}).bg || '';
    const shownBgId = displayEq.bg || '';
    const rarityRank = { LEGEND: 5, ELITE: 4, RARE: 3, UNCOMMON: 2, COMMON: 1 };

    const sortedBgs = [...eng.BACKGROUNDS].sort((a, b) => {
      const aOwn = (avatarState.ownedMap[a.itemId] || 0) > 0 ? 1 : 0;
      const bOwn = (avatarState.ownedMap[b.itemId] || 0) > 0 ? 1 : 0;
      if (aOwn !== bOwn) return bOwn - aOwn;
      return (rarityRank[b.rarity] || 0) - (rarityRank[a.rarity] || 0);
    });

    const defaultBgCard = `
      <div class="mv-item-card compact ${!shownBgId ? 'equipped' : ''}" onclick="unequipAvatarSlot('bg')">
        ${!shownBgId ? '<span class="mv-item-check">✓</span>' : ''}
        <div class="mv-item-visual">
          <div style="width:56px;height:56px;border-radius:11px;background:linear-gradient(180deg,#FFFFFF,#F3F1EC);box-shadow:inset 0 0 0 1px rgba(25,31,40,0.08);"></div>
        </div>
        <div class="mv-item-title">기본</div>
      </div>
    `;

    const bgCards = sortedBgs.map((it) => {
      const owned = (avatarState.ownedMap[it.itemId] || 0) > 0;
      const isRealEq = (realBgId === it.itemId) && !isPreviewing;
      const isPrevSel = isPreviewing && (shownBgId === it.itemId);
      const dotCol = RARITY_DOT_COLOR[it.rarity] || '#94A3B8';

      let checkHtml = '';
      if (isRealEq) checkHtml = '<span class="mv-item-check">✓</span>';
      else if (isPrevSel) checkHtml = '<span class="mv-item-check" style="background:#EAB308;">✓</span>';

      return `
        <div class="mv-item-card compact ${owned ? '' : 'dimmed'} ${isRealEq ? 'equipped' : ''} ${isPrevSel ? 'preview-sel' : ''}" onclick="onClickBgCard('${it.itemId}')">
          <span class="mv-rarity-dot" style="background:${dotCol};"></span>
          ${checkHtml}
          <div class="mv-item-visual">${eng.renderPartThumb(it.itemId, 56)}</div>
          <div class="mv-item-title">${esc(it.shortName || it.itemName)}</div>
        </div>
      `;
    }).join('');

    body.innerHTML = `<div class="mv-clean-grid-3">${defaultBgCard}${bgCards}</div>`;
  }

  // --------------------------------------------------------------------------
  // [탭 3] 표정 (4열 초간결 그리드 — 불필요한 '무료' 반복 태그 완전 제거)
  // --------------------------------------------------------------------------
  function renderExprGrid(body, eng) {
    const displayEq = getDisplayEquipped();
    const curExprId = displayEq.expr || 'expr_default';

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

    body.innerHTML = `<div class="mv-clean-grid-4">${exprCards}</div>`;
  }

  // --------------------------------------------------------------------------
  // 아이템 클릭 & 장착 저장 핸들러
  // --------------------------------------------------------------------------
  window.onClickCostumeCard = async function (themeKey) {
    const eng = getEngine();
    if (!eng || !eng.THEME_MAP || !eng.THEME_MAP[themeKey]) return;

    if (avatarState.studio25d && avatarState.studio25d.getHideClothes()) {
      avatarState.studio25d.setHideClothes(false);
    }

    const cosId = `${themeKey}_costume`;
    if (!isCostumeUnlocked(themeKey)) {
      const baseEq = getDisplayEquipped();
      const nextPrev = { ...baseEq };
      if (nextPrev.costume === cosId) delete nextPrev.costume;
      else nextPrev.costume = cosId;
      avatarState.previewEquipped = nextPrev;
      playAtelierChime('EQUIP');
      syncSceneEquipped(true);
      renderStudioActivePane();
      return;
    }

    avatarState.previewEquipped = null;
    const nextEq = { ...(avatarState.equipped || {}) };
    if (nextEq.costume === cosId) delete nextEq.costume;
    else nextEq.costume = cosId;
    playAtelierChime('EQUIP');
    await persistEquippedToServer(nextEq, '', true);
  };

  window.onClickBgCard = async function (bgItemId) {
    const eng = getEngine();
    if (!eng || !eng.getItem(bgItemId)) return;

    if (avatarState.studio25d && avatarState.studio25d.getHideClothes()) {
      avatarState.studio25d.setHideClothes(false);
    }

    const owned = (avatarState.ownedMap[bgItemId] || 0) > 0;
    if (!owned) {
      const baseEq = getDisplayEquipped();
      const nextPrev = { ...baseEq };
      if (nextPrev.bg === bgItemId) delete nextPrev.bg;
      else nextPrev.bg = bgItemId;
      avatarState.previewEquipped = nextPrev;
      playAtelierChime('EQUIP');
      syncSceneEquipped(true);
      renderStudioActivePane();
      return;
    }

    avatarState.previewEquipped = null;
    const nextEq = { ...(avatarState.equipped || {}) };
    if (nextEq.bg === bgItemId) delete nextEq.bg;
    else nextEq.bg = bgItemId;
    playAtelierChime('EQUIP');
    await persistEquippedToServer(nextEq, '', true);
  };

  window.selectAvatarExpression = async function (exprId) {
    const eng = getEngine();
    if (!eng || !eng.EXPR_MAP || !eng.EXPR_MAP[exprId]) return;

    if (avatarState.previewEquipped) {
      avatarState.previewEquipped = { ...avatarState.previewEquipped, expr: exprId };
      playAtelierChime('EQUIP');
      syncSceneEquipped(true);
      renderStudioActivePane();
      return;
    }

    const nextEq = { ...(avatarState.equipped || {}), expr: exprId };
    try {
      if (typeof myUser !== 'undefined' && myUser && myUser.userId) {
        localStorage.setItem('madevoca_expr_' + myUser.userId, exprId);
      }
    } catch (e) {}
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
      avatarState.previewEquipped = nextPrev;
      playAtelierChime('EQUIP');
      syncSceneEquipped(false);
      renderStudioActivePane();
      return;
    }
    const nextEq = { ...(avatarState.equipped || {}) };
    delete nextEq[slotKey];
    playAtelierChime('EQUIP');
    await persistEquippedToServer(nextEq, '', false);
  };

  window.resetAllAvatarParts = async function () {
    avatarState.previewEquipped = null;
    playAtelierChime('EQUIP');
    await persistEquippedToServer({ expr: 'expr_default' }, '', false);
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
    if (typeof currentMainTabName !== 'undefined' && currentMainTabName === 'rank' && typeof window.loadRanking === 'function') {
      window.loadRanking();
    }
  }

  // --------------------------------------------------------------------------
  // [탭 4] 소환 (웜 미니멀 #FAF9F6 카드 + 5칸 점 게이지 + 간결한 티켓 교환)
  // --------------------------------------------------------------------------
  window.openGachaRateGuide = function () {
    const m = document.getElementById('mvGachaRateModal');
    if (m) m.classList.add('open');
  };

  function renderRoulettePane(body, eng) {
    const availXp = getAvailableExchangeXp();
    const tickets = Math.max(0, Number(avatarState.tickets) || 0);
    const stamp = Math.max(0, Math.min(4, Number(avatarState.dupStamp) || 0));

    let recentHtml = '';
    const combinedRecent = [].concat(
      (avatarState.lastUnlockedCostumes || []).map((u) => ({ ...u, _kind: 'UNLOCK' })),
      (avatarState.lastBonusRewards || []).map((b) => ({ ...b, _kind: 'BONUS' })),
      avatarState.lastSpinResults || []
    );

    if (combinedRecent.length > 0) {
      const cards = combinedRecent.map((res) => {
        const th = (eng.THEME_MAP && res.themeKey) ? eng.THEME_MAP[res.themeKey] : null;
        const shortLabel = res.slot === 'piece'
          ? `${th ? th.shortName : res.themeName} #${res.pieceNo || 1}`
          : (res.slot === 'bg' ? (th ? th.bgShort : res.itemName) : (th ? th.shortName : res.itemName));

        const canEquipNow = (res._kind === 'UNLOCK' || res.slot === 'bg' || (res.slot === 'piece' && isCostumeUnlocked(res.themeKey)));
        const targetEquipId = (res.slot === 'piece') ? `${res.themeKey}_costume` : res.itemId;
        const clickAct = canEquipNow ? `equipFromSpinResult('${targetEquipId}')` : `previewThemeFromSpin('${res.themeKey}')`;

        return `
          <div class="mv-item-card compact" onclick="${clickAct}">
            <div class="mv-item-visual">${eng.renderPartThumb(res.itemId, 46)}</div>
            <div class="mv-item-title" style="font-size:10px;">${esc(shortLabel)}</div>
          </div>
        `;
      }).join('');

      recentHtml = `
        <div style="margin-top:2px;">
          <div style="font-size:12.5px; font-weight:800; color:var(--text-sub); margin-bottom:7px;">최근 획득</div>
          <div class="mv-clean-grid-4">${cards}</div>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="mv-summon-clean-card">
        <div class="mv-summon-head-row">
          <span style="font-size:14.5px; font-weight:800; color:var(--text-main);">조각 · 배경 소환</span>
          <button type="button" class="mv-info-icon-btn" onclick="openGachaRateGuide()" title="규칙·확률 안내">?</button>
        </div>

        <div style="margin:6px auto; width:88px; height:88px; display:flex; align-items:center; justify-content:center;">
          <svg width="88" height="88" viewBox="0 0 88 88">
            <g class="mv-altar-crest-spin">
              <circle cx="44" cy="44" r="39" fill="none" stroke="rgba(59,130,166,0.32)" stroke-width="1.5" stroke-dasharray="4 4"/>
              <polygon points="44,10 73,61 15,61" fill="none" stroke="rgba(59,130,166,0.22)" stroke-width="1.2"/>
              <polygon points="44,78 73,27 15,27" fill="none" stroke="rgba(59,130,166,0.22)" stroke-width="1.2"/>
            </g>
            <circle cx="44" cy="44" r="16" fill="#FFFFFF" stroke="#3B82A6" stroke-width="1.8"/>
            <polygon points="44,34 50,44 44,54 38,44" fill="#3B82A6"/>
          </svg>
        </div>

        <div class="mv-summon-cta-grid">
          <button type="button" class="mv-summon-btn one" ${tickets < 1 || avatarState.isBusy ? 'disabled' : ''} onclick="spinMascotRoulette(1)">
            1회 · 티켓 1
          </button>
          <button type="button" class="mv-summon-btn ten" ${tickets < 10 || avatarState.isBusy ? 'disabled' : ''} onclick="spinMascotRoulette(10)">
            10회 · 티켓 10
          </button>
        </div>
      </div>

      <div class="mv-pity-slim-row">
        <span>중복 5회 미보유 확정</span>
        <span class="mv-pity-dots">
          <span class="mv-pity-dot ${stamp >= 1 ? 'on' : ''}"></span>
          <span class="mv-pity-dot ${stamp >= 2 ? 'on' : ''}"></span>
          <span class="mv-pity-dot ${stamp >= 3 ? 'on' : ''}"></span>
          <span class="mv-pity-dot ${stamp >= 4 ? 'on' : ''}"></span>
          <span class="mv-pity-dot"></span>
          <strong style="margin-left:4px; color:var(--text-main);">${stamp}/5</strong>
        </span>
      </div>

      <div class="mv-exchange-clean-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:13px; font-weight:800; color:var(--text-main);">티켓 교환</span>
          <span style="font-size:12px; font-weight:700; color:var(--primary-dark);">가용 ${availXp} XP</span>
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

  window.buyRouletteTickets = async function (packCount) {
    if (avatarState.isBusy) return;
    if (!avatarState.sqlReady) {
      alert('수파베이스 SQL Editor에서 [5_일체형코스튬_9조각퍼즐_개편패치.sql]을 먼저 실행해 주세요.');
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
        avatarState.tickets = Number(data.tickets) || 0;
        avatarState.spentXp = Number(data.spentXp) || avatarState.spentXp;
        playAtelierChime('EXCHANGE');
        if (typeof window.renderStreakFreezeCard === 'function') window.renderStreakFreezeCard();
        if (typeof window.showToast === 'function') {
          window.showToast(`티켓 ${packCount}장 교환 완료`);
        }
      }
    } catch (err) {
      alert('티켓 교환 중 오류가 발생했습니다: ' + (err.message || err));
    } finally {
      avatarState.isBusy = false;
      refreshAllAvatarWidgets();
      renderStudioActivePane();
    }
  };

  window.spinMascotRoulette = async function (spinCount) {
    if (avatarState.isBusy) return;
    if (!avatarState.sqlReady) {
      alert('수파베이스 SQL Editor에서 [5_일체형코스튬_9조각퍼즐_개편패치.sql]을 먼저 실행해 주세요.');
      return;
    }
    if ((Number(avatarState.tickets) || 0) < spinCount) {
      if (typeof window.showToast === 'function') window.showToast('보유 티켓이 부족합니다.');
      return;
    }

    avatarState.isBusy = true;
    renderStudioActivePane();

    try {
      const { data, error } = await sb.rpc('spin_avatar_roulette', { p_count: spinCount });
      if (error) throw error;

      const results = Array.isArray(data && data.results) ? data.results : [];
      const bonusRewards = Array.isArray(data && data.bonusRewards) ? data.bonusRewards : [];
      const unlockedCostumes = Array.isArray(data && data.unlockedCostumes) ? data.unlockedCostumes : [];

      avatarState.tickets = Number(data.tickets) || 0;
      avatarState.dupStamp = Number(data.dupStamp) || 0;
      avatarState.lastSpinResults = results;
      avatarState.lastBonusRewards = bonusRewards;
      avatarState.lastUnlockedCostumes = unlockedCostumes;

      results.forEach((r) => {
        if (r && r.itemId) avatarState.ownedMap[r.itemId] = (avatarState.ownedMap[r.itemId] || 0) + 1;
      });
      bonusRewards.forEach((b) => {
        if (b && b.itemId) avatarState.ownedMap[b.itemId] = (avatarState.ownedMap[b.itemId] || 0) + 1;
      });
      unlockedCostumes.forEach((u) => {
        if (u && u.itemId) avatarState.ownedMap[u.itemId] = 1;
      });

      avatarState.isBusy = false;
      refreshAllAvatarWidgets();
      renderStudioActivePane();

      if (window.MadeVocaGacha && typeof window.MadeVocaGacha.playSummonSequence === 'function') {
        window.MadeVocaGacha.playSummonSequence(results, {
          bonusRewards,
          unlockedCostumes,
          refundedTickets: Number(data.refundedTickets) || 0,
          dupStamp: avatarState.dupStamp,
          remainingTickets: avatarState.tickets,
          ownedPieceMap: buildOwnedPieceMapForGacha(),
          equipped: { ...(avatarState.equipped || {}) },
          onEquip: function (itemId) {
            window.equipFromSpinResult(itemId);
          },
          onAgain: function (nextCount) {
            window.spinMascotRoulette(nextCount);
          },
          onClose: function () {
            if (unlockedCostumes.length > 0) {
              window.switchAvatarStudioMode('COSTUME');
            } else if (results.some((r) => r.slot === 'bg')) {
              window.switchAvatarStudioMode('BG');
            } else {
              window.switchAvatarStudioMode('COSTUME');
            }
          }
        });
      }
    } catch (err) {
      avatarState.isBusy = false;
      renderStudioActivePane();
      alert('소환 처리 중 오류가 발생했습니다: ' + (err.message || err));
    }
  };

  window.equipFromSpinResult = async function (itemId) {
    if (!itemId) return;
    if (itemId.endsWith('_costume')) {
      const tk = itemId.replace(/_costume$/, '');
      if (!isCostumeUnlocked(tk)) return;
      const nextEq = { ...(avatarState.equipped || {}), costume: itemId };
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, '코스튬 착용 완료', true);
    } else if (itemId.endsWith('_bg')) {
      if ((avatarState.ownedMap[itemId] || 0) <= 0) return;
      const nextEq = { ...(avatarState.equipped || {}), bg: itemId };
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, '배경 적용 완료', true);
    }
  };

  window.previewThemeFromSpin = async function (themeKey) {
    if (!themeKey) return;
    avatarState.previewEquipped = {
      ...(avatarState.equipped || {}),
      costume: `${themeKey}_costume`
    };
    await window.switchAvatarStudioMode('COSTUME');
    syncSceneEquipped(true);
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hookAppLifecycleForAvatar);
  } else {
    hookAppLifecycleForAvatar();
  }
})();
