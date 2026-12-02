// ============================================================================
// 메이드보카 (MadeVoca) 풀스크린 3D '햇살 서재 아틀리에' 의상실 · 소환 · 도감 UI (avatar-ui.js v4)
// - 캐릭터 클릭 시 100% 전체 화면 전환 + 상단 실시간 360° 카툰 3D 뷰포트 + 부위별 스마트 카메라 줌
// - 메이드보카 웜 미니멀 시그니처 톤(미색 햇살 서재 무대 + 순백 소프트 시트 + #3B82A6 청록 포인트)
// - 플로팅 퀵 메뉴(표정 / 의상 숨기기 / 랜덤 코디 / 정면 리셋 / 나를 보기 시선 추적) 완비
// ============================================================================
(function () {
  'use strict';

  const avatarState = {
    loadedUserId: '',
    sqlReady: true,
    spentXp: 0,
    tickets: 1,
    dupStamp: 0,
    equipped: {},
    previewEquipped: null,
    ownedMap: {}, // itemId -> count
    activeTab: 'CLOSET', // 'CLOSET' | 'ROULETTE' | 'CODEX'
    activeSlot: 'outfit', // 'outfit' | 'hat' | 'face' | 'hand' | 'bg' | 'expr'
    codexRarityFilter: 'ALL',
    isBusy: false,
    happyPetting: false,
    happyTimer: null,
    lastSpinResults: [],
    lastRefunded: 0,
    studio3d: null,
    mounting3d: false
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

  function getOwnedTotalUniqueCount() {
    return Object.keys(avatarState.ownedMap).filter((k) => (avatarState.ownedMap[k] || 0) > 0).length;
  }

  function getDisplayEquipped() {
    return avatarState.previewEquipped || avatarState.equipped || {};
  }

  window.getMyEquippedAvatar = function () {
    return { ...(avatarState.equipped || {}) };
  };

  window.getMyAvailableXpForShop = getAvailableExchangeXp;

  // 부위별 스마트 카메라 자동 줌 프리셋 매핑
  function getCameraPresetForSlot(slotKey) {
    if (slotKey === 'hat' || slotKey === 'face' || slotKey === 'expr') return 'HEAD';
    if (slotKey === 'outfit') return 'OUTFIT';
    return 'FULL';
  }

  // --------------------------------------------------------------------------
  // 부드러운 서재 하프 효과음
  // --------------------------------------------------------------------------
  function playAtelierChime(mode) {
    if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const map = {
        PET:      [587.33, 739.99, 880.0, 1174.66],
        EQUIP:    [523.25, 659.25, 783.99],
        RANDOM:   [440.0, 554.37, 659.25, 880.0],
        EXCHANGE: [523.25, 659.25, 783.99, 1046.5]
      };
      const notes = map[mode] || map.EQUIP;
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = ctx.currentTime + idx * 0.05;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.10, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.27);
      });
    } catch (e) {}
  }

  // --------------------------------------------------------------------------
  // 풀스크린 3D 햇살 서재 스튜디오 CSS & DOM 1회 주입
  // --------------------------------------------------------------------------
  function injectAvatarStudioOnce() {
    if (document.getElementById('mvAvatarUiV4Style')) return;

    const styleEl = document.createElement('style');
    styleEl.id = 'mvAvatarUiV4Style';
    styleEl.textContent = `
      /* 상단 네비바 미니 마스코트 진입 버튼 */
      .mv-nav-brand-wrap {
        display: flex; align-items: center; gap: 10px;
      }
      .mv-header-avatar-btn {
        width: 40px; height: 40px; border-radius: 14px; border: 1.5px solid rgba(59, 130, 166, 0.24);
        background: linear-gradient(180deg, #FFFFFF 0%, #F5F2EB 100%);
        box-shadow: 0 4px 14px rgba(25, 31, 40, 0.06);
        padding: 2px; cursor: pointer; position: relative;
        display: flex; align-items: center; justify-content: center; overflow: hidden;
        transition: transform 0.14s ease;
      }
      .mv-header-avatar-btn:active { transform: scale(0.92); }
      .mv-header-avatar-dot {
        position: absolute; top: 3px; right: 3px; width: 7.5px; height: 7.5px;
        border-radius: 50%; background: #EF4444; border: 1.5px solid #FFFFFF; display: none;
      }
      .mv-header-avatar-dot.show { display: block; }

      /* 활동·기록 탭 상단 쇼룸 배너 (캐릭터 터치 시 곧바로 전체화면 3D 의상실 진입!) */
      .mv-mascot-stage-card {
        background: linear-gradient(135deg, #FFFFFF 0%, #FAF7F0 65%, #F2ECE1 100%);
        border-radius: 24px;
        box-shadow: 0 8px 28px rgba(25, 31, 40, 0.055), inset 0 0 0 1px rgba(59, 130, 166, 0.12);
        padding: 16px 16px 15px; margin-bottom: 12px;
        display: flex; align-items: center; gap: 15px; position: relative; overflow: hidden;
      }
      .mv-mascot-stage-figure {
        width: 108px; height: 122px; border-radius: 20px;
        background: radial-gradient(circle at 50% 25%, #FFFDF9 0%, #F3EFE6 75%, #E6DFD1 100%);
        box-shadow: inset 0 2px 8px rgba(120, 53, 15, 0.07), 0 4px 12px rgba(25, 31, 40, 0.05);
        display: flex; align-items: center; justify-content: center;
        flex-shrink: 0; overflow: hidden; cursor: pointer; position: relative;
        transition: transform 0.14s ease;
      }
      .mv-mascot-stage-figure:active { transform: scale(0.95); }
      .mv-stage-3d-badge {
        position: absolute; bottom: 6px; right: 6px; z-index: 3;
        background: rgba(25, 31, 40, 0.72); color: #FFFFFF;
        font-size: 9.5px; font-weight: 800; padding: 2px 6px; border-radius: 99px;
        backdrop-filter: blur(4px);
      }
      .mv-mascot-stage-info {
        flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px;
      }
      .mv-stage-pill-row {
        display: flex; flex-wrap: wrap; align-items: center; gap: 5px;
      }
      .mv-stage-chip {
        font-size: 11px; font-weight: 800; padding: 3.5px 9px; border-radius: 99px;
        background: rgba(25, 31, 40, 0.055); color: var(--text-sub);
      }
      .mv-stage-chip.ticket {
        background: linear-gradient(90deg, #FEF3C7, #FDE68A); color: #92400E;
      }
      .mv-stage-chip.xp {
        background: var(--primary-soft); color: var(--primary-dark);
      }
      .mv-stage-btn-row {
        display: grid; grid-template-columns: 1fr 1.05fr; gap: 7px; margin-top: 3px;
      }
      .mv-stage-btn {
        padding: 10.5px 8px; border-radius: 13px; border: none;
        font-size: 12.5px; font-weight: 800; cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 4px;
        transition: transform 0.12s ease;
      }
      .mv-stage-btn:active { transform: scale(0.96); }
      .mv-stage-btn.closet {
        background: var(--primary); color: #FFFFFF;
        box-shadow: 0 4px 12px rgba(59, 130, 166, 0.24);
      }
      .mv-stage-btn.roulette {
        background: #191F28; color: #FDE68A;
        box-shadow: 0 4px 12px rgba(25, 31, 40, 0.16);
      }

      /* ======================================================================
         풀스크린 100% 3D '햇살 서재 아틀리에' 스튜디오 오버레이
         ====================================================================== */
      .mv-fullscreen-studio {
        position: fixed; inset: 0; z-index: 620;
        background: rgba(25, 31, 40, 0.45);
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
        display: none; justify-content: center; align-items: stretch;
      }
      .mv-fullscreen-studio.open {
        display: flex; animation: mvStudioFadeIn 0.22s ease-out;
      }
      @keyframes mvStudioFadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }

      .mv-studio-shell {
        width: 100%; max-width: 480px; height: 100dvh;
        background: #FAF8F3;
        display: flex; flex-direction: column; overflow: hidden;
        position: relative; box-shadow: 0 0 48px rgba(15, 23, 42, 0.22);
      }

      /* 상단 55%: 메이드보카 햇살 서재 3D 뷰포트 (마비노기 별밤 대신 따뜻한 채광 서재 톤!) */
      .mv-3d-stage-area {
        position: relative; height: 54dvh; min-height: 290px; max-height: 490px;
        flex-shrink: 0; overflow: hidden;
        background:
          linear-gradient(125deg, rgba(255, 253, 245, 0.72) 0%, rgba(255, 253, 245, 0) 48%),
          radial-gradient(circle at 50% 36%, #FFFDF9 0%, #F4EFE4 58%, #E7DFCF 100%);
        transition: height 0.28s cubic-bezier(0.22, 1, 0.36, 1), min-height 0.28s ease;
      }
      /* 소환 / 도감 탭일 때는 상단 3D 영역을 슬림 헤더로 접고 하단 시트를 100% 넓게 사용 */
      .mv-studio-shell.mode-sub .mv-3d-stage-area {
        height: calc(56px + env(safe-area-inset-top, 0px));
        min-height: calc(56px + env(safe-area-inset-top, 0px));
        background: #FAF8F3;
      }
      .mv-studio-shell.mode-sub #mv3DViewportHost,
      .mv-studio-shell.mode-sub .mv-left-quick-rail,
      .mv-studio-shell.mode-sub .mv-stage-bottom-pill,
      .mv-studio-shell.mode-sub #mvBtnLookAtMe {
        display: none !important;
      }

      /* 서재 창가 은은한 햇살 빔 장식 */
      .mv-sunlit-beams {
        position: absolute; inset: 0; pointer-events: none; z-index: 0;
        background:
          polygon(0 0, 100% 0, 100% 100%, 0 100%);
      }
      .mv-sunlit-beams::before {
        content: ""; position: absolute; top: -15%; left: -10%; width: 65%; height: 95%;
        background: linear-gradient(180deg, rgba(255, 251, 235, 0.65) 0%, rgba(255, 251, 235, 0) 100%);
        transform: rotate(-18deg); pointer-events: none;
      }

      #mv3DViewportHost {
        position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1;
      }

      /* 상단 플로팅 HUD 바 */
      .mv-3d-top-hud {
        position: absolute; top: calc(10px + env(safe-area-inset-top, 0px));
        left: 14px; right: 14px; z-index: 5;
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
        pointer-events: none;
      }
      .mv-3d-top-hud > * { pointer-events: auto; }

      .mv-hud-glass-pill {
        background: rgba(255, 255, 255, 0.86);
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(25, 31, 40, 0.08);
        box-shadow: 0 4px 14px rgba(25, 31, 40, 0.06);
        color: var(--text-main); border-radius: 99px;
        padding: 7px 13px; font-size: 12.5px; font-weight: 800;
        display: inline-flex; align-items: center; gap: 6px; cursor: pointer;
        transition: transform 0.12s ease, background 0.15s ease;
      }
      .mv-hud-glass-pill:active { transform: scale(0.95); }
      .mv-hud-glass-pill.active-teal {
        background: var(--primary); color: #FFFFFF;
        border-color: var(--primary);
        box-shadow: 0 4px 14px rgba(59, 130, 166, 0.28);
      }

      .mv-hud-help-circle {
        width: 28px; height: 28px; border-radius: 50%; border: none;
        background: rgba(255, 255, 255, 0.82); color: var(--text-sub);
        font-size: 12px; font-weight: 800; cursor: pointer;
        box-shadow: 0 2px 8px rgba(25, 31, 40, 0.06);
      }

      /* 좌측 플로팅 퀵 메뉴 레일 (표정 · 기본몸 · 랜덤 · 정면) */
      .mv-left-quick-rail {
        position: absolute; left: 14px; top: 50%; transform: translateY(-46%);
        z-index: 5; display: flex; flex-direction: column; gap: 8px;
      }
      .mv-quick-rail-btn {
        width: 48px; height: 50px; border-radius: 16px;
        background: rgba(255, 255, 255, 0.86);
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(25, 31, 40, 0.07);
        box-shadow: 0 4px 14px rgba(25, 31, 40, 0.06);
        color: var(--text-main); cursor: pointer;
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
        font-size: 15px; transition: transform 0.12s ease, background 0.15s ease;
      }
      .mv-quick-rail-btn span {
        font-size: 9.5px; font-weight: 800; color: var(--text-sub); letter-spacing: -0.02em;
      }
      .mv-quick-rail-btn:active { transform: scale(0.93); }
      .mv-quick-rail-btn.active {
        background: var(--primary-soft);
        border-color: var(--primary);
      }
      .mv-quick-rail-btn.active span { color: var(--primary-dark); }

      /* 3D 무대 하단 중앙 회전 안내 / 피팅 배지 */
      .mv-stage-bottom-pill {
        position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%);
        z-index: 5; white-space: nowrap;
        background: rgba(255, 255, 255, 0.82);
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        border: 1px solid rgba(25, 31, 40, 0.07);
        padding: 5px 13px; border-radius: 99px;
        font-size: 11px; font-weight: 700; color: var(--text-sub);
        box-shadow: 0 3px 10px rgba(25, 31, 40, 0.05);
      }
      .mv-stage-bottom-pill.previewing {
        background: rgba(25, 31, 40, 0.86); color: #FDE68A; border: none;
      }

      /* ======================================================================
         하단 46%: 순백색 웜 미니멀 소프트 드로어 시트
         ====================================================================== */
      .mv-wardrobe-sheet {
        position: relative; z-index: 6; flex: 1; min-height: 0;
        margin-top: -10px;
        background: #FFFFFF;
        border-radius: 26px 26px 0 0;
        box-shadow: 0 -8px 28px rgba(25, 31, 40, 0.06);
        display: flex; flex-direction: column; overflow: hidden;
        padding: 12px 16px calc(14px + var(--safe-bottom, 0px));
      }
      .mv-studio-shell.mode-sub .mv-wardrobe-sheet {
        margin-top: 0; border-radius: 22px 22px 0 0;
      }

      /* 상단 3모드 스위처 + 우측 재화 배지 */
      .mv-sheet-top-row {
        display: flex; justify-content: space-between; align-items: center;
        gap: 8px; margin-bottom: 10px; flex-shrink: 0;
      }
      .mv-studio-tabs {
        display: inline-flex; gap: 4px;
        background: #F3F1EC; padding: 3.5px; border-radius: 13px;
      }
      .mv-studio-tab {
        padding: 7px 11px; border: none; border-radius: 10px;
        background: transparent; font-size: 12px; font-weight: 700;
        color: var(--text-sub); cursor: pointer; white-space: nowrap;
      }
      .mv-studio-tab.active {
        background: #FFFFFF; color: var(--text-main); font-weight: 800;
        box-shadow: 0 2px 6px rgba(25, 31, 40, 0.07);
      }
      .mv-studio-wallet-pills {
        display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0;
      }
      .mv-wallet-mini-pill {
        font-size: 11px; font-weight: 800; padding: 4.5px 9px; border-radius: 99px;
        background: #F3F1EC; color: var(--text-main); cursor: pointer; border: none;
      }
      .mv-wallet-mini-pill.gold {
        background: #FEF3C7; color: #92400E;
      }

      /* 카테고리 알약 바 */
      .mv-slot-bar {
        display: flex; gap: 6px; overflow-x: auto; padding-bottom: 9px;
        flex-shrink: 0; scrollbar-width: none;
      }
      .mv-slot-bar::-webkit-scrollbar { display: none; }
      .mv-slot-chip {
        border: none; border-radius: 99px; padding: 7px 13px;
        background: #F3F1EC; color: var(--text-sub);
        font-size: 12px; font-weight: 700; white-space: nowrap; cursor: pointer;
        transition: all 0.14s ease;
      }
      .mv-slot-chip.active {
        background: var(--primary); color: #FFFFFF; font-weight: 800;
        box-shadow: 0 3px 10px rgba(59, 130, 166, 0.24);
      }

      .mv-studio-scroll-body {
        flex: 1; min-height: 0; overflow-y: auto; padding-right: 2px;
      }

      /* 4열 스내피 부티크 그리드 (#3B82A6 청록 포커스 링 + 체크 배지) */
      .mv-wardrobe-grid-4 {
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;
        padding-bottom: 10px;
      }
      @media (max-width: 355px) {
        .mv-wardrobe-grid-4 { grid-template-columns: repeat(3, 1fr); }
      }

      @keyframes mvSlotPop {
        0% { transform: scale(0.92); }
        60% { transform: scale(1.04); }
        100% { transform: scale(1); }
      }
      .mv-boutique-card {
        background: #F8F7F3; border-radius: 16px;
        padding: 8px 5px 7px; text-align: center; cursor: pointer;
        position: relative; overflow: hidden;
        border: 1.8px solid transparent;
        display: flex; flex-direction: column; align-items: center; gap: 3px;
        transition: transform 0.12s ease, border-color 0.14s ease, background 0.14s ease;
      }
      .mv-boutique-card:active { transform: scale(0.95); }
      .mv-boutique-card.rar-RARE { background: linear-gradient(180deg, #F0F9FF 0%, #F8F7F3 65%); }
      .mv-boutique-card.rar-ELITE { background: linear-gradient(180deg, #FAF5FF 0%, #F8F7F3 65%); }
      .mv-boutique-card.rar-LEGEND { background: linear-gradient(180deg, #FFFBEB 0%, #F8F7F3 65%); border-color: rgba(251, 191, 36, 0.45); }

      .mv-boutique-card.equipped {
        background: var(--primary-soft) !important;
        border-color: var(--primary) !important;
        box-shadow: 0 4px 12px rgba(59, 130, 166, 0.16);
        animation: mvSlotPop 0.24s ease-out;
      }
      .mv-boutique-card.preview-sel {
        background: #FFFBEB !important;
        border-color: #F59E0B !important;
        animation: mvSlotPop 0.24s ease-out;
      }
      .mv-boutique-card.locked {
        opacity: 0.56;
      }

      @keyframes mvGoldShimmer {
        0% { transform: translateX(-140%) skewX(-22deg); }
        100% { transform: translateX(240%) skewX(-22deg); }
      }
      .mv-card-foil {
        position: absolute; inset: 0; width: 50%; pointer-events: none;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.75), transparent);
        transform: translateX(-140%) skewX(-22deg);
      }
      .mv-boutique-card.rar-LEGEND:not(.locked) .mv-card-foil,
      .mv-boutique-card.rar-ELITE:not(.locked) .mv-card-foil {
        animation: mvGoldShimmer 3.2s ease-in-out infinite;
      }

      .mv-part-thumb {
        width: 52px; height: 52px; border-radius: 12px;
        background: #FFFFFF;
        box-shadow: 0 2px 6px rgba(25, 31, 40, 0.04);
        display: flex; align-items: center; justify-content: center; overflow: hidden;
      }
      .mv-rarity-tag {
        font-size: 9px; font-weight: 800; padding: 1px 5.5px; border-radius: 99px;
      }
      .mv-part-name {
        font-size: 10.5px; font-weight: 700; color: var(--text-main);
        line-height: 1.22; word-break: keep-all;
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
      }
      .mv-part-corner {
        position: absolute; top: 5px; right: 5px; z-index: 2;
        min-width: 17px; height: 17px; padding: 0 4px; border-radius: 99px;
        font-size: 9px; font-weight: 900;
        display: inline-flex; align-items: center; justify-content: center;
        background: var(--primary); color: #FFFFFF;
      }

      /* 하단 고정 액션 바 ('선택 완료' 버튼) */
      .mv-wardrobe-footer {
        padding-top: 9px; border-top: 1px solid rgba(25, 31, 40, 0.06);
        display: flex; gap: 8px; flex-shrink: 0;
      }
      .mv-btn-done-primary {
        flex: 1; padding: 13.5px 14px; border: none; border-radius: 14px;
        background: var(--primary); color: #FFFFFF;
        font-size: 14px; font-weight: 800; cursor: pointer;
        box-shadow: 0 5px 16px rgba(59, 130, 166, 0.25);
        transition: transform 0.12s ease;
      }
      .mv-btn-done-primary:active { transform: scale(0.98); }
      .mv-btn-sub-ghost {
        padding: 13.5px 14px; border: none; border-radius: 14px;
        background: #F3F1EC; color: var(--text-sub);
        font-size: 13px; font-weight: 800; cursor: pointer; white-space: nowrap;
      }

      /* 별빛 소환 & 도감 카드 스타일 */
      .mv-altar-hero {
        position: relative; border-radius: 22px; overflow: hidden;
        background: radial-gradient(circle at 50% 32%, #2E1065 0%, #1E1B4B 52%, #090D16 100%);
        color: #F8FAFC; padding: 18px 16px 16px; margin-bottom: 11px;
        box-shadow: 0 10px 26px rgba(15, 23, 42, 0.20); text-align: center;
      }
      @keyframes mvSlowSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .mv-altar-crest-spin {
        animation: mvSlowSpin 24s linear infinite;
        transform-origin: 55px 55px;
      }
      .mv-summon-cta-grid {
        display: grid; grid-template-columns: 1fr 1.22fr; gap: 8px; margin-top: 12px;
      }
      .mv-summon-trigger-btn {
        border: none; border-radius: 14px; padding: 13px 10px;
        font-size: 13px; font-weight: 800; cursor: pointer;
      }
      .mv-summon-trigger-btn.one {
        background: rgba(255, 255, 255, 0.14); color: #FFFFFF;
        border: 1px solid rgba(255, 255, 255, 0.24);
      }
      .mv-summon-trigger-btn.ten {
        background: linear-gradient(90deg, #F59E0B 0%, #FDE047 50%, #D97706 100%);
        color: #0F172A; box-shadow: 0 6px 18px rgba(245, 158, 11, 0.36);
      }
      .mv-summon-trigger-btn:disabled { opacity: 0.42; cursor: not-allowed; }

      .mv-exchange-card {
        background: #F8F7F3; border-radius: 18px; padding: 13px 14px; margin-bottom: 10px;
      }
      .mv-exchange-btn-row {
        display: grid; grid-template-columns: 1fr 1.12fr; gap: 8px; margin-top: 10px;
      }
      .mv-xp-pack-btn {
        border: none; border-radius: 13px; padding: 11px 8px;
        background: #FFFFFF; color: var(--text-main);
        font-size: 12px; font-weight: 800; cursor: pointer;
        box-shadow: 0 2px 6px rgba(25, 31, 40, 0.04);
      }
      .mv-xp-pack-btn.best {
        background: linear-gradient(180deg, #FFFBEB 0%, #FEF3C7 100%);
        color: #92400E; box-shadow: inset 0 0 0 1.5px #FBBF24;
      }
      .mv-xp-pack-btn:disabled { opacity: 0.45; cursor: not-allowed; }

      .mv-seal-gauge-bar {
        background: #F8F7F3; border-radius: 16px; padding: 10px 14px; margin-bottom: 12px;
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
        font-size: 11.5px; font-weight: 700; color: var(--text-sub);
      }
      .mv-seal-gems { display: inline-flex; align-items: center; gap: 6px; }
      .mv-seal-gem {
        width: 13px; height: 13px; transform: rotate(45deg);
        border-radius: 3px; background: #E2E8F0; border: 1.5px solid #CBD5E1; display: inline-block;
      }
      .mv-seal-gem.on {
        background: #F59E0B; border-color: #FDE047; box-shadow: 0 0 8px rgba(245, 158, 11, 0.5);
      }

      /* 10테마 룩북 도감 */
      .mv-lookbook-card {
        background: #F8F7F3; border-radius: 20px; padding: 13px 12px 11px;
        margin-bottom: 10px; border: 1.5px solid transparent;
      }
      .mv-lookbook-card.complete {
        border-color: #FBBF24; background: linear-gradient(180deg, #FFFDF5 0%, #F8F7F3 60%);
      }
      .mv-lookbook-top { display: flex; align-items: center; gap: 11px; }
      .mv-lookbook-mannequin {
        width: 66px; height: 76px; border-radius: 15px; flex-shrink: 0;
        background: #FFFFFF; display: flex; align-items: center; justify-content: center;
        overflow: hidden; cursor: pointer; box-shadow: 0 2px 8px rgba(25,31,40,0.04);
      }
      .mv-theme-part-row {
        display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; margin-top: 9px;
      }
      .mv-theme-part-cell {
        background: #FFFFFF; border-radius: 12px; padding: 6px 2px 5px;
        text-align: center; cursor: pointer;
        display: flex; flex-direction: column; align-items: center; gap: 2px;
      }
      .mv-theme-part-cell.unowned { opacity: 0.40; filter: grayscale(0.85); }
      .mv-theme-part-cell.equipped {
        box-shadow: inset 0 0 0 1.6px var(--primary); background: var(--primary-soft);
      }
    `;
    document.head.appendChild(styleEl);

    // 풀스크린 3D 스튜디오 모달 생성
    const studio = document.createElement('div');
    studio.className = 'mv-fullscreen-studio';
    studio.id = 'mvAvatarStudioModal';
    studio.onclick = function (e) { if (e.target === studio) window.closeAvatarStudio(); };
    studio.innerHTML = `
      <div class="mv-studio-shell" id="mvStudioShell">
        <!-- 상단: 3D 햇살 서재 뷰포트 & 플로팅 컨트롤 -->
        <div class="mv-3d-stage-area">
          <div class="mv-sunlit-beams"></div>
          <div id="mv3DViewportHost"></div>

          <div class="mv-3d-top-hud">
            <div style="display:flex; align-items:center; gap:6px;">
              <button type="button" class="mv-hud-glass-pill" onclick="closeAvatarStudio()">
                <span>←</span><span id="mvHudStageTitle">3D 의상실</span>
              </button>
              <button type="button" class="mv-hud-help-circle" onclick="openStudio3DHelpToast()" title="3D 조작 안내">?</button>
            </div>

            <button type="button" id="mvBtnLookAtMe" class="mv-hud-glass-pill active-teal" onclick="toggleStudio3DLookAtMe()">
              <span>👀</span><span>나를 보기</span>
            </button>
          </div>

          <!-- 좌측 플로팅 퀵 메뉴 레일 -->
          <div class="mv-left-quick-rail">
            <button type="button" id="mvQuickBtnExpr" class="mv-quick-rail-btn" onclick="selectClosetSlot('expr')" title="감정 표정 바꾸기">
              <div>😊</div><span>표정</span>
            </button>
            <button type="button" id="mvQuickBtnHide" class="mv-quick-rail-btn" onclick="toggleStudio3DHideClothes()" title="의상 숨기기/보기">
              <div>👕</div><span id="mvQuickHideLbl">의상숨김</span>
            </button>
            <button type="button" class="mv-quick-rail-btn" onclick="randomizeStudio3DOutfit()" title="랜덤 코디 입어보기">
              <div>🎲</div><span>랜덤</span>
            </button>
            <button type="button" class="mv-quick-rail-btn" onclick="resetStudio3DCamera()" title="정면 초기화">
              <div>↺</div><span>정면</span>
            </button>
          </div>

          <div id="mvStageBottomHint" class="mv-stage-bottom-pill">↔ 드래그해 360° 회전 · 두 손가락 줌</div>
        </div>

        <!-- 하단: 순백색 웜 미니멀 의상실 / 소환 / 도감 시트 -->
        <div class="mv-wardrobe-sheet">
          <div class="mv-sheet-top-row">
            <div class="mv-studio-tabs">
              <button type="button" id="mvTabCloset" class="mv-studio-tab active" onclick="switchAvatarStudioTab('CLOSET')">👗 3D 의상실</button>
              <button type="button" id="mvTabRoulette" class="mv-studio-tab" onclick="switchAvatarStudioTab('ROULETTE')">✨ 별빛 소환</button>
              <button type="button" id="mvTabCodex" class="mv-studio-tab" onclick="switchAvatarStudioTab('CODEX')">📖 도감</button>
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

    // 소환 확률 안내 바텀시트 모달
    const rateModal = document.createElement('div');
    rateModal.className = 'modal-overlay';
    rateModal.id = 'mvGachaRateModal';
    rateModal.style.zIndex = '660';
    rateModal.onclick = function (e) { if (e.target === rateModal) rateModal.classList.remove('open'); };
    rateModal.innerHTML = `
      <div class="bottom-sheet">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <div style="font-size:16.5px; font-weight:800;">별빛 아스트롤라베 소환 확률 안내</div>
          <button type="button" onclick="document.getElementById('mvGachaRateModal').classList.remove('open')" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
        </div>
        <div style="font-size:12px; color:var(--text-sub); margin-bottom:12px; line-height:1.5;">
          각 등급 내 소속된 테마 파츠(등급별 10종, 총 50종)는 동일한 균등 확률로 추첨되며, 중복 파츠 3회 누적 시마다 이용권 1장이 즉시 자동 지급됩니다.
        </div>
        <div style="display:flex; flex-direction:column; gap:6px; font-size:12.5px; margin-bottom:16px;">
          <div style="display:flex; justify-content:space-between; padding:10px 13px; border-radius:12px; background:#FEF3C7; color:#92400E; font-weight:800;">
            <span>✦ 전설 (황실 성기사 · 은하수 신화 10종)</span><span>1.5% (개별 0.15%)</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:10px 13px; border-radius:12px; background:#F3E8FF; color:#6B21A8; font-weight:800;">
            <span>✦ 엘리트 (별빛 마법학회 · 사이버펑크 10종)</span><span>5.5% (개별 0.55%)</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:10px 13px; border-radius:12px; background:#E0F2FE; color:#0369A1; font-weight:800;">
            <span>✦ 레어 (왕국 기사단 · 성균관 선비 10종)</span><span>15.0% (개별 1.50%)</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:10px 13px; border-radius:12px; background:#DCFCE7; color:#15803D; font-weight:800;">
            <span>✦ 고급 (캠프파이어 · 감성 북카페 10종)</span><span>28.0% (개별 2.80%)</span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:10px 13px; border-radius:12px; background:#F1F5F9; color:#334155; font-weight:800;">
            <span>✦ 일반 (현대 데일리룩 · 하이스쿨 교복 10종)</span><span>50.0% (개별 5.00%)</span>
          </div>
        </div>
        <button type="button" class="action-btn btn-primary" onclick="document.getElementById('mvGachaRateModal').classList.remove('open')">확인</button>
      </div>
    `;
    document.body.appendChild(rateModal);
  }

  // --------------------------------------------------------------------------
  // 3D 뷰포트 마운트 & 컨트롤 핸들러
  // --------------------------------------------------------------------------
  async function ensure3DSceneMounted() {
    if (avatarState.studio3d || avatarState.mounting3d) return avatarState.studio3d;
    const host = document.getElementById('mv3DViewportHost');
    if (!host || !window.MadeVoca3DCore || typeof window.MadeVoca3DCore.mountStudioScene !== 'function') {
      return null;
    }
    avatarState.mounting3d = true;
    try {
      const api = await window.MadeVoca3DCore.mountStudioScene(host, getDisplayEquipped());
      avatarState.studio3d = api;
      if (api) {
        api.setCameraFocus(getCameraPresetForSlot(avatarState.activeSlot));
        sync3DHudButtons();
      }
      return api;
    } catch (e) {
      // WebGL 미지원 기기 폴백: 고화질 2D 마스코트 일러스트 중앙 표시
      const eng = getEngine();
      if (eng && host) {
        host.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">${eng.renderAvatar(getDisplayEquipped(), { size: 210, animate: true, showBg: true })}</div>`;
      }
      return null;
    } finally {
      avatarState.mounting3d = false;
    }
  }

  function sync3DSceneEquipped(celebrateFlag) {
    const eq = getDisplayEquipped();
    if (avatarState.studio3d) {
      avatarState.studio3d.updateEquipped(eq, { celebrate: Boolean(celebrateFlag) });
    } else {
      const host = document.getElementById('mv3DViewportHost');
      const eng = getEngine();
      if (host && host.children.length > 0 && eng && !avatarState.mounting3d) {
        host.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">${eng.renderAvatar(eq, { size: 210, animate: true, showBg: true })}</div>`;
      }
    }
    updateStageBottomBanner();
  }

  function sync3DHudButtons() {
    const lookBtn = document.getElementById('mvBtnLookAtMe');
    if (lookBtn && avatarState.studio3d) {
      lookBtn.classList.toggle('active-teal', avatarState.studio3d.getLookAtMe());
    }
    const hideBtn = document.getElementById('mvQuickBtnHide');
    const hideLbl = document.getElementById('mvQuickHideLbl');
    if (hideBtn && avatarState.studio3d) {
      const hiding = avatarState.studio3d.getHideClothes();
      hideBtn.classList.toggle('active', hiding);
      if (hideLbl) hideLbl.innerText = hiding ? '의상표시' : '의상숨김';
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
      pill.innerHTML = '✨ 미보유 코디 3D 피팅 중 · 획득 시 정식 장착 가능';
    } else {
      pill.className = 'mv-stage-bottom-pill';
      pill.innerText = '↔ 좌우 드래그해 360° 회전 · 캐릭터 터치 리액션';
    }
  }

  window.openStudio3DHelpToast = function () {
    if (typeof window.showToast === 'function') {
      window.showToast('손가락으로 드래그해 옆·뒷모습을 360° 돌려보고, 부위를 누르면 자동 줌인됩니다!');
    }
  };

  window.toggleStudio3DLookAtMe = function () {
    if (!avatarState.studio3d) return;
    const next = !avatarState.studio3d.getLookAtMe();
    avatarState.studio3d.setLookAtMe(next);
    sync3DHudButtons();
    if (typeof window.showToast === 'function') {
      window.showToast(next ? '👀 나를 보기 ON: 마스코트 시선이 카메라를 따라옵니다' : '시선 고정 해제');
    }
  };

  window.toggleStudio3DHideClothes = function () {
    if (!avatarState.studio3d) return;
    const next = !avatarState.studio3d.getHideClothes();
    avatarState.studio3d.setHideClothes(next);
    sync3DHudButtons();
  };

  window.resetStudio3DCamera = function () {
    if (!avatarState.studio3d) return;
    avatarState.studio3d.resetRotation();
    avatarState.studio3d.setCameraFocus(getCameraPresetForSlot(avatarState.activeSlot));
  };

  window.randomizeStudio3DOutfit = async function () {
    const eng = getEngine();
    if (!eng) return;
    if (avatarState.studio3d && avatarState.studio3d.getHideClothes()) {
      avatarState.studio3d.setHideClothes(false);
      sync3DHudButtons();
    }

    const exprList = eng.EXPRESSIONS || [];
    const randExpr = exprList.length > 0 ? exprList[Math.floor(Math.random() * exprList.length)].itemId : 'expr_default';

    // 보유 파츠가 3개 이상이면 보유 파츠 위주로 랜덤 매칭, 아니면 전체 50종 도감에서 화려한 랜덤 피팅!
    const ownedIds = Object.keys(avatarState.ownedMap).filter((k) => (avatarState.ownedMap[k] || 0) > 0);
    const useOwnedOnly = (ownedIds.length >= 3);
    const nextCombo = { expr: randExpr };

    ['outfit', 'hat', 'face', 'hand', 'bg'].forEach((sKey) => {
      const pool = eng.CATALOG.filter((it) => it.slot === sKey && (!useOwnedOnly || (avatarState.ownedMap[it.itemId] || 0) > 0));
      if (pool.length > 0 && (sKey === 'outfit' || Math.random() < 0.82)) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        nextCombo[sKey] = picked.itemId;
      }
    });

    playAtelierChime('RANDOM');
    if (useOwnedOnly) {
      avatarState.previewEquipped = null;
      await persistEquippedToServer(nextCombo, '🎲 보유 의상으로 랜덤 코디를 완성했어요!');
    } else {
      avatarState.previewEquipped = nextCombo;
      sync3DSceneEquipped(true);
      renderStudioActivePane();
      if (typeof window.showToast === 'function') {
        window.showToast('🎲 랜덤 3D 풀코디 피팅! (드래그해 뒷모습도 확인해 보세요)');
      }
    }
    if (avatarState.studio3d) {
      avatarState.studio3d.setCameraFocus('FULL');
      avatarState.studio3d.triggerReaction('SPIN');
    }
  };

  // --------------------------------------------------------------------------
  // 상단 네비게이션 미니 아바타 & 활동·기록 쇼룸 카드 설치 (클릭 시 풀스크린 3D 직행!)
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
        btn.title = '3D 마스코트 의상실 열기';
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
        <div class="mv-mascot-stage-figure" onclick="openAvatarStudio('CLOSET')" title="터치하여 전체화면 3D 의상실 열기">
          <div id="mvQuizStageMascot"></div>
          <span class="mv-stage-3d-badge">360° 3D</span>
        </div>
        <div class="mv-mascot-stage-info">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:15.5px; font-weight:800; color:var(--text-main); letter-spacing:-0.02em;">햇살 서재 3D 의상실</span>
            <span class="mv-stage-chip" id="mvStageCodexPct">📖 0/50</span>
          </div>
          <div class="mv-stage-pill-row">
            <span class="mv-stage-chip ticket" id="mvStageTicketPill">🎟️ 이용권 1장</span>
            <span class="mv-stage-chip xp" id="mvStageAvailXpPill">✦ 가용 0 XP</span>
          </div>
          <div class="mv-stage-btn-row">
            <button type="button" class="mv-stage-btn closet" onclick="openAvatarStudio('CLOSET')">👗 3D 의상실</button>
            <button type="button" class="mv-stage-btn roulette" onclick="openAvatarStudio('ROULETTE')">✨ 별빛 소환</button>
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
    const ownedCnt = getOwnedTotalUniqueCount();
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
    if (codexPill) codexPill.innerText = `📖 ${ownedCnt}/50`;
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
  // 수파베이스 동기화 및 스튜디오 열기 / 닫기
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
        avatarState.equipped = (data.equipped && typeof data.equipped === 'object') ? data.equipped : {};
        try {
          const savedLocalExpr = localStorage.getItem('madevoca_expr_' + myUser.userId);
          if (!avatarState.equipped.expr && savedLocalExpr) {
            avatarState.equipped.expr = savedLocalExpr;
          }
        } catch (e) {}
        avatarState.ownedMap = {};
        if (Array.isArray(data.owned)) {
          data.owned.forEach((row) => {
            if (row && row.itemId) avatarState.ownedMap[row.itemId] = Number(row.count) || 1;
          });
        }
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
      const api = await ensure3DSceneMounted();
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
    if (avatarState.studio3d) {
      avatarState.studio3d.dispose();
      avatarState.studio3d = null;
    }
    const modal = document.getElementById('mvAvatarStudioModal');
    if (modal) modal.classList.remove('open');
    refreshAllAvatarWidgets();
  };

  window.confirmAndCloseStudio = function () {
    playAtelierChime('EQUIP');
    if (typeof window.showToast === 'function') {
      window.showToast('✨ 코디 선택이 완료되었습니다!');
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
      const api = await ensure3DSceneMounted();
      if (api) {
        setTimeout(() => {
          if (avatarState.studio3d) {
            avatarState.studio3d.resize();
            avatarState.studio3d.updateEquipped(getDisplayEquipped(), { celebrate: false });
            avatarState.studio3d.setCameraFocus(getCameraPresetForSlot(avatarState.activeSlot));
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
        const sName = (eng && eng.SLOT_META[avatarState.activeSlot]) ? eng.SLOT_META[avatarState.activeSlot].name : '의상';
        hudTitle.innerText = `3D 의상실 · ${sName}`;
      } else if (avatarState.activeTab === 'ROULETTE') {
        hudTitle.innerText = '별빛 소환 제단';
      } else {
        hudTitle.innerText = '10대 테마 의상 도감';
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
    sync3DHudButtons();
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
  // [모드 1] 👗 풀스크린 3D 의상실 (부위별 자동 카메라 줌 + 4열 그리드 + 선택 완료 바)
  // --------------------------------------------------------------------------
  function renderClosetPane(slotWrap, body, footerWrap, eng) {
    const displayEq = getDisplayEquipped();
    const isPreviewing = Boolean(avatarState.previewEquipped);
    const curSlot = avatarState.activeSlot || 'outfit';
    const slots = ['outfit', 'hat', 'face', 'hand', 'bg', 'expr'];
    const rarityRank = { LEGEND: 5, ELITE: 4, RARE: 3, UNCOMMON: 2, COMMON: 1 };

    if (slotWrap) {
      slotWrap.innerHTML = `
        <div class="mv-slot-bar">
          ${slots.map((sKey) => `
            <button type="button" class="mv-slot-chip ${curSlot === sKey ? 'active' : ''}" onclick="selectClosetSlot('${sKey}')">
              ${eng.SLOT_META[sKey].icon} ${eng.SLOT_META[sKey].name}
            </button>
          `).join('')}
        </div>
      `;
    }

    const slotItems = eng.CATALOG
      .filter((it) => it.slot === curSlot)
      .sort((a, b) => {
        const aOwn = (avatarState.ownedMap[a.itemId] || 0) > 0 ? 1 : 0;
        const bOwn = (avatarState.ownedMap[b.itemId] || 0) > 0 ? 1 : 0;
        if (aOwn !== bOwn) return bOwn - aOwn;
        return (rarityRank[b.rarity] || 0) - (rarityRank[a.rarity] || 0);
      });

    const realEquippedId = (avatarState.equipped || {})[curSlot] || '';
    const activeShownId = displayEq[curSlot] || '';
    const curExprId = displayEq.expr || 'expr_default';

    const cardsHtml = (curSlot === 'expr')
      ? (eng.EXPRESSIONS || []).map((ex) => {
          const isEq = (curExprId === ex.itemId);
          return `
            <div class="mv-boutique-card ${isEq ? 'equipped' : ''}" onclick="selectAvatarExpression('${ex.itemId}')">
              ${isEq ? '<span class="mv-part-corner">✓</span>' : ''}
              <div class="mv-part-thumb">${eng.renderPartThumb(ex.itemId, 48)}</div>
              <span class="mv-rarity-tag" style="background:#FEF3C7; color:#B45309;">${ex.emoji} 무료</span>
              <div class="mv-part-name">${esc(ex.name)}</div>
            </div>
          `;
        }).join('')
      : slotItems.map((it) => {
          const cnt = avatarState.ownedMap[it.itemId] || 0;
          const owned = cnt > 0;
          const isRealEq = (realEquippedId === it.itemId) && !isPreviewing;
          const isPreviewSel = isPreviewing && (activeShownId === it.itemId);
          const rMeta = eng.RARITY_META[it.rarity] || eng.RARITY_META.COMMON;

          let cornerBadge = '';
          if (isRealEq) cornerBadge = '<span class="mv-part-corner">✓</span>';
          else if (isPreviewSel) cornerBadge = '<span class="mv-part-corner" style="background:#F59E0B;">피팅</span>';
          else if (!owned) cornerBadge = '<span class="mv-part-corner" style="background:#94A3B8;font-size:8px;">미보유</span>';
          else if (cnt > 1) cornerBadge = `<span class="mv-part-corner" style="background:#64748B;font-size:8.5px;">×${cnt}</span>`;

          return `
            <div class="mv-boutique-card rar-${it.rarity} ${isRealEq ? 'equipped' : ''} ${isPreviewSel ? 'preview-sel' : ''} ${owned ? '' : 'locked'}" onclick="onClickClosetItem('${it.itemId}')">
              <div class="mv-card-foil"></div>
              ${cornerBadge}
              <div class="mv-part-thumb">${eng.renderPartThumb(it.itemId, 48)}</div>
              <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
              <div class="mv-part-name">${esc(it.itemName)}</div>
            </div>
          `;
        }).join('');

    body.innerHTML = `
      <div class="mv-wardrobe-grid-4">
        ${curSlot === 'expr' ? '' : `
        <div class="mv-boutique-card ${!activeShownId ? 'equipped' : ''}" onclick="unequipAvatarSlot('${curSlot}')">
          ${!activeShownId ? '<span class="mv-part-corner">✓</span>' : ''}
          <div class="mv-part-thumb" style="font-size:18px; color:var(--text-muted);">✕</div>
          <span class="mv-rarity-tag" style="background:#E2E8F0; color:#475569;">기본</span>
          <div class="mv-part-name">착용 안 함</div>
        </div>`}
        ${cardsHtml}
      </div>
    `;

    if (footerWrap) {
      footerWrap.innerHTML = isPreviewing
        ? `<div class="mv-wardrobe-footer">
             <button type="button" class="mv-btn-sub-ghost" onclick="clearAvatarPreview()">원래 코디 복구</button>
             <button type="button" class="mv-btn-done-primary" style="background:#191F28; color:#FDE68A;" onclick="switchAvatarStudioTab('ROULETTE')">✨ 별빛 소환하러 가기</button>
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
    if (avatarState.studio3d) {
      avatarState.studio3d.setCameraFocus(getCameraPresetForSlot(slotKey));
    }
  };

  window.selectAvatarExpression = async function (exprId) {
    const eng = getEngine();
    const exMeta = (eng && eng.EXPR_MAP) ? eng.EXPR_MAP[exprId] : null;
    if (!exMeta) return;

    if (avatarState.previewEquipped) {
      avatarState.previewEquipped = { ...avatarState.previewEquipped, expr: exprId };
      playAtelierChime('EQUIP');
      sync3DSceneEquipped(true);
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
    sync3DSceneEquipped(false);
    renderStudioActivePane();
  };

  window.onClickClosetItem = async function (itemId) {
    const eng = getEngine();
    const item = eng ? eng.getItem(itemId) : null;
    if (!item) return;

    if (avatarState.studio3d && avatarState.studio3d.getHideClothes()) {
      avatarState.studio3d.setHideClothes(false);
    }

    const owned = (avatarState.ownedMap[itemId] || 0) > 0;
    if (!owned) {
      const baseEq = getDisplayEquipped();
      const nextPrev = { ...baseEq };
      if (nextPrev[item.slot] === itemId) delete nextPrev[item.slot];
      else nextPrev[item.slot] = itemId;
      avatarState.previewEquipped = nextPrev;
      playAtelierChime('EQUIP');
      sync3DSceneEquipped(true);
      renderStudioActivePane();
      return;
    }

    avatarState.previewEquipped = null;
    const nextEq = { ...(avatarState.equipped || {}) };
    if (nextEq[item.slot] === itemId) {
      delete nextEq[item.slot];
    } else {
      nextEq[item.slot] = itemId;
    }
    playAtelierChime('EQUIP');
    await persistEquippedToServer(nextEq, '', true);
  };

  window.unequipAvatarSlot = async function (slotKey) {
    if (avatarState.previewEquipped) {
      const nextPrev = { ...avatarState.previewEquipped };
      delete nextPrev[slotKey];
      avatarState.previewEquipped = nextPrev;
      playAtelierChime('EQUIP');
      sync3DSceneEquipped(false);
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

  async function persistEquippedToServer(nextEq, toastMsg, celebrate3D) {
    avatarState.equipped = nextEq;
    sync3DSceneEquipped(celebrate3D);
    refreshAllAvatarWidgets();
    if (window.isAvatarStudioOpen()) {
      renderStudioActivePane();
    }

    if (typeof sb !== 'undefined' && avatarState.sqlReady) {
      try {
        const chosenExpr = nextEq.expr || '';
        const { data, error } = await sb.rpc('save_avatar_equipped', { p_equipped: nextEq });
        if (!error && data && data.equipped) {
          avatarState.equipped = data.equipped;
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
  // [모드 2] ✨ 별빛 소환 (50 XP / 400 XP 교환 & .mp4 실사 컷신 + 타로 카드 연동)
  // --------------------------------------------------------------------------
  window.openGachaRateGuide = function () {
    const m = document.getElementById('mvGachaRateModal');
    if (m) m.classList.add('open');
  };

  function renderRoulettePane(body, eng) {
    const availXp = getAvailableExchangeXp();
    const tickets = Math.max(0, Number(avatarState.tickets) || 0);
    const stamp = Math.max(0, Math.min(2, Number(avatarState.dupStamp) || 0));

    let recentHtml = '';
    if (Array.isArray(avatarState.lastSpinResults) && avatarState.lastSpinResults.length > 0) {
      const cards = avatarState.lastSpinResults.map((res) => {
        const rMeta = eng.RARITY_META[res.rarity] || eng.RARITY_META.COMMON;
        const isEq = ((avatarState.equipped || {})[res.slot] === res.itemId);
        return `
          <div class="mv-boutique-card rar-${res.rarity} ${isEq ? 'equipped' : ''}" onclick="equipFromSpinResult('${res.itemId}')">
            <div class="mv-card-foil"></div>
            <span class="mv-part-corner" style="background:${res.isDuplicate ? '#64748B' : '#EF4444'};font-size:8px;">${res.isDuplicate ? '중복+1' : 'NEW'}</span>
            <div class="mv-part-thumb">${eng.renderPartThumb(res.itemId, 46)}</div>
            <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
            <div class="mv-part-name">${esc(res.itemName)}</div>
          </div>
        `;
      }).join('');

      recentHtml = `
        <div style="margin-top:4px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="font-size:13.5px; font-weight:800;">최근 소환 획득 파츠</span>
            <span style="font-size:11px; color:var(--text-muted); font-weight:700;">터치해 바로 3D 착용</span>
          </div>
          <div class="mv-wardrobe-grid-4">${cards}</div>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="mv-altar-hero">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span style="font-size:11px; font-weight:800; color:#FDE68A; background:rgba(250,204,21,0.16); border:1px solid rgba(250,204,21,0.35); padding:3px 9px; border-radius:99px;">
            ✦ 전설 픽업 · 황실 성기사 & 은하수 신화
          </span>
          <button type="button" onclick="openGachaRateGuide()" style="background:rgba(255,255,255,0.12); border:1px solid rgba(255,255,255,0.22); color:#E2E8F0; font-size:11px; font-weight:700; padding:3px 9px; border-radius:99px; cursor:pointer;">
            확률 안내 ?
          </button>
        </div>

        <div style="margin:6px auto; width:104px; height:104px; display:flex; align-items:center; justify-content:center;">
          <svg width="104" height="104" viewBox="0 0 110 110">
            <g class="mv-altar-crest-spin">
              <circle cx="55" cy="55" r="49" fill="none" stroke="rgba(250,204,21,0.55)" stroke-width="1.8" stroke-dasharray="5 4"/>
              <polygon points="55,12 92,76 18,76" fill="none" stroke="rgba(56,189,248,0.55)" stroke-width="1.3"/>
              <polygon points="55,98 92,34 18,34" fill="none" stroke="rgba(192,132,252,0.55)" stroke-width="1.3"/>
            </g>
            <circle cx="55" cy="55" r="20" fill="#0F172A" stroke="#FDE047" stroke-width="2.4"/>
            <polygon points="55,41 64,55 55,69 46,55" fill="#FDE047"/>
          </svg>
        </div>

        <div style="font-size:16.5px; font-weight:900; letter-spacing:-0.03em; color:#FFFFFF;">별빛 아스트롤라베 소환</div>
        <div style="font-size:11.5px; color:#CBD5E1; margin-top:3px;">10대 테마 · 50종 3D 마스코트 의상과 배경 컬렉션</div>

        <div class="mv-summon-cta-grid">
          <button type="button" class="mv-summon-trigger-btn one" ${tickets < 1 || avatarState.isBusy ? 'disabled' : ''} onclick="spinMascotRoulette(1)">
            1회 소환 (🎟️ 1)
          </button>
          <button type="button" class="mv-summon-trigger-btn ten" ${tickets < 10 || avatarState.isBusy ? 'disabled' : ''} onclick="spinMascotRoulette(10)">
            ✨ 10연속 소환 (🎟️ 10)
          </button>
        </div>
      </div>

      <div class="mv-exchange-card">
        <div style="font-size:12px; font-weight:800; color:var(--text-main);">이용권 교환소 <span style="font-size:11px; font-weight:600; color:var(--primary);">(누적 레벨·주간리그 XP 차감 없음)</span></div>
        <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">현재 교환 가능 <strong>${availXp} XP</strong> · 보유 이용권 <strong>${tickets}장</strong></div>
        <div class="mv-exchange-btn-row">
          <button type="button" class="mv-xp-pack-btn" ${availXp < 50 || avatarState.isBusy ? 'disabled' : ''} onclick="buyRouletteTickets(1)">
            🎟️ 1장 교환 · 50 XP
          </button>
          <button type="button" class="mv-xp-pack-btn best" ${availXp < 400 || avatarState.isBusy ? 'disabled' : ''} onclick="buyRouletteTickets(10)">
            🎟️ 10장 묶음 · 400 XP <span style="font-size:10px; font-weight:900; color:#DC2626;">-20%</span>
          </button>
        </div>
      </div>

      <div class="mv-seal-gauge-bar">
        <span>♻️ 중복 파츠 3회마다 <strong>이용권 +1장</strong> 자동 환급</span>
        <span class="mv-seal-gems">
          <span class="mv-seal-gem ${stamp >= 1 ? 'on' : ''}"></span>
          <span class="mv-seal-gem ${stamp >= 2 ? 'on' : ''}"></span>
          <span class="mv-seal-gem"></span>
          <strong style="margin-left:3px; color:var(--text-main);">${stamp}/3</strong>
        </span>
      </div>

      ${recentHtml}
    `;
  }

  window.buyRouletteTickets = async function (packCount) {
    if (avatarState.isBusy) return;
    if (!avatarState.sqlReady) {
      alert('수파베이스 SQL Editor에서 [3_추가패치만_캐릭터룰렛_도감_SQL.sql]을 먼저 실행해 주세요.');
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
      alert('수파베이스 SQL Editor에서 캐릭터 룰렛 SQL 패치를 먼저 실행해 주세요.');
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
      avatarState.tickets = Number(data.tickets) || 0;
      avatarState.dupStamp = Number(data.dupStamp) || 0;
      avatarState.lastSpinResults = results;
      avatarState.lastRefunded = Number(data.refundedTickets) || 0;

      results.forEach((r) => {
        if (r && r.itemId) {
          avatarState.ownedMap[r.itemId] = (avatarState.ownedMap[r.itemId] || 0) + 1;
        }
      });

      avatarState.isBusy = false;
      refreshAllAvatarWidgets();
      renderStudioActivePane();

      if (window.MadeVocaGacha && typeof window.MadeVocaGacha.playSummonSequence === 'function') {
        window.MadeVocaGacha.playSummonSequence(results, {
          refundedTickets: avatarState.lastRefunded,
          dupStamp: avatarState.dupStamp,
          remainingTickets: avatarState.tickets,
          equipped: { ...(avatarState.equipped || {}) },
          onEquip: function (itemId) {
            window.equipFromSpinResult(itemId);
          },
          onAgain: function (nextCount) {
            window.spinMascotRoulette(nextCount);
          },
          onClose: function () {
            // 소환 결과 확인 후 곧바로 3D 의상실로 전환해 새 옷을 360도로 감상!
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
    const eng = getEngine();
    const item = eng ? eng.getItem(itemId) : null;
    if (!item || !(avatarState.ownedMap[itemId] > 0)) return;
    const nextEq = { ...(avatarState.equipped || {}), [item.slot]: itemId };
    playAtelierChime('EQUIP');
    await persistEquippedToServer(nextEq, `✨ '${item.itemName}' 바로 착용 완료!`, true);
  };

  // --------------------------------------------------------------------------
  // [모드 3] 📖 10대 테마 의상 도감 (3D 풀세트 피팅 직결!)
  // --------------------------------------------------------------------------
  function renderCodexPane(body, eng) {
    const ownedUnique = getOwnedTotalUniqueCount();
    const pct = Math.round((ownedUnique / 50) * 100);
    const curFilter = avatarState.codexRarityFilter || 'ALL';
    const rarities = ['ALL', 'LEGEND', 'ELITE', 'RARE', 'UNCOMMON', 'COMMON'];

    const themesHtml = eng.THEMES
      .filter((th) => curFilter === 'ALL' || th.rarity === curFilter)
      .map((th) => {
        const rMeta = eng.RARITY_META[th.rarity] || eng.RARITY_META.COMMON;
        const themeItems = ['hat', 'outfit', 'face', 'hand', 'bg'].map((s) => eng.getItem(`${th.key}_${s}`));
        const ownedInTheme = themeItems.filter((it) => it && (avatarState.ownedMap[it.itemId] || 0) > 0).length;
        const isComplete = (ownedInTheme === 5);

        const fullSetEq = {
          hat: `${th.key}_hat`,
          outfit: `${th.key}_outfit`,
          face: `${th.key}_face`,
          hand: `${th.key}_hand`,
          bg: `${th.key}_bg`
        };

        const cellsHtml = themeItems.map((it) => {
          if (!it) return '';
          const cnt = avatarState.ownedMap[it.itemId] || 0;
          const owned = cnt > 0;
          const isEq = ((avatarState.equipped || {})[it.slot] === it.itemId);
          return `
            <div class="mv-theme-part-cell ${owned ? '' : 'unowned'} ${isEq ? 'equipped' : ''}" onclick="onClickCodexPart('${it.itemId}')" title="${esc(it.itemName)}">
              <div style="width:42px; height:42px; display:flex; align-items:center; justify-content:center; overflow:hidden;">
                ${eng.renderPartThumb(it.itemId, 40)}
              </div>
              <div style="font-size:9.5px; font-weight:800; color:var(--text-sub);">${eng.SLOT_META[it.slot].name}</div>
              <div style="font-size:8.5px; font-weight:800; color:${owned ? 'var(--primary-dark)' : 'var(--text-muted)'};">
                ${isEq ? '착용중' : (cnt > 1 ? `×${cnt}` : (owned ? '보유' : '미보유'))}
              </div>
            </div>
          `;
        }).join('');

        return `
          <div class="mv-lookbook-card ${isComplete ? 'complete' : ''}">
            <div class="mv-lookbook-top">
              <div class="mv-lookbook-mannequin" onclick="previewFullThemeSet('${th.key}')" title="3D 풀세트 피팅">
                ${eng.renderAvatar(fullSetEq, { size: 62, animate: false, showBg: true })}
              </div>
              <div style="flex:1; min-width:0;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
                  <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
                  <span style="font-size:11px; font-weight:800; color:${isComplete ? '#B45309' : 'var(--text-sub)'};">
                    ${isComplete ? '👑 컬렉션 완성 5/5' : `${ownedInTheme} / 5 수집`}
                  </span>
                </div>
                <div style="font-size:14.5px; font-weight:800; color:var(--text-main); margin-top:3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  ${esc(th.name)}
                </div>
                <div style="font-size:11px; color:var(--text-muted); margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  ${esc(th.desc || '')}
                </div>
                <div style="display:flex; gap:6px; margin-top:6px;">
                  <button type="button" class="mv-mini-action-btn" style="background:#FFFFFF; height:25px; font-size:10.5px;" onclick="previewFullThemeSet('${th.key}')">👗 3D 풀세트 피팅</button>
                  ${ownedInTheme > 0
                    ? `<button type="button" class="mv-mini-action-btn" style="background:var(--primary); color:#FFFFFF; height:25px; font-size:10.5px;" onclick="equipThemeOwnedSet('${th.key}')">보유분 일괄착용</button>`
                    : ''
                  }
                </div>
              </div>
            </div>
            <div class="mv-theme-part-row">${cellsHtml}</div>
          </div>
        `;
      }).join('');

    body.innerHTML = `
      <div style="background:#F8F7F3; border-radius:18px; padding:13px 15px; margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:7px;">
          <span style="font-size:13px; font-weight:800;">전체 의상 도감 수집률</span>
          <strong style="font-size:14px; font-weight:900; color:var(--primary-dark);">${ownedUnique} / 50종 (${pct}%)</strong>
        </div>
        <div style="height:8px; border-radius:99px; background:#E5E1D8; overflow:hidden;">
          <div style="height:100%; width:${pct}%; background:linear-gradient(90deg, var(--primary), #F59E0B); border-radius:99px; transition:width 0.35s ease;"></div>
        </div>
      </div>

      <div class="mv-slot-bar" style="margin-bottom:4px;">
        ${rarities.map((rKey) => {
          const lbl = rKey === 'ALL' ? '전체 10테마' : eng.RARITY_META[rKey].name;
          return `<button type="button" class="mv-slot-chip ${curFilter === rKey ? 'active' : ''}" onclick="setCodexRarityFilter('${rKey}')">${lbl}</button>`;
        }).join('')}
      </div>

      ${themesHtml}
    `;
  }

  window.setCodexRarityFilter = function (rKey) {
    avatarState.codexRarityFilter = rKey;
    renderStudioActivePane();
  };

  window.onClickCodexPart = async function (itemId) {
    const eng = getEngine();
    const item = eng ? eng.getItem(itemId) : null;
    if (!item) return;

    if ((avatarState.ownedMap[itemId] || 0) > 0) {
      const nextEq = { ...(avatarState.equipped || {}), [item.slot]: itemId };
      avatarState.activeSlot = item.slot;
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, `[${item.themeName}] '${item.itemName}' 착용!`, true);
      window.switchAvatarStudioTab('CLOSET');
    } else {
      avatarState.previewEquipped = { ...(avatarState.equipped || {}), [item.slot]: itemId };
      avatarState.activeSlot = item.slot;
      playAtelierChime('EQUIP');
      await window.switchAvatarStudioTab('CLOSET');
      sync3DSceneEquipped(true);
    }
  };

  window.equipThemeOwnedSet = async function (themeKey) {
    const nextEq = { ...(avatarState.equipped || {}) };
    let cnt = 0;
    ['hat', 'outfit', 'face', 'hand', 'bg'].forEach((s) => {
      const id = `${themeKey}_${s}`;
      if ((avatarState.ownedMap[id] || 0) > 0) {
        nextEq[s] = id;
        cnt++;
      }
    });
    if (cnt > 0) {
      avatarState.previewEquipped = null;
      avatarState.activeSlot = 'outfit';
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, `보유 중인 테마 파츠 ${cnt}종을 일괄 착용했습니다!`, true);
      await window.switchAvatarStudioTab('CLOSET');
      if (avatarState.studio3d) avatarState.studio3d.setCameraFocus('FULL');
    }
  };

  window.previewFullThemeSet = async function (themeKey) {
    const previewEq = { expr: (avatarState.equipped && avatarState.equipped.expr) || 'expr_default' };
    ['hat', 'outfit', 'face', 'hand', 'bg'].forEach((s) => {
      previewEq[s] = `${themeKey}_${s}`;
    });
    avatarState.previewEquipped = previewEq;
    avatarState.activeSlot = 'outfit';
    playAtelierChime('EQUIP');
    await window.switchAvatarStudioTab('CLOSET');
    sync3DSceneEquipped(true);
    if (avatarState.studio3d) {
      avatarState.studio3d.setCameraFocus('FULL');
      avatarState.studio3d.triggerReaction('SPIN');
    }
  };

  // --------------------------------------------------------------------------
  // 기존 앱 라이프사이클 & ESC / 안드로이드 뒤로가기 연동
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
