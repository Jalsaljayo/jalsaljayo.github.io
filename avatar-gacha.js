// ============================================================================
// 메이드보카 (MadeVoca) 소환 연출 엔진 (avatar-gacha.js v5 · 미니멀 텍스트 & 디자인 통일)
// - 등급별 실사 컷신(.mp4) -> 타로 카드 오픈 -> 중복 5회 보너스 / 9조각 코스튬 완성 공개
// ============================================================================
(function () {
  'use strict';

  const RARITY_RANK = { COMMON: 1, UNCOMMON: 2, RARE: 3, ELITE: 4, LEGEND: 5 };

  const GACHA_RARITY_STYLE = {
    COMMON:   { name: '일반',   hex: '#94A3B8', light: '#F3F1EC', dark: '#475569', flash: '#F8FAFC' },
    UNCOMMON: { name: '고급',   hex: '#3B82A6', light: '#EEF5F9', dark: '#2C6786', flash: '#E0F2FE' },
    RARE:     { name: '레어',   hex: '#0284C7', light: '#E0F2FE', dark: '#0369A1', flash: '#E0F2FE' },
    ELITE:    { name: '엘리트', hex: '#8B5CF6', light: '#F5F3FF', dark: '#6D28D9', flash: '#F3E8FF' },
    LEGEND:   { name: '전설',   hex: '#EAB308', light: '#FEF9C3', dark: '#A16207', flash: '#FEF08A' }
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
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(msOrPattern);
  }

  function playToneSeq(freqs, dur) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.06;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.10, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + (dur || 0.32));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + (dur || 0.32) + 0.02);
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
    if (document.getElementById('mvGachaStageStyleV5')) return;

    const st = document.createElement('style');
    st.id = 'mvGachaStageStyleV5';
    st.textContent = `
      .mv-gacha-overlay {
        position: fixed; inset: 0; z-index: 650;
        background: #121620;
        display: none; flex-direction: column; justify-content: space-between;
        padding: calc(14px + env(safe-area-inset-top, 0px)) 16px calc(18px + var(--safe-bottom, 0px));
        color: #F8FAFC; overflow: hidden; user-select: none;
      }
      .mv-gacha-overlay.cards-phase {
        background: var(--bg-app, #FAF9F6);
        color: var(--text-main, #191F28);
      }
      .mv-gacha-overlay.open { display: flex; animation: mvGachaFadeIn 0.22s ease-out; }
      @keyframes mvGachaFadeIn { from { opacity: 0; } to { opacity: 1; } }

      .mv-cutscene-video-wrap {
        position: absolute; inset: 0; z-index: 2;
        display: flex; align-items: center; justify-content: center;
        background: #090C12;
      }
      #mvGachaCutsceneVideo {
        width: 100%; height: 100%; max-width: 480px;
        object-fit: cover; background: #090C12;
      }

      .mv-gacha-flash {
        position: absolute; inset: 0; z-index: 9; pointer-events: none;
        background: #FFFFFF; opacity: 0; transition: opacity 0.5s ease-out;
      }
      .mv-gacha-flash.bang { opacity: 0.96; transition: none; }

      .mv-gacha-topbar {
        position: relative; z-index: 10; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; justify-content: space-between; align-items: center; min-height: 36px;
      }
      .mv-gacha-pill {
        background: rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(8px); padding: 6px 12px; border-radius: 99px;
        font-size: 12px; font-weight: 700; color: #FFFFFF;
      }
      .mv-gacha-overlay.cards-phase .mv-gacha-pill {
        background: var(--surface, #FFFFFF);
        color: var(--text-sub, #6B7684);
        box-shadow: var(--shadow-card, 0 4px 16px rgba(25, 31, 40, 0.05));
      }
      .mv-gacha-skip-btn {
        background: rgba(255, 255, 255, 0.18); border: none;
        backdrop-filter: blur(8px); color: #FFFFFF;
        padding: 7px 14px; border-radius: 99px; font-size: 12px; font-weight: 800; cursor: pointer;
      }

      .mv-gacha-center-stage {
        position: relative; z-index: 6; flex: 1; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        overflow-y: auto; padding: 6px 0;
      }
      .mv-tarot-stage {
        width: 100%; display: none; flex-direction: column; align-items: center; gap: 10px;
      }
      .mv-tarot-stage.show { display: flex; }

      .mv-tarot-grid-single { display: flex; justify-content: center; width: 100%; padding: 4px 0; }
      .mv-tarot-grid-ten { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; width: 100%; }

      @keyframes mvCardDealIn {
        from { opacity: 0; transform: translateY(16px) scale(0.92); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .mv-tarot-slot {
        perspective: 950px; cursor: pointer;
        opacity: 0; animation: mvCardDealIn 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      .mv-tarot-slot.single-size { width: 216px; height: 292px; }
      .mv-tarot-slot.ten-size { width: 100%; aspect-ratio: 3 / 4.2; }

      .mv-tarot-inner {
        position: relative; width: 100%; height: 100%;
        transform-style: preserve-3d;
        transition: transform 0.52s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .mv-tarot-slot.flipped .mv-tarot-inner { transform: rotateY(180deg); }

      .mv-tarot-face {
        position: absolute; inset: 0; border-radius: 13px;
        backface-visibility: hidden; -webkit-backface-visibility: hidden;
        overflow: hidden; display: flex; flex-direction: column;
        align-items: center; justify-content: space-between;
      }
      .mv-tarot-slot.single-size .mv-tarot-face { border-radius: 20px; }

      .mv-tarot-back {
        background: #191F28;
        box-shadow: 0 6px 18px rgba(25, 31, 40, 0.16);
      }
      .mv-tarot-back img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .mv-tarot-slot.aura-RARE:not(.flipped) .mv-tarot-back { box-shadow: 0 0 0 2px #38BDF8; }
      .mv-tarot-slot.aura-ELITE:not(.flipped) .mv-tarot-back { box-shadow: 0 0 0 2px #A78BFA; }
      .mv-tarot-slot.aura-LEGEND:not(.flipped) .mv-tarot-back { box-shadow: 0 0 0 2.5px #FACC15, 0 0 20px rgba(250, 204, 21, 0.45); }

      .mv-tarot-front {
        transform: rotateY(180deg);
        background: #FFFFFF; color: #191F28;
        padding: 5px 4px;
        border: 1.5px solid rgba(25, 31, 40, 0.08);
        box-shadow: var(--shadow-card, 0 4px 16px rgba(25, 31, 40, 0.05));
      }
      .mv-tarot-slot.single-size .mv-tarot-front { padding: 14px 13px 12px; }
      .mv-tarot-front.rar-RARE { border-color: #7DD3FC; }
      .mv-tarot-front.rar-ELITE { border-color: #C4B5FD; }
      .mv-tarot-front.rar-LEGEND { border-color: #FDE047; background: linear-gradient(180deg, #FFFDF2 0%, #FFFFFF 100%); }

      .mv-tarot-badge-top {
        width: 100%; display: flex; justify-content: space-between; align-items: center;
      }
      .mv-tarot-rar-dot {
        width: 6.5px; height: 6.5px; border-radius: 50%;
      }
      .mv-tarot-slot.single-size .mv-tarot-rar-dot { width: 8px; height: 8px; }

      .mv-tarot-tag {
        font-size: 7.5px; font-weight: 800; padding: 1px 4px; border-radius: 4px;
        background: var(--primary-soft, #EEF5F9); color: var(--primary-dark, #2C6786);
      }
      .mv-tarot-tag.dup { background: #F3F1EC; color: #8B95A1; }
      .mv-tarot-slot.single-size .mv-tarot-tag { font-size: 10.5px; padding: 2px 7px; border-radius: 6px; }

      .mv-tarot-thumb-box {
        flex: 1; display: flex; align-items: center; justify-content: center;
        gap: 10px; width: 100%; min-height: 0;
      }
      .mv-tarot-item-title {
        font-size: 8.5px; font-weight: 700; color: #191F28; text-align: center;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%;
      }
      .mv-tarot-slot.single-size .mv-tarot-item-title { font-size: 14px; font-weight: 800; margin-top: 2px; }

      .mv-tarot-sub-prog {
        font-size: 8px; font-weight: 800; color: #8B95A1;
      }
      .mv-tarot-slot.single-size .mv-tarot-sub-prog { font-size: 11.5px; margin-bottom: 2px; color: var(--primary-dark, #2C6786); }

      .mv-tarot-equip-mini {
        margin-top: 8px; width: 100%; padding: 8px 10px; border: none; border-radius: 10px;
        background: var(--primary, #3B82A6); color: #FFFFFF; font-size: 12px; font-weight: 800; cursor: pointer;
      }
      .mv-tarot-equip-mini.done { background: #F3F1EC; color: #6B7684; }

      /* 중복 5회 보너스 & 코스튬 완성 미니멀 배너 카드 */
      #mvGachaSpecialExtras { width: 100%; display: none; flex-direction: column; gap: 8px; }
      #mvGachaSpecialExtras.show { display: flex; animation: mvCardDealIn 0.3s ease-out; }

      .mv-extra-clean-card {
        background: #FFFFFF; border-radius: 16px; padding: 11px 13px;
        display: flex; align-items: center; gap: 11px;
        box-shadow: var(--shadow-card, 0 4px 20px rgba(25, 31, 40, 0.05));
        border: 1.5px solid rgba(59, 130, 166, 0.28);
      }
      .mv-extra-clean-card.unlock {
        border-color: #EAB308; background: #FFFDF5;
      }
      .mv-unlock-equip-btn {
        border: none; border-radius: 9px; padding: 7px 11px;
        background: var(--primary, #3B82A6); color: #FFFFFF;
        font-size: 11.5px; font-weight: 800; cursor: pointer; white-space: nowrap;
      }
      .mv-unlock-equip-btn.done { background: #F3F1EC; color: #6B7684; }

      .mv-gacha-bottombar {
        position: relative; z-index: 10; width: 100%; max-width: 440px; margin: 0 auto;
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
        <button type="button" id="mvGachaSkipBtn" class="mv-gacha-skip-btn" onclick="window.MadeVocaGacha.skipToCards()">건너뛰기</button>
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
    [].concat(results || [], bonusRewards || [], unlockedCostumes || []).forEach((r) => {
      if (r && (RARITY_RANK[r.rarity] || 1) > (RARITY_RANK[best] || 1)) best = r.rarity;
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

  function getConciseItemTitle(res, eng) {
    const th = (eng && eng.THEME_MAP && res.themeKey) ? eng.THEME_MAP[res.themeKey] : null;
    if (res.slot === 'piece') {
      const base = th ? th.shortName : (res.themeName || '');
      return `${base} #${res.pieceNo || 1}`;
    }
    if (res.slot === 'bg') {
      return th ? th.bgShort : (res.itemName || '');
    }
    return th ? th.shortName : (res.itemName || '');
  }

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

    ov.classList.remove('cards-phase');
    tarotStage.classList.remove('show');
    if (extrasEl) { extrasEl.classList.remove('show'); extrasEl.innerHTML = ''; }
    vidWrap.style.display = 'flex';
    skipBtn.style.display = 'inline-block';
    bottomBar.innerHTML = '';
    topPill.innerText = list.length === 10 ? '10회 소환' : '소환';

    ov.classList.add('open');
    playToneSeq([392.0, 523.25, 659.25], 0.35);
    haptic(16);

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
        scheduleTimer(() => finishCutsceneIntoCards(false), 320);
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
      if (gachaSession && gachaSession.phase === 'VIDEO') finishCutsceneIntoCards(false);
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
      triggerScreenFlash('#FFFFFF');
      enterTarotCardsStage(true);
    } else {
      flipAllTarotCards();
    }
  }

  function enterTarotCardsStage(autoFlipImmediately) {
    if (!gachaSession) return;
    gachaSession.phase = 'CARDS';

    const eng = window.MadeVocaAvatar;
    const tarotBackUrl = (eng && typeof eng.getTarotBackUrl === 'function')
      ? eng.getTarotBackUrl()
      : './assets/avatar/tarot_back.webp';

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
    topPill.innerHTML = `중복 보너스 <strong>${stamp}/5</strong> · 티켓 <strong>${gachaSession.remainingTickets}</strong>`;

    const list = gachaSession.results;
    const isSingle = (list.length === 1);

    const cardsHtml = list.map((res, idx) => {
      const rStyle = GACHA_RARITY_STYLE[res.rarity] || GACHA_RARITY_STYLE.COMMON;
      const isPiece = (res.slot === 'piece');
      const pNo = Number(res.pieceNo) || 1;
      const pCnt = Math.min(9, Math.max(1, Number(res.themePieceCount) || 1));

      const tagHtml = res.isDuplicate
        ? `<span class="mv-tarot-tag dup">중복</span>`
        : `<span class="mv-tarot-tag">${isPiece ? '신규' : '배경'}</span>`;

      let centerVisualHtml = '';
      if (isSingle && isPiece && eng && typeof eng.renderPuzzleBoard === 'function') {
        const pieceArr = gachaSession.ownedPieceMap[res.themeKey] || [pNo];
        centerVisualHtml = `
          ${eng.renderPartThumb(res.itemId, 82)}
          ${eng.renderPuzzleBoard(res.themeKey, pieceArr, 76)}
        `;
      } else {
        const thumbSz = isSingle ? 118 : 42;
        centerVisualHtml = (eng && typeof eng.renderPartThumb === 'function')
          ? eng.renderPartThumb(res.itemId, thumbSz)
          : '';
      }

      const subProgText = isPiece ? `${pCnt} / 9` : '배경 해금';
      const conciseTitle = getConciseItemTitle(res, eng);

      let singleActionBtn = '';
      if (isSingle) {
        if (!isPiece) {
          const isBgEq = (gachaSession.equippedSnapshot.bg === res.itemId);
          singleActionBtn = `<button type="button" id="mvSingleEquipBtn" class="mv-tarot-equip-mini ${isBgEq ? 'done' : ''}" onclick="event.stopPropagation(); window.MadeVocaGacha.equipDirectItem('${res.itemId}', 'mvSingleEquipBtn')">${isBgEq ? '착용 중' : '바로 적용'}</button>`;
        } else if (pCnt >= 9) {
          const cosId = `${res.themeKey}_costume`;
          const isCosEq = (gachaSession.equippedSnapshot.costume === cosId);
          singleActionBtn = `<button type="button" id="mvSingleEquipBtn" class="mv-tarot-equip-mini ${isCosEq ? 'done' : ''}" onclick="event.stopPropagation(); window.MadeVocaGacha.equipDirectItem('${cosId}', 'mvSingleEquipBtn')">${isCosEq ? '착용 중' : '바로 착용'}</button>`;
        }
      }

      return `
        <div class="mv-tarot-slot ${isSingle ? 'single-size' : 'ten-size'} aura-${res.rarity}" id="mvTarotCard_${idx}" style="animation-delay:${(idx * 0.05).toFixed(2)}s;" onclick="window.MadeVocaGacha.onClickTarotCard(${idx})">
          <div class="mv-tarot-inner">
            <div class="mv-tarot-face mv-tarot-back">
              <img src="${tarotBackUrl}" alt="카드">
            </div>
            <div class="mv-tarot-face mv-tarot-front rar-${res.rarity}">
              <div class="mv-tarot-badge-top">
                <span class="mv-tarot-rar-dot" style="background:${rStyle.hex};" title="${rStyle.name}"></span>
                ${tagHtml}
              </div>
              <div class="mv-tarot-thumb-box">${centerVisualHtml}</div>
              <div style="width:100%; text-align:center;">
                <div class="mv-tarot-sub-prog">${subProgText}</div>
                <div class="mv-tarot-item-title">${esc(conciseTitle)}</div>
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
      }, isSingle ? 280 : 100);
    }
  }

  function revealSpecialExtrasIfNeeded() {
    if (!gachaSession || gachaSession.extrasRevealed) return;
    if (gachaSession.flippedSet.size < gachaSession.results.length) return;
    gachaSession.extrasRevealed = true;

    const eng = window.MadeVocaAvatar;
    const extrasEl = document.getElementById('mvGachaSpecialExtras');
    if (!extrasEl) return;

    let html = '';

    (gachaSession.bonusRewards || []).forEach((b) => {
      const thumb = (eng && typeof eng.renderPartThumb === 'function') ? eng.renderPartThumb(b.itemId, 46) : '';
      const cTitle = getConciseItemTitle(b, eng);
      const prog = b.slot === 'piece' ? `${b.themePieceCount || 1} / 9` : '배경 해금';
      html += `
        <div class="mv-extra-clean-card">
          <div style="flex-shrink:0;">${thumb}</div>
          <div style="flex:1; min-width:0; text-align:left;">
            <div style="font-size:11px; font-weight:800; color:var(--primary, #3B82A6);">중복 5회 보너스 · 미보유 확정</div>
            <div style="font-size:13.5px; font-weight:800; color:var(--text-main, #191F28); margin-top:2px;">${esc(cTitle)} <span style="font-size:11.5px; color:#8B95A1; font-weight:700;">(${prog})</span></div>
          </div>
        </div>
      `;
    });

    if (gachaSession.refundedTickets > 0) {
      html += `
        <div class="mv-extra-clean-card">
          <div style="flex:1; text-align:left;">
            <div style="font-size:12.5px; font-weight:800; color:var(--primary-dark, #2C6786);">수집 완료 보너스 · 티켓 +${gachaSession.refundedTickets}</div>
          </div>
        </div>
      `;
    }

    (gachaSession.unlockedCostumes || []).forEach((u, uIdx) => {
      const cosThumb = (eng && typeof eng.renderPartThumb === 'function') ? eng.renderPartThumb(u.itemId, 56) : '';
      const th = (eng && eng.THEME_MAP && u.themeKey) ? eng.THEME_MAP[u.themeKey] : null;
      const cName = th ? th.shortName : u.itemName;
      const btnId = `mvUnlockCosBtn_${uIdx}`;
      html += `
        <div class="mv-extra-clean-card unlock">
          <div style="flex-shrink:0;">${cosThumb}</div>
          <div style="flex:1; min-width:0; text-align:left;">
            <div style="font-size:11px; font-weight:800; color:#B45309;">9/9 조각 완성</div>
            <div style="font-size:14px; font-weight:800; color:#191F28; margin-top:1px;">${esc(cName)}</div>
          </div>
          <button type="button" id="${btnId}" class="mv-unlock-equip-btn" onclick="window.MadeVocaGacha.equipDirectItem('${u.itemId}', '${btnId}')">착용</button>
        </div>
      `;
    });

    if (html) {
      extrasEl.innerHTML = html;
      extrasEl.classList.add('show');
      playToneSeq([523.25, 659.25, 783.99, 1046.5], 0.45);
      if ((gachaSession.unlockedCostumes || []).length > 0 && typeof window.fireConfetti === 'function') {
        window.fireConfetti(true);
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
      const rRank = RARITY_RANK[item.rarity] || 1;
      playToneSeq(rRank >= 4 ? [659.25, 880, 1174.66] : [523.25, 659.25], 0.24);
      haptic(rRank >= 4 ? [20, 20, 35] : 10);
    }

    if (gachaSession.flippedSet.size >= gachaSession.results.length) {
      scheduleTimer(revealSpecialExtrasIfNeeded, 240);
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
        delay += 75;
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
    if (itemId.endsWith('_bg')) gachaSession.equippedSnapshot.bg = itemId;
    else if (itemId.endsWith('_costume')) gachaSession.equippedSnapshot.costume = itemId;

    if (btnDomId) {
      const btn = document.getElementById(btnDomId);
      if (btn) {
        btn.classList.add('done');
        btn.innerText = '착용됨';
      }
    }
    if (gachaSession.onEquip) gachaSession.onEquip(itemId);
  }

  function renderGachaBottomButtons() {
    const bar = document.getElementById('mvGachaBottomBar');
    if (!bar || !gachaSession) return;

    const total = gachaSession.results.length;
    const allFlipped = (gachaSession.flippedSet.size >= total);

    if (!allFlipped && total > 1) {
      bar.innerHTML = `
        <button type="button" class="mv-gacha-cta-btn primary" onclick="window.MadeVocaGacha.flipAllTarotCards()">
          전체 열기 (${gachaSession.flippedSet.size}/${total})
        </button>
      `;
      return;
    }

    const needTickets = total === 10 ? 10 : 1;
    const canAgain = (gachaSession.remainingTickets >= needTickets) && Boolean(gachaSession.onAgain);
    bar.innerHTML = `
      ${canAgain ? `<button type="button" class="mv-gacha-cta-btn primary" onclick="window.MadeVocaGacha.spinAgain(${needTickets})">${needTickets}회 더 소환</button>` : ''}
      <button type="button" class="mv-gacha-cta-btn ${canAgain ? 'ghost' : 'primary'}" onclick="window.MadeVocaGacha.closeStage()">
        확인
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
