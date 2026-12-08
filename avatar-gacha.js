// ============================================================================
// 메이드보카 (MadeVoca) 6종 전용 셀 애니메이션 가챠 엔진 (avatar-gacha.js v10)
// - [등급(일반~레어 / 엘리트 / 전설) × 횟수(1회 / 10회)] 6종 전용 MP4 직결 재생
// - 어설픈 중간 코드 런웨이 제거 -> 영상 100% 화이트아웃 순간 결과 슬롯 즉시 전개
// - 10연차 고속 딜링 타격음 + 엘리트·전설 당첨 슬롯 하이라이트 발광 연출
// ============================================================================
(function () {
  'use strict';

  const RARITY_RANK = { COMMON: 1, UNCOMMON: 2, RARE: 3, ELITE: 4, LEGEND: 5 };

  const GACHA_RARITY_STYLE = {
    COMMON:   { name: '일반',   hex: '#94A3B8', light: '#F3F1EC', dark: '#475569' },
    UNCOMMON: { name: '고급',   hex: '#3B82A6', light: '#EEF5F9', dark: '#2C6786' },
    RARE:     { name: '레어',   hex: '#0284C7', light: '#E0F2FE', dark: '#0369A1' },
    ELITE:    { name: '엘리트', hex: '#8B5CF6', light: '#F5F3FF', dark: '#6D28D9' },
    LEGEND:   { name: '전설',   hex: '#EAB308', light: '#FEF9C3', dark: '#A16207' }
  };

  const SLOT_LABEL = { hat: '모자', outfit: '의상', hand: '소품', bg: '배경' };

  // [최고 등급 × 1회/10회] 6종 전용 영상 매핑 (실수로 .mp4.mp4로 올린 경우까지 자동 폴백 지원)
  function getVideoCandidates(bestRarity, isTen) {
    const tierKey = bestRarity === 'LEGEND' ? 'legend' : (bestRarity === 'ELITE' ? 'elite' : 'normal');
    const cnt = isTen ? '10' : '1';
    const altCnt = isTen ? '1' : '10';
    return [
      `./gacha-${tierKey}-${cnt}.mp4`,
      `./gacha-${tierKey}-${cnt}.mp4.mp4`,
      `./gacha-${tierKey}-${altCnt}.mp4`,
      `./gacha-normal-${cnt}.mp4`,
      './gacha-intro.mp4'
    ];
  }

  let audioCtxInstance = null;
  let activeTimers = [];
  let gachaSession = null;

  function esc(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function isSoundOn() {
    return typeof soundEnabled === 'undefined' ? true : Boolean(soundEnabled);
  }

  function getAudioCtx() {
    if (!isSoundOn()) return null;
    try {
      if (!audioCtxInstance) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtxInstance = new Ctx();
      }
      if (audioCtxInstance && audioCtxInstance.state === 'suspended') {
        audioCtxInstance.resume().catch(() => {});
      }
      return audioCtxInstance;
    } catch (e) {
      return null;
    }
  }

  function haptic(msOrPattern) {
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(msOrPattern);
  }

  function playToneSeq(freqs, dur, waveType, stepGap) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const gap = stepGap || 0.055;
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = waveType || 'triangle';
        const t = now + idx * gap;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.10, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + (dur || 0.28));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + (dur || 0.28) + 0.02);
      });
    } catch (e) {}
  }

  function clearAllTimers() {
    activeTimers.forEach((t) => clearTimeout(t));
    activeTimers = [];
  }

  function scheduleTimer(fn, ms) {
    const id = setTimeout(fn, ms);
    activeTimers.push(id);
    return id;
  }

  function injectGachaStageOnce() {
    if (document.getElementById('mvGachaStageStyleV10')) return;

    const st = document.createElement('style');
    st.id = 'mvGachaStageStyleV10';
    st.textContent = `
      .mv-gacha-overlay {
        position: fixed; inset: 0; z-index: 760 !important;
        background: #FAF9F6;
        display: none; flex-direction: column; justify-content: space-between;
        padding: calc(14px + env(safe-area-inset-top, 0px)) 16px calc(18px + var(--safe-bottom, 0px));
        color: var(--text-main, #191F28); overflow: hidden; user-select: none;
      }
      .mv-gacha-overlay.open { display: flex; animation: mvGachaFadeIn 0.16s ease-out; }
      .mv-gacha-overlay.cards-phase {
        background: radial-gradient(circle at 50% 22%, #FFFFFF 0%, #FAF9F6 58%, #EFECE4 100%);
      }
      @keyframes mvGachaFadeIn { from { opacity: 0; } to { opacity: 1; } }

      .mv-cutscene-video-wrap {
        position: absolute; inset: 0; z-index: 2;
        display: flex; align-items: center; justify-content: center;
        background: #FAF9F6; overflow: hidden;
      }
      #mvGachaCutsceneVideo {
        width: 100%; height: 100%; max-width: 480px;
        object-fit: cover; background: #FAF9F6;
        display: block; opacity: 1; visibility: visible;
        transform: translateZ(0); -webkit-transform: translateZ(0);
      }

      /* 영상 화이트아웃과 100% 이음새 없이 맞물리는 순백색 블룸 레이어 */
      .mv-gacha-flash {
        position: absolute; inset: 0; z-index: 15; pointer-events: none;
        background: #FFFFFF; opacity: 0;
        transition: opacity 0.36s ease-out;
      }
      .mv-gacha-flash.hold-white {
        opacity: 1;
        transition: opacity 0.12s ease-in;
      }

      .mv-gacha-topbar {
        position: relative; z-index: 16; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; justify-content: space-between; align-items: center; min-height: 36px;
      }
      .mv-gacha-pill {
        background: rgba(25, 31, 40, 0.52); backdrop-filter: blur(8px);
        padding: 6px 12px; border-radius: 99px; font-size: 12px; font-weight: 800; color: #FFFFFF;
      }
      .mv-gacha-overlay.cards-phase .mv-gacha-pill {
        background: #FFFFFF; color: #475569;
        border: 1px solid rgba(25,31,40,0.08);
        box-shadow: 0 4px 14px rgba(25,31,40,0.05);
      }
      .mv-gacha-skip-btn {
        background: rgba(25, 31, 40, 0.56); border: none; backdrop-filter: blur(8px);
        color: #FFFFFF; padding: 7px 14px; border-radius: 99px;
        font-size: 12px; font-weight: 800; cursor: pointer;
        display: inline-flex; align-items: center; gap: 4px;
      }
      .mv-gacha-skip-btn:active { transform: scale(0.96); }

      .mv-gacha-center-stage {
        position: relative; z-index: 8; flex: 1; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        overflow-y: auto; overflow-x: hidden; padding: 6px 0;
      }

      .mv-tarot-stage { width: 100%; display: none; flex-direction: column; align-items: center; gap: 10px; }
      .mv-tarot-stage.show { display: flex; }
      .mv-tarot-grid-single { display: flex; justify-content: center; width: 100%; padding: 4px 0; }
      .mv-tarot-grid-ten { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; width: 100%; }

      @keyframes mvSlotPopIn {
        0%   { opacity: 0; transform: translateY(14px) scale(0.86); }
        68%  { opacity: 1; transform: translateY(-3px) scale(1.03); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes mvLegendGlowPulse {
        0%, 100% { box-shadow: 0 0 0 1.5px #FACC15, 0 4px 18px rgba(250, 204, 21, 0.36); }
        50%      { box-shadow: 0 0 0 3px #FDE047, 0 6px 26px rgba(245, 158, 11, 0.62); }
      }
      @keyframes mvEliteGlowPulse {
        0%, 100% { box-shadow: 0 0 0 1.5px #A78BFA, 0 4px 16px rgba(139, 92, 246, 0.28); }
        50%      { box-shadow: 0 0 0 2.5px #C4B5FD, 0 6px 22px rgba(139, 92, 246, 0.50); }
      }

      .mv-result-slot {
        background: #FFFFFF; border-radius: 14px; cursor: pointer;
        border: 1.8px solid rgba(25,31,40,0.10);
        box-shadow: 0 4px 14px rgba(25,31,40,0.05);
        display: flex; flex-direction: column; align-items: center; justify-content: space-between;
        padding: 5px 4px; opacity: 0;
        animation: mvSlotPopIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        transition: transform 0.12s ease, border-color 0.15s ease, background 0.15s ease;
      }
      .mv-result-slot:active { transform: scale(0.95); }
      .mv-result-slot.single-size { width: 228px; height: 306px; border-radius: 22px; padding: 14px 13px 12px; }
      .mv-result-slot.ten-size { width: 100%; aspect-ratio: 3 / 4.28; }

      .mv-result-slot.rar-RARE {
        border-color: #38BDF8;
        box-shadow: 0 0 12px rgba(56,189,248,0.20);
      }
      .mv-result-slot.rar-ELITE {
        border-color: #8B5CF6;
        background: linear-gradient(180deg, #FAF5FF 0%, #FFFFFF 100%);
        animation: mvSlotPopIn 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards, mvEliteGlowPulse 1.8s ease-in-out infinite;
      }
      .mv-result-slot.rar-LEGEND {
        border-color: #F59E0B;
        background: linear-gradient(180deg, #FFFBEB 0%, #FFFFFF 100%);
        animation: mvSlotPopIn 0.34s cubic-bezier(0.22, 1, 0.36, 1) forwards, mvLegendGlowPulse 1.5s ease-in-out infinite;
      }
      .mv-result-slot.equipped-card {
        border-color: var(--primary, #3B82A6) !important;
        background: var(--primary-soft, #EEF5F9) !important;
      }

      .mv-tarot-badge-top { width: 100%; display: flex; justify-content: space-between; align-items: center; }
      .mv-tarot-rar-dot { width: 6.5px; height: 6.5px; border-radius: 50%; flex-shrink: 0; }
      .mv-result-slot.single-size .mv-tarot-rar-dot { width: 8.5px; height: 8.5px; }
      .mv-tarot-tag {
        font-size: 7.5px; font-weight: 800; padding: 1px 4px; border-radius: 4px;
        background: var(--primary-soft, #EEF5F9); color: var(--primary-dark, #2C6786);
      }
      .mv-tarot-tag.dup { background: #F3F1EC; color: #8B95A1; }
      .mv-tarot-tag.high-new { background: #FEF3C7; color: #B45309; }
      .mv-result-slot.single-size .mv-tarot-tag { font-size: 10.5px; padding: 2px 7px; border-radius: 6px; }
      .mv-tarot-thumb-box { flex: 1; display: flex; align-items: center; justify-content: center; width: 100%; min-height: 0; }
      .mv-tarot-item-title {
        font-size: 8.5px; font-weight: 700; color: #191F28; text-align: center;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%;
      }
      .mv-result-slot.single-size .mv-tarot-item-title { font-size: 15px; font-weight: 800; margin-top: 2px; }
      .mv-tarot-sub-prog { font-size: 7.5px; font-weight: 800; color: #8B95A1; }
      .mv-tarot-sub-prog.done { color: #B45309; }
      .mv-result-slot.single-size .mv-tarot-sub-prog { font-size: 11.5px; margin-bottom: 2px; color: var(--primary-dark, #2C6786); }

      .mv-tarot-equip-mini {
        margin-top: 8px; width: 100%; padding: 9px 10px; border: none; border-radius: 10px;
        background: var(--primary, #3B82A6); color: #FFFFFF; font-size: 12px; font-weight: 800; cursor: pointer;
      }
      .mv-tarot-equip-mini.done { background: #F3F1EC; color: #6B7684; }

      #mvGachaSpecialExtras { width: 100%; display: none; flex-direction: column; gap: 8px; }
      #mvGachaSpecialExtras.show { display: flex; animation: mvSlotPopIn 0.28s ease-out forwards; }
      .mv-extra-clean-card {
        background: #FFFFFF; border-radius: 16px; padding: 11px 13px;
        display: flex; align-items: center; gap: 11px;
        box-shadow: 0 4px 18px rgba(25,31,40,0.05); border: 1.5px solid rgba(59,130,166,0.28);
      }
      .mv-extra-clean-card.unlock { border-color: #EAB308; background: #FFFDF5; }
      .mv-unlock-equip-btn {
        border: none; border-radius: 9px; padding: 7px 11px;
        background: var(--primary, #3B82A6); color: #FFFFFF; font-size: 11.5px; font-weight: 800; cursor: pointer; white-space: nowrap;
      }
      .mv-unlock-equip-btn.done { background: #F3F1EC; color: #6B7684; }

      .mv-gacha-hint-sub { font-size: 11px; font-weight: 700; color: #8B95A1; text-align: center; }
      .mv-gacha-bottombar {
        position: relative; z-index: 16; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; gap: 8px; min-height: 48px; align-items: center;
      }
      .mv-gacha-cta-btn {
        flex: 1; padding: 13.5px 14px; border-radius: 14px; border: none;
        font-size: 14px; font-weight: 800; cursor: pointer;
      }
      .mv-gacha-cta-btn.primary { background: var(--primary, #3B82A6); color: #FFFFFF; }
      .mv-gacha-cta-btn.ghost { background: #ECE9E1; color: #191F28; }
    `;
    document.head.appendChild(st);

    const skipArrowSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>';

    const ov = document.createElement('div');
    ov.id = 'mvGachaStageOverlay';
    ov.className = 'mv-gacha-overlay';
    ov.innerHTML = `
      <div id="mvCutsceneVideoWrap" class="mv-cutscene-video-wrap">
        <video id="mvGachaCutsceneVideo" playsinline webkit-playsinline preload="auto"></video>
      </div>
      <div id="mvGachaFlash" class="mv-gacha-flash"></div>

      <div class="mv-gacha-topbar">
        <div class="mv-gacha-pill" id="mvGachaTopStatusPill">소환 중</div>
        <button type="button" id="mvGachaSkipBtn" class="mv-gacha-skip-btn" onclick="window.MadeVocaGacha.skipToCards()">
          <span>건너뛰기</span>${skipArrowSvg}
        </button>
      </div>

      <div class="mv-gacha-center-stage">
        <div id="mvTarotStage" class="mv-tarot-stage">
          <div id="mvTarotCardsHost" style="width:100%;"></div>
          <div id="mvTarotTenTapHint" class="mv-gacha-hint-sub" style="display:none;">카드를 터치하면 해당 파츠가 바로 착용됩니다</div>
          <div id="mvGachaSpecialExtras"></div>
        </div>
      </div>

      <div class="mv-gacha-bottombar" id="mvGachaBottomBar"></div>
    `;
    document.body.appendChild(ov);
  }

  function getBestRarityAcrossAll(results, bonusRewards, unlockedBgs) {
    let best = 'COMMON';
    [].concat(results || [], bonusRewards || [], unlockedBgs || []).forEach((r) => {
      if (r && (RARITY_RANK[r.rarity] || 1) > (RARITY_RANK[best] || 1)) best = r.rarity;
    });
    return best;
  }

  function getConcisePartTitle(res, eng) {
    if (eng && eng.CATALOG_MAP && eng.CATALOG_MAP[res.itemId]) {
      return eng.CATALOG_MAP[res.itemId].shortName || eng.CATALOG_MAP[res.itemId].itemName;
    }
    return res.itemName || '';
  }

  function getConciseThemeName(res, eng) {
    if (eng && eng.THEME_MAP && res.themeKey && eng.THEME_MAP[res.themeKey]) {
      return eng.THEME_MAP[res.themeKey].shortName || eng.THEME_MAP[res.themeKey].name;
    }
    return res.themeName || '';
  }

  function resolveItemSlot(itemId, eng) {
    if (eng && eng.CATALOG_MAP && eng.CATALOG_MAP[itemId]) {
      return eng.CATALOG_MAP[itemId].slot;
    }
    if (!itemId) return '';
    if (itemId.endsWith('_hat')) return 'hat';
    if (itemId.endsWith('_outfit')) return 'outfit';
    if (itemId.endsWith('_hand')) return 'hand';
    if (itemId.endsWith('_bg')) return 'bg';
    return '';
  }

  function transitionWhiteoutToResults() {
    if (!gachaSession || gachaSession.phase === 'CARDS') return;
    const flashEl = document.getElementById('mvGachaFlash');
    if (flashEl) flashEl.classList.add('hold-white');

    scheduleTimer(() => {
      enterFinalSummaryGrid();
      scheduleTimer(() => {
        if (flashEl) flashEl.classList.remove('hold-white');
      }, 60);
    }, 110);
  }

  // 1) 소환 시작: [최고 등급 × 1회/10회] 6종 전용 MP4 재생 -> 화이트아웃 직결
  function playSummonSequence(results, opts) {
    injectGachaStageOnce();
    clearAllTimers();

    const list = Array.isArray(results) ? results : [];
    if (list.length === 0) return;

    const options = opts || {};
    const bonusRewards = Array.isArray(options.bonusRewards) ? options.bonusRewards : [];
    const unlockedBgs = Array.isArray(options.unlockedBackgrounds)
      ? options.unlockedBackgrounds
      : (Array.isArray(options.unlockedCostumes) ? options.unlockedCostumes : []);
    const bestRarity = getBestRarityAcrossAll(list, bonusRewards, unlockedBgs);
    const isTen = list.length > 1;

    gachaSession = {
      results: list,
      bonusRewards,
      unlockedBackgrounds: unlockedBgs,
      bestRarity,
      refundedTickets: Number(options.refundedTickets) || 0,
      dupStamp: Number(options.dupStamp) || 0,
      remainingTickets: Number(options.remainingTickets) || 0,
      onEquip: typeof options.onEquip === 'function' ? options.onEquip : null,
      onAgain: typeof options.onAgain === 'function' ? options.onAgain : null,
      onClose: typeof options.onClose === 'function' ? options.onClose : null,
      equippedSnapshot: { ...(options.equipped || {}) },
      phase: 'VIDEO',
      extrasRevealed: false
    };

    const ov = document.getElementById('mvGachaStageOverlay');
    const vidWrap = document.getElementById('mvCutsceneVideoWrap');
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    const flashEl = document.getElementById('mvGachaFlash');
    const tarotStage = document.getElementById('mvTarotStage');
    const extrasEl = document.getElementById('mvGachaSpecialExtras');
    const tapHintEl = document.getElementById('mvTarotTenTapHint');
    const skipBtn = document.getElementById('mvGachaSkipBtn');
    const bottomBar = document.getElementById('mvGachaBottomBar');
    const topPill = document.getElementById('mvGachaTopStatusPill');

    ov.classList.remove('cards-phase');
    if (flashEl) flashEl.classList.remove('hold-white');
    tarotStage.classList.remove('show');
    if (tapHintEl) tapHintEl.style.display = 'none';
    if (extrasEl) { extrasEl.classList.remove('show'); extrasEl.innerHTML = ''; }

    vidWrap.style.display = 'flex';
    skipBtn.style.display = 'inline-flex';
    bottomBar.innerHTML = '';
    topPill.innerText = isTen ? '10회 소환' : '1회 소환';

    ov.classList.add('open');
    haptic(bestRarity === 'LEGEND' ? [22, 30, 28] : (bestRarity === 'ELITE' ? [18, 22] : 14));

    const candidates = getVideoCandidates(bestRarity, isTen);
    let candIdx = 0;
    let transitioned = false;

    const finishVideoIntoCards = () => {
      if (transitioned || !gachaSession) return;
      transitioned = true;
      try {
        videoEl.pause();
        videoEl.onended = null;
        videoEl.onerror = null;
        videoEl.ontimeupdate = null;
      } catch (e) {}
      transitionWhiteoutToResults();
    };

    videoEl.onended = finishVideoIntoCards;
    videoEl.ontimeupdate = function () {
      // 영상 마지막 100% 화이트아웃 구간(종료 0.18초 전)에서 끊김 없이 결과창으로 바통 터치
      if (videoEl.duration && videoEl.duration > 1 && (videoEl.duration - videoEl.currentTime) <= 0.18) {
        finishVideoIntoCards();
      }
    };

    const tryPlayCandidate = () => {
      if (!gachaSession || transitioned) return;
      if (candIdx >= candidates.length) {
        finishVideoIntoCards();
        return;
      }
      const srcUrl = candidates[candIdx++];
      videoEl.onerror = tryPlayCandidate;
      videoEl.playsInline = true;
      videoEl.setAttribute('playsinline', '');
      videoEl.setAttribute('webkit-playsinline', '');
      videoEl.muted = !isSoundOn();
      videoEl.src = srcUrl;
      try { videoEl.load(); } catch (e) {}

      const p = videoEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (!gachaSession || transitioned) return;
          videoEl.muted = true;
          videoEl.play().catch(tryPlayCandidate);
        });
      }
    };

    tryPlayCandidate();
    // 네트워크 지연 안전 타이머 (최대 8초)
    scheduleTimer(() => {
      if (gachaSession && gachaSession.phase === 'VIDEO') finishVideoIntoCards();
    }, 8000);
  }

  // 2) 건너뛰기: 영상 재생 중 언제든 화이트아웃과 함께 즉시 결과 슬롯 표시
  function skipToCards() {
    if (!gachaSession) return;
    clearAllTimers();
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    if (videoEl) {
      try {
        videoEl.pause();
        videoEl.onended = null;
        videoEl.onerror = null;
        videoEl.ontimeupdate = null;
      } catch (e) {}
    }
    if (gachaSession.phase !== 'CARDS') {
      transitionWhiteoutToResults();
    }
  }

  // 3) 최종 결과 슬롯 전개 (1회 단독 중앙 카드 vs 10회 5x2 그리드 + 고등급 당첨 타격음)
  function enterFinalSummaryGrid() {
    if (!gachaSession) return;
    gachaSession.phase = 'CARDS';

    const eng = window.MadeVocaAvatar;
    const ov = document.getElementById('mvGachaStageOverlay');
    const vidWrap = document.getElementById('mvCutsceneVideoWrap');
    const tarotStage = document.getElementById('mvTarotStage');
    const host = document.getElementById('mvTarotCardsHost');
    const skipBtn = document.getElementById('mvGachaSkipBtn');
    const topPill = document.getElementById('mvGachaTopStatusPill');

    ov.classList.add('cards-phase');
    if (vidWrap) vidWrap.style.display = 'none';
    tarotStage.classList.add('show');
    skipBtn.style.display = 'none';

    const stamp = Math.max(0, Math.min(4, gachaSession.dupStamp));
    topPill.innerHTML = `중복 스탬프 <strong>${stamp}/5</strong> · 남은 티켓 <strong>${gachaSession.remainingTickets}</strong>`;

    const list = gachaSession.results;
    const isSingle = (list.length === 1);

    const cardsHtml = list.map((res, idx) => {
      const rStyle = GACHA_RARITY_STYLE[res.rarity] || GACHA_RARITY_STYLE.COMMON;
      const rRank = RARITY_RANK[res.rarity] || 1;
      const slotKey = res.slot || resolveItemSlot(res.itemId, eng);
      const slotKor = SLOT_LABEL[slotKey] || '파츠';
      const pCnt = Math.min(3, Math.max(1, Number(res.themePartCount != null ? res.themePartCount : 1)));
      const isCodexDone = (pCnt >= 3);

      const tagLabel = isSingle
        ? `${res.isDuplicate ? '중복' : 'NEW'} · ${rStyle.name} ${slotKor}`
        : (res.isDuplicate ? '중복' : (rRank >= 4 ? rStyle.name : slotKor));
      const tagClass = res.isDuplicate ? 'dup' : (rRank >= 4 ? 'high-new' : '');
      const tagHtml = `<span class="mv-tarot-tag ${tagClass}">${esc(tagLabel)}</span>`;

      const thumbSz = isSingle ? 124 : 45;
      const centerVisualHtml = (eng && typeof eng.renderPartThumb === 'function')
        ? eng.renderPartThumb(res.itemId, thumbSz)
        : '';

      const themeShort = getConciseThemeName(res, eng);
      const subProgText = isSingle
        ? (isCodexDone ? `${themeShort} 3/3 완성` : `${themeShort} ${pCnt}/3`)
        : `${pCnt}/3`;
      const conciseTitle = getConcisePartTitle(res, eng);

      const isAlreadyEq = (gachaSession.equippedSnapshot[slotKey] === res.itemId);
      const singleActionBtn = isSingle
        ? `<button type="button" id="mvSingleEquipBtn" class="mv-tarot-equip-mini ${isAlreadyEq ? 'done' : ''}" onclick="event.stopPropagation(); window.MadeVocaGacha.equipDirectItem('${res.itemId}', 'mvSingleEquipBtn', ${idx})">${isAlreadyEq ? '착용 중' : '바로 착용'}</button>`
        : '';

      return `
        <div class="mv-result-slot ${isSingle ? 'single-size' : 'ten-size'} rar-${res.rarity} ${isAlreadyEq ? 'equipped-card' : ''}" id="mvTarotFront_${idx}" style="animation-delay:${(idx * 0.045).toFixed(3)}s;" onclick="window.MadeVocaGacha.onClickTarotCard(${idx})">
          <div class="mv-tarot-badge-top">
            <span class="mv-tarot-rar-dot" style="background:${rStyle.hex};" title="${rStyle.name}"></span>
            ${tagHtml}
          </div>
          <div class="mv-tarot-thumb-box">${centerVisualHtml}</div>
          <div style="width:100%; text-align:center;">
            <div class="mv-tarot-sub-prog ${isCodexDone ? 'done' : ''}">${esc(subProgText)}</div>
            <div class="mv-tarot-item-title">${esc(conciseTitle)}</div>
            ${singleActionBtn}
          </div>
        </div>
      `;
    }).join('');

    host.innerHTML = `<div class="${isSingle ? 'mv-tarot-grid-single' : 'mv-tarot-grid-ten'}">${cardsHtml}</div>`;
    renderGachaBottomButtons();

    // 결과 슬롯 타격감 효과음 & 고등급 당첨 축하 팡파르
    const bestRank = RARITY_RANK[gachaSession.bestRarity] || 1;
    if (bestRank >= 5) {
      playToneSeq([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.36, 'triangle', 0.055);
      haptic([20, 25, 35]);
      if (typeof window.fireConfetti === 'function') window.fireConfetti(true);
    } else if (bestRank >= 4) {
      playToneSeq([523.25, 659.25, 880.0, 1174.66], 0.30, 'triangle', 0.055);
      haptic([16, 24]);
    } else {
      playToneSeq(isSingle ? [523.25, 659.25] : [440, 523.25, 659.25, 783.99], 0.22, 'triangle', 0.05);
      haptic(12);
    }

    scheduleTimer(revealSpecialExtrasIfNeeded, isSingle ? 160 : 380);
  }

  function revealSpecialExtrasIfNeeded() {
    if (!gachaSession || gachaSession.extrasRevealed) return;
    gachaSession.extrasRevealed = true;

    const eng = window.MadeVocaAvatar;
    const extrasEl = document.getElementById('mvGachaSpecialExtras');
    const tapHintEl = document.getElementById('mvTarotTenTapHint');
    if (tapHintEl && gachaSession.results.length > 1) {
      tapHintEl.style.display = 'block';
    }
    if (!extrasEl) return;

    let html = '';

    (gachaSession.bonusRewards || []).forEach((b, bIdx) => {
      const thumb = (eng && typeof eng.renderPartThumb === 'function') ? eng.renderPartThumb(b.itemId, 46) : '';
      const cTitle = getConcisePartTitle(b, eng);
      const tShort = getConciseThemeName(b, eng);
      const pCnt = Math.min(3, Math.max(1, Number(b.themePartCount) || 1));
      const btnId = `mvBonusPartBtn_${bIdx}`;
      html += `
        <div class="mv-extra-clean-card">
          <div style="flex-shrink:0;">${thumb}</div>
          <div style="flex:1; min-width:0; text-align:left;">
            <div style="font-size:11px; font-weight:800; color:var(--primary, #3B82A6);">중복 5회 보너스 · 미보유 확정</div>
            <div style="font-size:13.5px; font-weight:800; color:#191F28; margin-top:2px;">${esc(cTitle)} <span style="font-size:11.5px; color:#8B95A1; font-weight:700;">(${esc(tShort)} ${pCnt}/3)</span></div>
          </div>
          <button type="button" id="${btnId}" class="mv-unlock-equip-btn" onclick="window.MadeVocaGacha.equipDirectItem('${b.itemId}', '${btnId}', -1)">착용</button>
        </div>
      `;
    });

    (gachaSession.unlockedBackgrounds || []).forEach((u, uIdx) => {
      const bgThumb = (eng && typeof eng.renderPartThumb === 'function') ? eng.renderPartThumb(u.itemId, 52) : '';
      const tShort = getConciseThemeName(u, eng);
      const bgTitle = getConcisePartTitle(u, eng);
      const btnId = `mvUnlockBgBtn_${uIdx}`;
      html += `
        <div class="mv-extra-clean-card unlock">
          <div style="flex-shrink:0;">${bgThumb}</div>
          <div style="flex:1; min-width:0; text-align:left;">
            <div style="font-size:11px; font-weight:800; color:#B45309;">${esc(tShort)} 도감 3/3 완성 보상</div>
            <div style="font-size:13.5px; font-weight:800; color:#191F28; margin-top:2px;">${esc(bgTitle)} 배경 무료 해금</div>
          </div>
          <button type="button" id="${btnId}" class="mv-unlock-equip-btn" onclick="window.MadeVocaGacha.equipDirectItem('${u.itemId}', '${btnId}', -1)">배경 적용</button>
        </div>
      `;
    });

    if (gachaSession.refundedTickets > 0) {
      html += `
        <div class="mv-extra-clean-card">
          <div style="flex:1; text-align:left;">
            <div style="font-size:12.5px; font-weight:800; color:var(--primary-dark, #2C6786);">전체 파츠 수집 완료 · 티켓 +${gachaSession.refundedTickets} 환급</div>
          </div>
        </div>
      `;
    }

    if (html) {
      extrasEl.innerHTML = html;
      extrasEl.classList.add('show');
      playToneSeq([523.25, 659.25, 783.99, 1046.5], 0.40);
      if ((gachaSession.unlockedBackgrounds || []).length > 0 && typeof window.fireConfetti === 'function') {
        window.fireConfetti(true);
      }
    }
  }

  function flipAllTarotCards() {
    if (gachaSession && gachaSession.phase !== 'CARDS') {
      transitionWhiteoutToResults();
    }
  }

  function onClickTarotCard(idx) {
    if (!gachaSession || gachaSession.phase !== 'CARDS') return;
    const res = gachaSession.results[idx];
    if (!res || !res.itemId) return;
    equipDirectItem(res.itemId, gachaSession.results.length === 1 ? 'mvSingleEquipBtn' : null, idx);
  }

  function equipDirectItem(itemId, btnDomId, cardIdx) {
    if (!gachaSession || !itemId) return;
    const eng = window.MadeVocaAvatar;
    const slotKey = resolveItemSlot(itemId, eng);
    const isOnesie = Boolean(eng && typeof eng.isOnesieOutfit === 'function' && slotKey === 'outfit' && eng.isOnesieOutfit(itemId));
    const hadOnesie = Boolean(eng && typeof eng.isOnesieOutfit === 'function' && slotKey === 'hat' && gachaSession.equippedSnapshot.outfit && eng.isOnesieOutfit(gachaSession.equippedSnapshot.outfit));

    if (slotKey) {
      gachaSession.equippedSnapshot[slotKey] = itemId;
      if (isOnesie) delete gachaSession.equippedSnapshot.hat;
      if (hadOnesie) delete gachaSession.equippedSnapshot.outfit;
    }

    gachaSession.results.forEach((r, idx) => {
      const fEl = document.getElementById('mvTarotFront_' + idx);
      if (!fEl) return;
      const rSlot = r.slot || resolveItemSlot(r.itemId, eng);
      if (rSlot === slotKey) {
        fEl.classList.toggle('equipped-card', r.itemId === itemId && (cardIdx === idx || cardIdx === -1));
      } else if ((isOnesie && rSlot === 'hat') || (hadOnesie && rSlot === 'outfit')) {
        fEl.classList.remove('equipped-card');
      }
    });

    if (btnDomId) {
      const btn = document.getElementById(btnDomId);
      if (btn) {
        btn.classList.add('done');
        btn.innerText = slotKey === 'bg' ? '적용됨' : '착용됨';
      }
    }
    haptic(12);
    if (gachaSession.onEquip) gachaSession.onEquip(itemId);
  }

  function renderGachaBottomButtons() {
    const bar = document.getElementById('mvGachaBottomBar');
    if (!bar || !gachaSession) return;

    const total = gachaSession.results.length;
    const needTickets = total === 10 ? 10 : 1;
    const canAgain = (gachaSession.remainingTickets >= needTickets) && Boolean(gachaSession.onAgain);
    bar.innerHTML = `
      ${canAgain ? `<button type="button" class="mv-gacha-cta-btn primary" onclick="window.MadeVocaGacha.spinAgain(${needTickets})">${needTickets}회 더 소환</button>` : ''}
      <button type="button" class="mv-gacha-cta-btn ${canAgain ? 'ghost' : 'primary'}" onclick="window.MadeVocaGacha.closeStage()">확인</button>
    `;
  }

  function spinAgain(count) {
    if (!gachaSession || !gachaSession.onAgain) return;
    const againFn = gachaSession.onAgain;
    closeStage(true);
    againFn(count);
  }

  function closeStage(silent) {
    clearAllTimers();
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    if (videoEl) {
      try {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      } catch (e) {}
    }
    const flashEl = document.getElementById('mvGachaFlash');
    if (flashEl) flashEl.classList.remove('hold-white');
    const ov = document.getElementById('mvGachaStageOverlay');
    if (ov) ov.classList.remove('open', 'cards-phase');

    const cb = gachaSession && gachaSession.onClose;
    gachaSession = null;
    if (!silent && typeof cb === 'function') cb();
  }

  if (!document.__mvGachaEscHooked) {
    document.__mvGachaEscHooked = true;
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      const ov = document.getElementById('mvGachaStageOverlay');
      if (ov && ov.classList.contains('open')) {
        e.stopPropagation();
        if (gachaSession && gachaSession.phase === 'CARDS') closeStage();
        else skipToCards();
      }
    }, true);
  }

  window.MadeVocaGacha = {
    playSummonSequence,
    skipToCards,
    flipAllTarotCards,
    onClickTarotCard,
    equipDirectItem,
    spinAgain,
    closeStage,
    isOpen: function () {
      const ov = document.getElementById('mvGachaStageOverlay');
      return Boolean(ov && ov.classList.contains('open'));
    }
  };
})();
