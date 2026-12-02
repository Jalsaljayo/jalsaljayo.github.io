// ============================================================================
// 메이드보카 (MadeVoca) 시네마틱 소환 연출 전용 엔진 (avatar-gacha.js · 2-A단계)
// - 마비노기 모바일 감성 '운명의 아스트롤라베' 풀스크린 제단 + 60fps 별빛 파티클 캔버스
// - 물리 감속 하프·류트 사운드 + 등급 승격(Fake-out) 빛기둥 + 3D 룬 타로 카드 홀로그램 오픈
// ============================================================================
(function () {
  'use strict';

  const RARITY_RANK = { COMMON: 1, UNCOMMON: 2, RARE: 3, ELITE: 4, LEGEND: 5 };

  const GACHA_RARITY_STYLE = {
    COMMON:   { name: '일반',   hex: '#94A3B8', light: '#F1F5F9', dark: '#334155', glow: 'rgba(148,163,184,0.45)', beamGrad: 'linear-gradient(90deg, transparent, rgba(203,213,225,0.45), rgba(255,255,255,0.85), rgba(203,213,225,0.45), transparent)' },
    UNCOMMON: { name: '고급',   hex: '#34D399', light: '#DCFCE7', dark: '#065F46', glow: 'rgba(52,211,153,0.55)',  beamGrad: 'linear-gradient(90deg, transparent, rgba(16,185,129,0.55), rgba(209,250,229,0.92), rgba(16,185,129,0.55), transparent)' },
    RARE:     { name: '레어',   hex: '#38BDF8', light: '#E0F2FE', dark: '#075985', glow: 'rgba(56,189,248,0.68)',  beamGrad: 'linear-gradient(90deg, transparent, rgba(2,132,199,0.65), rgba(224,242,254,0.96), rgba(2,132,199,0.65), transparent)' },
    ELITE:    { name: '엘리트', hex: '#C084FC', light: '#F3E8FF', dark: '#581C87', glow: 'rgba(192,132,252,0.78)', beamGrad: 'linear-gradient(90deg, transparent, rgba(147,51,234,0.72), rgba(243,232,255,0.98), rgba(147,51,234,0.72), transparent)' },
    LEGEND:   { name: '전설',   hex: '#FBBF24', light: '#FEF3C7', dark: '#78350F', glow: 'rgba(251,191,36,0.92)',  beamGrad: 'linear-gradient(90deg, transparent, rgba(245,158,11,0.82), #FFFFFF, rgba(253,224,71,0.95), transparent)' }
  };

  let audioCtxInstance = null;
  let rafId = null;
  let particles = [];
  let burstParticles = [];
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

  // --------------------------------------------------------------------------
  // 1. 마비노기 감성 하프 · 류트 · 차임 신디사이저 (Web Audio API)
  // --------------------------------------------------------------------------
  function playLuteTick(pitchFactor) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 392 * (pitchFactor || 1);
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.065);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch (e) {}
  }

  function playFakeoutSurgeSound() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.045);
        gain.gain.setValueAtTime(0.11, now + idx * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.045);
        osc.stop(now + idx * 0.045 + 0.29);
      });
    } catch (e) {}
  }

  function playBeamChime(rarityKey) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const chords = {
        COMMON:   [523.25, 659.25, 783.99],
        UNCOMMON: [523.25, 659.25, 783.99, 1046.5],
        RARE:     [587.33, 739.99, 880.0, 1174.66, 1479.98],
        ELITE:    [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98],
        LEGEND:   [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0]
      };
      const notes = chords[rarityKey] || chords.COMMON;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        sub.type = 'sine';
        const t = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        sub.frequency.setValueAtTime(freq * 2, t);
        gain.gain.setValueAtTime(0.13, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        osc.connect(gain);
        sub.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        sub.start(t);
        osc.stop(t + 0.66);
        sub.stop(t + 0.66);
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
      const seq = rank >= 4 ? [base, base * 1.25, base * 1.5] : [base, base * 1.25];
      seq.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = rank >= 4 ? 'triangle' : 'sine';
        const t = now + idx * 0.05;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    } catch (e) {}
  }

  // --------------------------------------------------------------------------
  // 2. 풀스크린 소환 제단 CSS & DOM 1회 주입
  // --------------------------------------------------------------------------
  function injectGachaStageOnce() {
    if (document.getElementById('mvGachaStageStyle')) return;

    const st = document.createElement('style');
    st.id = 'mvGachaStageStyle';
    st.textContent = `
      .mv-gacha-overlay {
        position: fixed; inset: 0; z-index: 650;
        background: radial-gradient(circle at 50% 34%, #1A163A 0%, #0D1226 56%, #060812 100%);
        display: none; flex-direction: column; justify-content: space-between;
        padding: calc(14px + env(safe-area-inset-top, 0px)) 16px calc(20px + var(--safe-bottom, 0px));
        color: #F8FAFC; overflow: hidden; user-select: none;
      }
      .mv-gacha-overlay.open { display: flex; animation: mvGachaFadeIn 0.28s ease-out; }
      @keyframes mvGachaFadeIn { from { opacity: 0; } to { opacity: 1; } }

      @keyframes mvGachaShake {
        0%, 100% { transform: translate(0, 0); }
        15% { transform: translate(-6px, 4px); }
        30% { transform: translate(6px, -5px); }
        45% { transform: translate(-5px, -3px); }
        60% { transform: translate(5px, 4px); }
        75% { transform: translate(-3px, 2px); }
      }
      .mv-gacha-overlay.shake .mv-gacha-center-stage {
        animation: mvGachaShake 0.46s cubic-bezier(.36,.07,.19,.97);
      }

      #mvGachaParticleCanvas {
        position: absolute; inset: 0; width: 100%; height: 100%;
        pointer-events: none; z-index: 1;
      }

      /* 화이트·골드 화면 섬광 */
      .mv-gacha-flash {
        position: absolute; inset: 0; z-index: 9; pointer-events: none;
        background: #FFFFFF; opacity: 0; transition: opacity 0.48s ease-out;
      }
      .mv-gacha-flash.bang { opacity: 0.92; transition: none; }

      /* 운명의 수직 빛기둥 */
      .mv-destiny-beam-wrap {
        position: absolute; inset: 0; z-index: 3; pointer-events: none;
        display: flex; align-items: center; justify-content: center;
        opacity: 0; transition: opacity 0.25s ease;
      }
      .mv-destiny-beam-wrap.active { opacity: 1; }
      .mv-destiny-beam {
        width: 120px; height: 120%;
        transform: scaleX(0.08); opacity: 0;
        filter: blur(2px);
        transition: transform 0.42s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.32s ease;
      }
      .mv-destiny-beam-wrap.active .mv-destiny-beam {
        transform: scaleX(1.25); opacity: 1;
      }
      .mv-destiny-flare-ring {
        position: absolute; width: 220px; height: 220px; border-radius: 50%;
        border: 3px solid rgba(255,255,255,0.85);
        transform: scale(0.2); opacity: 0;
      }
      .mv-destiny-beam-wrap.active .mv-destiny-flare-ring {
        animation: mvFlareExpand 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      @keyframes mvFlareExpand {
        0% { transform: scale(0.25); opacity: 0.95; }
        100% { transform: scale(2.35); opacity: 0; }
      }

      /* 상단 바 (운명 문구 & SKIP 버튼) */
      .mv-gacha-topbar {
        position: relative; z-index: 6; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; justify-content: space-between; align-items: center; min-height: 36px;
      }
      .mv-gacha-pill {
        background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(250, 204, 21, 0.35);
        backdrop-filter: blur(8px); padding: 5px 12px; border-radius: 99px;
        font-size: 11.5px; font-weight: 800; color: #FDE68A;
        display: inline-flex; align-items: center; gap: 6px;
      }
      .mv-gacha-skip-btn {
        background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(255, 255, 255, 0.24);
        backdrop-filter: blur(8px); color: #F8FAFC;
        padding: 6px 14px; border-radius: 99px; font-size: 12px; font-weight: 800;
        cursor: pointer; transition: transform 0.12s ease, background 0.15s ease;
      }
      .mv-gacha-skip-btn:active { transform: scale(0.94); background: rgba(255,255,255,0.22); }

      /* 중앙 무대 (아스트롤라베 휠 뷰 & 카드 덱 뷰 전환) */
      .mv-gacha-center-stage {
        position: relative; z-index: 5; flex: 1; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        overflow-y: auto; padding: 6px 0;
      }

      /* 아스트롤라베 천구의 */
      .mv-astrolabe-box {
        position: relative; width: 268px; height: 268px;
        display: flex; align-items: center; justify-content: center;
        transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.32s ease;
      }
      .mv-astrolabe-box.zoom-burst {
        transform: scale(1.28); opacity: 0; pointer-events: none;
      }
      .mv-astrolabe-pointer {
        position: absolute; top: -10px; left: 50%; transform: translateX(-50%);
        z-index: 7; width: 34px; height: 34px;
        filter: drop-shadow(0 4px 10px rgba(250, 204, 21, 0.7));
      }
      .mv-astro-outer-halo {
        position: absolute; inset: -14px; border-radius: 50%;
        background: radial-gradient(circle, rgba(251,191,36,0.20) 0%, transparent 70%);
        pointer-events: none;
      }
      @keyframes mvAstroCounterSpin {
        from { transform: rotate(360deg); }
        to { transform: rotate(0deg); }
      }
      .mv-astro-inner-ccw {
        animation: mvAstroCounterSpin 16s linear infinite;
        transform-origin: 130px 130px;
      }
      .mv-astro-status-caption {
        margin-top: 18px; font-size: 14px; font-weight: 800; color: #E2E8F0;
        letter-spacing: -0.02em; text-align: center; min-height: 22px;
        text-shadow: 0 2px 10px rgba(0, 0, 0, 0.65);
      }

      /* 3D 룬 타로 카드 결과 스테이지 */
      .mv-tarot-stage {
        width: 100%; display: none; flex-direction: column; align-items: center;
        animation: mvGachaFadeIn 0.32s ease-out;
      }
      .mv-tarot-stage.show { display: flex; }

      .mv-refund-banner {
        background: linear-gradient(90deg, rgba(180,83,9,0.35), rgba(245,158,11,0.45), rgba(180,83,9,0.35));
        border: 1px solid rgba(253, 224, 71, 0.65); color: #FEF08A;
        padding: 7px 14px; border-radius: 99px; font-size: 12px; font-weight: 800;
        margin-bottom: 10px; box-shadow: 0 4px 16px rgba(245, 158, 11, 0.28);
        animation: mvCardDealIn 0.36s cubic-bezier(0.22, 1, 0.36, 1);
      }

      /* 1회 뽑기 대형 영웅 타로 카드 */
      .mv-tarot-grid-single {
        display: flex; justify-content: center; align-items: center;
        width: 100%; padding: 8px 0;
      }
      /* 10연속 뽑기 5열×2행(모바일 최적 반응형) 또는 5열 그리드 */
      .mv-tarot-grid-ten {
        display: grid; grid-template-columns: repeat(5, 1fr); gap: 7px;
        width: 100%; padding: 4px 2px;
      }
      @media (max-width: 370px) {
        .mv-tarot-grid-ten { gap: 5px; }
      }

      @keyframes mvCardDealIn {
        from { opacity: 0; transform: translateY(22px) scale(0.86); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .mv-tarot-slot {
        perspective: 900px; cursor: pointer;
        opacity: 0; animation: mvCardDealIn 0.38s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      .mv-tarot-slot.single-size { width: 196px; height: 266px; }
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
        position: absolute; inset: 0; border-radius: 14px;
        backface-visibility: hidden; -webkit-backface-visibility: hidden;
        overflow: hidden; display: flex; flex-direction: column;
        align-items: center; justify-content: space-between;
      }
      .mv-tarot-slot.single-size .mv-tarot-face { border-radius: 22px; }

      /* 카드 뒷면 (신비한 황금 달·별자리 타로 백) */
      .mv-tarot-back {
        background: linear-gradient(145deg, #1E293B 0%, #0F172A 55%, #1E1B4B 100%);
        border: 1.6px solid rgba(250, 204, 21, 0.55);
        justify-content: center;
      }
      .mv-tarot-slot.aura-RARE:not(.flipped) .mv-tarot-back {
        border-color: #38BDF8; box-shadow: 0 0 14px rgba(56, 189, 248, 0.55);
      }
      .mv-tarot-slot.aura-ELITE:not(.flipped) .mv-tarot-back {
        border-color: #C084FC; box-shadow: 0 0 18px rgba(192, 132, 252, 0.72);
      }
      @keyframes mvLegendPulse {
        0%, 100% { box-shadow: 0 0 16px rgba(251, 191, 36, 0.75), inset 0 0 12px rgba(251, 191, 36, 0.35); }
        50% { box-shadow: 0 0 28px rgba(253, 224, 71, 1), inset 0 0 20px rgba(253, 224, 71, 0.65); }
      }
      .mv-tarot-slot.aura-LEGEND:not(.flipped) .mv-tarot-back {
        border: 2px solid #FDE047;
        animation: mvLegendPulse 1.2s ease-in-out infinite;
      }

      /* 카드 앞면 (아이템 공개 + 홀로그램 포일 쉬머) */
      .mv-tarot-front {
        transform: rotateY(180deg);
        background: linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%);
        color: #191F28; padding: 6px 4px 6px;
        border: 2px solid #CBD5E1;
      }
      .mv-tarot-slot.single-size .mv-tarot-front {
        padding: 14px 14px 13px;
      }
      .mv-tarot-front.rar-UNCOMMON { border-color: #34D399; background: linear-gradient(180deg, #F0FDF4 0%, #FFFFFF 65%); }
      .mv-tarot-front.rar-RARE { border-color: #38BDF8; background: linear-gradient(180deg, #E0F2FE 0%, #FFFFFF 65%); box-shadow: 0 6px 18px rgba(56,189,248,0.28); }
      .mv-tarot-front.rar-ELITE { border-color: #C084FC; background: linear-gradient(180deg, #F3E8FF 0%, #FFFFFF 65%); box-shadow: 0 6px 22px rgba(192,132,252,0.38); }
      .mv-tarot-front.rar-LEGEND { border-color: #FBBF24; background: linear-gradient(180deg, #FEF3C7 0%, #FFFBEB 55%, #FFFFFF 100%); box-shadow: 0 8px 28px rgba(251,191,36,0.52); }

      @keyframes mvHoloSweep {
        0% { transform: translateX(-140%) skewX(-22deg); }
        100% { transform: translateX(240%) skewX(-22deg); }
      }
      .mv-holo-sheen {
        position: absolute; inset: 0; pointer-events: none;
        background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.65) 50%, transparent 100%);
        width: 55%; transform: translateX(-140%) skewX(-22deg);
      }
      .mv-tarot-front.rar-LEGEND .mv-holo-sheen,
      .mv-tarot-front.rar-ELITE .mv-holo-sheen {
        animation: mvHoloSweep 2.6s ease-in-out infinite;
      }

      .mv-tarot-badge-top {
        width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 2px;
      }
      .mv-tarot-rar-pill {
        font-size: 8.5px; font-weight: 900; padding: 1.5px 5px; border-radius: 99px;
        letter-spacing: -0.02em;
      }
      .mv-tarot-slot.single-size .mv-tarot-rar-pill {
        font-size: 11px; padding: 3px 10px;
      }
      .mv-tarot-new-tag {
        font-size: 8px; font-weight: 900; padding: 1px 4px; border-radius: 5px;
        background: #EF4444; color: #FFFFFF;
      }
      .mv-tarot-new-tag.dup { background: #64748B; }
      .mv-tarot-slot.single-size .mv-tarot-new-tag {
        font-size: 10.5px; padding: 2.5px 7px; border-radius: 7px;
      }

      .mv-tarot-thumb-box {
        flex: 1; display: flex; align-items: center; justify-content: center;
        width: 100%; min-height: 0;
      }
      .mv-tarot-item-title {
        font-size: 9.5px; font-weight: 800; color: #191F28; text-align: center;
        line-height: 1.2; word-break: keep-all; width: 100%;
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
      }
      .mv-tarot-slot.single-size .mv-tarot-item-title {
        font-size: 15px; margin-top: 4px;
      }
      .mv-tarot-theme-sub {
        font-size: 11.5px; font-weight: 700; color: #64748B; margin-top: 2px;
      }
      .mv-tarot-equip-mini {
        margin-top: 6px; width: 100%; padding: 7px 10px; border: none; border-radius: 10px;
        background: #3B82A6; color: #FFFFFF; font-size: 12px; font-weight: 800; cursor: pointer;
      }
      .mv-tarot-equip-mini.done { background: #0F172A; color: #FDE047; }

      /* 하단 컨트롤 바 */
      .mv-gacha-bottombar {
        position: relative; z-index: 6; width: 100%; max-width: 440px; margin: 0 auto;
        display: flex; gap: 8px; min-height: 48px; align-items: center; justify-content: center;
      }
      .mv-gacha-cta-btn {
        flex: 1; padding: 14px 14px; border-radius: 15px; border: none;
        font-size: 14px; font-weight: 800; cursor: pointer;
        transition: transform 0.12s ease, opacity 0.15s ease;
      }
      .mv-gacha-cta-btn:active:not(:disabled) { transform: scale(0.97); }
      .mv-gacha-cta-btn.gold {
        background: linear-gradient(90deg, #F59E0B 0%, #FBBF24 50%, #D97706 100%);
        color: #0F172A; box-shadow: 0 6px 20px rgba(245, 158, 11, 0.38);
      }
      .mv-gacha-cta-btn.ghost {
        background: rgba(255, 255, 255, 0.12); color: #F8FAFC;
        border: 1px solid rgba(255, 255, 255, 0.22);
      }
    `;
    document.head.appendChild(st);

    const ov = document.createElement('div');
    ov.id = 'mvGachaStageOverlay';
    ov.className = 'mv-gacha-overlay';
    ov.innerHTML = `
      <canvas id="mvGachaParticleCanvas"></canvas>
      <div id="mvGachaFlash" class="mv-gacha-flash"></div>
      <div id="mvDestinyBeamWrap" class="mv-destiny-beam-wrap">
        <div id="mvDestinyBeam" class="mv-destiny-beam"></div>
        <div id="mvDestinyFlareRing" class="mv-destiny-flare-ring"></div>
      </div>

      <div class="mv-gacha-topbar">
        <div class="mv-gacha-pill" id="mvGachaTopStatusPill">✦ 별빛 아스트롤라베 소환</div>
        <button type="button" id="mvGachaSkipBtn" class="mv-gacha-skip-btn" onclick="window.MadeVocaGacha.skipToCards()">SKIP ▸▸</button>
      </div>

      <div class="mv-gacha-center-stage">
        <!-- 1단계: 아스트롤라베 회전 제단 -->
        <div id="mvAstrolabeSection" style="display:flex; flex-direction:column; align-items:center;">
          <div class="mv-astrolabe-box" id="mvAstrolabeBox">
            <div class="mv-astro-outer-halo"></div>
            <svg class="mv-astrolabe-pointer" viewBox="0 0 40 40">
              <polygon points="20,36 8,10 20,16 32,10" fill="#FDE047" stroke="#78350F" stroke-width="2.2" stroke-linejoin="round"/>
              <circle cx="20" cy="13" r="3.2" fill="#EF4444"/>
            </svg>
            <svg width="260" height="260" viewBox="0 0 260 260">
              <defs>
                <radialGradient id="mvAstroPlate" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#1E1B4B"/>
                  <stop offset="68%" stop-color="#0F172A"/>
                  <stop offset="100%" stop-color="#1E293B"/>
                </radialGradient>
                <linearGradient id="mvAstroGoldRim" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#FEF9C3"/>
                  <stop offset="40%" stop-color="#FACC15"/>
                  <stop offset="75%" stop-color="#D97706"/>
                  <stop offset="100%" stop-color="#78350F"/>
                </linearGradient>
              </defs>
              <!-- 고정 외곽 천구 눈금 테두리 -->
              <circle cx="130" cy="130" r="123" fill="url(#mvAstroPlate)" stroke="url(#mvAstroGoldRim)" stroke-width="4"/>
              <circle cx="130" cy="130" r="115" fill="none" stroke="rgba(253,224,71,0.32)" stroke-width="1.2" stroke-dasharray="3 5"/>

              <!-- 안쪽 역회전 육망성 기하학 룬 링 -->
              <g class="mv-astro-inner-ccw" opacity="0.52">
                <polygon points="130,36 211,177 49,177" fill="none" stroke="#FACC15" stroke-width="1.3"/>
                <polygon points="130,224 211,83 49,83" fill="none" stroke="#38BDF8" stroke-width="1.3"/>
                <circle cx="130" cy="130" r="68" fill="none" stroke="#C084FC" stroke-width="1.2" stroke-dasharray="6 4"/>
              </g>

              <!-- 물리 감속 메인 회전 휠 (12궁 보석 & 한글 고대 룬 각인) -->
              <g id="mvAstroSpinWheel" style="transform-origin:130px 130px;">
                <circle cx="130" cy="130" r="96" fill="none" stroke="url(#mvAstroGoldRim)" stroke-width="2.2"/>
                ${buildAstrolabeWheelNodesSvg()}
              </g>

              <!-- 정중앙 운명 공명 코어 보석 -->
              <circle cx="130" cy="130" r="30" fill="#090D16" stroke="url(#mvAstroGoldRim)" stroke-width="3.2"/>
              <circle id="mvAstrolabeCoreGlow" cx="130" cy="130" r="22" fill="#38BDF8" opacity="0.88"/>
              <polygon points="130,111 143,130 130,149 117,130" fill="#FFFFFF" opacity="0.85"/>
            </svg>
          </div>
          <div class="mv-astro-status-caption" id="mvAstroCaption">별자리의 운명을 조율하고 있습니다...</div>
        </div>

        <!-- 2단계: 3D 룬 타로 카드 결과 덱 -->
        <div id="mvTarotStage" class="mv-tarot-stage">
          <div id="mvGachaRefundBanner" class="mv-refund-banner" style="display:none;"></div>
          <div id="mvTarotCardsHost" style="width:100%;"></div>
        </div>
      </div>

      <div class="mv-gacha-bottombar" id="mvGachaBottomBar"></div>
    `;
    document.body.appendChild(ov);
  }

  function buildAstrolabeWheelNodesSvg() {
    const gemColors = [
      '#FBBF24', '#94A3B8', '#34D399', '#94A3B8', '#38BDF8', '#34D399',
      '#C084FC', '#94A3B8', '#34D399', '#38BDF8', '#94A3B8', '#C084FC'
    ];
    const runes = ['ㄱ', '✦', 'ㄴ', '☽', 'ㄷ', '★', 'ㄹ', '✦', 'ㅁ', '☀', 'ㅂ', '★'];
    let out = '';
    for (let i = 0; i < 12; i++) {
      const deg = i * 30;
      const rad = (deg - 90) * (Math.PI / 180);
      const gx = (130 + Math.cos(rad) * 96).toFixed(1);
      const gy = (130 + Math.sin(rad) * 96).toFixed(1);
      const rx = (130 + Math.cos(rad) * 76).toFixed(1);
      const ry = (130 + Math.sin(rad) * 76).toFixed(1);
      const lx = (130 + Math.cos(rad) * 32).toFixed(1);
      const ly = (130 + Math.sin(rad) * 32).toFixed(1);
      out += `
        <line x1="${lx}" y1="${ly}" x2="${gx}" y2="${gy}" stroke="rgba(253,224,71,0.22)" stroke-width="1.2"/>
        <circle cx="${gx}" cy="${gy}" r="7.2" fill="#0F172A" stroke="#FACC15" stroke-width="1.8"/>
        <circle cx="${gx}" cy="${gy}" r="4.5" fill="${gemColors[i]}"/>
        <text x="${rx}" y="${Number(ry) + 3.5}" text-anchor="middle" font-size="9.5" font-weight="900" fill="rgba(254,240,138,0.78)">${runes[i]}</text>
      `;
    }
    return out;
  }

  function buildTarotBackSvg(isSingle) {
    const w = isSingle ? 124 : 54;
    return `
      <svg width="${w}" height="${Math.round(w * 1.25)}" viewBox="0 0 100 125" opacity="0.9">
        <rect x="6" y="6" width="88" height="113" rx="10" fill="none" stroke="rgba(250,204,21,0.55)" stroke-width="1.6"/>
        <circle cx="50" cy="62" r="28" fill="none" stroke="rgba(250,204,21,0.45)" stroke-width="1.4" stroke-dasharray="4 3"/>
        <path d="M53,44 A14,14 0 1,0 64,66 A11,11 0 1,1 53,44 Z" fill="#FDE047"/>
        <text x="50" y="25" text-anchor="middle" font-size="10" fill="#FACC15">✦</text>
        <text x="50" y="106" text-anchor="middle" font-size="10" fill="#FACC15">✦</text>
      </svg>
    `;
  }

  // --------------------------------------------------------------------------
  // 3. 60fps 별빛 성운 & 광휘 폭발 파티클 캔버스 엔진
  // --------------------------------------------------------------------------
  function startGachaParticles(modeGetter) {
    const canvas = document.getElementById('mvGachaParticleCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = window.innerWidth || 390;
      canvas.height = window.innerHeight || 780;
    };
    resize();

    particles = [];
    burstParticles = [];
    for (let i = 0; i < 58; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 1 + Math.random() * 2.3,
        vy: -(0.35 + Math.random() * 0.95),
        vx: (Math.random() - 0.5) * 0.4,
        alpha: 0.25 + Math.random() * 0.65,
        hue: Math.random() > 0.45 ? '#FDE047' : '#BAE6FD'
      });
    }

    if (rafId) cancelAnimationFrame(rafId);
    const loop = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = canvas.width / 2;
      const cy = canvas.height * 0.44;
      const curMode = modeGetter ? modeGetter() : 'IDLE';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (curMode === 'SPINNING') {
          const dx = cx - p.x;
          const dy = cy - p.y;
          p.x += dx * 0.022 + dy * 0.015;
          p.y += dy * 0.022 - dx * 0.015;
          if (Math.hypot(dx, dy) < 18) {
            p.x = Math.random() * canvas.width;
            p.y = Math.random() > 0.5 ? 0 : canvas.height;
          }
        } else {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -10) { p.y = canvas.height + 10; p.x = Math.random() * canvas.width; }
        }
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.hue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let j = burstParticles.length - 1; j >= 0; j--) {
        const b = burstParticles[j];
        b.x += b.vx;
        b.y += b.vy;
        b.vy += 0.04;
        b.vx *= 0.985;
        b.alpha -= 0.016;
        if (b.alpha <= 0) {
          burstParticles.splice(j, 1);
          continue;
        }
        ctx.globalAlpha = b.alpha;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
  }

  function triggerParticleBurst(hexColor) {
    const canvas = document.getElementById('mvGachaParticleCanvas');
    if (!canvas) return;
    const cx = canvas.width / 2;
    const cy = canvas.height * 0.44;
    for (let i = 0; i < 68; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.2 + Math.random() * 7.5;
      burstParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        r: 1.8 + Math.random() * 3.2,
        alpha: 1,
        color: i % 3 === 0 ? '#FFFFFF' : hexColor
      });
    }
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
  // 4. 시네마틱 소환 메인 시퀀스 실행기 (playSummonSequence)
  // --------------------------------------------------------------------------
  function getBestRarityKey(results) {
    let best = 'COMMON';
    (results || []).forEach((r) => {
      if (r && (RARITY_RANK[r.rarity] || 1) > (RARITY_RANK[best] || 1)) {
        best = r.rarity;
      }
    });
    return best;
  }

  function playSummonSequence(results, opts) {
    injectGachaStageOnce();
    clearAllTimers();

    const list = Array.isArray(results) ? results : [];
    if (list.length === 0) return;

    const options = opts || {};
    const bestRarity = getBestRarityKey(list);
    const bestRank = RARITY_RANK[bestRarity] || 1;
    // 레어 이상일 때 45% 확률(전설은 65%)로 마비노기식 '운명 승격(Fake-out)' 발동!
    const willFakeout = bestRank >= 3 && Math.random() < (bestRank === 5 ? 0.65 : 0.45);
    const initialColorKey = willFakeout ? (bestRank >= 4 ? 'UNCOMMON' : 'COMMON') : bestRarity;

    gachaSession = {
      results: list,
      bestRarity,
      refundedTickets: Number(options.refundedTickets) || 0,
      dupStamp: Number(options.dupStamp) || 0,
      remainingTickets: Number(options.remainingTickets) || 0,
      onEquip: typeof options.onEquip === 'function' ? options.onEquip : null,
      onAgain: typeof options.onAgain === 'function' ? options.onAgain : null,
      onClose: typeof options.onClose === 'function' ? options.onClose : null,
      equippedSnapshot: options.equipped || {},
      phase: 'SPINNING',
      flippedSet: new Set()
    };

    const ov = document.getElementById('mvGachaStageOverlay');
    const astroSec = document.getElementById('mvAstrolabeSection');
    const astroBox = document.getElementById('mvAstrolabeBox');
    const wheelEl = document.getElementById('mvAstroSpinWheel');
    const coreEl = document.getElementById('mvAstrolabeCoreGlow');
    const captionEl = document.getElementById('mvAstroCaption');
    const tarotStage = document.getElementById('mvTarotStage');
    const beamWrap = document.getElementById('mvDestinyBeamWrap');
    const skipBtn = document.getElementById('mvGachaSkipBtn');
    const bottomBar = document.getElementById('mvGachaBottomBar');
    const topPill = document.getElementById('mvGachaTopStatusPill');

    ov.classList.remove('shake');
    astroSec.style.display = 'flex';
    astroBox.classList.remove('zoom-burst');
    tarotStage.classList.remove('show');
    beamWrap.classList.remove('active');
    skipBtn.style.display = 'inline-block';
    bottomBar.innerHTML = '';
    topPill.innerText = list.length === 10 ? '✦ 10연속 별빛 아스트롤라베 소환' : '✦ 별빛 아스트롤라베 소환';
    captionEl.innerText = '별자리의 운명을 조율하고 있습니다...';

    // 초기 코어 색상 세팅
    coreEl.setAttribute('fill', GACHA_RARITY_STYLE[initialColorKey].hex);

    // 휠 초기 각도 리셋 후 물리 감속 회전!
    wheelEl.style.transition = 'none';
    wheelEl.style.transform = 'rotate(0deg)';
    void wheelEl.offsetWidth;

    const targetDeg = 1260 + Math.floor(Math.random() * 360);
    wheelEl.style.transition = 'transform 1.85s cubic-bezier(0.12, 0.88, 0.20, 1)';
    wheelEl.style.transform = `rotate(${targetDeg}deg)`;

    ov.classList.add('open');
    startGachaParticles(() => (gachaSession ? gachaSession.phase : 'IDLE'));

    // 물리 감속 커브에 맞춘 류트 틱 사운드 & 햅틱 스케줄
    const tickTimes = [70, 150, 240, 340, 455, 585, 730, 895, 1080, 1290, 1530, 1780];
    tickTimes.forEach((ms, idx) => {
      scheduleTimer(() => {
        if (!gachaSession || gachaSession.phase !== 'SPINNING') return;
        playLuteTick(1 + idx * 0.035);
        if (idx % 2 === 0) haptic(8);
      }, ms);
    });

    // 1.88초: 코어 공명 & (필요시) 운명 승격 연출 -> 빛기둥 폭발!
    if (willFakeout) {
      scheduleTimer(() => {
        if (!gachaSession || gachaSession.phase !== 'SPINNING') return;
        captionEl.innerHTML = '<span style="color:#FDE047;">⚡ 별빛이 공명하며 운명이 승격됩니다!</span>';
        ov.classList.add('shake');
        haptic([30, 40, 50]);
        playFakeoutSurgeSound();
        coreEl.setAttribute('fill', GACHA_RARITY_STYLE[bestRarity].hex);
      }, 1860);

      scheduleTimer(() => {
        triggerDestinyBeamAndCards();
      }, 2480);
    } else {
      scheduleTimer(() => {
        triggerDestinyBeamAndCards();
      }, 1900);
    }
  }

  function triggerDestinyBeamAndCards() {
    if (!gachaSession || gachaSession.phase === 'CARDS') return;
    gachaSession.phase = 'BEAM';

    const rStyle = GACHA_RARITY_STYLE[gachaSession.bestRarity] || GACHA_RARITY_STYLE.COMMON;
    const ov = document.getElementById('mvGachaStageOverlay');
    const astroBox = document.getElementById('mvAstrolabeBox');
    const flashEl = document.getElementById('mvGachaFlash');
    const beamWrap = document.getElementById('mvDestinyBeamWrap');
    const beamEl = document.getElementById('mvDestinyBeam');
    const flareRing = document.getElementById('mvDestinyFlareRing');
    const captionEl = document.getElementById('mvAstroCaption');

    beamEl.style.background = rStyle.beamGrad;
    flareRing.style.borderColor = rStyle.hex;
    captionEl.innerHTML = `<span style="color:${rStyle.hex}; font-size:16px;">✦ ${rStyle.name} 등급의 별빛이 강림했습니다! ✦</span>`;

    flashEl.classList.add('bang');
    setTimeout(() => flashEl.classList.remove('bang'), 60);

    beamWrap.classList.add('active');
    astroBox.classList.add('zoom-burst');
    triggerParticleBurst(rStyle.hex);
    playBeamChime(gachaSession.bestRarity);

    if ((RARITY_RANK[gachaSession.bestRarity] || 1) >= 4) {
      ov.classList.add('shake');
      haptic([45, 30, 75]);
    } else {
      haptic(25);
    }

    scheduleTimer(() => {
      enterTarotCardsStage();
    }, 680);
  }

  function skipToCards() {
    if (!gachaSession) return;
    clearAllTimers();
    if (gachaSession.phase !== 'CARDS') {
      const rStyle = GACHA_RARITY_STYLE[gachaSession.bestRarity] || GACHA_RARITY_STYLE.COMMON;
      triggerParticleBurst(rStyle.hex);
      enterTarotCardsStage(true);
    } else {
      flipAllTarotCards();
    }
  }

  // --------------------------------------------------------------------------
  // 5. 3D 룬 타로 카드 덱 렌더링 및 개별/일괄 오픈
  // --------------------------------------------------------------------------
  function enterTarotCardsStage(autoFlipImmediately) {
    if (!gachaSession) return;
    gachaSession.phase = 'CARDS';

    const eng = window.MadeVocaAvatar;
    const astroSec = document.getElementById('mvAstrolabeSection');
    const beamWrap = document.getElementById('mvDestinyBeamWrap');
    const tarotStage = document.getElementById('mvTarotStage');
    const host = document.getElementById('mvTarotCardsHost');
    const refundBanner = document.getElementById('mvGachaRefundBanner');
    const skipBtn = document.getElementById('mvGachaSkipBtn');
    const topPill = document.getElementById('mvGachaTopStatusPill');

    astroSec.style.display = 'none';
    beamWrap.classList.remove('active');
    tarotStage.classList.add('show');
    skipBtn.style.display = 'none';

    const stamp = Math.max(0, Math.min(2, gachaSession.dupStamp));
    topPill.innerHTML = `✦ 중복 스탬프 <strong>${stamp} / 3</strong> &nbsp;·&nbsp; 🎟️ 잔여 <strong>${gachaSession.remainingTickets}장</strong>`;

    if (gachaSession.refundedTickets > 0) {
      refundBanner.style.display = 'inline-block';
      refundBanner.innerText = `🎟️ 중복 3회 스탬프 달성! 이용권 +${gachaSession.refundedTickets}장 자동 페이백!`;
    } else {
      refundBanner.style.display = 'none';
    }

    const list = gachaSession.results;
    const isSingle = (list.length === 1);

    const cardsHtml = list.map((res, idx) => {
      const rStyle = GACHA_RARITY_STYLE[res.rarity] || GACHA_RARITY_STYLE.COMMON;
      const thumbSize = isSingle ? 118 : 44;
      const thumbSvg = (eng && typeof eng.renderPartThumb === 'function')
        ? eng.renderPartThumb(res.itemId, thumbSize)
        : '';
      const isEq = (gachaSession.equippedSnapshot[res.slot] === res.itemId);
      const delaySec = (idx * 0.055).toFixed(3);

      return `
        <div class="mv-tarot-slot ${isSingle ? 'single-size' : 'ten-size'} aura-${res.rarity}" id="mvTarotCard_${idx}" style="animation-delay:${delaySec}s;" onclick="window.MadeVocaGacha.onClickTarotCard(${idx})">
          <div class="mv-tarot-inner">
            <div class="mv-tarot-face mv-tarot-back">
              ${buildTarotBackSvg(isSingle)}
            </div>
            <div class="mv-tarot-face mv-tarot-front rar-${res.rarity}">
              <div class="mv-holo-sheen"></div>
              <div class="mv-tarot-badge-top">
                <span class="mv-tarot-rar-pill" style="background:${rStyle.light}; color:${rStyle.dark};">${rStyle.name}</span>
                <span class="mv-tarot-new-tag ${res.isDuplicate ? 'dup' : ''}">${res.isDuplicate ? '중복+1' : 'NEW'}</span>
              </div>
              <div class="mv-tarot-thumb-box">${thumbSvg}</div>
              <div style="width:100%; text-align:center;">
                <div class="mv-tarot-item-title">${esc(res.itemName)}</div>
                ${isSingle ? `<div class="mv-tarot-theme-sub">${esc(res.themeName || '')}</div>` : ''}
                ${isSingle ? `<button type="button" id="mvSingleEquipBtn" class="mv-tarot-equip-mini ${isEq ? 'done' : ''}" onclick="event.stopPropagation(); window.MadeVocaGacha.equipItemAt(0)">${isEq ? '착용 중 ✓' : '바로 착용하기'}</button>` : ''}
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
      }, isSingle ? 320 : 120);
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
      if (rRank >= 4) {
        haptic([25, 25, 45]);
        if (typeof window.fireConfetti === 'function') window.fireConfetti(rRank === 5);
      } else {
        haptic(12);
      }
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
        delay += 85;
      }
    }
  }

  function onClickTarotCard(idx) {
    if (!gachaSession) return;
    if (!gachaSession.flippedSet.has(idx)) {
      flipSingleCard(idx);
      return;
    }
    // 이미 뒤집힌 카드를 터치하면 즉시 장착!
    equipItemAt(idx);
  }

  function equipItemAt(idx) {
    if (!gachaSession || !gachaSession.results[idx]) return;
    const res = gachaSession.results[idx];
    gachaSession.equippedSnapshot[res.slot] = res.itemId;
    const singleBtn = document.getElementById('mvSingleEquipBtn');
    if (singleBtn && idx === 0) {
      singleBtn.classList.add('done');
      singleBtn.innerText = '착용 완료 ✓';
    }
    if (gachaSession.onEquip) {
      gachaSession.onEquip(res.itemId);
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
      ${canAgain ? `<button type="button" class="mv-gacha-cta-btn gold" onclick="window.MadeVocaGacha.spinAgain(${needTickets})">🎡 ${needTickets}회 더 소환 (🎟️ ${needTickets})</button>` : ''}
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
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    const ov = document.getElementById('mvGachaStageOverlay');
    if (ov) ov.classList.remove('open', 'shake');

    const cb = gachaSession && gachaSession.onClose;
    gachaSession = null;
    if (!silent && typeof cb === 'function') cb();
  }

  // ESC 및 안드로이드 물리 뒤로가기 연동 (소환 회전 중 실수 닫힘 방지, 카드 오픈 후 안전 닫기)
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
    equipItemAt,
    spinAgain,
    closeStage,
    isOpen: function () {
      const ov = document.getElementById('mvGachaStageOverlay');
      return Boolean(ov && ov.classList.contains('open'));
    }
  };
})();
