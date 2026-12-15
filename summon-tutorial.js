// ============================================================================
// 메이드보카 (MadeVoca) 코스튬 소환 첫 방문 인터랙티브 튜토리얼 (summon-tutorial.js v74)
// - Step 1: 티켓 교환 (계정당 첫 1회 무료 · 0 XP)
// - Step 2: 코스튬 소환 [1회 · 티켓 1] 직접 클릭
// - Step 3: 소환 결과 카드 [바로 착용] -> [확인]으로 소환 탭 복귀
// - Step 4: 소환 탭 [코스튬 확정 소환] (중복 10회 스탬프 100% 미보유 확정) 안내
// ============================================================================
(function () {
  'use strict';

  const ASSET_VER = '?v=20261215_set93';
  const DONE_KEY_PREFIX = 'madevoca_summon_tut_done_v74_';
  const FREE_KEY_PREFIX = 'madevoca_summon_tut_free_v74_';

  const stState = {
    userId: '',
    statusLoaded: false,
    loadingPromise: null,
    freeTicketClaimed: false,
    tutorialCompleted: false,
    active: false,
    step: 0, // 0: 비활성, 1: 무료교환, 2: 1회소환, 3: 착용&확인, 4: 확정소환설명
    equippedInStep3: false,
    claimingFree: false,
    rafId: null,
    lastRenderSig: '',
    lastRectKey: '',
    suppressObserver: false
  };

  function getUid() {
    if (typeof myUser !== 'undefined' && myUser && myUser.userId) {
      return String(myUser.userId).trim().toLowerCase();
    }
    return '';
  }

  function playTutSfx(key) {
    if (window.MadeVocaSfx && typeof window.MadeVocaSfx.play === 'function') {
      window.MadeVocaSfx.play(key);
    }
  }

  function isLocalDone(uid) {
    if (!uid) return false;
    try { return localStorage.getItem(DONE_KEY_PREFIX + uid) === '1'; } catch (e) { return false; }
  }

  function isLocalFreeClaimed(uid) {
    if (!uid) return false;
    try { return localStorage.getItem(FREE_KEY_PREFIX + uid) === '1'; } catch (e) { return false; }
  }

  function markLocalDone(uid) {
    if (!uid) return;
    try { localStorage.setItem(DONE_KEY_PREFIX + uid, '1'); } catch (e) {}
  }

  function markLocalFreeClaimed(uid) {
    if (!uid) return;
    try { localStorage.setItem(FREE_KEY_PREFIX + uid, '1'); } catch (e) {}
  }

  function isRouletteTabVisible() {
    const studio = document.getElementById('mvAvatarStudioModal');
    const segBtn = document.getElementById('mvSegRoulette');
    return Boolean(
      studio && studio.classList.contains('open') &&
      segBtn && segBtn.classList.contains('active')
    );
  }

  function isGachaOverlayOpen() {
    const ov = document.getElementById('mvGachaStageOverlay');
    return Boolean(ov && ov.classList.contains('open'));
  }

  function isGachaCardsPhase() {
    const ov = document.getElementById('mvGachaStageOverlay');
    return Boolean(ov && ov.classList.contains('open') && ov.classList.contains('cards-phase'));
  }

  function injectSummonTutorialDomOnce() {
    if (document.getElementById('mvSummonTutRoot')) return;

    const st = document.createElement('style');
    st.id = 'mvSummonTutStyleV74';
    st.textContent = `
      #mvSummonTutRoot {
        position: fixed; inset: 0; z-index: 880;
        pointer-events: none; display: none; overflow: hidden;
      }
      #mvSummonTutRoot.open { display: block; }
      .mv-stut-shield {
        position: absolute; z-index: 880;
        background: transparent;
        pointer-events: auto;
      }
      #mvStutSpotlight {
        position: absolute; z-index: 881;
        pointer-events: none;
        border-radius: 16px;
        box-shadow:
          0 0 0 9999px rgba(15, 23, 42, 0.48),
          0 0 0 3px #3B82A6,
          0 0 22px rgba(59, 130, 166, 0.45);
        transition:
          left 0.2s cubic-bezier(0.22, 1, 0.36, 1),
          top 0.2s cubic-bezier(0.22, 1, 0.36, 1),
          width 0.2s cubic-bezier(0.22, 1, 0.36, 1),
          height 0.2s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes mvStutPulse {
        0%, 100% { transform: scale(1); opacity: 0.95; }
        50%      { transform: scale(1.03); opacity: 0.45; }
      }
      #mvStutSpotlight::after {
        content: ""; position: absolute; inset: -6px;
        border-radius: inherit;
        border: 2px solid #FBBF24;
        animation: mvStutPulse 1.5s ease-in-out infinite;
        pointer-events: none;
      }
      .mv-stut-bubble {
        position: absolute; z-index: 885;
        width: min(352px, calc(100% - 24px));
        background: #FFFFFF;
        border: 2px solid #3B82A6;
        color: #191F28;
        border-radius: 22px;
        padding: 12px 13px 12px 11px;
        box-shadow: 0 16px 38px rgba(15, 23, 42, 0.26);
        pointer-events: auto;
        transition: top 0.2s cubic-bezier(0.22, 1, 0.36, 1), left 0.2s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .mv-stut-arrow {
        position: absolute;
        width: 12px; height: 12px;
        background: #FFFFFF;
        transform: translateX(-50%) rotate(45deg);
      }
      .mv-stut-arrow.dir-down {
        bottom: -7px;
        border-right: 2px solid #3B82A6;
        border-bottom: 2px solid #3B82A6;
      }
      .mv-stut-arrow.dir-up {
        top: -7px;
        border-left: 2px solid #3B82A6;
        border-top: 2px solid #3B82A6;
      }
      .mv-stut-row {
        display: flex; align-items: center; gap: 11px;
      }
      .mv-stut-mochi-box {
        width: 56px; height: 60px; border-radius: 15px;
        background: #FAF9F6; flex-shrink: 0;
        display: flex; align-items: center; justify-content: center;
        overflow: hidden;
      }
      .mv-stut-mochi {
        width: 100%; height: 100%; object-fit: contain; display: block;
      }
      .mv-stut-head {
        display: flex; align-items: center; justify-content: space-between;
        gap: 8px; margin-bottom: 4px;
      }
      .mv-stut-step-pill {
        display: inline-flex; align-items: center;
        background: #EEF5F9; color: #2C6786;
        font-size: 11px; font-weight: 800;
        padding: 2.5px 8.5px; border-radius: 99px;
      }
      .mv-stut-skip-btn {
        border: none; background: none;
        color: #8B95A1; font-size: 11.5px; font-weight: 700;
        cursor: pointer; padding: 2px 4px;
      }
      .mv-stut-title {
        font-size: 14px; font-weight: 800; color: #191F28;
        margin-bottom: 3px; line-height: 1.32;
      }
      .mv-stut-desc {
        font-size: 12.3px; font-weight: 500; color: #4E5968;
        line-height: 1.46; word-break: keep-all;
      }
      .mv-stut-desc strong { color: #2C6786; font-weight: 800; }
      .mv-stut-done-btn {
        width: 100%; margin-top: 10px;
        border: none; border-radius: 12px;
        background: var(--primary, #3B82A6); color: #FFFFFF;
        font-size: 13px; font-weight: 800;
        padding: 10.5px 14px; cursor: pointer;
        display: none;
      }
      .mv-stut-done-btn:active { transform: scale(0.98); }
      .mv-xp-pack-btn.mv-free-tut-btn {
        background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%) !important;
        color: #FFFFFF !important;
        box-shadow: 0 4px 14px rgba(217, 119, 6, 0.30) !important;
        opacity: 1 !important;
      }
    `;
    document.head.appendChild(st);

    const root = document.createElement('div');
    root.id = 'mvSummonTutRoot';
    root.innerHTML = `
      <div id="mvStutShieldTop" class="mv-stut-shield"></div>
      <div id="mvStutShieldBot" class="mv-stut-shield"></div>
      <div id="mvStutShieldLeft" class="mv-stut-shield"></div>
      <div id="mvStutShieldRight" class="mv-stut-shield"></div>
      <div id="mvStutSpotlight"></div>
      <div id="mvStutBubble" class="mv-stut-bubble">
        <span id="mvStutArrow" class="mv-stut-arrow dir-down"></span>
        <div class="mv-stut-row">
          <div class="mv-stut-mochi-box">
            <img id="mvStutMochiImg" class="mv-stut-mochi" src="./assets/avatar/expr_happy.webp${ASSET_VER}" alt="모찌 코치" />
          </div>
          <div style="flex:1; min-width:0;">
            <div class="mv-stut-head">
              <span id="mvStutStepPill" class="mv-stut-step-pill">가이드 1 / 4</span>
              <button type="button" id="mvStutSkipBtn" class="mv-stut-skip-btn" onclick="window.MadeVocaSummonTutorial.skipTutorial()">건너뛰기</button>
            </div>
            <div id="mvStutTitle" class="mv-stut-title"></div>
            <div id="mvStutDesc" class="mv-stut-desc"></div>
          </div>
        </div>
        <button type="button" id="mvStutDoneBtn" class="mv-stut-done-btn" onclick="window.MadeVocaSummonTutorial.completeTutorial()">튜토리얼 완료</button>
      </div>
    `;
    document.body.appendChild(root);

    ['mvStutShieldTop', 'mvStutShieldBot', 'mvStutShieldLeft', 'mvStutShieldRight'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (typeof window.triggerHaptic === 'function') window.triggerHaptic(10);
        });
      }
    });
  }

  async function ensureTutorialStatusLoaded() {
    const uid = getUid();
    if (!uid) return;
    if (stState.userId !== uid) {
      stState.userId = uid;
      stState.statusLoaded = false;
      stState.active = false;
      stState.step = 0;
      stState.freeTicketClaimed = isLocalFreeClaimed(uid);
      stState.tutorialCompleted = isLocalDone(uid);
    }
    if (stState.statusLoaded) return;
    if (stState.loadingPromise) return stState.loadingPromise;

    stState.loadingPromise = (async () => {
      try {
        if (typeof sb !== 'undefined' && sb) {
          const { data, error } = await sb.rpc('get_my_summon_tutorial_status');
          if (!error && data && data.ok) {
            if (data.freeTicketClaimed) {
              stState.freeTicketClaimed = true;
              markLocalFreeClaimed(uid);
            }
            if (data.tutorialCompleted) {
              stState.tutorialCompleted = true;
              markLocalDone(uid);
            }
          }
        }
      } catch (e) {
      } finally {
        stState.statusLoaded = true;
        stState.loadingPromise = null;
      }
    })();
    return stState.loadingPromise;
  }

  function decorateFreeExchangeButtonIfNeeded() {
    if (!stState.active || stState.step !== 1) return null;
    const btn = document.querySelector('#mvStudioBody .mv-exchange-btn-row .mv-xp-pack-btn:first-child');
    if (!btn) return null;

    const desiredLabel = stState.claimingFree ? '무료 티켓 받는 중...' : '🎁 1장 · 첫 1회 무료';
    const needUpdate = (
      btn.id !== 'mvBtnFreeTutExchange' ||
      !btn.classList.contains('mv-free-tut-btn') ||
      btn.disabled !== stState.claimingFree ||
      btn.textContent.trim() !== desiredLabel
    );

    if (needUpdate) {
      stState.suppressObserver = true;
      btn.id = 'mvBtnFreeTutExchange';
      btn.disabled = stState.claimingFree;
      btn.classList.add('mv-free-tut-btn');
      btn.textContent = desiredLabel;
      btn.onclick = function (ev) {
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        claimFreeTicket();
      };
      setTimeout(() => { stState.suppressObserver = false; }, 0);
    }
    return btn;
  }

  function scrollTargetInsideStudioBody(targetEl) {
    const scrollBox = document.getElementById('mvStudioBody');
    if (!scrollBox || !targetEl || !scrollBox.contains(targetEl)) return false;
    const boxRect = scrollBox.getBoundingClientRect();
    const tRect = targetEl.getBoundingClientRect();
    if (tRect.top < boxRect.top + 10 || tRect.bottom > boxRect.bottom - 10) {
      const offset = (tRect.top - boxRect.top) - (boxRect.height * 0.55) + (tRect.height / 2);
      const nextScroll = Math.max(0, Math.round(scrollBox.scrollTop + offset));
      if (Math.abs(nextScroll - scrollBox.scrollTop) > 4) {
        scrollBox.scrollTop = nextScroll;
        return true;
      }
    }
    return false;
  }

  function getStepMetaAndTarget() {
    if (!stState.active) return null;

    if (stState.step === 1) {
      if (!isRouletteTabVisible() || isGachaOverlayOpen()) return null;
      const freeBtn = decorateFreeExchangeButtonIfNeeded();
      if (!freeBtn) return null;
      return {
        target: freeBtn,
        pad: 6,
        radius: 14,
        stepTxt: '가이드 1 / 4',
        expr: `./assets/avatar/expr_happy.webp${ASSET_VER}`,
        title: '티켓 교환하기 (첫 1회 무료!)',
        desc: '공부해서 모은 가용 XP로 소환 티켓을 바꿀 수 있어. 첫 방문 선물로 <strong>[1장 · 첫 1회 무료]</strong> 버튼을 눌러 티켓을 받아 봐!',
        showDoneBtn: false
      };
    }

    if (stState.step === 2) {
      if (!isRouletteTabVisible() || isGachaOverlayOpen()) return null;
      const oneBtn = document.querySelector('#mvStudioBody .mv-summon-btn.one:not(.ad-mode)');
      if (!oneBtn || oneBtn.disabled) return null;
      return {
        target: oneBtn,
        pad: 6,
        radius: 15,
        stepTxt: '가이드 2 / 4',
        expr: `./assets/avatar/expr_wink.webp${ASSET_VER}`,
        title: '코스튬 1회 소환해 보기!',
        desc: '방금 받은 티켓으로 <strong>[1회 · 티켓 1]</strong> 버튼을 눌러 모자·의상·소품 중 어떤 코스튬이 나올지 뽑아 보자!',
        showDoneBtn: false
      };
    }

    if (stState.step === 3) {
      if (!isGachaCardsPhase()) return null; // 5초 BGM 컷신 재생 중에는 화면을 가리지 않음
      const equipBtn = document.getElementById('mvSingleEquipBtn');
      const cardEl = document.getElementById('mvTarotFront_0');

      if (!stState.equippedInStep3 && (equipBtn || cardEl)) {
        const isAlreadyWorn = Boolean(equipBtn && equipBtn.classList.contains('done'));
        return {
          target: equipBtn || cardEl,
          pad: 7,
          radius: 14,
          stepTxt: '가이드 3 / 4',
          expr: `./assets/avatar/expr_love.webp${ASSET_VER}`,
          title: '뽑은 코스튬 바로 입어보기!',
          desc: isAlreadyWorn
            ? '카드의 <strong>[착용 중]</strong> 버튼을 한 번 터치해 착용 동작을 확인해 보자!'
            : '새 코스튬이 나왔어! <strong>[바로 착용]</strong> 버튼을 누르면 의상실에 가지 않아도 내 캐릭터에게 즉시 입혀져.',
          showDoneBtn: false
        };
      }

      const confirmBtn = document.querySelector('#mvGachaBottomBar button:last-child');
      if (!confirmBtn) return null;
      return {
        target: confirmBtn,
        pad: 6,
        radius: 15,
        stepTxt: '가이드 3 / 4',
        expr: `./assets/avatar/expr_happy.webp${ASSET_VER}`,
        title: '착용 완료! 소환 탭으로 돌아가자',
        desc: '멋지게 갈아입었어! 아래 <strong>[확인]</strong> 버튼을 눌러 마지막 핵심 규칙 하나만 더 확인해 보자.',
        showDoneBtn: false
      };
    }

    if (stState.step === 4) {
      if (!isRouletteTabVisible() || isGachaOverlayOpen()) return null;
      const guarCard = document.querySelector('#mvStudioBody .mv-guarantee-card');
      if (!guarCard) return null;
      return {
        target: guarCard,
        pad: 6,
        radius: 18,
        stepTxt: '가이드 4 / 4',
        expr: `./assets/avatar/expr_happy.webp${ASSET_VER}`,
        title: '중복 10회 모으면 코스튬 확정 소환!',
        desc: '같은 코스튬이 중복으로 나와도 스탬프가 쌓여! <strong>중복 10회</strong>를 채우면 미보유 코스튬을 100% 뽑는 <strong>코스튬 확정 소환</strong>이 열려.',
        showDoneBtn: true
      };
    }

    return null;
  }

  function hideRootOverlay() {
    const rootEl = document.getElementById('mvSummonTutRoot');
    if (rootEl && rootEl.classList.contains('open')) {
      rootEl.classList.remove('open');
      stState.lastRectKey = '';
    }
  }

  function renderSpotlightLayout() {
    injectSummonTutorialDomOnce();
    const rootEl = document.getElementById('mvSummonTutRoot');
    if (!rootEl) return;

    if (window.MadeVocaTutorial && typeof window.MadeVocaTutorial.isActive === 'function' && window.MadeVocaTutorial.isActive()) {
      hideRootOverlay();
      return;
    }

    const rateMd = document.getElementById('mvGachaRateModal');
    if (rateMd && rateMd.classList.contains('open')) {
      hideRootOverlay();
      return;
    }

    const cfg = getStepMetaAndTarget();
    if (!cfg || !cfg.target) {
      hideRootOverlay();
      return;
    }

    scrollTargetInsideStudioBody(cfg.target);
    if (!rootEl.classList.contains('open')) {
      rootEl.classList.add('open');
    }

    // Update text content ONLY when step signature changed (prevents mid-click button destruction)
    const renderSig = `${stState.step}|${stState.equippedInStep3 ? 1 : 0}|${cfg.title}|${cfg.desc}|${cfg.showDoneBtn ? 1 : 0}`;
    if (stState.lastRenderSig !== renderSig) {
      stState.lastRenderSig = renderSig;
      document.getElementById('mvStutStepPill').textContent = cfg.stepTxt;
      document.getElementById('mvStutSkipBtn').style.display = cfg.showDoneBtn ? 'none' : 'inline-block';
      document.getElementById('mvStutMochiImg').src = cfg.expr;
      document.getElementById('mvStutTitle').textContent = cfg.title;
      document.getElementById('mvStutDesc').innerHTML = cfg.desc;
      document.getElementById('mvStutDoneBtn').style.display = cfg.showDoneBtn ? 'block' : 'none';
      stState.lastRectKey = '';
    }

    const zoomVal = parseFloat(document.documentElement.style.zoom || '1') || 1;
    const rootRect = rootEl.getBoundingClientRect();
    const scale = (rootEl.offsetWidth > 0 && rootRect.width > 0)
      ? (rootRect.width / rootEl.offsetWidth)
      : zoomVal;
    const rootW = rootEl.offsetWidth || Math.round((window.innerWidth || 390) / scale);
    const rootH = rootEl.offsetHeight || Math.round((window.innerHeight || 780) / scale);

    const tRect = cfg.target.getBoundingClientRect();
    if (tRect.width < 4 || tRect.height < 4) {
      hideRootOverlay();
      return;
    }

    const pad = cfg.pad || 6;
    const hx = Math.max(4, Math.round((tRect.left - rootRect.left) / scale - pad));
    const hy = Math.max(4, Math.round((tRect.top - rootRect.top) / scale - pad));
    const hw = Math.min(rootW - hx - 4, Math.round(tRect.width / scale + pad * 2));
    const hh = Math.min(rootH - hy - 4, Math.round(tRect.height / scale + pad * 2));

    const rectKey = `${hx},${hy},${hw},${hh},${rootW},${rootH},${renderSig}`;
    if (stState.lastRectKey === rectKey) return;
    stState.lastRectKey = rectKey;

    const sp = document.getElementById('mvStutSpotlight');
    sp.style.left = `${hx}px`;
    sp.style.top = `${hy}px`;
    sp.style.width = `${hw}px`;
    sp.style.height = `${hh}px`;
    sp.style.borderRadius = `${cfg.radius || 16}px`;

    document.getElementById('mvStutShieldTop').style.cssText = `top:0;left:0;width:${rootW}px;height:${hy}px;`;
    document.getElementById('mvStutShieldBot').style.cssText = `top:${hy + hh}px;left:0;width:${rootW}px;height:${Math.max(0, rootH - hy - hh)}px;`;
    document.getElementById('mvStutShieldLeft').style.cssText = `top:${hy}px;left:0;width:${hx}px;height:${hh}px;`;
    document.getElementById('mvStutShieldRight').style.cssText = `top:${hy}px;left:${hx + hw}px;width:${Math.max(0, rootW - hx - hw)}px;height:${hh}px;`;

    const bubble = document.getElementById('mvStutBubble');
    const arrow = document.getElementById('mvStutArrow');
    const bW = bubble.offsetWidth || Math.min(352, rootW - 24);
    const bH = bubble.offsetHeight || 136;

    const spaceAbove = hy - 14;
    const spaceBelow = rootH - (hy + hh) - 14;
    const placeAbove = (spaceAbove >= bH + 10) || (spaceAbove > spaceBelow);

    let bTop = placeAbove ? (hy - bH - 13) : (hy + hh + 13);
    bTop = Math.max(12, Math.min(rootH - bH - 12, bTop));

    const targetCenterX = hx + hw / 2;
    let bLeft = Math.round(targetCenterX - bW / 2);
    bLeft = Math.max(12, Math.min(rootW - bW - 12, bLeft));

    bubble.style.top = `${bTop}px`;
    bubble.style.left = `${bLeft}px`;

    const arrowX = Math.max(24, Math.min(bW - 24, Math.round(targetCenterX - bLeft)));
    const nextArrowCls = 'mv-stut-arrow ' + (placeAbove ? 'dir-down' : 'dir-up');
    if (arrow.className !== nextArrowCls) arrow.className = nextArrowCls;
    arrow.style.left = `${arrowX}px`;
  }

  function scheduleRender() {
    if (stState.rafId) return;
    stState.rafId = requestAnimationFrame(() => {
      stState.rafId = null;
      renderSpotlightLayout();
    });
  }

  async function tryStartSummonTutorialIfFirstVisit() {
    if (!isRouletteTabVisible()) {
      scheduleRender();
      return;
    }
    await ensureTutorialStatusLoaded();
    if (stState.tutorialCompleted) {
      scheduleRender();
      return;
    }
    if (!stState.active) {
      stState.active = true;
      stState.equippedInStep3 = false;
      if (!stState.freeTicketClaimed) {
        stState.step = 1;
      } else {
        const hasOneBtn = Boolean(document.querySelector('#mvStudioBody .mv-summon-btn.one:not(.ad-mode):not(:disabled)'));
        stState.step = hasOneBtn ? 2 : 4;
      }
      playTutSfx('COACH_POP');
    }
    scheduleRender();
  }

  async function claimFreeTicket() {
    if (stState.claimingFree) return;
    const uid = getUid();
    stState.claimingFree = true;
    decorateFreeExchangeButtonIfNeeded();
    scheduleRender();

    try {
      const { data, error } = await sb.rpc('claim_free_tutorial_summon_ticket');
      if (error) {
        const msg = String(error.message || error.code || '');
        if (msg.includes('PGRST202') || msg.includes('claim_free_tutorial_summon_ticket')) {
          console.warn('[MadeVoca Summon Tutorial RPC]', msg); if (typeof window.showToast === 'function') window.showToast('무료 티켓 지급을 준비하고 있어요. 잠시 후 다시 시도해 주세요.');
          return;
        }
        throw error;
      }

      stState.freeTicketClaimed = true;
      markLocalFreeClaimed(uid);

      const nextTickets = Math.max(1, Number(data && data.tickets) || 1);
      playTutSfx('TICKET');
      stState.step = 2;

      if (typeof window.applyAvatarServerSnapshot === 'function') {
        window.applyAvatarServerSnapshot({ tickets: nextTickets });
      }
      const scrollBox = document.getElementById('mvStudioBody');
      if (scrollBox) scrollBox.scrollTop = 0;

      if (typeof window.showToast === 'function') {
        window.showToast(
          (data && data.alreadyClaimed)
            ? '이미 첫 무료 티켓을 수령하여 소환 단계로 이동합니다.'
            : '🎁 첫 소환 튜토리얼 무료 티켓 +1장 지급 완료!'
        );
      }
    } catch (err) {
      console.warn('[MadeVoca Summon Tutorial Error]', err); if (typeof window.showToast === 'function') window.showToast('무료 티켓 지급 중 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      stState.claimingFree = false;
      scheduleRender();
    }
  }

  async function finalizeSummonTutorial(playGold) {
    const uid = getUid();
    stState.active = false;
    stState.step = 0;
    stState.tutorialCompleted = true;
    stState.lastRenderSig = '';
    stState.lastRectKey = '';
    markLocalDone(uid);

    hideRootOverlay();

    if (playGold) {
      playTutSfx('GOLD');
      if (typeof window.showToast === 'function') {
        window.showToast('🎉 코스튬 소환 가이드 완료! 자유롭게 모찌를 꾸며 보세요.');
      }
    }

    try {
      if (typeof sb !== 'undefined' && sb && uid) {
        await sb.rpc('complete_my_summon_tutorial');
      }
    } catch (e) {}

    if (typeof window.isAvatarStudioOpen === 'function' && window.isAvatarStudioOpen() && isRouletteTabVisible() && typeof window.switchAvatarStudioMode === 'function') {
      window.switchAvatarStudioMode('ROULETTE');
    }
  }

  function installSummonTutorialHooks() {
    injectSummonTutorialDomOnce();

    if (typeof window.setupUserView === 'function' && !window.setupUserView.__stutPrewarmHooked) {
      const origSetup = window.setupUserView;
      window.setupUserView = function () {
        const r = origSetup.apply(this, arguments);
        ensureTutorialStatusLoaded();
        return r;
      };
      window.setupUserView.__stutPrewarmHooked = true;
    }

    if (typeof window.openAvatarStudio === 'function' && !window.openAvatarStudio.__stutHooked) {
      const origOpen = window.openAvatarStudio;
      window.openAvatarStudio = async function () {
        ensureTutorialStatusLoaded();
        const r = await origOpen.apply(this, arguments);
        setTimeout(tryStartSummonTutorialIfFirstVisit, 75);
        return r;
      };
      window.openAvatarStudio.__stutHooked = true;
    }

    if (typeof window.switchAvatarStudioMode === 'function' && !window.switchAvatarStudioMode.__stutHooked) {
      const origSwitch = window.switchAvatarStudioMode;
      window.switchAvatarStudioMode = function () {
        const r = origSwitch.apply(this, arguments);
        window.switchAvatarStudioTab = window.switchAvatarStudioMode;
        setTimeout(tryStartSummonTutorialIfFirstVisit, 45);
        return r;
      };
      window.switchAvatarStudioMode.__stutHooked = true;
      window.switchAvatarStudioTab = window.switchAvatarStudioMode;
    }

    if (typeof window.closeAvatarStudio === 'function' && !window.closeAvatarStudio.__stutHooked) {
      const origClose = window.closeAvatarStudio;
      window.closeAvatarStudio = function () {
        const r = origClose.apply(this, arguments);
        hideRootOverlay();
        return r;
      };
      window.closeAvatarStudio.__stutHooked = true;
    }

    if (typeof window.spinMascotRoulette === 'function' && !window.spinMascotRoulette.__stutHooked) {
      const origSpin = window.spinMascotRoulette;
      window.spinMascotRoulette = async function (spinCount) {
        const advancingFromStep2 = (stState.active && stState.step === 2 && Number(spinCount) === 1);
        if (advancingFromStep2) {
          stState.step = 3;
          stState.equippedInStep3 = false;
          hideRootOverlay();
        }
        try {
          return await origSpin.apply(this, arguments);
        } finally {
          if (advancingFromStep2 && !isGachaOverlayOpen()) {
            stState.step = 2;
          }
          setTimeout(scheduleRender, 80);
        }
      };
      window.spinMascotRoulette.__stutHooked = true;
    }

    if (window.MadeVocaGacha) {
      if (typeof window.MadeVocaGacha.equipDirectItem === 'function' && !window.MadeVocaGacha.equipDirectItem.__stutHooked) {
        const origEq = window.MadeVocaGacha.equipDirectItem;
        window.MadeVocaGacha.equipDirectItem = function () {
          const r = origEq.apply(this, arguments);
          if (stState.active && stState.step === 3 && !stState.equippedInStep3) {
            stState.equippedInStep3 = true;
            playTutSfx('COACH_POP');
            setTimeout(scheduleRender, 45);
          }
          return r;
        };
        window.MadeVocaGacha.equipDirectItem.__stutHooked = true;
      }

      if (typeof window.MadeVocaGacha.closeStage === 'function' && !window.MadeVocaGacha.closeStage.__stutHooked) {
        const origCloseStage = window.MadeVocaGacha.closeStage;
        window.MadeVocaGacha.closeStage = function (silent) {
          const shouldGoStep4 = (stState.active && stState.step === 3 && !silent);
          const r = origCloseStage.apply(this, arguments);
          if (shouldGoStep4) {
            stState.step = 4;
            if (typeof window.switchAvatarStudioMode === 'function') {
              window.switchAvatarStudioMode('ROULETTE');
            }
            playTutSfx('COACH_POP');
            setTimeout(scheduleRender, 85);
          }
          return r;
        };
        window.MadeVocaGacha.closeStage.__stutHooked = true;
      }
    }

    const obs = new MutationObserver((mutations) => {
      if (stState.suppressObserver) return;
      const rootEl = document.getElementById('mvSummonTutRoot');
      let relevant = false;
      for (let i = 0; i < mutations.length; i++) {
        const t = mutations[i].target;
        if (rootEl && t && (t === rootEl || rootEl.contains(t))) continue;
        relevant = true;
        break;
      }
      if (!relevant) return;

      if (stState.active) {
        scheduleRender();
      } else if (isRouletteTabVisible() && !stState.tutorialCompleted) {
        tryStartSummonTutorialIfFirstVisit();
      }
    });
    obs.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class']
    });

    window.addEventListener('resize', () => {
      stState.lastRectKey = '';
      scheduleRender();
    });
    document.addEventListener('scroll', scheduleRender, true);

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && stState.active && stState.step === 4 && !isGachaOverlayOpen()) {
        ev.stopPropagation();
        finalizeSummonTutorial(true);
      }
    }, true);
  }

  window.MadeVocaSummonTutorial = {
    claimFreeTicket,
    completeTutorial: function () { return finalizeSummonTutorial(true); },
    skipTutorial: function () { return finalizeSummonTutorial(false); },
    startManualReplay: async function () {
      await ensureTutorialStatusLoaded();
      if (typeof window.isAvatarStudioOpen === 'function' && window.isAvatarStudioOpen() && typeof window.switchAvatarStudioMode === 'function') {
        await window.switchAvatarStudioMode('ROULETTE');
      }
      stState.active = true;
      stState.equippedInStep3 = false;
      stState.lastRenderSig = '';
      stState.lastRectKey = '';
      if (!stState.freeTicketClaimed) {
        stState.step = 1;
      } else {
        const hasOneBtn = Boolean(document.querySelector('#mvStudioBody .mv-summon-btn.one:not(.ad-mode):not(:disabled)'));
        stState.step = hasOneBtn ? 2 : 4;
      }
      playTutSfx('COACH_POP');
      setTimeout(scheduleRender, 60);
    },
    isActive: function () { return Boolean(stState.active); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installSummonTutorialHooks);
  } else {
    installSummonTutorialHooks();
  }
})();
