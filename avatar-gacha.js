// ============================================================================
// 메이드보카 (MadeVoca) 6종 전용 셀 애니메이션 가챠 엔진 (avatar-gacha.js v11)
// - 소환 버튼 클릭 즉시(0ms 동기 제스처) 비디오 권한 잠금 해제 & 선행 버퍼링
// - 이중확장자 404 이중 콜백(AbortError 연쇄 스킵) 원천 차단 + 엘리트/전설 무결점 전환
// - 음향 자동재생 제한 브라우저용 [소리 켜기] 원탭 복구 버튼 지원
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
  const REMOTE_MEDIA_BASE = 'https://madevoca.com/';
  const GACHA_VIDEO_VER = '?v=20261214_set86';

  // 실제 존재하는 유효 MP4 후보만 중복 없이 반환 (BGM 포함 v70 캐시 즉시 갱신)
  function getVideoCandidates(bestRarity, isTen) {
    const tierKey = bestRarity === 'LEGEND' ? 'legend' : (bestRarity === 'ELITE' ? 'elite' : 'normal');
    const cnt = isTen ? '10' : '1';
    const altCnt = isTen ? '1' : '10';
    const raw = [
      `./gacha-${tierKey}-${cnt}.mp4${GACHA_VIDEO_VER}`,
      `${REMOTE_MEDIA_BASE}gacha-${tierKey}-${cnt}.mp4${GACHA_VIDEO_VER}`,
      `./gacha-${tierKey}-${altCnt}.mp4${GACHA_VIDEO_VER}`,
      `./gacha-normal-${cnt}.mp4${GACHA_VIDEO_VER}`,
      `./gacha-intro.mp4${GACHA_VIDEO_VER}`
    ];
    return Array.from(new Set(raw));
  }

  let audioCtxInstance = null;
  let activeTimers = [];
  let gachaSession = null;
  let currentPlayToken = 0;
  let primedVideoKey = '';
  let primedVideoFailed = false;
  let videosPreloaded = false;
  let highTierVideosPreloaded = false;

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

  // ==========================================================================
  // [v83] 6종 MP4 44.1kHz 실제 오디오 파형(킥·스네어·드롭) 실측 비트맵 & 실시간 동기화 엔진
  // - 무음 인트로(0~0.88s) 및 드롭 직전 숨고르기 정적 구간(3.23~3.65s) 진동 완전 제거
  // - 리듬 정박(36~52ms '탁!') · 중간 강박(60~88ms '쿵!') · 하이라이트 드롭(126~172ms '콰앙!') 강약 분리
  // - 통배열 일괄 예약 대신 video.currentTime 실시간 추적 + 모터 시동 관성(22ms) 선행 보정으로 끝까지 무밀림 동기화
  // ==========================================================================
  const MOTOR_SPINUP_LEAD_SEC = 0.022;

  const GACHA_BGM_HAPTIC_SCORES = {
    'normal-1': [
      [0.945, 36, 0], [1.205, 40, 0], [1.419, 68, 1],
      [1.768, 44, 0], [1.961, 38, 0], [2.247, 42, 0], [2.387, 62, 0],
      [2.676, 44, 0], [2.896, 40, 0], [3.046, 38, 0], [3.220, 48, 0],
      // 3.27~3.65s 드롭 직전 정적 여백 유지 후 3.655s 실제 메인 드롭 폭발!
      [3.655, 136, 2], [3.868, 46, 0], [3.995, 44, 0], [4.460, 92, 1]
    ],
    'normal-10': [
      [1.130, 38, 0], [1.449, 58, 0], [1.833, 78, 1],
      [2.080, 46, 0], [2.212, 44, 0], [2.427, 48, 0], [2.761, 40, 0], [3.220, 46, 0],
      // 3.27~3.74s 드롭 직전 정적 여백 유지 후 3.741s 10상자 메인 폭발!
      [3.741, 152, 2], [3.975, 50, 0], [4.550, 98, 1]
    ],
    'elite-1': [
      [0.945, 36, 0], [1.175, 42, 0], [1.320, 70, 1], [1.539, 66, 0],
      [1.766, 42, 0], [1.956, 44, 0], [2.242, 42, 0], [2.402, 60, 0],
      [2.806, 56, 0], [3.011, 40, 0], [3.290, 64, 0],
      [3.482, 54, 0], [3.652, 52, 0], [3.839, 74, 1], [3.998, 44, 0],
      [4.420, 162, 2], [4.729, 44, 0], [4.861, 80, 1]
    ],
    'elite-10': [
      [0.945, 36, 0], [1.220, 64, 1], [1.385, 50, 0], [1.624, 46, 0], [1.768, 54, 0],
      [2.080, 88, 1], [2.387, 50, 0], [2.790, 48, 0], [3.220, 52, 0], [3.450, 42, 0],
      [3.694, 92, 2], [3.864, 134, 2], [4.078, 48, 0], [4.465, 152, 1]
    ],
    'legend-1': [
      [0.885, 42, 0], [1.025, 56, 1], [1.352, 70, 0], [1.535, 50, 0], [1.754, 66, 0],
      [1.956, 44, 0], [2.160, 40, 0], [2.388, 74, 0], [2.610, 44, 0], [2.800, 58, 0],
      [3.028, 40, 0], [3.220, 50, 0],
      [3.455, 104, 2], [3.638, 72, 0], [3.952, 126, 2],
      [4.158, 44, 0], [4.310, 74, 0], [4.512, 172, 2]
    ],
    'legend-10': [
      [0.945, 38, 0], [1.143, 74, 1], [1.295, 54, 0], [1.488, 52, 0], [1.767, 68, 0],
      [2.062, 114, 1], [2.391, 52, 0], [2.615, 38, 0], [2.845, 48, 0], [3.220, 50, 0],
      [3.500, 82, 2], [3.660, 68, 0], [3.875, 138, 2],
      [4.095, 46, 0], [4.470, 76, 0], [4.630, 162, 2]
    ]
  };

  let gachaHapticRafId = null;
  let gachaHapticPunchTimer = null;

  function triggerVideoBeatPunch(videoEl, punchLevel) {
    if (!videoEl || !punchLevel) return;
    if (gachaHapticPunchTimer) {
      clearTimeout(gachaHapticPunchTimer);
      gachaHapticPunchTimer = null;
    }
    videoEl.classList.remove('mv-vid-punch-sm', 'mv-vid-punch-lg');
    void videoEl.offsetWidth;
    videoEl.classList.add(punchLevel >= 2 ? 'mv-vid-punch-lg' : 'mv-vid-punch-sm');
    gachaHapticPunchTimer = setTimeout(function () {
      videoEl.classList.remove('mv-vid-punch-sm', 'mv-vid-punch-lg');
      gachaHapticPunchTimer = null;
    }, 170);
  }

  function stopGachaHapticTimeline(cancelMotorNow) {
    if (gachaHapticRafId) {
      cancelAnimationFrame(gachaHapticRafId);
      gachaHapticRafId = null;
    }
    if (gachaHapticPunchTimer) {
      clearTimeout(gachaHapticPunchTimer);
      gachaHapticPunchTimer = null;
    }
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    if (videoEl) {
      videoEl.classList.remove('mv-vid-punch-sm', 'mv-vid-punch-lg');
    }
    if (cancelMotorNow) {
      if (typeof window.cancelActiveHapticSequence === 'function') {
        window.cancelActiveHapticSequence();
      } else {
        haptic(0);
      }
    }
  }

  function startGachaHapticTimeline(videoEl, videoKey, expectedToken) {
    stopGachaHapticTimeline(false);
    if (!videoEl) return;
    const score = GACHA_BGM_HAPTIC_SCORES[videoKey] || GACHA_BGM_HAPTIC_SCORES['normal-1'];
    let nextIdx = 0;
    let lastTime = -1;

    function stepBeatLoop() {
      if (!gachaSession || gachaSession.phase !== 'VIDEO' || expectedToken !== currentPlayToken) {
        gachaHapticRafId = null;
        return;
      }
      if (!document.hidden && !videoEl.paused && !videoEl.ended && videoEl.readyState >= 2) {
        const ct = Number(videoEl.currentTime) || 0;
        if (lastTime > 0.25 && ct + 0.12 < lastTime) {
          nextIdx = 0;
        }
        lastTime = ct;

        const senseTime = ct + MOTOR_SPINUP_LEAD_SEC;
        let firedCue = null;
        while (nextIdx < score.length && senseTime >= score[nextIdx][0]) {
          if (senseTime - score[nextIdx][0] <= 0.14) {
            firedCue = score[nextIdx];
          }
          nextIdx++;
        }
        if (firedCue) {
          haptic(firedCue[1]);
          if (firedCue[2] > 0) {
            triggerVideoBeatPunch(videoEl, firedCue[2]);
          }
        }
      }
      if (nextIdx < score.length) {
        gachaHapticRafId = requestAnimationFrame(stepBeatLoop);
      } else {
        gachaHapticRafId = null;
      }
    }

    gachaHapticRafId = requestAnimationFrame(stepBeatLoop);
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

  function detachVideoHandlers(videoEl) {
    if (!videoEl) return;
    videoEl.onended = null;
    videoEl.onerror = null;
    videoEl.ontimeupdate = null;
    videoEl.onplaying = null;
    videoEl.onloadeddata = null;
    videoEl.oncanplay = null;
    videoEl.onwaiting = null;
    videoEl.onpause = null;
    videoEl.onseeked = null;
  }

  function setPrimingVeilVisible(visible) {
    const veil = document.getElementById('mvGachaPrimingVeil');
    if (!veil) return;
    veil.classList.toggle('hide', !visible);
  }

  function preloadVideos(includeHighTiers) {
    injectGachaStageOnce();
    if (!videosPreloaded) {
      videosPreloaded = true;
      [`./gacha-normal-1.mp4${GACHA_VIDEO_VER}`, `./gacha-normal-10.mp4${GACHA_VIDEO_VER}`].forEach((url) => {
        try {
          const link = document.createElement('link');
          link.rel = 'preload';
          link.as = 'video';
          link.href = url;
          document.head.appendChild(link);
        } catch (e) {}
      });
    }
    if (includeHighTiers && !highTierVideosPreloaded) {
      highTierVideosPreloaded = true;
      [`./gacha-elite-1.mp4${GACHA_VIDEO_VER}`, `./gacha-legend-1.mp4${GACHA_VIDEO_VER}`].forEach((url) => {
        try {
          const link = document.createElement('link');
          link.rel = 'preload';
          link.as = 'video';
          link.href = url;
          document.head.appendChild(link);
        } catch (e) {}
      });
    }
  }

  function injectGachaStageOnce() {
    if (document.getElementById('mvGachaStageStyleV11')) return;
    if (!document.body) return;

    const oldSt = document.getElementById('mvGachaStageStyleV10');
    if (oldSt) oldSt.remove();
    const oldOv = document.getElementById('mvGachaStageOverlay');
    if (oldOv) oldOv.remove();

    const st = document.createElement('style');
    st.id = 'mvGachaStageStyleV11';
    st.textContent = `
      .mv-gacha-overlay {
        position: fixed; top: 0; left: 0; right: 0;
        height: var(--mv-vis-h, 100dvh); min-height: 100%;
        z-index: 850 !important;
        background: #FAF9F6;
        display: none; flex-direction: column; justify-content: space-between;
        padding: calc(14px + env(safe-area-inset-top, 0px)) 16px calc(18px + var(--safe-bottom, 0px));
        color: var(--text-main, #191F28); overflow: hidden; user-select: none;
      }
      .mv-gacha-overlay.open { display: flex; animation: mvGachaFadeIn 0.14s ease-out; }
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
        will-change: transform;
      }
      @keyframes mvGachaBeatPunchSm {
        0%   { transform: translateZ(0) scale(1); }
        38%  { transform: translateZ(0) scale(1.014); }
        100% { transform: translateZ(0) scale(1); }
      }
      @keyframes mvGachaBeatPunchLg {
        0%   { transform: translateZ(0) scale(1); }
        35%  { transform: translateZ(0) scale(1.026); }
        100% { transform: translateZ(0) scale(1); }
      }
      #mvGachaCutsceneVideo.mv-vid-punch-sm {
        animation: mvGachaBeatPunchSm 0.16s cubic-bezier(0.22, 1, 0.36, 1);
      }
      #mvGachaCutsceneVideo.mv-vid-punch-lg {
        animation: mvGachaBeatPunchLg 0.18s cubic-bezier(0.22, 1, 0.36, 1);
      }

      /* 서버 추첨 대기(0.15~0.3초) 및 첫 프레임 디코딩 전까지 감싸주는 웜 파스텔 소환 베일 */
      .mv-gacha-priming-veil {
        position: absolute; inset: 0; z-index: 6;
        background: #FAF9F6;
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px;
        opacity: 1; pointer-events: none;
        transition: opacity 0.16s ease-out;
      }
      .mv-gacha-priming-veil.hide {
        opacity: 0;
      }
      @keyframes mvPrimeEmblemCharge {
        0%, 100% {
          transform: scale(0.95) rotate(-4deg);
          filter: drop-shadow(0 6px 16px rgba(56, 189, 248, 0.30));
        }
        50% {
          transform: scale(1.06) rotate(4deg);
          filter: drop-shadow(0 8px 22px rgba(245, 158, 11, 0.38));
        }
      }
      .mv-prime-crest {
        width: 78px; height: 78px;
        object-fit: contain;
        display: block;
        user-select: none;
        -webkit-user-drag: none;
        animation: mvPrimeEmblemCharge 1.5s ease-in-out infinite;
      }
      .mv-prime-caption {
        font-size: 13px; font-weight: 800; color: var(--primary-dark, #2C6786);
        letter-spacing: -0.02em;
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
        display: flex; justify-content: space-between; align-items: center; min-height: 36px; gap: 8px;
      }
      .mv-gacha-pill {
        background: rgba(25, 31, 40, 0.54); backdrop-filter: blur(8px);
        padding: 6px 12px; border-radius: 99px; font-size: 12px; font-weight: 800; color: #FFFFFF;
      }
      .mv-gacha-overlay.cards-phase .mv-gacha-pill {
        background: #FFFFFF; color: #475569;
        border: 1px solid rgba(25,31,40,0.08);
        box-shadow: 0 4px 14px rgba(25,31,40,0.05);
      }
      .mv-gacha-top-actions {
        display: inline-flex; align-items: center; gap: 6px;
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
    const soundSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
    const crestSvg = `<img src="./assets/avatar/summon_circle.webp${GACHA_VIDEO_VER}" alt="" class="mv-prime-crest" width="78" height="78" decoding="sync" />`;

    const ov = document.createElement('div');
    ov.id = 'mvGachaStageOverlay';
    ov.className = 'mv-gacha-overlay';
    ov.innerHTML = `
      <div id="mvCutsceneVideoWrap" class="mv-cutscene-video-wrap">
        <video id="mvGachaCutsceneVideo" playsinline webkit-playsinline preload="auto"></video>
        <div id="mvGachaPrimingVeil" class="mv-gacha-priming-veil">
          ${crestSvg}
          <div class="mv-prime-caption">소환문을 여는 중...</div>
        </div>
      </div>
      <div id="mvGachaFlash" class="mv-gacha-flash"></div>

      <div class="mv-gacha-topbar">
        <div class="mv-gacha-pill" id="mvGachaTopStatusPill">소환 중</div>
        <div class="mv-gacha-top-actions">
          <button type="button" id="mvGachaUnmuteBtn" class="mv-gacha-skip-btn" style="display:none;" onclick="window.MadeVocaGacha.unmuteVideo()">
            ${soundSvg}<span>소리 켜기</span>
          </button>
          <button type="button" id="mvGachaSkipBtn" class="mv-gacha-skip-btn" onclick="window.MadeVocaGacha.skipToCards()">
            <span>건너뛰기</span>${skipArrowSvg}
          </button>
        </div>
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

  function unmuteVideo() {
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    const unmuteBtn = document.getElementById('mvGachaUnmuteBtn');
    if (videoEl) {
      videoEl.muted = false;
      try { videoEl.volume = 1.0; } catch (e) {}
      videoEl.play().catch(() => {});
    }
    if (unmuteBtn) unmuteBtn.style.display = 'none';
  }

  // [핵심] 소환 버튼 클릭 동기 이벤트(0ms, await RPC 이전!)에서 즉시 호출해 브라우저 미디어 권한 잠금 해제
  function primeOnUserGesture(spinCount, primeOpts) {
    injectGachaStageOnce();
    stopGachaHapticTimeline(true);
    clearAllTimers();
    getAudioCtx();

    const isTen = Number(spinCount) > 1;
    const isGuarantee = Boolean(primeOpts && primeOpts.isGuarantee);
    const ov = document.getElementById('mvGachaStageOverlay');
    const vidWrap = document.getElementById('mvCutsceneVideoWrap');
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    const flashEl = document.getElementById('mvGachaFlash');
    const tarotStage = document.getElementById('mvTarotStage');
    const extrasEl = document.getElementById('mvGachaSpecialExtras');
    const tapHintEl = document.getElementById('mvTarotTenTapHint');
    const skipBtn = document.getElementById('mvGachaSkipBtn');
    const unmuteBtn = document.getElementById('mvGachaUnmuteBtn');
    const bottomBar = document.getElementById('mvGachaBottomBar');
    const topPill = document.getElementById('mvGachaTopStatusPill');
    if (!ov || !videoEl) return;

    ov.classList.remove('cards-phase');
    if (flashEl) flashEl.classList.remove('hold-white');
    if (tarotStage) tarotStage.classList.remove('show');
    if (tapHintEl) tapHintEl.style.display = 'none';
    if (extrasEl) { extrasEl.classList.remove('show'); extrasEl.innerHTML = ''; }
    if (unmuteBtn) unmuteBtn.style.display = 'none';

    const primeCapEl = ov.querySelector('.mv-prime-caption');
    if (primeCapEl) {
      primeCapEl.innerText = isGuarantee ? '코스튬 확정 소환문을 여는 중...' : '코스튬 소환문을 여는 중...';
    }
    setPrimingVeilVisible(true);
    vidWrap.style.display = 'flex';
    skipBtn.style.display = 'none';
    bottomBar.innerHTML = '';
    topPill.innerText = isGuarantee ? '코스튬 확정 소환 중...' : (isTen ? '10회 코스튬 소환 중...' : '1회 코스튬 소환 중...');
    ov.classList.add('open');
    // [v83] 버튼 터치 즉시 짧은 단일 탭 진동(24ms)만 발송해 무음 인트로(0~0.88s) 동안 불필요한 진동 간섭 제거
    haptic(24);

    const myToken = ++currentPlayToken;
    primedVideoKey = isTen ? 'normal-10' : 'normal-1';
    primedVideoFailed = false;

    detachVideoHandlers(videoEl);
    videoEl.playsInline = true;
    videoEl.setAttribute('playsinline', '');
    videoEl.setAttribute('webkit-playsinline', '');
    videoEl.muted = !isSoundOn();
    // RPC 대기(0.15초) 중에는 볼륨 0으로 오디오 자동재생 권한만 해제하고, 본재생 시 0.00초부터 볼륨 1.0으로 깔끔하게 BGM 시작
    try { videoEl.volume = 0; } catch (e) {}
    videoEl.src = (isTen ? './gacha-normal-10.mp4' : './gacha-normal-1.mp4') + GACHA_VIDEO_VER;
    try { videoEl.load(); } catch (e) {}

    videoEl.onerror = function () {
      if (myToken !== currentPlayToken) return;
      primedVideoFailed = true;
    };

    const p = videoEl.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (myToken !== currentPlayToken) return;
        if (err && err.name === 'AbortError') return;
        videoEl.muted = true;
        if (isSoundOn() && unmuteBtn) unmuteBtn.style.display = 'inline-flex';
        const p2 = videoEl.play();
        if (p2 && typeof p2.catch === 'function') {
          p2.catch((err2) => {
            if (myToken !== currentPlayToken) return;
            if (err2 && err2.name === 'AbortError') return;
            primedVideoFailed = true;
          });
        }
      });
    }
  }

  function cancelPendingStage() {
    ++currentPlayToken;
    primedVideoKey = '';
    primedVideoFailed = false;
    stopGachaHapticTimeline(true);
    clearAllTimers();
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    const unmuteBtn = document.getElementById('mvGachaUnmuteBtn');
    if (unmuteBtn) unmuteBtn.style.display = 'none';
    if (videoEl) {
      detachVideoHandlers(videoEl);
      try {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      } catch (e) {}
    }
    setPrimingVeilVisible(false);
    const ov = document.getElementById('mvGachaStageOverlay');
    if (ov) ov.classList.remove('open', 'cards-phase');
    gachaSession = null;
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

  // 1) 서버 추첨 완료 후 당첨 최고 등급(normal / elite / legend) × 횟수(1 / 10) 영상 본재생
  function playSummonSequence(results, opts) {
    injectGachaStageOnce();
    clearAllTimers();

    const list = Array.isArray(results) ? results : [];
    if (list.length === 0) {
      cancelPendingStage();
      return;
    }

    const options = opts || {};
    const bonusRewards = Array.isArray(options.bonusRewards) ? options.bonusRewards : [];
    const unlockedBgs = Array.isArray(options.unlockedBackgrounds)
      ? options.unlockedBackgrounds
      : (Array.isArray(options.unlockedCostumes) ? options.unlockedCostumes : []);
    const bestRarity = getBestRarityAcrossAll(list, bonusRewards, unlockedBgs);
    const isTen = list.length > 1;
    const targetTierKey = bestRarity === 'LEGEND' ? 'legend' : (bestRarity === 'ELITE' ? 'elite' : 'normal');
    const targetVideoKey = `${targetTierKey}-${isTen ? '10' : '1'}`;

    gachaSession = {
      results: list,
      bonusRewards,
      unlockedBackgrounds: unlockedBgs,
      bestRarity,
      isGuaranteeSpin: Boolean(options.isGuaranteeSpin),
      earnedGuaranteeTickets: Math.max(0, Number(options.earnedGuaranteeTickets) || 0),
      remainingGuaranteeTickets: Math.max(0, Number(options.remainingGuaranteeTickets) || 0),
      hasUnownedParts: options.hasUnownedParts !== false,
      refundedTickets: Number(options.refundedTickets) || 0,
      dupStamp: Number(options.dupStamp) || 0,
      remainingTickets: Number(options.remainingTickets) || 0,
      onEquip: typeof options.onEquip === 'function' ? options.onEquip : null,
      onAgain: typeof options.onAgain === 'function' ? options.onAgain : null,
      onUseGuarantee: typeof options.onUseGuarantee === 'function' ? options.onUseGuarantee : null,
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
    const unmuteBtn = document.getElementById('mvGachaUnmuteBtn');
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
    topPill.innerText = gachaSession.isGuaranteeSpin ? '코스튬 확정 소환' : (isTen ? '10회 코스튬 소환' : '1회 코스튬 소환');

    ov.classList.add('open');

    let transitioned = false;
    let playbackWatchdogId = null;
    let tailEndTimerId = null;

    const finishVideoIntoCards = (fromNaturalEnd) => {
      if (transitioned || !gachaSession) return;
      transitioned = true;
      ++currentPlayToken;
      stopGachaHapticTimeline(false);
      primedVideoKey = '';
      if (tailEndTimerId) {
        clearTimeout(tailEndTimerId);
        tailEndTimerId = null;
      }
      detachVideoHandlers(videoEl);
      if (!fromNaturalEnd) {
        try { videoEl.pause(); } catch (e) {}
      }
      setPrimingVeilVisible(false);
      if (unmuteBtn) unmuteBtn.style.display = 'none';
      transitionWhiteoutToResults();
    };

    const armPlayingSafetyTimer = () => {
      setPrimingVeilVisible(false);
      try { videoEl.volume = 1.0; } catch (e) {}
      if (playbackWatchdogId) clearTimeout(playbackWatchdogId);
      const remainSec = (Number.isFinite(videoEl.duration) && videoEl.duration > 0.5)
        ? Math.max(1.8, videoEl.duration - (videoEl.currentTime || 0) + 1.5)
        : 7.5;
      playbackWatchdogId = scheduleTimer(() => {
        if (gachaSession && gachaSession.phase === 'VIDEO') finishVideoIntoCards(false);
      }, Math.ceil(remainSec * 1000));
    };

    const bindActiveVideoCompletion = (token) => {
      videoEl.onloadeddata = function () {
        if (token !== currentPlayToken) return;
        setPrimingVeilVisible(false);
      };
      videoEl.onplaying = function () {
        if (token !== currentPlayToken) return;
        armPlayingSafetyTimer();
      };
      videoEl.onwaiting = function () {
        if (token !== currentPlayToken) return;
        if (typeof window.cancelActiveHapticSequence === 'function') window.cancelActiveHapticSequence();
      };
      videoEl.onpause = function () {
        if (token !== currentPlayToken) return;
        if (typeof window.cancelActiveHapticSequence === 'function') window.cancelActiveHapticSequence();
      };
      videoEl.ontimeupdate = function () {
        if (token !== currentPlayToken) return;
        if (videoEl.currentTime > 0.04) setPrimingVeilVisible(false);
        // 5초 BGM 엔딩이 중간에 잘리지 않도록 마지막 화이트아웃(종료 0.12초 전)에는 화면 베일만 먼저 켜고 onended에서 전환
        if (Number.isFinite(videoEl.duration) && videoEl.duration > 1.5 && videoEl.currentTime > 1.0 && (videoEl.duration - videoEl.currentTime) <= 0.12) {
          if (flashEl) flashEl.classList.add('hold-white');
          if (!tailEndTimerId) {
            tailEndTimerId = scheduleTimer(() => {
              if (gachaSession && gachaSession.phase === 'VIDEO') finishVideoIntoCards(true);
            }, 260);
          }
        }
      };
      videoEl.onended = function () {
        if (token !== currentPlayToken) return;
        finishVideoIntoCards(true);
      };
    };

    const candidates = getVideoCandidates(bestRarity, isTen);

    // 클릭 즉시 선행 재생한 일반 영상과 당첨 등급이 일치하면 load() 재호출 없이 그대로 이어서 재생!
    const canReusePrimed = (
      primedVideoKey === targetVideoKey &&
      !primedVideoFailed &&
      videoEl &&
      videoEl.getAttribute('src') &&
      !videoEl.error
    );
    primedVideoKey = '';

    if (canReusePrimed) {
      const keepToken = currentPlayToken;
      if (videoEl.readyState >= 1) {
        try { videoEl.currentTime = 0; } catch (e) {}
      }
      try { videoEl.volume = 1.0; } catch (e) {}
      bindActiveVideoCompletion(keepToken);
      startGachaHapticTimeline(videoEl, targetVideoKey, keepToken);
      videoEl.onerror = function () {
        if (keepToken !== currentPlayToken) return;
        runCandidateAt(1);
      };

      if (videoEl.ended) {
        finishVideoIntoCards();
        return;
      }
      if (videoEl.readyState >= 2) {
        setPrimingVeilVisible(false);
      }
      if (!videoEl.paused && videoEl.readyState >= 2) {
        armPlayingSafetyTimer();
      } else if (videoEl.paused) {
        const pResume = videoEl.play();
        if (pResume && typeof pResume.catch === 'function') {
          pResume.catch((err) => {
            if (keepToken !== currentPlayToken || !gachaSession || transitioned) return;
            if (err && err.name === 'AbortError') return;
            videoEl.muted = true;
            if (isSoundOn() && unmuteBtn) unmuteBtn.style.display = 'inline-flex';
            videoEl.play().catch((err2) => {
              if (keepToken !== currentPlayToken || !gachaSession || transitioned) return;
              if (err2 && err2.name === 'AbortError') return;
              runCandidateAt(1);
            });
          });
        }
      }

      scheduleTimer(() => {
        if (gachaSession && gachaSession.phase === 'VIDEO' && videoEl.paused && videoEl.readyState < 2) {
          runCandidateAt(1);
        }
      }, 7500);
      scheduleTimer(() => {
        if (gachaSession && gachaSession.phase === 'VIDEO') finishVideoIntoCards();
      }, 14000);
      return;
    }

    function runCandidateAt(idx) {
      if (!gachaSession || transitioned) return;
      if (idx >= candidates.length) {
        finishVideoIntoCards();
        return;
      }

      const myToken = ++currentPlayToken;
      const srcUrl = candidates[idx];
      detachVideoHandlers(videoEl);
      setPrimingVeilVisible(true);

      bindActiveVideoCompletion(myToken);
      startGachaHapticTimeline(videoEl, targetVideoKey, myToken);
      videoEl.onerror = function () {
        if (myToken !== currentPlayToken) return;
        runCandidateAt(idx + 1);
      };

      videoEl.playsInline = true;
      videoEl.setAttribute('playsinline', '');
      videoEl.setAttribute('webkit-playsinline', '');
      videoEl.muted = !isSoundOn();
      try { videoEl.volume = 1.0; } catch (e) {}
      if (unmuteBtn) unmuteBtn.style.display = 'none';
      videoEl.src = srcUrl;
      try { videoEl.load(); } catch (e) {}

      const p = videoEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          if (myToken !== currentPlayToken || !gachaSession || transitioned) return;
          if (err && err.name === 'AbortError') return;
          videoEl.muted = true;
          if (isSoundOn() && unmuteBtn) unmuteBtn.style.display = 'inline-flex';
          const pMuted = videoEl.play();
          if (pMuted && typeof pMuted.catch === 'function') {
            pMuted.catch((err2) => {
              if (myToken !== currentPlayToken || !gachaSession || transitioned) return;
              if (err2 && err2.name === 'AbortError') return;
              runCandidateAt(idx + 1);
            });
          }
        });
      }
    }

    runCandidateAt(0);

    scheduleTimer(() => {
      if (gachaSession && gachaSession.phase === 'VIDEO' && (!videoEl || videoEl.readyState < 2)) {
        finishVideoIntoCards();
      }
    }, 12500);
  }

  // 2) 건너뛰기: 영상 재생 중 언제든 화이트아웃과 함께 즉시 결과 슬롯 표시
  function skipToCards() {
    if (!gachaSession) return;
    ++currentPlayToken;
    primedVideoKey = '';
    stopGachaHapticTimeline(true);
    clearAllTimers();
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    const unmuteBtn = document.getElementById('mvGachaUnmuteBtn');
    if (unmuteBtn) unmuteBtn.style.display = 'none';
    if (videoEl) {
      detachVideoHandlers(videoEl);
      try { videoEl.pause(); } catch (e) {}
    }
    setPrimingVeilVisible(false);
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
    const unmuteBtn = document.getElementById('mvGachaUnmuteBtn');
    const topPill = document.getElementById('mvGachaTopStatusPill');

    setPrimingVeilVisible(false);
    ov.classList.add('cards-phase');
    if (vidWrap) vidWrap.style.display = 'none';
    tarotStage.classList.add('show');
    skipBtn.style.display = 'none';
    if (unmuteBtn) unmuteBtn.style.display = 'none';

    const stamp = Math.max(0, Math.min(9, gachaSession.dupStamp));
    const remGuar = Math.max(0, Number(gachaSession.remainingGuaranteeTickets) || 0);
    topPill.innerHTML = remGuar > 0
      ? `확정 티켓 <strong style="color:#B45309;">${remGuar}장</strong> · 스탬프 <strong>${stamp}/10</strong> · 티켓 <strong>${gachaSession.remainingTickets}</strong>`
      : `중복 스탬프 <strong>${stamp}/10</strong> · 남은 티켓 <strong>${gachaSession.remainingTickets}</strong>`;

    const list = gachaSession.results;
    const isSingle = (list.length === 1);

    const cardsHtml = list.map((res, idx) => {
      const rStyle = GACHA_RARITY_STYLE[res.rarity] || GACHA_RARITY_STYLE.COMMON;
      const rRank = RARITY_RANK[res.rarity] || 1;
      const slotKey = res.slot || resolveItemSlot(res.itemId, eng);
      const slotKor = SLOT_LABEL[slotKey] || '파츠';
      const pCnt = Math.min(3, Math.max(1, Number(res.themePartCount != null ? res.themePartCount : 1)));
      const isCodexDone = (pCnt >= 3);

      const isGuarItem = Boolean(res.isPityGuarantee || gachaSession.isGuaranteeSpin);
      const tagLabel = isSingle
        ? `${isGuarItem ? '확정 소환' : (res.isDuplicate ? '중복' : 'NEW')} · ${rStyle.name} ${slotKor}`
        : (res.isDuplicate ? '중복' : (rRank >= 4 ? rStyle.name : slotKor));
      const tagClass = res.isDuplicate ? 'dup' : ((rRank >= 4 || isGuarItem) ? 'high-new' : '');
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

    const bestRank = RARITY_RANK[gachaSession.bestRarity] || 1;
    const hasSfx = Boolean(window.MadeVocaSfx && typeof window.MadeVocaSfx.play === 'function');
    if (bestRank >= 5) {
      if (hasSfx) window.MadeVocaSfx.play('GACHA_LEGEND');
      else playToneSeq([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.36, 'triangle', 0.055);
      haptic([56, 52, 72, 56, 132]);
      if (typeof window.fireConfetti === 'function') window.fireConfetti(true);
    } else if (bestRank >= 4) {
      if (hasSfx) window.MadeVocaSfx.play('GACHA_LEGEND');
      else playToneSeq([523.25, 659.25, 880.0, 1174.66], 0.30, 'triangle', 0.055);
      haptic([52, 56, 105]);
    } else {
      if (hasSfx) window.MadeVocaSfx.play('GACHA_CARD');
      else playToneSeq(isSingle ? [523.25, 659.25] : [440, 523.25, 659.25, 783.99], 0.22, 'triangle', 0.05);
      haptic(isSingle ? 46 : [42, 58, 68]);
    }

    scheduleTimer(revealSpecialExtrasIfNeeded, isSingle ? 400 : 520);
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

    if (gachaSession.earnedGuaranteeTickets > 0) {
      const canJumpGuarantee = Boolean(gachaSession.hasUnownedParts && gachaSession.onUseGuarantee);
      html += `
        <div class="mv-extra-clean-card unlock">
          <div style="width:40px; height:40px; border-radius:12px; background:#FEF3C7; color:#B45309; display:flex; align-items:center; justify-content:center; font-size:18px; font-weight:900; flex-shrink:0;">★</div>
          <div style="flex:1; min-width:0; text-align:left;">
            <div style="font-size:11px; font-weight:800; color:#B45309;">중복 10회 스탬프 달성!</div>
            <div style="font-size:13.5px; font-weight:800; color:#191F28; margin-top:2px;">코스튬 확정 소환권 +${gachaSession.earnedGuaranteeTickets}장 활성화</div>
          </div>
          ${canJumpGuarantee ? `<button type="button" class="mv-unlock-equip-btn" style="background:#D97706;" onclick="window.MadeVocaGacha.useGuaranteeNow()">확정 소환</button>` : ''}
        </div>
      `;
    }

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
            <div style="font-size:11px; font-weight:800; color:var(--primary, #3B82A6);">중복 10회 보너스 · 코스튬 확정 소환</div>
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
      const hasBgUnlock = (gachaSession.unlockedBackgrounds || []).length > 0;
      if (window.MadeVocaSfx && typeof window.MadeVocaSfx.play === 'function') {
        window.MadeVocaSfx.play(hasBgUnlock ? 'FANFARE' : 'TICKET');
      } else {
        playToneSeq([523.25, 659.25, 783.99, 1046.5], 0.40);
      }
      if (hasBgUnlock && typeof window.fireConfetti === 'function') {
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
    if (window.MadeVocaGacha && typeof window.MadeVocaGacha.equipDirectItem === 'function') {
      window.MadeVocaGacha.equipDirectItem(res.itemId, gachaSession.results.length === 1 ? 'mvSingleEquipBtn' : null, idx);
    } else {
      equipDirectItem(res.itemId, gachaSession.results.length === 1 ? 'mvSingleEquipBtn' : null, idx);
    }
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

    if (gachaSession.isGuaranteeSpin) {
      const canMoreGuar = (gachaSession.remainingGuaranteeTickets >= 1) && Boolean(gachaSession.hasUnownedParts) && Boolean(gachaSession.onUseGuarantee);
      bar.innerHTML = `
        ${canMoreGuar ? `<button type="button" class="mv-gacha-cta-btn primary" style="background:#D97706;" onclick="window.MadeVocaGacha.useGuaranteeNow()">코스튬 확정 소환 1회 더</button>` : ''}
        <button type="button" class="mv-gacha-cta-btn ${canMoreGuar ? 'ghost' : 'primary'}" onclick="window.MadeVocaGacha.closeStage()">확인</button>
      `;
      return;
    }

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

  function useGuaranteeNow() {
    if (!gachaSession || !gachaSession.onUseGuarantee) return;
    const guarFn = gachaSession.onUseGuarantee;
    closeStage(true);
    guarFn();
  }

  function closeStage(silent) {
    ++currentPlayToken;
    primedVideoKey = '';
    primedVideoFailed = false;
    stopGachaHapticTimeline(true);
    clearAllTimers();
    const videoEl = document.getElementById('mvGachaCutsceneVideo');
    const unmuteBtn = document.getElementById('mvGachaUnmuteBtn');
    if (unmuteBtn) unmuteBtn.style.display = 'none';
    if (videoEl) {
      detachVideoHandlers(videoEl);
      try {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      } catch (e) {}
    }
    setPrimingVeilVisible(false);
    const flashEl = document.getElementById('mvGachaFlash');
    if (flashEl) flashEl.classList.remove('hold-white');
    const ov = document.getElementById('mvGachaStageOverlay');
    if (ov) ov.classList.remove('open', 'cards-phase');

    const cb = gachaSession && gachaSession.onClose;
    gachaSession = null;
    if (!silent && typeof cb === 'function') cb();
  }

  if (!document.__mvGachaVisHooked) {
    document.__mvGachaVisHooked = true;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && gachaSession && gachaSession.phase === 'VIDEO') {
        if (typeof window.cancelActiveHapticSequence === 'function') window.cancelActiveHapticSequence();
      }
    });
  }

  if (!document.__mvGachaEscHooked) {
    document.__mvGachaEscHooked = true;
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      const ov = document.getElementById('mvGachaStageOverlay');
      if (ov && ov.classList.contains('open')) {
        e.stopPropagation();
        if (gachaSession && gachaSession.phase === 'CARDS') {
          if (window.MadeVocaGacha && typeof window.MadeVocaGacha.closeStage === 'function') window.MadeVocaGacha.closeStage();
          else closeStage();
        }
        else if (gachaSession) skipToCards();
      }
    }, true);
  }

  // 페이지 로드 즉시 <video id="mvGachaCutsceneVideo">를 DOM에 사전 마운트해 첫 클릭 자동재생 성공률 100% 보장
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectGachaStageOnce);
  } else {
    injectGachaStageOnce();
  }

  window.MadeVocaGacha = {
    preloadVideos,
    primeOnUserGesture,
    cancelPendingStage,
    unmuteVideo,
    playSummonSequence,
    skipToCards,
    flipAllTarotCards,
    onClickTarotCard,
    equipDirectItem,
    spinAgain,
    useGuaranteeNow,
    closeStage,
    isOpen: function () {
      const ov = document.getElementById('mvGachaStageOverlay');
      return Boolean(ov && ov.classList.contains('open'));
    }
  };
})();
