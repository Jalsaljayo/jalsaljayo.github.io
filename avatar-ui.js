// ============================================================================
// 메이드보카 (MadeVoca) 일체형 코스튬(9조각 퍼즐) & 단판 배경 아틀리에 UI (avatar-ui.js v6)
// - 부위별 조합 폐지 -> [👗 일체형 코스튬 (3×3 퍼즐)] + [🌅 테마 배경 (단판 해금)] (+ 무료 표정 11종)
// - 중복 5개 누적 시 미보유 조각 1개 랜덤 확정 보너스 & 9/9 완성 즉시 오픈 연동
// ============================================================================
(function () {
  'use strict';

  const avatarState = {
    loadedUserId: '',
    sqlReady: true,
    spentXp: 0,
    tickets: 1,
    dupStamp: 0, // 0..4 (5개 달성 시 미보유 조각 1개 확정 지급)
    equipped: {}, // { costume?: '{theme}_costume', bg?: '{theme}_bg', expr?: 'expr_*' }
    previewEquipped: null,
    ownedMap: {}, // itemId -> count
    activeTab: 'CLOSET', // 'CLOSET' | 'ROULETTE' | 'CODEX'
    activeSlot: 'costume', // 'costume' | 'bg' | 'expr'
    codexRarityFilter: 'ALL',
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

  // 테마별 보유 조각 번호 배열(1~9) 반환
  function getThemeOwnedPieces(themeKey) {
    if ((avatarState.ownedMap[`${themeKey}_costume`] || 0) > 0) {
      return [1, 2, 3, 4, 5, 6, 7, 8, 9];
    }
    const arr = [];
    for (let p = 1; p <= 9; p++) {
      if ((avatarState.ownedMap[`${themeKey}_piece_${p}`] || 0) > 0) {
        arr.push(p);
      }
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
    eng.THEMES.forEach((th) => {
      map[th.key] = getThemeOwnedPieces(th.key);
    });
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

  // 구버전 장착 키(outfit)가 남아 있는 경우 신규 costume 키로 자동 정규화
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

  function getCameraPresetForSlot(slotKey) {
    if (slotKey === 'expr') return 'HEAD';
    if (slotKey === 'bg') return 'BG';
    return 'FULL';
  }

  function playAtelierChime(mode) {
    if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const map = {
        EQUIP:    [523.25, 659.25, 783.99],
        RANDOM:   [440.0, 554.37, 659.25, 880.0],
        EXCHANGE: [523.25, 659.25, 783.99, 1046.5]
      };
      (map[mode] || map.EQUIP).forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = ctx.currentTime + idx * 0.05;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.09, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    } catch (e) {}
  }

  // --------------------------------------------------------------------------
  // 스타일시트(avatar-ui.css) 보장 및 스튜디오 모달 DOM 1회 주입
  // --------------------------------------------------------------------------
  function ensureAvatarCssLoaded() {
    if (document.getElementById('mvAvatarUiExternalCss')) return;
    const existing = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .some((el) => (el.getAttribute('href') || '').includes('avatar-ui.css'));
    if (existing) return;
    const link = document.createElement('link');
    link.id = 'mvAvatarUiExternalCss';
    link.rel = 'stylesheet';
    link.href = './avatar-ui.css?v=20261203_puz12';
    document.head.appendChild(link);
  }

  function injectAvatarStudioOnce() {
    ensureAvatarCssLoaded();
    if (document.getElementById('mvAvatarStudioModal')) return;

    const studio = document.createElement('div');
    studio.className = 'mv-fullscreen-studio';
    studio.id = 'mvAvatarStudioModal';
    studio.onclick = function (e) { if (e.target === studio) window.closeAvatarStudio(); };
    studio.innerHTML = `
      <div class="mv-studio-shell" id="mvStudioShell">
        <div class="mv-3d-stage-area">
          <div class="mv-sunlit-beams"></div>
          <div id="mv3DViewportHost"></div>

          <div class="mv-3d-top-hud">
            <div style="display:flex; align-items:center; gap:6px;">
              <button type="button" class="mv-hud-glass-pill" onclick="closeAvatarStudio()">
                <span>←</span><span id="mvHudStageTitle">아틀리에 의상실</span>
              </button>
              <button type="button" class="mv-hud-help-circle" onclick="openStudioHelpToast()" title="이용 안내">?</button>
            </div>

            <button type="button" id="mvBtnLookAtMe" class="mv-hud-glass-pill active-teal" onclick="toggleStudioLookAtMe()">
              <span>👀</span><span>나를 보기</span>
            </button>
          </div>

          <div class="mv-left-quick-rail">
            <button type="button" id="mvQuickBtnExpr" class="mv-quick-rail-btn" onclick="selectClosetSlot('expr')" title="무료 표정 바꾸기">
              <div>😊</div><span>표정</span>
            </button>
            <button type="button" id="mvQuickBtnHide" class="mv-quick-rail-btn" onclick="toggleStudioHideClothes()" title="코스튬 숨기기/보기">
              <div>👕</div><span id="mvQuickHideLbl">기본몸</span>
            </button>
            <button type="button" class="mv-quick-rail-btn" onclick="randomizeStudioOutfit()" title="랜덤 코스튬·배경 코디">
              <div>🎲</div><span>랜덤</span>
            </button>
            <button type="button" class="mv-quick-rail-btn" onclick="resetStudioCamera()" title="정면 초기화">
              <div>↺</div><span>정면</span>
            </button>
          </div>

          <div id="mvStageBottomHint" class="mv-stage-bottom-pill">↔ 상하좌우 드래그 입체 시차 · 터치 리액션</div>
        </div>

        <div class="mv-wardrobe-sheet">
          <div class="mv-sheet-top-row">
            <div class="mv-studio-tabs">
              <button type="button" id="mvTabCloset" class="mv-studio-tab active" onclick="switchAvatarStudioTab('CLOSET')">👗 의상실</button>
              <button type="button" id="mvTabRoulette" class="mv-studio-tab" onclick="switchAvatarStudioTab('ROULETTE')">✨ 조각 소환</button>
              <button type="button" id="mvTabCodex" class="mv-studio-tab" onclick="switchAvatarStudioTab('CODEX')">📖 퍼즐도감</button>
            </div>
            <div class="mv-studio-wallet-pills">
              <button type="button" class="mv-wallet-mini-pill gold" id="mvStudioHdrTickets" onclick="switchAvatarStudioTab('ROULETTE')">🎟️ 1</button>
              <button type="button" class="mv-wallet-mini-pill" id="mvStudioHdrXp" onclick="switchAvatarStudioTab('ROULETTE')">✦ 0 XP</button>
            </div>
          </div>

          <div id="mvClosetSlotBarWrap"></div>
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
          <div style="font-size:16px; font-weight:800;">코스튬 조각 & 배경 소환 규칙 안내</div>
          <button type="button" onclick="document.getElementById('mvGachaRateModal').classList.remove('open')" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
        </div>
        <div style="font-size:12px; color:var(--text-sub); margin-bottom:12px; line-height:1.55;">
          • <strong>일체형 코스튬(10종):</strong> 테마당 <strong>9개의 퍼즐 조각(#1~#9)</strong>을 모두 모으면 완제품 코스튬이 즉시 오픈됩니다.<br>
          • <strong>테마 배경(10종):</strong> 조각 없이 뽑히는 즉시 <strong>단 한 번에 완제품 해금</strong>됩니다.<br>
          • <strong>🎁 중복 5개 천장 보장:</strong> 중복 조각·배경이 <strong>5개</strong> 누적될 때마다 그동안 모으지 못한 <strong>미보유 조각 중 1개를 100% 랜덤 확정 지급</strong>합니다!
        </div>
        <div style="display:flex; flex-direction:column; gap:6px; font-size:12px; margin-bottom:16px;">
          <div style="display:flex; justify-content:space-between; padding:9px 12px; border-radius:12px; background:#FEF3C7; color:#92400E; font-weight:800;">
            <span>✦ 전설 (황실 성기사 · 은하수 신화)</span><span>1.5%</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:9px 12px; border-radius:12px; background:#F3E8FF; color:#6B21A8; font-weight:800;">
            <span>✦ 엘리트 (별빛 마법학회 · 사이버펑크)</span><span>5.5%</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:9px 12px; border-radius:12px; background:#E0F2FE; color:#0369A1; font-weight:800;">
            <span>✦ 레어 (왕국 기사단 · 성균관 선비)</span><span>15.0%</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:9px 12px; border-radius:12px; background:#DCFCE7; color:#15803D; font-weight:800;">
            <span>✦ 고급 (캠프파이어 · 감성 북카페)</span><span>28.0%</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:9px 12px; border-radius:12px; background:#F1F5F9; color:#334155; font-weight:800;">
            <span>✦ 일반 (현대 데일리룩 · 하이스쿨 교복)</span><span>50.0%</span>
          </div>
        </div>
        <button type="button" class="action-btn btn-primary" onclick="document.getElementById('mvGachaRateModal').classList.remove('open')">확인</button>
      </div>
    `;
    document.body.appendChild(rateModal);
  }

  // --------------------------------------------------------------------------
  // 2.5D 스튜디오 마운트 & 상태 동기화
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
        api.setCameraFocus(getCameraPresetForSlot(avatarState.activeSlot));
        syncHudButtons();
      }
      return api;
    } catch (e) {
      const eng = getEngine();
      if (eng && host) {
        host.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">${eng.renderAvatar(getDisplayEquipped(), { size: 210, animate: true, showBg: true })}</div>`;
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
    updateStageBottomBanner();
  }

  function syncHudButtons() {
    const lookBtn = document.getElementById('mvBtnLookAtMe');
    if (lookBtn && avatarState.studio25d) {
      lookBtn.classList.toggle('active-teal', avatarState.studio25d.getLookAtMe());
    }
    const hideBtn = document.getElementById('mvQuickBtnHide');
    const hideLbl = document.getElementById('mvQuickHideLbl');
    if (hideBtn && avatarState.studio25d) {
      const hiding = avatarState.studio25d.getHideClothes();
      hideBtn.classList.toggle('active', hiding);
      if (hideLbl) hideLbl.innerText = hiding ? '의상보기' : '기본몸';
    }
    const exprBtn = document.getElementById('mvQuickBtnExpr');
    if (exprBtn) {
      exprBtn.classList.toggle('active', avatarState.activeSlot === 'expr');
    }
  }

  function updateStageBottomBanner() {
    const pill = document.getElementById('mvStageBottomHint');
    if (!pill) return;
    if (avatarState.previewEquipped) {
      pill.className = 'mv-stage-bottom-pill previewing';
      pill.innerHTML = '✨ 미완성 코스튬·배경 미리보기 중 · 조각 9/9 수집 시 해금!';
    } else {
      pill.className = 'mv-stage-bottom-pill';
      pill.innerText = '↔ 상하좌우 드래그 입체 시차 · 캐릭터 터치 리액션';
    }
  }

  window.openStudioHelpToast = function () {
    if (typeof window.showToast === 'function') {
      window.showToast('코스튬은 조각 9개를 모으면 완성되고, 배경은 한 번에 뽑힙니다! (중복 5개마다 미보유 조각 확정)');
    }
  };

  window.toggleStudioLookAtMe = function () {
    if (!avatarState.studio25d) return;
    const next = !avatarState.studio25d.getLookAtMe();
    avatarState.studio25d.setLookAtMe(next);
    syncHudButtons();
  };

  window.toggleStudioHideClothes = function () {
    if (!avatarState.studio25d) return;
    const next = !avatarState.studio25d.getHideClothes();
    avatarState.studio25d.setHideClothes(next);
    syncHudButtons();
  };

  window.resetStudioCamera = function () {
    if (!avatarState.studio25d) return;
    avatarState.studio25d.resetRotation();
    avatarState.studio25d.setCameraFocus(getCameraPresetForSlot(avatarState.activeSlot));
  };

  window.randomizeStudioOutfit = async function () {
    const eng = getEngine();
    if (!eng) return;
    if (avatarState.studio25d && avatarState.studio25d.getHideClothes()) {
      avatarState.studio25d.setHideClothes(false);
    }

    const exprList = eng.EXPRESSIONS || [];
    const randExpr = exprList.length > 0 ? exprList[Math.floor(Math.random() * exprList.length)].itemId : 'expr_default';
    const unlockedCos = eng.THEMES.filter((t) => isCostumeUnlocked(t.key));
    const unlockedBgs = eng.THEMES.filter((t) => isBgUnlocked(t.key));

    playAtelierChime('RANDOM');
    if (unlockedCos.length > 0 || unlockedBgs.length > 0) {
      const nextEq = { expr: randExpr };
      if (unlockedCos.length > 0) {
        const cPick = unlockedCos[Math.floor(Math.random() * unlockedCos.length)];
        nextEq.costume = `${cPick.key}_costume`;
      }
      if (unlockedBgs.length > 0) {
        const bPick = unlockedBgs[Math.floor(Math.random() * unlockedBgs.length)];
        nextEq.bg = `${bPick.key}_bg`;
      }
      avatarState.previewEquipped = null;
      await persistEquippedToServer(nextEq, '🎲 보유 중인 코스튬·배경으로 랜덤 코디했어요!', true);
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
      if (typeof window.showToast === 'function') {
        window.showToast(`🎲 [${randTheme.costumeName}] 미리보기 피팅!`);
      }
    }
    if (avatarState.studio25d) {
      avatarState.studio25d.setCameraFocus('FULL');
      avatarState.studio25d.triggerReaction('SPIN');
    }
  };

  // --------------------------------------------------------------------------
  // 메인 상단 아이콘 & 활동·기록 배너 주입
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
        btn.title = '마스코트 아틀리에 열기';
        btn.onclick = function () { window.openAvatarStudio('CLOSET'); };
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
        <div class="mv-mascot-stage-figure" onclick="openAvatarStudio('CLOSET')" title="터치하여 의상실 열기">
          <div id="mvQuizStageMascot"></div>
          <span class="mv-stage-3d-badge">LIVE</span>
        </div>
        <div class="mv-mascot-stage-info">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
            <span style="font-size:15px; font-weight:800; color:var(--text-main); letter-spacing:-0.02em;">마스코트 아틀리에</span>
            <span class="mv-stage-chip" id="mvStageCodexPct">🧩 0/20 완성</span>
          </div>
          <div class="mv-stage-pill-row">
            <span class="mv-stage-chip ticket" id="mvStageTicketPill">🎟️ 이용권 1장</span>
            <span class="mv-stage-chip xp" id="mvStageAvailXpPill">✦ 가용 0 XP</span>
          </div>
          <div class="mv-stage-btn-row">
            <button type="button" class="mv-stage-btn closet" onclick="openAvatarStudio('CLOSET')">👗 코스튬·배경</button>
            <button type="button" class="mv-stage-btn roulette" onclick="openAvatarStudio('ROULETTE')">✨ 조각 소환</button>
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
      headerSvg.innerHTML = eng.renderAvatar(eq, { size: 34, animate: false, showBg: true });
    }
    const headerDot = document.getElementById('mvHeaderAvatarDot');
    if (headerDot) headerDot.classList.toggle('show', hasAction);

    const stageFig = document.getElementById('mvQuizStageMascot');
    if (stageFig) {
      stageFig.innerHTML = eng.renderAvatar(eq, { size: 100, animate: true, showBg: true });
    }
    const codexPill = document.getElementById('mvStageCodexPct');
    if (codexPill) codexPill.innerText = `🧩 ${completedTotal}/20 완성`;
    const ticketPill = document.getElementById('mvStageTicketPill');
    if (ticketPill) ticketPill.innerText = `🎟️ 이용권 ${tickets}장`;
    const xpPill = document.getElementById('mvStageAvailXpPill');
    if (xpPill) xpPill.innerText = `✦ 가용 ${availXp} XP`;

    const hdrTickets = document.getElementById('mvStudioHdrTickets');
    if (hdrTickets) hdrTickets.innerText = `🎟️ ${tickets}`;
    const hdrXp = document.getElementById('mvStudioHdrXp');
    if (hdrXp) hdrXp.innerText = `✦ ${availXp} XP`;
  }

  // --------------------------------------------------------------------------
  // 수파베이스 동기화 및 스튜디오 제어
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

  window.openAvatarStudio = async function (tabName) {
    injectAvatarStudioOnce();
    avatarState.previewEquipped = null;
    if (tabName) avatarState.activeTab = tabName;

    const modal = document.getElementById('mvAvatarStudioModal');
    if (modal) modal.classList.add('open');

    await syncAvatarStateFromServer(false);
    updateStudioTabButtons();
    renderStudioActivePane();

    if (avatarState.activeTab === 'CLOSET') {
      const api = await ensureStudioSceneMounted();
      if (api) {
        api.resize();
        api.updateEquipped(getDisplayEquipped(), { celebrate: false });
        api.setCameraFocus(getCameraPresetForSlot(avatarState.activeSlot));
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
    if (typeof window.showToast === 'function') {
      window.showToast('✨ 코디 저장 완료!');
    }
    window.closeAvatarStudio();
  };

  window.switchAvatarStudioTab = async function (tabName) {
    if (avatarState.isBusy) return;
    avatarState.activeTab = tabName;
    if (tabName !== 'CLOSET') avatarState.previewEquipped = null;
    updateStudioTabButtons();
    renderStudioActivePane();

    if (tabName === 'CLOSET') {
      const api = await ensureStudioSceneMounted();
      if (api) {
        setTimeout(() => {
          if (avatarState.studio25d) {
            avatarState.studio25d.resize();
            avatarState.studio25d.updateEquipped(getDisplayEquipped(), { celebrate: false });
            avatarState.studio25d.setCameraFocus(getCameraPresetForSlot(avatarState.activeSlot));
          }
        }, 40);
      }
    }
  };

  function updateStudioTabButtons() {
    const shell = document.getElementById('mvStudioShell');
    if (shell) {
      shell.classList.toggle('mode-sub', avatarState.activeTab !== 'CLOSET');
    }
    const hudTitle = document.getElementById('mvHudStageTitle');
    if (hudTitle) {
      const eng = getEngine();
      if (avatarState.activeTab === 'CLOSET') {
        const sMeta = eng && eng.SLOT_META[avatarState.activeSlot];
        hudTitle.innerText = `의상실 · ${sMeta ? sMeta.name : '코스튬'}`;
      } else if (avatarState.activeTab === 'ROULETTE') {
        hudTitle.innerText = '코스튬 조각 · 배경 소환';
      } else {
        hudTitle.innerText = '9조각 퍼즐 & 배경 도감';
      }
    }

    const map = { CLOSET: 'mvTabCloset', ROULETTE: 'mvTabRoulette', CODEX: 'mvTabCodex' };
    Object.keys(map).forEach((k) => {
      const btn = document.getElementById(map[k]);
      if (btn) btn.classList.toggle('active', k === avatarState.activeTab);
    });
  }

  function renderStudioActivePane() {
    const slotWrap = document.getElementById('mvClosetSlotBarWrap');
    const body = document.getElementById('mvStudioBody');
    const footerWrap = document.getElementById('mvStudioFooterWrap');
    const eng = getEngine();
    if (!body || !eng) return;

    refreshAllAvatarWidgets();
    updateStudioTabButtons();
    syncHudButtons();
    updateStageBottomBanner();

    if (avatarState.activeTab === 'CLOSET') {
      renderClosetPane(slotWrap, body, footerWrap, eng);
    } else if (avatarState.activeTab === 'ROULETTE') {
      if (slotWrap) slotWrap.innerHTML = '';
      if (footerWrap) footerWrap.innerHTML = '';
      renderRoulettePane(body, eng);
    } else {
      if (slotWrap) slotWrap.innerHTML = '';
      if (footerWrap) footerWrap.innerHTML = '';
      renderCodexPane(body, eng);
    }
  }

  // --------------------------------------------------------------------------
  // [모드 1] 👗 의상실: 오직 [일체형 코스튬(3×3 퍼즐)] + [테마 배경] (+ 무료 표정)
  // --------------------------------------------------------------------------
  function renderClosetPane(slotWrap, body, footerWrap, eng) {
    const displayEq = getDisplayEquipped();
    const isPreviewing = Boolean(avatarState.previewEquipped);
    const curSlot = avatarState.activeSlot || 'costume';

    if (slotWrap) {
      slotWrap.innerHTML = `
        <div class="mv-slot-bar">
          <button type="button" class="mv-slot-chip ${curSlot === 'costume' ? 'active' : ''}" onclick="selectClosetSlot('costume')">
            👗 일체형 코스튬
          </button>
          <button type="button" class="mv-slot-chip ${curSlot === 'bg' ? 'active' : ''}" onclick="selectClosetSlot('bg')">
            🌅 테마 배경
          </button>
          <button type="button" class="mv-slot-chip ${curSlot === 'expr' ? 'active' : ''}" onclick="selectClosetSlot('expr')">
            😊 무료 표정
          </button>
        </div>
      `;
    }

    if (curSlot === 'costume') {
      const realCosId = (avatarState.equipped || {}).costume || '';
      const shownCosId = displayEq.costume || '';

      // 해금 완료 코스튬 우선 정렬 -> 조각 많이 모은 순 -> 높은 등급 순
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

      const unequipBannerHtml = `
        <div style="margin-bottom:8px;">
          <button type="button" onclick="unequipAvatarSlot('costume')" style="width:100%; padding:9px 12px; border-radius:13px; border:1.5px solid ${!shownCosId ? 'var(--primary)' : 'rgba(25,31,40,0.08)'}; background:${!shownCosId ? 'var(--primary-soft)' : '#F8F7F3'}; color:${!shownCosId ? 'var(--primary-dark)' : 'var(--text-sub)'}; font-size:12px; font-weight:800; cursor:pointer; display:flex; justify-content:space-between; align-items:center;">
            <span>🙂 기본 마스코트 (코스튬 벗기)</span>
            <span>${!shownCosId ? '착용 중 ✓' : '선택'}</span>
          </button>
        </div>
      `;

      const costumeCardsHtml = sortedThemes.map((th) => {
        const cosId = `${th.key}_costume`;
        const pieceArr = getThemeOwnedPieces(th.key);
        const pCnt = pieceArr.length;
        const unlocked = isCostumeUnlocked(th.key);
        const rMeta = eng.RARITY_META[th.rarity] || eng.RARITY_META.COMMON;
        const isRealEq = (realCosId === cosId) && !isPreviewing;
        const isPrevSel = isPreviewing && (shownCosId === cosId);
        const pct = Math.round((pCnt / 9) * 100);

        let cornerBadge = '';
        if (isRealEq) cornerBadge = '<span class="mv-part-corner">착용중 ✓</span>';
        else if (isPrevSel) cornerBadge = '<span class="mv-part-corner" style="background:#F59E0B;">미리보기</span>';
        else if (unlocked) cornerBadge = '<span class="mv-part-corner" style="background:#059669;">완성!</span>';
        else cornerBadge = `<span class="mv-part-corner" style="background:#64748B;">${pCnt}/9</span>`;

        const visualHtml = unlocked
          ? `<div style="width:96px; height:124px; display:flex; align-items:center; justify-content:center;">${eng.renderPartThumb(cosId, 114)}</div>`
          : eng.renderPuzzleBoard(th.key, pieceArr, 96);

        return `
          <div class="mv-boutique-card rar-${th.rarity} ${unlocked ? 'unlocked' : ''} ${isRealEq ? 'equipped' : ''} ${isPrevSel ? 'preview-sel' : ''}" onclick="onClickCostumeCard('${th.key}')">
            <div class="mv-card-foil"></div>
            ${cornerBadge}
            <div style="margin:2px 0;">${visualHtml}</div>
            <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
            <div class="mv-part-name">${esc(th.costumeName)}</div>
            <div class="mv-piece-prog-wrap">
              <div class="mv-piece-prog-label">
                <span>${unlocked ? '👑 9조각 완성' : `🧩 조각 ${pCnt}/9`}</span>
                <span>${unlocked ? '장착 가능' : '터치해 피팅'}</span>
              </div>
              <div class="mv-piece-bar-track">
                <div class="mv-piece-bar-fill" style="width:${unlocked ? 100 : pct}%;"></div>
              </div>
            </div>
          </div>
        `;
      }).join('');

      body.innerHTML = unequipBannerHtml + `<div class="mv-costume-grid-2">${costumeCardsHtml}</div>`;

    } else if (curSlot === 'bg') {
      const realBgId = (avatarState.equipped || {}).bg || '';
      const shownBgId = displayEq.bg || '';
      const rarityRank = { LEGEND: 5, ELITE: 4, RARE: 3, UNCOMMON: 2, COMMON: 1 };

      const sortedBgs = [...eng.BACKGROUNDS].sort((a, b) => {
        const aOwn = (avatarState.ownedMap[a.itemId] || 0) > 0 ? 1 : 0;
        const bOwn = (avatarState.ownedMap[b.itemId] || 0) > 0 ? 1 : 0;
        if (aOwn !== bOwn) return bOwn - aOwn;
        return (rarityRank[b.rarity] || 0) - (rarityRank[a.rarity] || 0);
      });

      const bgCardsHtml = sortedBgs.map((it) => {
        const cnt = avatarState.ownedMap[it.itemId] || 0;
        const owned = cnt > 0;
        const isRealEq = (realBgId === it.itemId) && !isPreviewing;
        const isPrevSel = isPreviewing && (shownBgId === it.itemId);
        const rMeta = eng.RARITY_META[it.rarity] || eng.RARITY_META.COMMON;

        let badge = '';
        if (isRealEq) badge = '<span class="mv-part-corner">✓</span>';
        else if (isPrevSel) badge = '<span class="mv-part-corner" style="background:#F59E0B;">피팅</span>';
        else if (!owned) badge = '<span class="mv-part-corner" style="background:#94A3B8;font-size:8px;">미보유</span>';

        return `
          <div class="mv-boutique-card rar-${it.rarity} ${owned ? 'unlocked' : 'locked-bg'} ${isRealEq ? 'equipped' : ''} ${isPrevSel ? 'preview-sel' : ''}" onclick="onClickBgCard('${it.itemId}')">
            <div class="mv-card-foil"></div>
            ${badge}
            <div class="mv-part-thumb">${eng.renderPartThumb(it.itemId, 60)}</div>
            <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
            <div class="mv-part-name" style="font-size:10.5px;">${esc(it.itemName)}</div>
          </div>
        `;
      }).join('');

      body.innerHTML = `
        <div class="mv-wardrobe-grid-3">
          <div class="mv-boutique-card ${!shownBgId ? 'equipped' : ''}" onclick="unequipAvatarSlot('bg')">
            ${!shownBgId ? '<span class="mv-part-corner">✓</span>' : ''}
            <div class="mv-part-thumb" style="font-size:18px; color:var(--text-muted);">✕</div>
            <span class="mv-rarity-tag" style="background:#E2E8F0; color:#475569;">기본</span>
            <div class="mv-part-name" style="font-size:10.5px;">기본 서재</div>
          </div>
          ${bgCardsHtml}
        </div>
      `;

    } else {
      const curExprId = displayEq.expr || 'expr_default';
      const exprCardsHtml = (eng.EXPRESSIONS || []).map((ex) => {
        const isEq = (curExprId === ex.itemId);
        return `
          <div class="mv-boutique-card ${isEq ? 'equipped' : ''}" onclick="selectAvatarExpression('${ex.itemId}')">
            ${isEq ? '<span class="mv-part-corner">✓</span>' : ''}
            <div class="mv-part-thumb">${eng.renderPartThumb(ex.itemId, 54)}</div>
            <span class="mv-rarity-tag" style="background:#FEF3C7; color:#B45309;">${ex.emoji} 무료</span>
            <div class="mv-part-name" style="font-size:10.5px;">${esc(ex.name)}</div>
          </div>
        `;
      }).join('');
      body.innerHTML = `<div class="mv-wardrobe-grid-3">${exprCardsHtml}</div>`;
    }

    if (footerWrap) {
      footerWrap.innerHTML = isPreviewing
        ? `<div class="mv-wardrobe-footer">
             <button type="button" class="mv-btn-sub-ghost" onclick="clearAvatarPreview()">원래 코디 복구</button>
             <button type="button" class="mv-btn-done-primary" style="background:#191F28; color:#FDE68A;" onclick="switchAvatarStudioTab('ROULETTE')">✨ 조각·배경 소환 가기</button>
           </div>`
        : `<div class="mv-wardrobe-footer">
             <button type="button" class="mv-btn-sub-ghost" onclick="resetAllAvatarParts()">초기화</button>
             <button type="button" class="mv-btn-done-primary" onclick="confirmAndCloseStudio()">선택 완료</button>
           </div>`;
    }
  }

  window.selectClosetSlot = function (slotKey) {
    avatarState.activeSlot = slotKey;
    if (avatarState.activeTab !== 'CLOSET') {
      window.switchAvatarStudioTab('CLOSET');
      return;
    }
    renderStudioActivePane();
    if (avatarState.studio25d) {
      avatarState.studio25d.setCameraFocus(getCameraPresetForSlot(slotKey));
    }
  };

  window.onClickCostumeCard = async function (themeKey) {
    const eng = getEngine();
    const th = eng && eng.THEME_MAP ? eng.THEME_MAP[themeKey] : null;
    if (!th) return;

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
    const item = eng ? eng.getItem(bgItemId) : null;
    if (!item) return;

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
    const exMeta = (eng && eng.EXPR_MAP) ? eng.EXPR_MAP[exprId] : null;
    if (!exMeta) return;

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
    await persistEquippedToServer(nextEq, `${exMeta.emoji} '${exMeta.name}' 표정 적용!`, true);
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
    await persistEquippedToServer({ expr: 'expr_default' }, '기본 마스코트 모습으로 초기화했습니다.', false);
  };

  async function persistEquippedToServer(nextEq, toastMsg, celebrateFlag) {
    const cleanLocal = normalizeEquippedObj(nextEq);
    avatarState.equipped = cleanLocal;
    syncSceneEquipped(celebrateFlag);
    refreshAllAvatarWidgets();
    if (window.isAvatarStudioOpen()) {
      renderStudioActivePane();
    }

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
  // [모드 2] ✨ 조각 & 배경 소환 (5중복 미보유 조각 확정 천장 게이지 연동)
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
        const rMeta = eng.RARITY_META[res.rarity] || eng.RARITY_META.COMMON;
        let topBadge = '';
        if (res._kind === 'UNLOCK') topBadge = '<span class="mv-part-corner" style="background:#D97706;">👑완성</span>';
        else if (res._kind === 'BONUS') topBadge = '<span class="mv-part-corner" style="background:#0284C7;">🎁확정</span>';
        else if (res.isDuplicate) topBadge = '<span class="mv-part-corner" style="background:#64748B;">중복+1</span>';
        else if (res.slot === 'bg') topBadge = '<span class="mv-part-corner" style="background:#059669;">🌅배경</span>';
        else topBadge = `<span class="mv-part-corner" style="background:#EF4444;">#${res.pieceNo || 1}</span>`;

        const canEquipNow = (res._kind === 'UNLOCK' || res.slot === 'bg' || (res.slot === 'piece' && isCostumeUnlocked(res.themeKey)));
        const targetEquipId = (res.slot === 'piece') ? `${res.themeKey}_costume` : res.itemId;
        const clickAct = canEquipNow ? `equipFromSpinResult('${targetEquipId}')` : `previewThemeFromSpin('${res.themeKey}')`;

        return `
          <div class="mv-boutique-card rar-${res.rarity}" onclick="${clickAct}">
            ${topBadge}
            <div class="mv-part-thumb">${eng.renderPartThumb(res.itemId, 52)}</div>
            <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
            <div class="mv-part-name" style="font-size:10px;">${esc(res.itemName)}</div>
          </div>
        `;
      }).join('');

      recentHtml = `
        <div style="margin-top:4px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="font-size:13px; font-weight:800;">최근 소환 획득 내역</span>
            <span style="font-size:11px; color:var(--text-muted); font-weight:700;">배경·완성코스튬 터치 시 즉시 착용</span>
          </div>
          <div class="mv-wardrobe-grid-3">${cards}</div>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="mv-altar-hero">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span style="font-size:10.5px; font-weight:800; color:#FDE68A; background:rgba(250,204,21,0.16); border:1px solid rgba(250,204,21,0.35); padding:3px 9px; border-radius:99px;">
            🧩 코스튬 9조각 퍼즐 & 🌅 배경 단판 해금
          </span>
          <button type="button" onclick="openGachaRateGuide()" style="background:rgba(255,255,255,0.12); border:1px solid rgba(255,255,255,0.22); color:#E2E8F0; font-size:11px; font-weight:700; padding:3px 9px; border-radius:99px; cursor:pointer;">
            규칙·확률 ?
          </button>
        </div>

        <div style="margin:4px auto; width:96px; height:96px; display:flex; align-items:center; justify-content:center;">
          <svg width="96" height="96" viewBox="0 0 110 110">
            <g class="mv-altar-crest-spin">
              <circle cx="55" cy="55" r="49" fill="none" stroke="rgba(250,204,21,0.55)" stroke-width="1.8" stroke-dasharray="5 4"/>
              <polygon points="55,12 92,76 18,76" fill="none" stroke="rgba(56,189,248,0.55)" stroke-width="1.3"/>
              <polygon points="55,98 92,34 18,34" fill="none" stroke="rgba(192,132,252,0.55)" stroke-width="1.3"/>
            </g>
            <circle cx="55" cy="55" r="20" fill="#0F172A" stroke="#FDE047" stroke-width="2.4"/>
            <polygon points="55,41 64,55 55,69 46,55" fill="#FDE047"/>
          </svg>
        </div>

        <div style="font-size:16px; font-weight:900; letter-spacing:-0.03em; color:#FFFFFF;">별빛 코스튬 조각 & 배경 소환</div>
        <div style="font-size:11.5px; color:#CBD5E1; margin-top:3px;">배경은 즉시 해금 · 코스튬은 9조각 완성 시 오픈!</div>

        <div class="mv-summon-cta-grid">
          <button type="button" class="mv-summon-trigger-btn one" ${tickets < 1 || avatarState.isBusy ? 'disabled' : ''} onclick="spinMascotRoulette(1)">
            1회 소환 (🎟️ 1)
          </button>
          <button type="button" class="mv-summon-trigger-btn ten" ${tickets < 10 || avatarState.isBusy ? 'disabled' : ''} onclick="spinMascotRoulette(10)">
            ✨ 10연속 소환 (🎟️ 10)
          </button>
        </div>
      </div>

      <div class="mv-seal-gauge-bar">
        <span>🎁 중복 <strong>5개</strong>마다 <strong>미보유 조각 1개</strong> 랜덤 확정!</span>
        <span class="mv-seal-gems">
          <span class="mv-seal-gem ${stamp >= 1 ? 'on' : ''}"></span>
          <span class="mv-seal-gem ${stamp >= 2 ? 'on' : ''}"></span>
          <span class="mv-seal-gem ${stamp >= 3 ? 'on' : ''}"></span>
          <span class="mv-seal-gem ${stamp >= 4 ? 'on' : ''}"></span>
          <span class="mv-seal-gem"></span>
          <strong style="margin-left:3px; color:#1E3A8A;">${stamp}/5</strong>
        </span>
      </div>

      <div class="mv-exchange-card">
        <div style="font-size:12px; font-weight:800; color:var(--text-main);">이용권 교환소 <span style="font-size:11px; font-weight:600; color:var(--primary);">(누적 레벨·주간리그 XP 차감 없음)</span></div>
        <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">교환 가능 <strong>${availXp} XP</strong> · 보유 이용권 <strong>${tickets}장</strong></div>
        <div class="mv-exchange-btn-row">
          <button type="button" class="mv-xp-pack-btn" ${availXp < 50 || avatarState.isBusy ? 'disabled' : ''} onclick="buyRouletteTickets(1)">
            🎟️ 1장 교환 · 50 XP
          </button>
          <button type="button" class="mv-xp-pack-btn best" ${availXp < 400 || avatarState.isBusy ? 'disabled' : ''} onclick="buyRouletteTickets(10)">
            🎟️ 10장 묶음 · 400 XP <span style="font-size:10px; font-weight:900; color:#DC2626;">-20%</span>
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
      if (typeof window.showToast === 'function') window.showToast(`교환 가능 XP가 부족합니다 (${avail} / ${cost} XP)`);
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
          window.showToast(`🎟️ 이용권 ${packCount}장 교환 완료! (레벨·주간리그 XP 유지)`);
        }
      }
    } catch (err) {
      alert('이용권 교환 중 오류가 발생했습니다: ' + (err.message || err));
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
      if (typeof window.showToast === 'function') window.showToast('보유 이용권이 부족합니다. 교환소에서 XP로 교환해 보세요!');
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
              avatarState.activeSlot = 'costume';
            } else if (results.some((r) => r.slot === 'bg')) {
              avatarState.activeSlot = 'bg';
            }
            window.switchAvatarStudioTab('CLOSET');
          }
        });
      }
    } catch (err) {
      avatarState.isBusy = false;
      renderStudioActivePane();
      alert('별빛 소환 처리 중 오류가 발생했습니다: ' + (err.message || err));
    }
  };

  window.equipFromSpinResult = async function (itemId) {
    if (!itemId) return;
    if (itemId.endsWith('_costume')) {
      const tk = itemId.replace(/_costume$/, '');
      if (!isCostumeUnlocked(tk)) return;
      const nextEq = { ...(avatarState.equipped || {}), costume: itemId };
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, '👗 완성된 코스튬을 바로 착용했어요!', true);
    } else if (itemId.endsWith('_bg')) {
      if ((avatarState.ownedMap[itemId] || 0) <= 0) return;
      const nextEq = { ...(avatarState.equipped || {}), bg: itemId };
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, '🌅 새 테마 배경을 바로 적용했어요!', true);
    }
  };

  window.previewThemeFromSpin = async function (themeKey) {
    if (!themeKey) return;
    avatarState.previewEquipped = {
      ...(avatarState.equipped || {}),
      costume: `${themeKey}_costume`
    };
    avatarState.activeSlot = 'costume';
    await window.switchAvatarStudioTab('CLOSET');
    syncSceneEquipped(true);
  };

  // --------------------------------------------------------------------------
  // [모드 3] 📖 10대 테마 퍼즐 & 배경 도감
  // --------------------------------------------------------------------------
  function renderCodexPane(body, eng) {
    const stats = getCollectionProgressStats();
    const totalDone = stats.unlockedCostumes + stats.unlockedBgs;
    const pct = Math.round((totalDone / 20) * 100);
    const curFilter = avatarState.codexRarityFilter || 'ALL';
    const rarities = ['ALL', 'LEGEND', 'ELITE', 'RARE', 'UNCOMMON', 'COMMON'];

    const themesHtml = eng.THEMES
      .filter((th) => curFilter === 'ALL' || th.rarity === curFilter)
      .map((th) => {
        const rMeta = eng.RARITY_META[th.rarity] || eng.RARITY_META.COMMON;
        const pcs = getThemeOwnedPieces(th.key);
        const cosUnlocked = isCostumeUnlocked(th.key);
        const bgUnlocked = isBgUnlocked(th.key);
        const isThemeAllDone = cosUnlocked && bgUnlocked;
        const eq = avatarState.equipped || {};
        const isCosEq = (eq.costume === `${th.key}_costume`);
        const isBgEq = (eq.bg === `${th.key}_bg`);

        return `
          <div class="mv-codex-theme-card ${isThemeAllDone ? 'complete' : ''}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <div>
                <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
                <strong style="font-size:14.5px; font-weight:800; color:var(--text-main); margin-left:5px;">${esc(th.name)}</strong>
              </div>
              <button type="button" onclick="previewFullThemeSet('${th.key}')" style="border:none; border-radius:99px; padding:4px 10px; background:#FFFFFF; color:var(--primary-dark); font-size:11px; font-weight:800; cursor:pointer; box-shadow:0 2px 6px rgba(25,31,40,0.05);">
                👗 세트 피팅
              </button>
            </div>

            <div class="mv-codex-pair-grid">
              <div class="mv-codex-box ${isCosEq ? 'equipped' : ''}" onclick="onClickCodexCostume('${th.key}')">
                ${eng.renderPuzzleBoard(th.key, pcs, 92)}
                <div style="font-size:11px; font-weight:800; color:var(--text-main); line-height:1.2; text-align:center;">${esc(th.costumeName)}</div>
                <div style="font-size:10px; font-weight:800; color:${cosUnlocked ? '#059669' : 'var(--primary-dark)'};">
                  ${isCosEq ? '착용 중 ✓' : (cosUnlocked ? '👑 9/9 완성 (착용)' : `🧩 ${pcs.length} / 9 조각`)}
                </div>
              </div>

              <div class="mv-codex-box ${isBgEq ? 'equipped' : ''}" onclick="onClickCodexBg('${th.key}')">
                <div style="width:92px; height:122px; border-radius:12px; overflow:hidden; opacity:${bgUnlocked ? '1' : '0.38'}; filter:${bgUnlocked ? 'none' : 'grayscale(0.85)'};">
                  ${eng.renderPartThumb(`${th.key}_bg`, 122)}
                </div>
                <div style="font-size:11px; font-weight:800; color:var(--text-main); line-height:1.2; text-align:center;">${esc(th.bgName)}</div>
                <div style="font-size:10px; font-weight:800; color:${bgUnlocked ? '#059669' : 'var(--text-muted)'};">
                  ${isBgEq ? '적용 중 ✓' : (bgUnlocked ? '🌅 보유 (적용)' : '🔒 미보유 (단판)')}
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');

    body.innerHTML = `
      <div style="background:#F8F7F3; border-radius:18px; padding:13px 14px; margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:5px;">
          <span style="font-size:12.5px; font-weight:800;">코스튬 ${stats.unlockedCostumes}/10 · 배경 ${stats.unlockedBgs}/10</span>
          <strong style="font-size:12px; font-weight:900; color:var(--primary-dark);">수집 조각 ${stats.totalPieces}/90 (${pct}%)</strong>
        </div>
        <div style="height:8px; border-radius:99px; background:#E5E1D8; overflow:hidden;">
          <div style="height:100%; width:${pct}%; background:linear-gradient(90deg, var(--primary), #F59E0B); border-radius:99px; transition:width 0.35s ease;"></div>
        </div>
      </div>

      <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:8px; margin-bottom:4px; scrollbar-width:none;">
        ${rarities.map((rKey) => {
          const lbl = rKey === 'ALL' ? '전체 10테마' : eng.RARITY_META[rKey].name;
          return `<button type="button" class="mv-slot-chip ${curFilter === rKey ? 'active' : ''}" style="padding:6px 12px; border-radius:99px; flex-shrink:0;" onclick="setCodexRarityFilter('${rKey}')">${lbl}</button>`;
        }).join('')}
      </div>

      ${themesHtml}
    `;
  }

  window.setCodexRarityFilter = function (rKey) {
    avatarState.codexRarityFilter = rKey;
    renderStudioActivePane();
  };

  window.onClickCodexCostume = async function (themeKey) {
    avatarState.activeSlot = 'costume';
    if (isCostumeUnlocked(themeKey)) {
      avatarState.previewEquipped = null;
      const nextEq = { ...(avatarState.equipped || {}), costume: `${themeKey}_costume` };
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, '👗 코스튬을 착용했어요!', true);
      await window.switchAvatarStudioTab('CLOSET');
    } else {
      avatarState.previewEquipped = { ...(avatarState.equipped || {}), costume: `${themeKey}_costume` };
      playAtelierChime('EQUIP');
      await window.switchAvatarStudioTab('CLOSET');
      syncSceneEquipped(true);
    }
  };

  window.onClickCodexBg = async function (themeKey) {
    const bgId = `${themeKey}_bg`;
    avatarState.activeSlot = 'bg';
    if (isBgUnlocked(themeKey)) {
      avatarState.previewEquipped = null;
      const nextEq = { ...(avatarState.equipped || {}), bg: bgId };
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, '🌅 배경을 적용했어요!', true);
      await window.switchAvatarStudioTab('CLOSET');
    } else {
      avatarState.previewEquipped = { ...(avatarState.equipped || {}), bg: bgId };
      playAtelierChime('EQUIP');
      await window.switchAvatarStudioTab('CLOSET');
      syncSceneEquipped(true);
    }
  };

  window.previewFullThemeSet = async function (themeKey) {
    const cosDone = isCostumeUnlocked(themeKey);
    const bgDone = isBgUnlocked(themeKey);
    if (cosDone && bgDone) {
      avatarState.previewEquipped = null;
      avatarState.activeSlot = 'costume';
      const nextEq = {
        expr: (avatarState.equipped && avatarState.equipped.expr) || 'expr_default',
        costume: `${themeKey}_costume`,
        bg: `${themeKey}_bg`
      };
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, '👑 완성된 테마 풀세트를 일괄 착용했어요!', true);
      await window.switchAvatarStudioTab('CLOSET');
      return;
    }

    avatarState.previewEquipped = {
      expr: (avatarState.equipped && avatarState.equipped.expr) || 'expr_default',
      costume: `${themeKey}_costume`,
      bg: `${themeKey}_bg`
    };
    avatarState.activeSlot = 'costume';
    playAtelierChime('EQUIP');
    await window.switchAvatarStudioTab('CLOSET');
    syncSceneEquipped(true);
    if (avatarState.studio25d) {
      avatarState.studio25d.setCameraFocus('FULL');
      avatarState.studio25d.triggerReaction('SPIN');
    }
  };

  // --------------------------------------------------------------------------
  // 라이프사이클 훅 연결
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
