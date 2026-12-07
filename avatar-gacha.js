// ============================================================================
// 메이드보카 (MadeVoca) 웨딩홀 그랜드 도어 & 모찌 런웨이 가챠 엔진 (avatar-gacha.js v9)
// - 고양이·토끼 웨딩홀 양개문 인트로(gacha-intro.mp4) + 10회 골드 스파클 오버레이
// - 1회 단상 원박스 개봉 vs 10회 선물상자 폭포수 드랍 & 모찌 실시간 착장 런웨이
// - 고등급·신규 파츠 등장 시 웨딩홀 양개문 실루엣 + 세로 빛줄기 재점화 하이라이트
// ============================================================================
(function () {
  'use strict';

  const RARITY_RANK = { COMMON: 1, UNCOMMON: 2, RARE: 3, ELITE: 4, LEGEND: 5 };

  const GACHA_RARITY_STYLE = {
    COMMON:   { name: '일반',   hex: '#94A3B8', light: '#F3F1EC', dark: '#475569', flash: '#FFFFFF', beam: 'rgba(148,163,184,0.45)' },
    UNCOMMON: { name: '고급',   hex: '#3B82A6', light: '#EEF5F9', dark: '#2C6786', flash: '#F0F9FF', beam: 'rgba(59,130,166,0.52)' },
    RARE:     { name: '레어',   hex: '#0284C7', light: '#E0F2FE', dark: '#0369A1', flash: '#E0F2FE', beam: 'rgba(56,189,248,0.62)' },
    ELITE:    { name: '엘리트', hex: '#8B5CF6', light: '#F5F3FF', dark: '#6D28D9', flash: '#F3E8FF', beam: 'rgba(167,139,250,0.72)' },
    LEGEND:   { name: '전설',   hex: '#EAB308', light: '#FEF9C3', dark: '#A16207', flash: '#FEF9C3', beam: 'rgba(250,204,21,0.85)' }
  };

  const SLOT_LABEL = { hat: '모자', outfit: '의상', hand: '소품', bg: '배경' };

  // 1순위: 신규 고양이·토끼 웨딩홀 양개문 컷신(./gacha-intro.mp4) -> 없을 시 기존 파일 폴백
  const CUTSCENE_SOURCES = {
    NORMAL: ['./gacha-intro.mp4', encodeURI('./일반-레어 등급용.mp4'), './gacha-normal.mp4'],
    ELITE:  ['./gacha-intro.mp4', encodeURI('./엘리트 등급용.mp4'), './gacha-elite.mp4'],
    LEGEND: ['./gacha-intro.mp4', encodeURI('./전설 등급용.mp4'), './gacha-legend.mp4']
  };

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

  function playToneSeq(freqs, dur, waveType) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = waveType || 'triangle';
        const t = now + idx * 0.065;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.11, t);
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

  function renderGiftBoxSvg(ribbonHex, bodyHex, sizePx) {
    const sz = sizePx || 78;
    const rb = ribbonHex || '#3B82A6';
    const bd = bodyHex || '#FFFDF9';
    return `<svg width="${sz}" height="${sz}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="50" cy="90" rx="34" ry="7" fill="rgba(25,31,40,0.12)"/>
      <rect x="18" y="42" width="64" height="46" rx="9" fill="${bd}" stroke="#191F28" stroke-width="4.5"/>
      <rect x="43" y="42" width="14" height="46" fill="${rb}" stroke="#191F28" stroke-width="4"/>
      <rect x="13" y="28" width="74" height="17" rx="6" fill="${bd}" stroke="#191F28" stroke-width="4.5"/>
      <rect x="42" y="28" width="16" height="17" fill="${rb}" stroke="#191F28" stroke-width="4"/>
      <path d="M50 28 C34 10, 18 18, 30 28 Z" fill="${rb}" stroke="#191F28" stroke-width="4" stroke-linejoin="round"/>
      <path d="M50 28 C66 10, 82 18, 70 28 Z" fill="${rb}" stroke="#191F28" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="50" cy="27" r="6" fill="#FDE047" stroke="#191F28" stroke-width="3.5"/>
    </svg>`;
  }

  function injectGachaStageOnce() {
    if (document.getElementById('mvGachaStageStyleV9')) return;

    const st = document.createElement('style');
    st.id = 'mvGachaStageStyleV9';
    st.textContent = `
      .mv-gacha-overlay {
        position: fixed; inset: 0; z-index: 760 !important;
        background: #121620;
        display: none; flex-direction: column; justify-content: space-between;
        padding: calc(14px + env(safe-area-inset-top, 0px)) 16px calc(18px + var(--safe-bottom, 0px));
        color: #F8FAFC; overflow: hidden; user-select: none;
      }
      .mv-gacha-overlay.open { display: flex; animation: mvGachaFadeIn 0.2s ease-out; }
      .mv-gacha-overlay.hall-phase,
      .mv-gacha-overlay.cards-phase {
        background: radial-gradient(circle at 50% 24%, #FFFFFF 0%, #FAF9F6 58%, #EFECE4 100%);
        color: var(--text-main, #191F28);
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
      .mv-ten-sparkle-layer {
        position: absolute; inset: 0; z-index: 3; pointer-events: none; overflow: hidden;
      }
      @keyframes mvSparkFloat {
        0%   { opacity: 0; transform: translateY(18px) scale(0.4) rotate(0deg); }
        35%  { opacity: 1; transform: translateY(-8px) scale(1.1) rotate(45deg); }
        100% { opacity: 0; transform: translateY(-44px) scale(0.5) rotate(90deg); }
      }
      .mv-spark-star {
        position: absolute; width: 14px; height: 14px;
        background: #FDE047; clip-path: polygon(50% 0%, 63% 37%, 100% 50%, 63% 63%, 50% 100%, 37% 63%, 0% 50%, 37% 37%);
        filter: drop-shadow(0 0 6px rgba(250,204,21,0.85));
        animation: mvSparkFloat 1.5s ease-out infinite;
      }

      .mv-gacha-flash {
        position: absolute; inset: 0; z-index: 15; pointer-events: none;
        background: #FFFFFF; opacity: 0; transition: opacity 0.48s ease-out;
      }
      .mv-gacha-flash.bang { opacity: 0.98; transition: none; }

      .mv-gacha-topbar {
        position: relative; z-index: 16; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; justify-content: space-between; align-items: center; min-height: 36px;
      }
      .mv-gacha-pill {
        background: rgba(25, 31, 40, 0.52); backdrop-filter: blur(8px);
        padding: 6px 12px; border-radius: 99px; font-size: 12px; font-weight: 800; color: #FFFFFF;
      }
      .mv-gacha-overlay.hall-phase .mv-gacha-pill,
      .mv-gacha-overlay.cards-phase .mv-gacha-pill {
        background: #FFFFFF; color: #475569;
        border: 1px solid rgba(25,31,40,0.08);
        box-shadow: 0 4px 14px rgba(25,31,40,0.05);
      }
      .mv-gacha-skip-btn {
        background: rgba(25, 31, 40, 0.56); border: none; backdrop-filter: blur(8px);
        color: #FFFFFF; padding: 7px 14px; border-radius: 99px;
        font-size: 12px; font-weight: 800; cursor: pointer;
      }
      .mv-gacha-overlay.hall-phase .mv-gacha-skip-btn {
        background: #FFFFFF; color: #191F28; border: 1px solid rgba(25,31,40,0.12);
      }

      .mv-gacha-center-stage {
        position: relative; z-index: 8; flex: 1; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        overflow-y: auto; overflow-x: hidden; padding: 6px 0;
      }

      .mv-runway-stage {
        position: relative; width: 100%; height: 420px;
        display: none; flex-direction: column; align-items: center; justify-content: center;
      }
      .mv-runway-stage.show { display: flex; }

      .mv-spotlight-cone {
        position: absolute; top: -40px; left: 50%; transform: translateX(-50%);
        width: 300px; height: 420px; pointer-events: none; z-index: 0;
        background: conic-gradient(from 166deg at 50% 0%, transparent 0deg, var(--spot-color, rgba(253,224,71,0.26)) 14deg, transparent 28deg);
        filter: blur(10px);
      }
      .mv-virgin-pedestal {
        position: absolute; bottom: 38px; left: 50%; transform: translateX(-50%);
        width: 228px; height: 40px; border-radius: 50%;
        background: linear-gradient(180deg, #FFFFFF 0%, #F5F0E3 100%);
        border: 2.5px solid #E5C97B;
        box-shadow: 0 12px 28px rgba(180, 140, 50, 0.16);
        z-index: 1;
      }

      .mv-box-pile-host {
        position: relative; z-index: 4; width: 100%; height: 280px;
        display: flex; align-items: center; justify-content: center;
      }
      @keyframes mvSingleBoxPulse {
        0%, 100% { transform: translateY(0) scale(1, 1) rotate(0deg); }
        25% { transform: translateY(-6px) scale(0.96, 1.05) rotate(-4deg); }
        50% { transform: translateY(0) scale(1.06, 0.94) rotate(4deg); }
        75% { transform: translateY(-8px) scale(0.97, 1.04) rotate(-3deg); }
      }
      .mv-gift-single {
        animation: mvSingleBoxPulse 0.62s ease-in-out infinite;
        cursor: pointer;
      }
      @keyframes mvBoxCascadeDrop {
        0%   { opacity: 0; transform: translate(var(--bx, 0px), -260px) scale(0.75) rotate(var(--brot, 0deg)); }
        68%  { opacity: 1; transform: translate(var(--bx, 0px), var(--by, 0px)) scale(1.08, 0.90) rotate(var(--brot, 0deg)); }
        84%  { opacity: 1; transform: translate(var(--bx, 0px), calc(var(--by, 0px) - 14px)) scale(0.96, 1.04) rotate(var(--brot, 0deg)); }
        100% { opacity: 1; transform: translate(var(--bx, 0px), var(--by, 0px)) scale(1, 1) rotate(var(--brot, 0deg)); }
      }
      .mv-gift-drop-item {
        position: absolute; bottom: 26px; left: 50%; margin-left: -34px;
        opacity: 0; animation: mvBoxCascadeDrop 0.52s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }

      .mv-grand-door-gate {
        position: absolute; inset: 8px 12px; z-index: 9; pointer-events: none;
        display: none; align-items: center; justify-content: center;
        perspective: 900px; border-radius: 24px; overflow: hidden;
      }
      .mv-grand-door-gate.active { display: flex; }
      .mv-door-leaf {
        width: 50%; height: 100%;
        background: linear-gradient(180deg, #FFFDF9 0%, #F5EFE2 100%);
        border: 3px solid #191F28;
        box-shadow: inset 0 0 0 6px #FDE68A;
        transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .mv-door-leaf.left  { transform-origin: left center; border-radius: 20px 0 0 20px; }
      .mv-door-leaf.right { transform-origin: right center; border-radius: 0 20px 20px 0; }
      .mv-grand-door-gate.open-doors .mv-door-leaf.left  { transform: rotateY(78deg); }
      .mv-grand-door-gate.open-doors .mv-door-leaf.right { transform: rotateY(-78deg); }
      .mv-door-center-seam {
        position: absolute; top: 0; bottom: 0; left: 50%; transform: translateX(-50%);
        width: 12px; background: #FFFFFF;
        box-shadow: 0 0 28px 14px var(--seam-glow, #FACC15);
      }

      @keyframes mvMochiRunwayPop {
        0%   { opacity: 0; transform: translateY(18px) scale(0.88); }
        60%  { opacity: 1; transform: translateY(-10px) scale(1.04); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      .mv-runway-mochi-wrap {
        position: relative; z-index: 5; display: none; flex-direction: column; align-items: center;
      }
      .mv-runway-mochi-wrap.show { display: flex; animation: mvMochiRunwayPop 0.36s cubic-bezier(0.22, 1, 0.36, 1); }
      .mv-runway-caption {
        margin-top: 6px; background: #FFFFFF; padding: 8px 16px; border-radius: 99px;
        border: 2px solid #191F28; box-shadow: 0 6px 16px rgba(25,31,40,0.08);
        display: flex; align-items: center; gap: 7px; font-size: 13.5px; font-weight: 800; color: #191F28;
      }

      .mv-tarot-stage { width: 100%; display: none; flex-direction: column; align-items: center; gap: 10px; }
      .mv-tarot-stage.show { display: flex; }
      .mv-tarot-grid-single { display: flex; justify-content: center; width: 100%; padding: 4px 0; }
      .mv-tarot-grid-ten { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; width: 100%; }

      @keyframes mvCardDealIn {
        from { opacity: 0; transform: translateY(14px) scale(0.92); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }
      .mv-result-slot {
        background: #FFFFFF; border-radius: 14px; cursor: pointer;
        border: 1.8px solid rgba(25,31,40,0.10);
        box-shadow: 0 4px 14px rgba(25,31,40,0.05);
        display: flex; flex-direction: column; align-items: center; justify-content: space-between;
        padding: 5px 4px; opacity: 0;
        animation: mvCardDealIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      .mv-result-slot.single-size { width: 224px; height: 302px; border-radius: 22px; padding: 14px 13px 12px; }
      .mv-result-slot.ten-size { width: 100%; aspect-ratio: 3 / 4.25; }
      .mv-result-slot.rar-RARE   { border-color: #38BDF8; box-shadow: 0 0 12px rgba(56,189,248,0.22); }
      .mv-result-slot.rar-ELITE  { border-color: #A78BFA; box-shadow: 0 0 14px rgba(167,139,250,0.28); }
      .mv-result-slot.rar-LEGEND { border-color: #FACC15; background: linear-gradient(180deg, #FFFDF0 0%, #FFFFFF 100%); box-shadow: 0 0 18px rgba(250,204,21,0.38); }
      .mv-result-slot.equipped-card { border-color: var(--primary, #3B82A6); background: var(--primary-soft, #EEF5F9); }

      .mv-tarot-badge-top { width: 100%; display: flex; justify-content: space-between; align-items: center; }
      .mv-tarot-rar-dot { width: 6.5px; height: 6.5px; border-radius: 50%; }
      .mv-result-slot.single-size .mv-tarot-rar-dot { width: 8.5px; height: 8.5px; }
      .mv-tarot-tag {
        font-size: 7.5px; font-weight: 800; padding: 1px 4px; border-radius: 4px;
        background: var(--primary-soft, #EEF5F9); color: var(--primary-dark, #2C6786);
      }
      .mv-tarot-tag.dup { background: #F3F1EC; color: #8B95A1; }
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
      #mvGachaSpecialExtras.show { display: flex; animation: mvCardDealIn 0.3s ease-out; }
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

    const ov = document.createElement('div');
    ov.id = 'mvGachaStageOverlay';
    ov.className = 'mv-gacha-overlay';
    ov.innerHTML = `
      <div id="mvCutsceneVideoWrap" class="mv-cutscene-video-wrap">
        <video id="mvGachaCutsceneVideo" playsinline webkit-playsinline preload="auto"></video>
        <div id="mvTenSparkleLayer" class="mv-ten-sparkle-layer"></div>
      </div>
      <div id="mvGachaFlash" class="mv-gacha-flash"></div>

      <div class="mv-gacha-topbar">
        <div class="mv-gacha-pill" id="mvGachaTopStatusPill">소환 중</div>
        <button type="button" id="mvGachaSkipBtn" class="mv-gacha-skip-btn" onclick="window.MadeVocaGacha.skipToCards()">장면 넘기기</button>
      </div>

      <div class="mv-gacha-center-stage">
        <div id="mvRunwayStage" class="mv-runway-stage">
          <div id="mvSpotlightCone" class="mv-spotlight-cone"></div>
          <div class="mv-virgin-pedestal"></div>
          <div id="mvBoxPileHost" class="mv-box-pile-host"></div>
          <div id="mvRunwayMochiWrap" class="mv-runway-mochi-wrap">
            <div id="mvRunwayMochiSvgHost" style="width:236px; height:296px;"></div>
            <div id="mvRunwayCaption" class="mv-runway-caption"></div>
          </div>
          <div id="mvGrandDoorGate" class="mv-grand-door-gate">
            <div class="mv-door-leaf left"></div>
            <div class="mv-door-leaf right"></div>
            <div id="mvDoorCenterSeam" class="mv-door-center-seam"></div>
          </div>
        </div>

        <div id="mvTarotStage" class="mv-tarot-stage">
          <div id="mvTarotCardsHost" style="width:100%;"></div>
          <div id="mvTarotTenTapHint" class="mv-gacha-hint-sub" style="display:none;">슬롯을 터치하면 해당 파츠가 즉시 착용됩니다</div>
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
    setTimeout(() => flashEl.classList.remove('bang'), 75);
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

  function renderIntroTenSparkles(isTen) {
    const layer = document.getElementById('mvTenSparkleLayer');
    if (!layer) return;
    if (!isTen) {
      layer.innerHTML = '';
      return;
    }
    const coords = [
      [16, 24, 0.0], [82, 20, 0.25], [26, 48, 0.5], [74, 44, 0.15],
      [14, 70, 0.4], [85, 68, 0.65], [48, 18, 0.3], [52, 76, 0.55],
      [35, 32, 0.75], [66, 60, 0.2]
    ];
    layer.innerHTML = coords.map(([lx, ty, d], i) => {
      const sz = 11 + (i % 3) * 4;
      return `<span class="mv-spark-star" style="left:${lx}%; top:${ty}%; width:${sz}px; height:${sz}px; animation-delay:${d}s;"></span>`;
    }).join('');
  }

  function applyPartToRunwayState(baseEquipped, itemId, eng) {
    const next = { ...(baseEquipped || {}) };
    const slotKey = resolveItemSlot(itemId, eng);
    if (!slotKey) return next;
    next[slotKey] = itemId;
    if (eng && typeof eng.isOnesieOutfit === 'function') {
      if (slotKey === 'outfit' && eng.isOnesieOutfit(itemId)) {
        delete next.hat;
      } else if (slotKey === 'hat' && next.outfit && eng.isOnesieOutfit(next.outfit)) {
        delete next.outfit;
      }
    }
    return next;
  }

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
    const rStyle = GACHA_RARITY_STYLE[bestRarity] || GACHA_RARITY_STYLE.COMMON;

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
      runwayEquipped: { ...(options.equipped || {}) },
      phase: 'VIDEO',
      runwayIdx: 0,
      extrasRevealed: false
    };

    const ov = document.getElementById('mvGachaStageOverlay');
    const vidWrap = document.getElementById('mvCutsceneVideoWrap');
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    const runwayStage = document.getElementById('mvRunwayStage');
    const tarotStage = document.getElementById('mvTarotStage');
    const extrasEl = document.getElementById('mvGachaSpecialExtras');
    const tapHintEl = document.getElementById('mvTarotTenTapHint');
    const skipBtn = document.getElementById('mvGachaSkipBtn');
    const bottomBar = document.getElementById('mvGachaBottomBar');
    const topPill = document.getElementById('mvGachaTopStatusPill');

    ov.classList.remove('hall-phase', 'cards-phase');
    runwayStage.classList.remove('show');
    tarotStage.classList.remove('show');
    if (tapHintEl) tapHintEl.style.display = 'none';
    if (extrasEl) { extrasEl.classList.remove('show'); extrasEl.innerHTML = ''; }

    vidWrap.style.display = 'flex';
    renderIntroTenSparkles(list.length > 1);
    skipBtn.style.display = 'inline-block';
    skipBtn.innerText = '장면 넘기기';
    bottomBar.innerHTML = '';
    topPill.innerText = list.length === 10 ? '10회 그랜드 소환' : '그랜드 소환';

    ov.classList.add('open');
    playToneSeq(list.length > 1 ? [392.0, 523.25, 659.25, 783.99] : [392.0, 523.25, 659.25], 0.36);
    haptic(list.length > 1 ? [18, 25, 22] : 16);

    const candidates = getVideoCandidatesForRarity(bestRarity);
    let candIdx = 0;
    let transitioned = false;

    const finishVideoIntoHall = () => {
      if (transitioned || !gachaSession) return;
      transitioned = true;
      try {
        videoEl.pause();
        videoEl.onended = null;
        videoEl.onerror = null;
        videoEl.ontimeupdate = null;
      } catch (e) {}
      renderIntroTenSparkles(false);
      triggerScreenFlash(rStyle.flash);
      enterHallRunwayStage();
    };

    videoEl.onended = finishVideoIntoHall;
    videoEl.ontimeupdate = function () {
      if (videoEl.duration && videoEl.duration > 1 && (videoEl.duration - videoEl.currentTime) <= 0.16) {
        finishVideoIntoHall();
      }
    };

    const tryPlayCandidate = () => {
      if (!gachaSession || transitioned) return;
      if (candIdx >= candidates.length) {
        scheduleTimer(finishVideoIntoHall, 260);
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
    scheduleTimer(() => {
      if (gachaSession && gachaSession.phase === 'VIDEO') finishVideoIntoHall();
    }, 9500);
  }

  function enterHallRunwayStage() {
    if (!gachaSession) return;
    gachaSession.phase = 'RUNWAY';

    const ov = document.getElementById('mvGachaStageOverlay');
    const vidWrap = document.getElementById('mvCutsceneVideoWrap');
    const runwayStage = document.getElementById('mvRunwayStage');
    const boxHost = document.getElementById('mvBoxPileHost');
    const mochiWrap = document.getElementById('mvRunwayMochiWrap');
    const gateEl = document.getElementById('mvGrandDoorGate');
    const spotCone = document.getElementById('mvSpotlightCone');
    const topPill = document.getElementById('mvGachaTopStatusPill');

    ov.classList.add('hall-phase');
    if (vidWrap) vidWrap.style.display = 'none';
    runwayStage.classList.add('show');
    mochiWrap.classList.remove('show');
    gateEl.classList.remove('active', 'open-doors');

    const bestStyle = GACHA_RARITY_STYLE[gachaSession.bestRarity] || GACHA_RARITY_STYLE.COMMON;
    if (spotCone) spotCone.style.setProperty('--spot-color', bestStyle.beam);

    const list = gachaSession.results;
    boxHost.style.display = 'flex';

    if (list.length === 1) {
      topPill.innerText = '선물 개봉 중';
      const rStyle = GACHA_RARITY_STYLE[list[0].rarity] || GACHA_RARITY_STYLE.COMMON;
      boxHost.innerHTML = `<div class="mv-gift-single">${renderGiftBoxSvg(rStyle.hex, '#FFFDF9', 112)}</div>`;
      playToneSeq([440, 554.37], 0.25);
      scheduleTimer(() => startMochiRunwayStep(0), 680);
    } else {
      topPill.innerText = `선물상자 도착 (10개)`;
      const pileOffsets = [
        [-86, -4, -9], [84, -2, 8], [-44, -6, -5], [46, -5, 6], [0, 2, -2],
        [-68, -42, 7], [66, -40, -7], [-24, -46, -4], [28, -44, 5], [0, -74, 0]
      ];
      boxHost.innerHTML = list.map((res, i) => {
        const rs = GACHA_RARITY_STYLE[res.rarity] || GACHA_RARITY_STYLE.COMMON;
        const [bx, by, brot] = pileOffsets[i % pileOffsets.length];
        return `<div class="mv-gift-drop-item" style="--bx:${bx}px; --by:${by}px; --brot:${brot}deg; animation-delay:${(i * 0.07).toFixed(2)}s;">
          ${renderGiftBoxSvg(rs.hex, '#FFFDF9', 68)}
        </div>`;
      }).join('');

      for (let i = 0; i < Math.min(5, list.length); i++) {
        scheduleTimer(() => {
          playToneSeq([330 + i * 55], 0.14);
          haptic(8);
        }, i * 110);
      }
      scheduleTimer(() => startMochiRunwayStep(0), 1220);
    }
  }

  function startMochiRunwayStep(idx) {
    if (!gachaSession || gachaSession.phase !== 'RUNWAY') return;
    const list = gachaSession.results;
    if (idx >= list.length) {
      triggerScreenFlash('#FFFFFF');
      enterFinalSummaryGrid();
      return;
    }

    gachaSession.runwayIdx = idx;
    const item = list[idx];
    const rRank = RARITY_RANK[item.rarity] || 1;
    const rStyle = GACHA_RARITY_STYLE[item.rarity] || GACHA_RARITY_STYLE.COMMON;
    const isHighlight = (list.length > 1) && (rRank >= 4 || (!item.isDuplicate && rRank >= 3));

    const gateEl = document.getElementById('mvGrandDoorGate');
    const seamEl = document.getElementById('mvDoorCenterSeam');

    if (isHighlight && gateEl && seamEl) {
      seamEl.style.setProperty('--seam-glow', rStyle.hex);
      gateEl.classList.remove('open-doors');
      gateEl.classList.add('active');
      playToneSeq([523.25, 659.25, 783.99], 0.30);
      haptic([18, 30, 24]);

      scheduleTimer(() => {
        if (!gachaSession || gachaSession.phase !== 'RUNWAY') return;
        gateEl.classList.add('open-doors');
        triggerScreenFlash(rStyle.flash);
        renderMochiPoseForStep(idx, true);
      }, 360);

      scheduleTimer(() => {
        if (gateEl) gateEl.classList.remove('active', 'open-doors');
      }, 820);

      scheduleTimer(() => startMochiRunwayStep(idx + 1), 1320);
    } else {
      triggerScreenFlash(rRank >= 4 ? rStyle.flash : '#FFFFFF');
      renderMochiPoseForStep(idx, rRank >= 4 || !item.isDuplicate);
      const holdMs = list.length === 1 ? 1050 : (item.isDuplicate ? 480 : 650);
      scheduleTimer(() => startMochiRunwayStep(idx + 1), holdMs);
    }
  }

  function renderMochiPoseForStep(idx, happyPose) {
    if (!gachaSession) return;
    const eng = window.MadeVocaAvatar;
    const item = gachaSession.results[idx];
    if (!item) return;

    const rStyle = GACHA_RARITY_STYLE[item.rarity] || GACHA_RARITY_STYLE.COMMON;
    const rRank = RARITY_RANK[item.rarity] || 1;
    const topPill = document.getElementById('mvGachaTopStatusPill');
    const boxHost = document.getElementById('mvBoxPileHost');
    const mochiWrap = document.getElementById('mvRunwayMochiWrap');
    const svgHost = document.getElementById('mvRunwayMochiSvgHost');
    const captionEl = document.getElementById('mvRunwayCaption');
    const spotCone = document.getElementById('mvSpotlightCone');

    if (boxHost) boxHost.style.display = 'none';
    if (spotCone) spotCone.style.setProperty('--spot-color', rStyle.beam);
    if (topPill) {
      topPill.innerText = gachaSession.results.length === 1
        ? `${rStyle.name} 파츠 획득!`
        : `피팅 런웨이 (${idx + 1} / ${gachaSession.results.length})`;
    }

    gachaSession.runwayEquipped = applyPartToRunwayState(gachaSession.runwayEquipped, item.itemId, eng);
    const exprKey = happyPose ? 'expr_happy' : 'expr_default';

    if (svgHost) {
      if (eng && typeof eng.renderAvatar === 'function') {
        svgHost.innerHTML = eng.renderAvatar(
          { ...gachaSession.runwayEquipped, expr: exprKey },
          { size: 236, showBg: false, animate: true }
        );
      } else if (eng && typeof eng.renderPartThumb === 'function') {
        svgHost.innerHTML = eng.renderPartThumb(item.itemId, 160);
      }
    }

    const slotKey = item.slot || resolveItemSlot(item.itemId, eng);
    const slotKor = SLOT_LABEL[slotKey] || '파츠';
    const title = getConcisePartTitle(item, eng);
    if (captionEl) {
      captionEl.style.borderColor = rRank >= 3 ? rStyle.hex : '#191F28';
      captionEl.innerHTML = `
        <span style="width:9px;height:9px;border-radius:50%;background:${rStyle.hex};display:inline-block;"></span>
        <span style="color:${rStyle.dark};font-size:11.5px;">[${esc(rStyle.name)}·${esc(slotKor)}]</span>
        <span>${esc(title)}</span>
        ${!item.isDuplicate ? '<span style="font-size:10.5px;background:#FEF9C3;color:#B45309;padding:2px 6px;border-radius:6px;">NEW</span>' : ''}
      `;
    }

    if (mochiWrap) {
      mochiWrap.classList.remove('show');
      void mochiWrap.offsetWidth;
      mochiWrap.classList.add('show');
    }

    playToneSeq(rRank >= 4 ? [659.25, 880, 1046.5] : [523.25, 659.25], 0.22);
    haptic(rRank >= 4 ? [16, 20, 30] : 10);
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
    renderIntroTenSparkles(false);
    if (gachaSession.phase !== 'CARDS') {
      triggerScreenFlash('#FFFFFF');
      enterFinalSummaryGrid();
    }
  }

  function enterFinalSummaryGrid() {
    if (!gachaSession) return;
    gachaSession.phase = 'CARDS';

    const eng = window.MadeVocaAvatar;
    const ov = document.getElementById('mvGachaStageOverlay');
    const vidWrap = document.getElementById('mvCutsceneVideoWrap');
    const runwayStage = document.getElementById('mvRunwayStage');
    const tarotStage = document.getElementById('mvTarotStage');
    const host = document.getElementById('mvTarotCardsHost');
    const skipBtn = document.getElementById('mvGachaSkipBtn');
    const topPill = document.getElementById('mvGachaTopStatusPill');

    ov.classList.remove('hall-phase');
    ov.classList.add('cards-phase');
    if (vidWrap) vidWrap.style.display = 'none';
    if (runwayStage) runwayStage.classList.remove('show');
    tarotStage.classList.add('show');
    skipBtn.style.display = 'none';

    const stamp = Math.max(0, Math.min(4, gachaSession.dupStamp));
    topPill.innerHTML = `중복 스탬프 <strong>${stamp}/5</strong> · 남은 티켓 <strong>${gachaSession.remainingTickets}</strong>`;

    const list = gachaSession.results;
    const isSingle = (list.length === 1);

    const cardsHtml = list.map((res, idx) => {
      const rStyle = GACHA_RARITY_STYLE[res.rarity] || GACHA_RARITY_STYLE.COMMON;
      const slotKey = res.slot || resolveItemSlot(res.itemId, eng);
      const slotKor = SLOT_LABEL[slotKey] || '파츠';
      const pCnt = Math.min(3, Math.max(1, Number(res.themePartCount != null ? res.themePartCount : 1)));
      const isCodexDone = (pCnt >= 3);

      const tagLabel = isSingle
        ? `${res.isDuplicate ? '중복' : '신규'} · ${slotKor}`
        : (res.isDuplicate ? '중복' : slotKor);
      const tagHtml = `<span class="mv-tarot-tag ${res.isDuplicate ? 'dup' : ''}">${esc(tagLabel)}</span>`;

      const thumbSz = isSingle ? 120 : 44;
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
        <div class="mv-result-slot ${isSingle ? 'single-size' : 'ten-size'} rar-${res.rarity} ${isAlreadyEq ? 'equipped-card' : ''}" id="mvTarotFront_${idx}" style="animation-delay:${(idx * 0.04).toFixed(2)}s;" onclick="window.MadeVocaGacha.onClickTarotCard(${idx})">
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
    scheduleTimer(revealSpecialExtrasIfNeeded, 180);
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
      playToneSeq([523.25, 659.25, 783.99, 1046.5], 0.42);
      if ((gachaSession.unlockedBackgrounds || []).length > 0 && typeof window.fireConfetti === 'function') {
        window.fireConfetti(true);
      }
    }
  }

  function flipAllTarotCards() {
    if (gachaSession && gachaSession.phase !== 'CARDS') {
      enterFinalSummaryGrid();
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
      ${canAgain ? `<button type="button" class="mv-gacha-cta-btn primary" onclick="window.MadeVocaGacha.spinAgain(${needTickets})">${needTickets}회 더 개봉</button>` : ''}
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
    renderIntroTenSparkles(false);
    const ov = document.getElementById('mvGachaStageOverlay');
    if (ov) ov.classList.remove('open', 'hall-phase', 'cards-phase');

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
