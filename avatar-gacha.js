// ============================================================================
// 메이드보카 (MadeVoca) 9조각 코스튬 퍼즐 & 단판 배경 소환 연출 엔진 (avatar-gacha.js v4)
// - 등급별 실사 컷신(.mp4) -> 실사 타로 카드(tarot_back.webp) 3D 오픈
// - [코스튬 조각 #1~#9 + 실시간 퍼즐 진행도] & [배경 단판 즉시 해금] 구분 연출
// - [🎁 중복 5개 달성: 미보유 조각 확정 보너스 카드] & [👑 9/9 완성: 일체형 코스튬 오픈 쇼케이스]
// ============================================================================
(function () {
  'use strict';

  const RARITY_RANK = { COMMON: 1, UNCOMMON: 2, RARE: 3, ELITE: 4, LEGEND: 5 };

  const GACHA_RARITY_STYLE = {
    COMMON:   { name: '일반',   hex: '#94A3B8', light: '#F1F5F9', dark: '#334155', flash: '#E2E8F0' },
    UNCOMMON: { name: '고급',   hex: '#34D399', light: '#DCFCE7', dark: '#065F46', flash: '#D1FAE5' },
    RARE:     { name: '레어',   hex: '#38BDF8', light: '#E0F2FE', dark: '#075985', flash: '#E0F2FE' },
    ELITE:    { name: '엘리트', hex: '#C084FC', light: '#F3E8FF', dark: '#581C87', flash: '#F3E8FF' },
    LEGEND:   { name: '전설',   hex: '#FBBF24', light: '#FEF3C7', dark: '#78350F', flash: '#FEF08A' }
  };

  const CUTSCENE_SOURCES = {
    NORMAL: [encodeURI('./일반-레어 등급용.mp4'), './gacha-normal.mp4'],
    ELITE:  [encodeURI('./엘리트 등급용.mp4'), './gacha-elite.mp4'],
    LEGEND: [encodeURI('./전설 등급용.mp4'), './gacha-legend.mp4']
  };

  let audioCtxInstance = null;
  let activeTimers = [];
  let gachaSession = null;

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
    if (typeof window.triggerHaptic === 'function') {
      window.triggerHaptic(msOrPattern);
    }
  }

  function playSummonStartChime(rarityKey) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = (RARITY_RANK[rarityKey] >= 5)
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : [392.0, 523.25, 659.25, 783.99];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.08;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.09, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.46);
      });
    } catch (e) {}
  }

  function playCardFlipSound(rarityKey) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const rank = RARITY_RANK[rarityKey] || 1;
      const base = rank >= 5 ? 880 : (rank === 4 ? 740 : (rank === 3 ? 659.25 : 523.25));
      const seq = rank >= 4 ? [base, base * 1.25, base * 1.5, base * 2] : [base, base * 1.25];
      seq.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = rank >= 4 ? 'triangle' : 'sine';
        const t = now + idx * 0.05;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.29);
      });
    } catch (e) {}
  }

  function playGrandUnlockFanfare() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.065;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.13, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.56);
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

  // --------------------------------------------------------------------------
  // 풀스크린 비디오 컷신 & 타로 카드 & 5중복 확정 보너스 / 9조각 해금 쇼케이스 DOM 주입
  // --------------------------------------------------------------------------
  function injectGachaStageOnce() {
    if (document.getElementById('mvGachaStageStyleV4')) return;

    const st = document.createElement('style');
    st.id = 'mvGachaStageStyleV4';
    st.textContent = `
      .mv-gacha-overlay {
        position: fixed; inset: 0; z-index: 650;
        background: radial-gradient(circle at 50% 35%, #191636 0%, #0B0F22 60%, #050711 100%);
        display: none; flex-direction: column; justify-content: space-between;
        padding: calc(14px + env(safe-area-inset-top, 0px)) 14px calc(18px + var(--safe-bottom, 0px));
        color: #F8FAFC; overflow: hidden; user-select: none;
      }
      .mv-gacha-overlay.open { display: flex; animation: mvGachaFadeIn 0.24s ease-out; }
      @keyframes mvGachaFadeIn { from { opacity: 0; } to { opacity: 1; } }

      .mv-cutscene-video-wrap {
        position: absolute; inset: 0; z-index: 2;
        display: flex; align-items: center; justify-content: center;
        background: #050711;
      }
      #mvGachaCutsceneVideo {
        width: 100%; height: 100%; max-width: 480px;
        object-fit: cover; background: #050711;
      }

      .mv-gacha-flash {
        position: absolute; inset: 0; z-index: 9; pointer-events: none;
        background: #FFFFFF; opacity: 0; transition: opacity 0.55s ease-out;
      }
      .mv-gacha-flash.bang { opacity: 0.96; transition: none; }

      .mv-gacha-topbar {
        position: relative; z-index: 10; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; justify-content: space-between; align-items: center; min-height: 36px;
      }
      .mv-gacha-pill {
        background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(250, 204, 21, 0.42);
        backdrop-filter: blur(8px); padding: 6px 12px; border-radius: 99px;
        font-size: 11.5px; font-weight: 800; color: #FDE68A;
        display: inline-flex; align-items: center; gap: 6px;
      }
      .mv-gacha-skip-btn {
        background: rgba(15, 23, 42, 0.74); border: 1px solid rgba(255, 255, 255, 0.32);
        backdrop-filter: blur(8px); color: #FFFFFF;
        padding: 7px 14px; border-radius: 99px; font-size: 12px; font-weight: 800;
        cursor: pointer; transition: transform 0.12s ease;
      }
      .mv-gacha-skip-btn:active { transform: scale(0.94); }

      .mv-gacha-center-stage {
        position: relative; z-index: 6; flex: 1; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        overflow-y: auto; padding: 6px 0;
      }
      .mv-tarot-stage {
        width: 100%; display: none; flex-direction: column; align-items: center; gap: 10px;
        animation: mvGachaFadeIn 0.30s ease-out;
      }
      .mv-tarot-stage.show { display: flex; }

      /* 타로 카드 그리드 (1회 대형 / 10회 5×2) */
      .mv-tarot-grid-single {
        display: flex; justify-content: center; align-items: center;
        width: 100%; padding: 4px 0;
      }
      .mv-tarot-grid-ten {
        display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px;
        width: 100%; padding: 2px;
      }
      @media (max-width: 370px) {
        .mv-tarot-grid-ten { gap: 4.5px; }
      }

      @keyframes mvCardDealIn {
        from { opacity: 0; transform: translateY(20px) scale(0.88); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .mv-tarot-slot {
        perspective: 950px; cursor: pointer;
        opacity: 0; animation: mvCardDealIn 0.36s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      .mv-tarot-slot.single-size { width: 224px; height: 312px; }
      .mv-tarot-slot.ten-size { width: 100%; aspect-ratio: 3 / 4.35; }

      .mv-tarot-inner {
        position: relative; width: 100%; height: 100%;
        transform-style: preserve-3d;
        transition: transform 0.56s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .mv-tarot-slot.flipped .mv-tarot-inner {
        transform: rotateY(180deg);
      }

      .mv-tarot-face {
        position: absolute; inset: 0; border-radius: 13px;
        backface-visibility: hidden; -webkit-backface-visibility: hidden;
        overflow: hidden; display: flex; flex-direction: column;
        align-items: center; justify-content: space-between;
      }
      .mv-tarot-slot.single-size .mv-tarot-face { border-radius: 20px; }

      .mv-tarot-back {
        background: #0B1026;
        border: 1.5px solid rgba(250, 204, 21, 0.55);
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
      }
      .mv-tarot-back img {
        width: 100%; height: 100%; object-fit: cover; display: block;
      }
      .mv-tarot-slot.aura-UNCOMMON:not(.flipped) .mv-tarot-back {
        border-color: #34D399; box-shadow: 0 0 12px rgba(52, 211, 153, 0.45);
      }
      .mv-tarot-slot.aura-RARE:not(.flipped) .mv-tarot-back {
        border-color: #38BDF8; box-shadow: 0 0 15px rgba(56, 189, 248, 0.65);
      }
      .mv-tarot-slot.aura-ELITE:not(.flipped) .mv-tarot-back {
        border-color: #C084FC; box-shadow: 0 0 20px rgba(192, 132, 252, 0.82);
      }
      @keyframes mvLegendPulse {
        0%, 100% { box-shadow: 0 0 18px rgba(251, 191, 36, 0.8), 0 0 32px rgba(245, 158, 11, 0.45); }
        50% { box-shadow: 0 0 30px rgba(253, 224, 71, 1), 0 0 48px rgba(251, 191, 36, 0.85); }
      }
      .mv-tarot-slot.aura-LEGEND:not(.flipped) .mv-tarot-back {
        border: 2px solid #FDE047;
        animation: mvLegendPulse 1.15s ease-in-out infinite;
      }

      .mv-tarot-front {
        transform: rotateY(180deg);
        background: linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%);
        color: #191F28; padding: 5px 4px 5px;
        border: 2px solid #CBD5E1;
      }
      .mv-tarot-slot.single-size .mv-tarot-front {
        padding: 13px 13px 12px;
      }
      .mv-tarot-front.rar-UNCOMMON { border-color: #34D399; background: linear-gradient(180deg, #F0FDF4 0%, #FFFFFF 65%); }
      .mv-tarot-front.rar-RARE { border-color: #38BDF8; background: linear-gradient(180deg, #E0F2FE 0%, #FFFFFF 65%); box-shadow: 0 6px 18px rgba(56,189,248,0.28); }
      .mv-tarot-front.rar-ELITE { border-color: #C084FC; background: linear-gradient(180deg, #F3E8FF 0%, #FFFFFF 65%); box-shadow: 0 6px 22px rgba(192,132,252,0.40); }
      .mv-tarot-front.rar-LEGEND { border-color: #FBBF24; background: linear-gradient(180deg, #FEF3C7 0%, #FFFBEB 55%, #FFFFFF 100%); box-shadow: 0 8px 28px rgba(251,191,36,0.55); }

      @keyframes mvHoloSweep {
        0% { transform: translateX(-140%) skewX(-22deg); }
        100% { transform: translateX(240%) skewX(-22deg); }
      }
      .mv-holo-sheen {
        position: absolute; inset: 0; pointer-events: none;
        background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.68) 50%, transparent 100%);
        width: 55%; transform: translateX(-140%) skewX(-22deg);
      }
      .mv-tarot-front.rar-LEGEND .mv-holo-sheen,
      .mv-tarot-front.rar-ELITE .mv-holo-sheen {
        animation: mvHoloSweep 2.5s ease-in-out infinite;
      }

      .mv-tarot-badge-top {
        width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 2px;
      }
      .mv-tarot-rar-pill {
        font-size: 8px; font-weight: 900; padding: 1.5px 4.5px; border-radius: 99px;
      }
      .mv-tarot-slot.single-size .mv-tarot-rar-pill {
        font-size: 11px; padding: 3px 9px;
      }
      .mv-tarot-new-tag {
        font-size: 7.5px; font-weight: 900; padding: 1px 4px; border-radius: 5px;
        background: #EF4444; color: #FFFFFF; white-space: nowrap;
      }
      .mv-tarot-new-tag.bg-win { background: #0284C7; }
      .mv-tarot-new-tag.dup { background: #64748B; }
      .mv-tarot-slot.single-size .mv-tarot-new-tag {
        font-size: 10.5px; padding: 2.5px 7px; border-radius: 7px;
      }

      .mv-tarot-thumb-box {
        flex: 1; display: flex; align-items: center; justify-content: center;
        gap: 10px; width: 100%; min-height: 0;
      }
      .mv-tarot-piece-prog {
        display: inline-block; font-size: 8px; font-weight: 900;
        padding: 1px 5px; border-radius: 99px;
        background: #EEF2FF; color: #3730A3; margin-bottom: 2px;
      }
      .mv-tarot-piece-prog.done {
        background: #FEF3C7; color: #92400E; border: 1px solid #FBBF24;
      }
      .mv-tarot-slot.single-size .mv-tarot-piece-prog {
        font-size: 11px; padding: 2.5px 9px; margin-bottom: 4px;
      }

      .mv-tarot-item-title {
        font-size: 9px; font-weight: 800; color: #191F28; text-align: center;
        line-height: 1.18; word-break: keep-all; width: 100%;
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
      }
      .mv-tarot-slot.single-size .mv-tarot-item-title {
        font-size: 14.5px; margin-top: 2px;
      }
      .mv-tarot-equip-mini {
        margin-top: 6px; width: 100%; padding: 7.5px 10px; border: none; border-radius: 10px;
        background: #3B82A6; color: #FFFFFF; font-size: 12px; font-weight: 800; cursor: pointer;
      }
      .mv-tarot-equip-mini.done { background: #0F172A; color: #FDE047; }

      /* 5중복 미보유 확정 보너스 & 9/9 코스튬 오픈 쇼케이스 박스 */
      #mvGachaSpecialExtras {
        width: 100%; display: none; flex-direction: column; gap: 8px;
      }
      #mvGachaSpecialExtras.show {
        display: flex; animation: mvCardDealIn 0.36s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .mv-pity-bonus-card {
        background: linear-gradient(135deg, rgba(30, 41, 59, 0.95) 0%, rgba(15, 23, 42, 0.96) 100%);
        border: 1.5px solid #38BDF8; border-radius: 16px;
        padding: 10px 12px; display: flex; align-items: center; gap: 11px;
        box-shadow: 0 6px 20px rgba(56, 189, 248, 0.25);
      }
      .mv-unlock-grand-card {
        background: linear-gradient(135deg, #451A03 0%, #78350F 50%, #1E1B4B 100%);
        border: 2px solid #FDE047; border-radius: 18px;
        padding: 12px 13px; display: flex; align-items: center; gap: 12px;
        box-shadow: 0 8px 26px rgba(251, 191, 36, 0.42);
      }
      .mv-unlock-equip-btn {
        margin-top: 6px; border: none; border-radius: 9px; padding: 6px 11px;
        background: #FDE047; color: #0F172A; font-size: 11.5px; font-weight: 900;
        cursor: pointer;
      }
      .mv-unlock-equip-btn.done {
        background: #FFFFFF; color: #0F766E;
      }

      .mv-gacha-bottombar {
        position: relative; z-index: 10; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; gap: 8px; min-height: 48px; align-items: center; justify-content: center;
      }
      .mv-gacha-cta-btn {
        flex: 1; padding: 13.5px 14px; border-radius: 15px; border: none;
        font-size: 14px; font-weight: 800; cursor: pointer;
        transition: transform 0.12s ease;
      }
      .mv-gacha-cta-btn:active:not(:disabled) { transform: scale(0.97); }
      .mv-gacha-cta-btn.gold {
        background: linear-gradient(90deg, #F59E0B 0%, #FBBF24 50%, #D97706 100%);
        color: #0F172A; box-shadow: 0 6px 20px rgba(245, 158, 11, 0.38);
      }
      .mv-gacha-cta-btn.ghost {
        background: rgba(255, 255, 255, 0.14); color: #F8FAFC;
        border: 1px solid rgba(255, 255, 255, 0.24);
      }
    `;
    document.head.appendChild(st);

    const ov = document.createElement('div');
    ov.id = 'mvGachaStageOverlay';
    ov.className = 'mv-gacha-overlay';
    ov.innerHTML = `
      <div id="mvCutsceneVideoWrap" class="mv-cutscene-video-wrap">
        <video id="mvGachaCutsceneVideo" playsinline webkit-playsinline preload="auto"></video>
      </div>
      <div id="mvGachaFlash" class="mvGachaFlash mv-gacha-flash"></div>

      <div class="mv-gacha-topbar">
        <div class="mv-gacha-pill" id="mvGachaTopStatusPill">✦ 별빛 퍼즐 & 배경 소환</div>
        <button type="button" id="mvGachaSkipBtn" class="mv-gacha-skip-btn" onclick="window.MadeVocaGacha.skipToCards()">SKIP ▸▸</button>
      </div>

      <div class="mv-gacha-center-stage">
        <div id="mvTarotStage" class="mv-tarot-stage">
          <div id="mvTarotCardsHost" style="width:100%;"></div>
          <div id="mvGachaSpecialExtras"></div>
        </div>
      </div>

      <div class="mv-gacha-bottombar" id="mvGachaBottomBar"></div>
    `;
    document.body.appendChild(ov);
  }

  function getBestRarityAcrossAll(results, bonusRewards, unlockedCostumes) {
    let best = 'COMMON';
    const checkArr = [].concat(results || [], bonusRewards || [], unlockedCostumes || []);
    checkArr.forEach((r) => {
      if (r && (RARITY_RANK[r.rarity] || 1) > (RARITY_RANK[best] || 1)) {
        best = r.rarity;
      }
    });
    return best;
  }

  function getVideoCandidatesForRarity(rarityKey) {
    if (rarityKey === 'LEGEND') return CUTSCENE_SOURCES.LEGEND;
    if (rarityKey === 'ELITE') return CUTSCENE_SOURCES.ELITE;
    return CUTSCENE_SOURCES.NORMAL;
  }

  function triggerScreenFlash(colorHex) {
    const flashEl = document.getElementById('mvGachaFlash');
    if (!flashEl) return;
    flashEl.style.background = colorHex || '#FFFFFF';
    flashEl.classList.add('bang');
    setTimeout(() => flashEl.classList.remove('bang'), 70);
  }

  // --------------------------------------------------------------------------
  // 메인 소환 연출 시작
  // --------------------------------------------------------------------------
  function playSummonSequence(results, opts) {
    injectGachaStageOnce();
    clearAllTimers();

    const list = Array.isArray(results) ? results : [];
    if (list.length === 0) return;

    const options = opts || {};
    const bonusRewards = Array.isArray(options.bonusRewards) ? options.bonusRewards : [];
    const unlockedCostumes = Array.isArray(options.unlockedCostumes) ? options.unlockedCostumes : [];
    const bestRarity = getBestRarityAcrossAll(list, bonusRewards, unlockedCostumes);
    const rStyle = GACHA_RARITY_STYLE[bestRarity] || GACHA_RARITY_STYLE.COMMON;

    gachaSession = {
      results: list,
      bonusRewards,
      unlockedCostumes,
      bestRarity,
      refundedTickets: Number(options.refundedTickets) || 0,
      dupStamp: Number(options.dupStamp) || 0,
      remainingTickets: Number(options.remainingTickets) || 0,
      ownedPieceMap: options.ownedPieceMap || {},
      onEquip: typeof options.onEquip === 'function' ? options.onEquip : null,
      onAgain: typeof options.onAgain === 'function' ? options.onAgain : null,
      onClose: typeof options.onClose === 'function' ? options.onClose : null,
      equippedSnapshot: { ...(options.equipped || {}) },
      phase: 'VIDEO',
      flippedSet: new Set(),
      extrasRevealed: false
    };

    const ov = document.getElementById('mvGachaStageOverlay');
    const vidWrap = document.getElementById('mvCutsceneVideoWrap');
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    const tarotStage = document.getElementById('mvTarotStage');
    const extrasEl = document.getElementById('mvGachaSpecialExtras');
    const skipBtn = document.getElementById('mvGachaSkipBtn');
    const bottomBar = document.getElementById('mvGachaBottomBar');
    const topPill = document.getElementById('mvGachaTopStatusPill');

    tarotStage.classList.remove('show');
    if (extrasEl) { extrasEl.classList.remove('show'); extrasEl.innerHTML = ''; }
    vidWrap.style.display = 'flex';
    skipBtn.style.display = 'inline-block';
    bottomBar.innerHTML = '';
    topPill.innerText = list.length === 10 ? '✦ 10연속 코스튬 조각 · 배경 소환' : '✦ 코스튬 조각 · 배경 소환';

    ov.classList.add('open');
    playSummonStartChime(bestRarity);
    haptic(18);

    const candidates = getVideoCandidatesForRarity(bestRarity);
    let candIdx = 0;
    let transitioned = false;

    const finishCutsceneIntoCards = (autoFlipAll) => {
      if (transitioned || !gachaSession) return;
      transitioned = true;
      try {
        videoEl.pause();
        videoEl.onended = null;
        videoEl.onerror = null;
        videoEl.ontimeupdate = null;
      } catch (e) {}
      triggerScreenFlash(rStyle.flash);
      if ((RARITY_RANK[bestRarity] || 1) >= 4) haptic([35, 25, 60]);
      enterTarotCardsStage(Boolean(autoFlipAll));
    };

    videoEl.onended = function () { finishCutsceneIntoCards(false); };
    videoEl.ontimeupdate = function () {
      if (videoEl.duration && videoEl.duration > 1 && (videoEl.duration - videoEl.currentTime) <= 0.18) {
        finishCutsceneIntoCards(false);
      }
    };

    const tryPlayCandidate = () => {
      if (!gachaSession || transitioned) return;
      if (candIdx >= candidates.length) {
        scheduleTimer(() => finishCutsceneIntoCards(false), 360);
        return;
      }
      const srcUrl = candidates[candIdx++];
      videoEl.onerror = function () { tryPlayCandidate(); };
      videoEl.src = srcUrl;
      videoEl.currentTime = 0;
      videoEl.muted = !isSoundOn();

      const p = videoEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (!gachaSession || transitioned) return;
          videoEl.muted = true;
          videoEl.play().catch(() => { tryPlayCandidate(); });
        });
      }
    };

    tryPlayCandidate();

    scheduleTimer(() => {
      if (gachaSession && gachaSession.phase === 'VIDEO') {
        finishCutsceneIntoCards(false);
      }
    }, 12500);
  }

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
      const rStyle = GACHA_RARITY_STYLE[gachaSession.bestRarity] || GACHA_RARITY_STYLE.COMMON;
      triggerScreenFlash(rStyle.flash);
      enterTarotCardsStage(true);
    } else {
      flipAllTarotCards();
    }
  }

  // --------------------------------------------------------------------------
  // 타로 카드 덱 전개 (코스튬 조각 #1~#9 + 단판 배경 구분 표시)
  // --------------------------------------------------------------------------
  function enterTarotCardsStage(autoFlipImmediately) {
    if (!gachaSession) return;
    gachaSession.phase = 'CARDS';

    const eng = window.MadeVocaAvatar;
    const tarotBackUrl = (eng && typeof eng.getTarotBackUrl === 'function')
      ? eng.getTarotBackUrl()
      : './assets/avatar/tarot_back.webp';

    const vidWrap = document.getElementById('mvCutsceneVideoWrap');
    const tarotStage = document.getElementById('mvTarotStage');
    const host = document.getElementById('mvTarotCardsHost');
    const skipBtn = document.getElementById('mvGachaSkipBtn');
    const topPill = document.getElementById('mvGachaTopStatusPill');

    if (vidWrap) vidWrap.style.display = 'none';
    tarotStage.classList.add('show');
    skipBtn.style.display = 'none';

    const stamp = Math.max(0, Math.min(4, gachaSession.dupStamp));
    topPill.innerHTML = `♻️ 중복 구제 <strong>${stamp} / 5</strong> &nbsp;·&nbsp; 🎟️ 잔여 <strong>${gachaSession.remainingTickets}장</strong>`;

    const list = gachaSession.results;
    const isSingle = (list.length === 1);

    const cardsHtml = list.map((res, idx) => {
      const rStyle = GACHA_RARITY_STYLE[res.rarity] || GACHA_RARITY_STYLE.COMMON;
      const isPiece = (res.slot === 'piece');
      const pNo = Number(res.pieceNo) || 1;
      const pCnt = Math.min(9, Math.max(1, Number(res.themePieceCount) || 1));

      let rightBadgeHtml = '';
      if (res.isDuplicate) {
        rightBadgeHtml = `<span class="mv-tarot-new-tag dup">중복+1</span>`;
      } else if (isPiece) {
        rightBadgeHtml = `<span class="mv-tarot-new-tag">조각 #${pNo}</span>`;
      } else {
        rightBadgeHtml = `<span class="mv-tarot-new-tag bg-win">🌅 배경완성</span>`;
      }

      // 1회 소환에서 조각을 뽑았을 때는 우측에 실시간 3×3 미니 퍼즐 보드를 함께 렌더링!
      let centerVisualHtml = '';
      if (isSingle && isPiece && eng && typeof eng.renderPuzzleBoard === 'function') {
        const pieceArr = gachaSession.ownedPieceMap[res.themeKey] || [pNo];
        centerVisualHtml = `
          ${eng.renderPartThumb(res.itemId, 86)}
          ${eng.renderPuzzleBoard(res.themeKey, pieceArr, 82)}
        `;
      } else {
        const thumbSz = isSingle ? 124 : 44;
        centerVisualHtml = (eng && typeof eng.renderPartThumb === 'function')
          ? eng.renderPartThumb(res.itemId, thumbSz)
          : '';
      }

      const progBadgeHtml = isPiece
        ? `<div class="mv-tarot-piece-prog ${pCnt >= 9 ? 'done' : ''}">${pCnt >= 9 ? '👑 9/9 완성!' : `🧩 ${pCnt}/9 수집`}</div>`
        : `<div class="mv-tarot-piece-prog done">🌅 즉시 장착 가능</div>`;

      // 단일 뽑기에서 배경이 나왔거나 방금 9/9 코스튬이 완성되었으면 바로 착용 버튼 제공!
      let singleActionBtn = '';
      if (isSingle) {
        if (!isPiece) {
          const isBgEq = (gachaSession.equippedSnapshot.bg === res.itemId);
          singleActionBtn = `<button type="button" id="mvSingleEquipBtn" class="mv-tarot-equip-mini ${isBgEq ? 'done' : ''}" onclick="event.stopPropagation(); window.MadeVocaGacha.equipDirectItem('${res.itemId}', 'mvSingleEquipBtn')">${isBgEq ? '배경 적용 중 ✓' : '🌅 바로 배경 적용'}</button>`;
        } else if (pCnt >= 9) {
          const cosId = `${res.themeKey}_costume`;
          const isCosEq = (gachaSession.equippedSnapshot.costume === cosId);
          singleActionBtn = `<button type="button" id="mvSingleEquipBtn" class="mv-tarot-equip-mini ${isCosEq ? 'done' : ''}" onclick="event.stopPropagation(); window.MadeVocaGacha.equipDirectItem('${cosId}', 'mvSingleEquipBtn')">${isCosEq ? '코스튬 착용 중 ✓' : '👗 완성 코스튬 입기'}</button>`;
        }
      }

      const shortTitle = isPiece
        ? (isSingle ? res.itemName : `${res.themeName} #${pNo}`)
        : res.itemName;

      const delaySec = (idx * 0.055).toFixed(3);

      return `
        <div class="mv-tarot-slot ${isSingle ? 'single-size' : 'ten-size'} aura-${res.rarity}" id="mvTarotCard_${idx}" style="animation-delay:${delaySec}s;" onclick="window.MadeVocaGacha.onClickTarotCard(${idx})">
          <div class="mv-tarot-inner">
            <div class="mv-tarot-face mv-tarot-back">
              <img src="${tarotBackUrl}" alt="타로 카드">
            </div>
            <div class="mv-tarot-face mv-tarot-front rar-${res.rarity}">
              <div class="mv-holo-sheen"></div>
              <div class="mv-tarot-badge-top">
                <span class="mv-tarot-rar-pill" style="background:${rStyle.light}; color:${rStyle.dark};">${rStyle.name}</span>
                ${rightBadgeHtml}
              </div>
              <div class="mv-tarot-thumb-box">${centerVisualHtml}</div>
              <div style="width:100%; text-align:center;">
                ${progBadgeHtml}
                <div class="mv-tarot-item-title">${esc(shortTitle)}</div>
                ${singleActionBtn}
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    host.innerHTML = `<div class="${isSingle ? 'mv-tarot-grid-single' : 'mv-tarot-grid-ten'}">${cardsHtml}</div>`;
    renderGachaBottomButtons();

    if (isSingle || autoFlipImmediately) {
      scheduleTimer(() => {
        if (isSingle) flipSingleCard(0);
        else flipAllTarotCards();
      }, isSingle ? 300 : 110);
    }
  }

  // 모든 타로 카드 오픈 직후: [5중복 미보유 조각 확정 보너스] & [9/9 코스튬 오픈 쇼케이스] 공개!
  function revealSpecialExtrasIfNeeded() {
    if (!gachaSession || gachaSession.extrasRevealed) return;
    if (gachaSession.flippedSet.size < gachaSession.results.length) return;
    gachaSession.extrasRevealed = true;

    const eng = window.MadeVocaAvatar;
    const extrasEl = document.getElementById('mvGachaSpecialExtras');
    if (!extrasEl) return;

    let html = '';

    // 1) 5중복 달성 미보유 조각 확정 보너스 카드
    (gachaSession.bonusRewards || []).forEach((b) => {
      const rStyle = GACHA_RARITY_STYLE[b.rarity] || GACHA_RARITY_STYLE.COMMON;
      const thumb = (eng && typeof eng.renderPartThumb === 'function') ? eng.renderPartThumb(b.itemId, 52) : '';
      const subProg = b.slot === 'piece'
        ? `미보유 조각 확정 지급! (현재 퍼즐 ${b.themePieceCount || 1}/9)`
        : '미보유 배경 확정 지급!';
      html += `
        <div class="mv-pity-bonus-card">
          <div style="flex-shrink:0;">${thumb}</div>
          <div style="flex:1; min-width:0; text-align:left;">
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="font-size:10px; font-weight:900; padding:2px 7px; border-radius:99px; background:#0284C7; color:#FFFFFF;">🎁 중복 5개 확정 보너스</span>
              <span style="font-size:10px; font-weight:800; color:${rStyle.hex};">${rStyle.name}</span>
            </div>
            <div style="font-size:13.5px; font-weight:800; color:#FFFFFF; margin-top:3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(b.itemName)}</div>
            <div style="font-size:11px; color:#BAE6FD; margin-top:1px;">${subProg}</div>
          </div>
        </div>
      `;
    });

    // 올클리어 유저 티켓 환급 배너
    if (gachaSession.refundedTickets > 0) {
      html += `
        <div class="mv-pity-bonus-card" style="border-color:#FBBF24;">
          <div style="font-size:24px;">🎟️</div>
          <div style="text-align:left;">
            <div style="font-size:12.5px; font-weight:800; color:#FDE047;">모든 조각·배경 올클리어 보너스!</div>
            <div style="font-size:11.5px; color:#E2E8F0;">이용권 +${gachaSession.refundedTickets}장이 자동 환급되었습니다.</div>
          </div>
        </div>
      `;
    }

    // 2) 9/9 조각 완성 일체형 코스튬 오픈 축하 쇼케이스!
    (gachaSession.unlockedCostumes || []).forEach((u, uIdx) => {
      const rStyle = GACHA_RARITY_STYLE[u.rarity] || GACHA_RARITY_STYLE.COMMON;
      const cosThumb = (eng && typeof eng.renderPartThumb === 'function') ? eng.renderPartThumb(u.itemId, 68) : '';
      const btnId = `mvUnlockCosBtn_${uIdx}`;
      html += `
        <div class="mv-unlock-grand-card">
          <div style="flex-shrink:0; background:rgba(255,255,255,0.12); border-radius:14px; padding:4px;">${cosThumb}</div>
          <div style="flex:1; min-width:0; text-align:left;">
            <div style="font-size:10.5px; font-weight:900; color:#FDE047;">👑 9/9 조각 수집 완료 · 코스튬 오픈!</div>
            <div style="font-size:15px; font-weight:900; color:#FFFFFF; margin-top:2px;">${esc(u.itemName)} <span style="font-size:11px; color:${rStyle.hex};">(${rStyle.name})</span></div>
            <button type="button" id="${btnId}" class="mv-unlock-equip-btn" onclick="window.MadeVocaGacha.equipDirectItem('${u.itemId}', '${btnId}')">
              👗 지금 바로 착용하기
            </button>
          </div>
        </div>
      `;
    });

    if (html) {
      extrasEl.innerHTML = html;
      extrasEl.classList.add('show');
      playGrandUnlockFanfare();
      if ((gachaSession.unlockedCostumes || []).length > 0 && typeof window.fireConfetti === 'function') {
        window.fireConfetti(true);
      }
      const centerStage = document.querySelector('#mvGachaStageOverlay .mv-gacha-center-stage');
      if (centerStage) {
        setTimeout(() => {
          try { centerStage.scrollTo({ top: centerStage.scrollHeight, behavior: 'smooth' }); } catch (e) {}
        }, 120);
      }
    }
  }

  function flipSingleCard(idx) {
    if (!gachaSession || gachaSession.flippedSet.has(idx)) return;
    const cardEl = document.getElementById('mvTarotCard_' + idx);
    if (!cardEl) return;

    gachaSession.flippedSet.add(idx);
    cardEl.classList.add('flipped');

    const item = gachaSession.results[idx];
    if (item) {
      playCardFlipSound(item.rarity);
      const rRank = RARITY_RANK[item.rarity] || 1;
      if (rRank >= 4 || item.costumeUnlocked) {
        haptic([25, 25, 45]);
        if (typeof window.fireConfetti === 'function') window.fireConfetti(rRank === 5);
      } else {
        haptic(12);
      }
    }

    if (gachaSession.flippedSet.size >= gachaSession.results.length) {
      scheduleTimer(revealSpecialExtrasIfNeeded, 260);
    }
    renderGachaBottomButtons();
  }

  function flipAllTarotCards() {
    if (!gachaSession) return;
    const total = gachaSession.results.length;
    let delay = 0;
    for (let i = 0; i < total; i++) {
      if (!gachaSession.flippedSet.has(i)) {
        const idxCopy = i;
        scheduleTimer(() => flipSingleCard(idxCopy), delay);
        delay += 80;
      }
    }
  }

  function onClickTarotCard(idx) {
    if (!gachaSession) return;
    if (!gachaSession.flippedSet.has(idx)) {
      flipSingleCard(idx);
      return;
    }
    const res = gachaSession.results[idx];
    if (!res) return;
    if (res.slot === 'bg') {
      equipDirectItem(res.itemId, null);
    } else if (res.slot === 'piece' && Number(res.themePieceCount) >= 9) {
      equipDirectItem(`${res.themeKey}_costume`, null);
    }
  }

  function equipDirectItem(itemId, btnDomId) {
    if (!gachaSession || !itemId) return;
    if (itemId.endsWith('_bg')) {
      gachaSession.equippedSnapshot.bg = itemId;
    } else if (itemId.endsWith('_costume')) {
      gachaSession.equippedSnapshot.costume = itemId;
    }
    if (btnDomId) {
      const btn = document.getElementById(btnDomId);
      if (btn) {
        btn.classList.add('done');
        btn.innerText = '착용 완료 ✓';
      }
    }
    if (gachaSession.onEquip) {
      gachaSession.onEquip(itemId);
    }
  }

  function renderGachaBottomButtons() {
    const bar = document.getElementById('mvGachaBottomBar');
    if (!bar || !gachaSession) return;

    const total = gachaSession.results.length;
    const allFlipped = (gachaSession.flippedSet.size >= total);

    if (!allFlipped && total > 1) {
      bar.innerHTML = `
        <button type="button" class="mv-gacha-cta-btn gold" onclick="window.MadeVocaGacha.flipAllTarotCards()">
          ✨ 카드 전체 오픈 (${gachaSession.flippedSet.size}/${total})
        </button>
      `;
      return;
    }

    const needTickets = total === 10 ? 10 : 1;
    const canAgain = (gachaSession.remainingTickets >= needTickets) && Boolean(gachaSession.onAgain);
    bar.innerHTML = `
      ${canAgain ? `<button type="button" class="mv-gacha-cta-btn gold" onclick="window.MadeVocaGacha.spinAgain(${needTickets})">✨ ${needTickets}회 더 소환 (🎟️ ${needTickets})</button>` : ''}
      <button type="button" class="mv-gacha-cta-btn ${canAgain ? 'ghost' : 'gold'}" onclick="window.MadeVocaGacha.closeStage()">
        확인 · 의상실로
      </button>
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
    const ov = document.getElementById('mvGachaStageOverlay');
    if (ov) ov.classList.remove('open');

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
