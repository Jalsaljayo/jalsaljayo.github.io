// ============================================================================
// 메이드보카 (MadeVoca) 판타지 아틀리에 의상실 · 별빛 소환 · 룩북 도감 UI (avatar-ui.js v2)
// - 마비노기 모바일 감성 스포트라이트 피팅 단상 & 터치 반달눈 해피 리액션
// - 시네마틱 아스트롤라베 소환 엔진(MadeVocaGacha) 완벽 연동 & 확률표 팝업
// - 10대 테마 마네킹 룩북 도감 & 전설·엘리트 홀로그램 골드 포일 카드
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
    activeSlot: 'outfit',
    codexRarityFilter: 'ALL',
    isBusy: false,
    happyPetting: false,
    happyTimer: null,
    lastSpinResults: [],
    lastRefunded: 0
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

  window.getMyEquippedAvatar = function () {
    return { ...(avatarState.equipped || {}) };
  };

  window.getMyAvailableXpForShop = getAvailableExchangeXp;

  // --------------------------------------------------------------------------
  // 부드러운 하프 화음 효과음 (피팅 착용 · 쓰다듬기 · 티켓 교환)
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
        EXCHANGE: [523.25, 659.25, 783.99, 1046.5]
      };
      const notes = map[mode] || map.EQUIP;
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = ctx.currentTime + idx * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.29);
      });
    } catch (e) {}
  }

  // --------------------------------------------------------------------------
  // 아틀리에 스타일 & 모달 DOM 1회 주입
  // --------------------------------------------------------------------------
  function injectAvatarStudioOnce() {
    if (document.getElementById('mvAvatarUiStyle')) return;

    const styleEl = document.createElement('style');
    styleEl.id = 'mvAvatarUiStyle';
    styleEl.textContent = `
      /* 상단 네비바 미니 마스코트 진입 버튼 */
      .mv-nav-brand-wrap {
        display: flex; align-items: center; gap: 10px;
      }
      .mv-header-avatar-btn {
        width: 40px; height: 40px; border-radius: 14px; border: 1.5px solid rgba(59, 130, 166, 0.22);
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

      /* 활동·기록 탭 상단: 아틀리에 쇼룸 히어로 배너 */
      .mv-mascot-stage-card {
        background: linear-gradient(135deg, #FFFFFF 0%, #FAF7F0 65%, #F3EFE4 100%);
        border-radius: 24px;
        box-shadow: 0 8px 28px rgba(25, 31, 40, 0.055), inset 0 0 0 1px rgba(217, 119, 6, 0.12);
        padding: 16px 16px 15px; margin-bottom: 12px;
        display: flex; align-items: center; gap: 15px; position: relative; overflow: hidden;
      }
      .mv-mascot-stage-figure {
        width: 108px; height: 120px; border-radius: 20px;
        background: radial-gradient(circle at 50% 25%, #FFFBEB 0%, #F3EFE6 75%, #E6DFD1 100%);
        box-shadow: inset 0 2px 8px rgba(120, 53, 15, 0.08), 0 4px 12px rgba(25, 31, 40, 0.05);
        display: flex; align-items: center; justify-content: center;
        flex-shrink: 0; overflow: hidden; cursor: pointer; position: relative;
      }
      .mv-mascot-stage-figure::after {
        content: ""; position: absolute; top: 0; left: 18%; right: 18%; height: 65%;
        background: linear-gradient(180deg, rgba(255,255,255,0.58) 0%, transparent 100%);
        clip-path: polygon(25% 0%, 75% 0%, 100% 100%, 0% 100%);
        pointer-events: none;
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
        display: grid; grid-template-columns: 1fr 1.08fr; gap: 7px; margin-top: 3px;
      }
      .mv-stage-btn {
        padding: 10.5px 8px; border-radius: 13px; border: none;
        font-size: 12.5px; font-weight: 800; cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 4px;
        position: relative; overflow: hidden; transition: transform 0.12s ease;
      }
      .mv-stage-btn:active { transform: scale(0.96); }
      .mv-stage-btn.closet {
        background: #FFFFFF; color: var(--text-main);
        box-shadow: 0 2px 10px rgba(25, 31, 40, 0.06), inset 0 0 0 1px rgba(25, 31, 40, 0.08);
      }
      .mv-stage-btn.roulette {
        background: linear-gradient(135deg, #1E1B4B 0%, #312E81 52%, #1D4ED8 100%);
        color: #FEF08A;
        box-shadow: 0 5px 14px rgba(30, 27, 75, 0.28);
      }

      /* 쓰다듬기 점프 & 하트/음표 플로팅 애니메이션 */
      @keyframes mvPetJump {
        0%, 100% { transform: translateY(0) scale(1); }
        35% { transform: translateY(-9px) scale(1.04); }
        65% { transform: translateY(0) scale(0.98, 1.02); }
      }
      .mv-pet-jump {
        animation: mvPetJump 0.52s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes mvFloatHeart {
        0% { opacity: 0; transform: translate(-50%, 6px) scale(0.7); }
        30% { opacity: 1; transform: translate(-50%, -6px) scale(1.1); }
        100% { opacity: 0; transform: translate(-50%, -24px) scale(1); }
      }
      .mv-pet-emote {
        position: absolute; top: 10px; left: 50%; z-index: 6;
        font-size: 15px; font-weight: 900; color: #F43F5E; pointer-events: none;
        animation: mvFloatHeart 0.95s ease-out forwards;
      }

      /* 마스코트 아틀리에 바텀시트 */
      #mvAvatarStudioModal .bottom-sheet {
        max-height: 92dvh !important;
        padding: 12px 18px calc(24px + var(--safe-bottom)) !important;
        display: flex; flex-direction: column;
        background: #FAF9F5 !important;
      }
      .mv-studio-header {
        display: flex; justify-content: space-between; align-items: center;
        gap: 8px; margin-bottom: 10px; flex-shrink: 0;
      }
      .mv-studio-wallet-pills {
        display: inline-flex; align-items: center; gap: 5px;
      }
      .mv-wallet-mini-pill {
        font-size: 11px; font-weight: 800; padding: 4px 9px; border-radius: 99px;
        background: #FFFFFF; color: var(--text-main);
        box-shadow: 0 2px 8px rgba(25, 31, 40, 0.05);
      }
      .mv-wallet-mini-pill.gold {
        background: #FEF3C7; color: #92400E;
      }

      .mv-studio-tabs {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px;
        background: #ECE9E0; padding: 4px;
        border-radius: 14px; margin-bottom: 12px; flex-shrink: 0;
      }
      .mv-studio-tab {
        padding: 9px 6px; border: none; border-radius: 11px;
        background: transparent; font-size: 12.5px; font-weight: 700;
        color: var(--text-sub); cursor: pointer; transition: all 0.15s ease;
      }
      .mv-studio-tab.active {
        background: #FFFFFF; color: var(--text-main); font-weight: 800;
        box-shadow: 0 3px 10px rgba(25, 31, 40, 0.08);
      }
      .mv-studio-body {
        flex: 1; overflow-y: auto; padding-right: 2px;
      }

      /* [탭 1] 의상실: 판타지 부티크 피팅 단상 & 스포트라이트 */
      .mv-atelier-stage {
        position: relative; border-radius: 22px; overflow: hidden;
        background: radial-gradient(circle at 32% 22%, #FFFDF7 0%, #F4EFE4 62%, #E7DFCF 100%);
        box-shadow: inset 0 0 0 1px rgba(180, 140, 80, 0.20), 0 6px 20px rgba(25, 31, 40, 0.05);
        padding: 14px 14px 13px; margin-bottom: 12px;
        display: flex; align-items: center; gap: 12px;
      }
      .mv-atelier-mannequin-zone {
        position: relative; width: 136px; height: 158px; flex-shrink: 0;
        display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
        cursor: pointer;
      }
      .mv-atelier-spotlight {
        position: absolute; top: -12px; left: 50%; transform: translateX(-50%);
        width: 132px; height: 152px; pointer-events: none;
        background: linear-gradient(180deg, rgba(254, 249, 195, 0.55) 0%, rgba(255, 255, 255, 0) 88%);
        clip-path: polygon(28% 0%, 72% 0%, 100% 100%, 0% 100%);
      }
      .mv-atelier-pedestal {
        width: 112px; height: 18px; border-radius: 50%;
        background: linear-gradient(180deg, #D6C3A5 0%, #A68A64 65%, #785A32 100%);
        border: 1.5px solid #FDE68A;
        box-shadow: 0 5px 12px rgba(68, 44, 18, 0.25);
        margin-top: -10px; z-index: 1;
      }
      .mv-atelier-mannequin-fig {
        position: relative; z-index: 2;
      }
      .mv-atelier-right-panel {
        flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px;
      }
      .mv-loadout-5slots {
        display: grid; grid-template-columns: repeat(6, 1fr); gap: 3.5px;
      }
      .mv-loadout-mini {
        background: rgba(255, 255, 255, 0.82); border-radius: 10px;
        padding: 4px 2px; text-align: center; cursor: pointer;
        border: 1.5px solid transparent; transition: all 0.12s ease;
      }
      .mv-loadout-mini.active {
        border-color: var(--primary); background: #FFFFFF;
        box-shadow: 0 2px 6px rgba(59, 130, 166, 0.16);
      }

      /* 부위 필터 칩 */
      .mv-slot-bar {
        display: flex; gap: 6px; overflow-x: auto; padding-bottom: 9px;
        scrollbar-width: none;
      }
      .mv-slot-bar::-webkit-scrollbar { display: none; }
      .mv-slot-chip {
        border: none; border-radius: 99px; padding: 7.5px 13px;
        background: #ECE9E0; color: var(--text-sub);
        font-size: 12px; font-weight: 700; white-space: nowrap; cursor: pointer;
      }
      .mv-slot-chip.active {
        background: #191F28; color: #FFFFFF; font-weight: 800;
      }

      /* 의상실 & 소환 기록 고급 등급 카드 */
      .mv-part-grid {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
        padding-bottom: 10px;
      }
      .mv-boutique-card {
        background: #FFFFFF; border-radius: 17px;
        padding: 10px 7px 9px; text-align: center; cursor: pointer;
        position: relative; overflow: hidden;
        border: 1.6px solid rgba(25, 31, 40, 0.06);
        box-shadow: 0 3px 12px rgba(25, 31, 40, 0.035);
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        transition: transform 0.12s ease, box-shadow 0.15s ease;
      }
      .mv-boutique-card:active { transform: scale(0.96); }
      .mv-boutique-card.rar-UNCOMMON { border-color: rgba(52, 211, 153, 0.55); }
      .mv-boutique-card.rar-RARE { border-color: rgba(56, 189, 248, 0.65); background: linear-gradient(180deg, #F0F9FF 0%, #FFFFFF 55%); }
      .mv-boutique-card.rar-ELITE { border-color: rgba(192, 132, 252, 0.78); background: linear-gradient(180deg, #FAF5FF 0%, #FFFFFF 60%); box-shadow: 0 4px 14px rgba(168, 85, 247, 0.12); }
      .mv-boutique-card.rar-LEGEND { border-color: #FBBF24; background: linear-gradient(180deg, #FFFBEB 0%, #FFFFFF 65%); box-shadow: 0 4px 16px rgba(245, 158, 11, 0.20); }
      .mv-boutique-card.equipped {
        border: 2px solid var(--primary) !important;
        box-shadow: 0 0 0 2px rgba(59, 130, 166, 0.16) !important;
      }
      .mv-boutique-card.locked {
        opacity: 0.54;
      }
      @keyframes mvGoldShimmer {
        0% { transform: translateX(-140%) skewX(-22deg); }
        100% { transform: translateX(240%) skewX(-22deg); }
      }
      .mv-card-foil {
        position: absolute; inset: 0; width: 50%; pointer-events: none;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.72), transparent);
        transform: translateX(-140%) skewX(-22deg);
      }
      .mv-boutique-card.rar-LEGEND:not(.locked) .mv-card-foil,
      .mv-boutique-card.rar-ELITE:not(.locked) .mv-card-foil {
        animation: mvGoldShimmer 3.2s ease-in-out infinite;
      }

      .mv-part-thumb {
        width: 60px; height: 60px; border-radius: 14px;
        background: #F8F6F1;
        display: flex; align-items: center; justify-content: center; overflow: hidden;
      }
      .mv-rarity-tag {
        font-size: 9.5px; font-weight: 800; padding: 1.5px 6px; border-radius: 99px;
      }
      .mv-part-name {
        font-size: 11px; font-weight: 800; color: var(--text-main);
        line-height: 1.25; word-break: keep-all;
      }
      .mv-part-corner {
        position: absolute; top: 6px; right: 6px; z-index: 2;
        font-size: 9px; font-weight: 800; padding: 1.5px 5px; border-radius: 6px;
        background: var(--primary); color: #FFFFFF;
      }

      /* [탭 2] 별빛 소환 제단 배너 & 티켓 교환소 */
      .mv-altar-hero {
        position: relative; border-radius: 22px; overflow: hidden;
        background: radial-gradient(circle at 50% 32%, #2E1065 0%, #1E1B4B 52%, #090D16 100%);
        color: #F8FAFC; padding: 18px 16px 16px; margin-bottom: 11px;
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.25); text-align: center;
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
        transition: transform 0.12s ease, opacity 0.15s ease;
      }
      .mv-summon-trigger-btn:active:not(:disabled) { transform: scale(0.96); }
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
        background: #FFFFFF; border-radius: 18px; padding: 13px 14px;
        margin-bottom: 10px; box-shadow: 0 3px 12px rgba(25, 31, 40, 0.04);
      }
      .mv-exchange-btn-row {
        display: grid; grid-template-columns: 1fr 1.12fr; gap: 8px; margin-top: 10px;
      }
      .mv-xp-pack-btn {
        border: none; border-radius: 13px; padding: 11px 8px;
        background: #F4F2EC; color: var(--text-main);
        font-size: 12px; font-weight: 800; cursor: pointer; position: relative;
      }
      .mv-xp-pack-btn.best {
        background: linear-gradient(180deg, #FFFBEB 0%, #FEF3C7 100%);
        color: #92400E; box-shadow: inset 0 0 0 1.5px #FBBF24;
      }
      .mv-xp-pack-btn:disabled { opacity: 0.45; cursor: not-allowed; }

      .mv-seal-gauge-bar {
        background: #FFFFFF; border-radius: 16px; padding: 10px 14px; margin-bottom: 12px;
        box-shadow: 0 3px 12px rgba(25, 31, 40, 0.04);
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
        font-size: 11.5px; font-weight: 700; color: var(--text-sub);
      }
      .mv-seal-gems { display: inline-flex; align-items: center; gap: 6px; }
      .mv-seal-gem {
        width: 14px; height: 14px; transform: rotate(45deg);
        border-radius: 3px; background: #E2E8F0; border: 1.5px solid #CBD5E1;
        display: inline-block; transition: all 0.25s ease;
      }
      .mv-seal-gem.on {
        background: #F59E0B; border-color: #FDE047;
        box-shadow: 0 0 10px rgba(245, 158, 11, 0.55);
      }

      /* [탭 3] 10대 테마 마네킹 룩북 도감 */
      .mv-lookbook-card {
        background: #FFFFFF; border-radius: 20px; padding: 14px 13px 12px;
        margin-bottom: 11px; box-shadow: 0 4px 16px rgba(25, 31, 40, 0.04);
        border: 1.5px solid rgba(25, 31, 40, 0.05);
      }
      .mv-lookbook-card.complete {
        border-color: #FBBF24;
        background: linear-gradient(180deg, #FFFDF5 0%, #FFFFFF 55%);
      }
      .mv-lookbook-top {
        display: flex; align-items: center; gap: 12px;
      }
      .mv-lookbook-mannequin {
        width: 68px; height: 76px; border-radius: 15px; flex-shrink: 0;
        background: #F5F3EE; display: flex; align-items: center; justify-content: center;
        overflow: hidden; cursor: pointer;
      }
      .mv-theme-part-row {
        display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; margin-top: 10px;
      }
      .mv-theme-part-cell {
        background: #F8F6F1; border-radius: 12px; padding: 6px 2px 5px;
        text-align: center; cursor: pointer; position: relative;
        display: flex; flex-direction: column; align-items: center; gap: 2px;
        transition: transform 0.1s ease;
      }
      .mv-theme-part-cell:active { transform: scale(0.95); }
      .mv-theme-part-cell.unowned { opacity: 0.38; filter: grayscale(0.85); }
      .mv-theme-part-cell.equipped {
        box-shadow: inset 0 0 0 1.6px var(--primary); background: var(--primary-soft);
      }
    `;
    document.head.appendChild(styleEl);

    // 아틀리에 메인 모달
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'mvAvatarStudioModal';
    modal.onclick = function (e) { if (e.target === modal) window.closeAvatarStudio(); };
    modal.innerHTML = `
      <div class="bottom-sheet">
        <div class="mv-studio-header">
          <div style="font-size:17px; font-weight:800; letter-spacing:-0.03em;">✦ 마스코트 아틀리에</div>
          <div style="display:flex; align-items:center; gap:8px;">
            <div class="mv-studio-wallet-pills">
              <span class="mv-wallet-mini-pill gold" id="mvStudioHdrTickets">🎟️ 1</span>
              <span class="mv-wallet-mini-pill" id="mvStudioHdrXp">✦ 0 XP</span>
            </div>
            <button type="button" onclick="closeAvatarStudio()" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer; padding:0 2px;">✕</button>
          </div>
        </div>

        <div class="mv-studio-tabs">
          <button type="button" id="mvTabCloset" class="mv-studio-tab active" onclick="switchAvatarStudioTab('CLOSET')">👗 의상실</button>
          <button type="button" id="mvTabRoulette" class="mv-studio-tab" onclick="switchAvatarStudioTab('ROULETTE')">✨ 별빛 소환</button>
          <button type="button" id="mvTabCodex" class="mv-studio-tab" onclick="switchAvatarStudioTab('CODEX')">📖 의상 도감</button>
        </div>

        <div class="mv-studio-body" id="mvStudioBody"></div>
      </div>
    `;
    document.body.appendChild(modal);

    // 확률 안내 투명 공개 모달
    const rateModal = document.createElement('div');
    rateModal.className = 'modal-overlay';
    rateModal.id = 'mvGachaRateModal';
    rateModal.style.zIndex = '640';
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
  // 마스코트 쓰다듬기(터치) 반달눈 해피 리액션
  // --------------------------------------------------------------------------
  window.petMadeVocaMascot = function (containerEl) {
    const eng = getEngine();
    if (!eng) return;

    playAtelierChime('PET');
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(12);

    avatarState.happyPetting = true;
    if (avatarState.happyTimer) clearTimeout(avatarState.happyTimer);

    const targetBox = containerEl || document.getElementById('mvAtelierMannequinFig') || document.getElementById('mvQuizStageMascot');
    if (targetBox) {
      targetBox.classList.remove('mv-pet-jump');
      void targetBox.offsetWidth;
      targetBox.classList.add('mv-pet-jump');

      const emotes = ['♪', '♡', '✦'];
      const em = document.createElement('span');
      em.className = 'mv-pet-emote';
      em.innerText = emotes[Math.floor(Math.random() * emotes.length)];
      targetBox.appendChild(em);
      setTimeout(() => { if (em.parentNode) em.parentNode.removeChild(em); }, 980);
    }

    refreshAllAvatarWidgets();
    if (avatarState.activeTab === 'CLOSET') {
      const fig = document.getElementById('mvAtelierMannequinFig');
      if (fig) {
        const displayEq = avatarState.previewEquipped || avatarState.equipped || {};
        fig.innerHTML = eng.renderAvatar(displayEq, { size: 126, animate: true, showBg: true, happy: true });
      }
    }

    avatarState.happyTimer = setTimeout(() => {
      avatarState.happyPetting = false;
      refreshAllAvatarWidgets();
      if (avatarState.activeTab === 'CLOSET') {
        const fig = document.getElementById('mvAtelierMannequinFig');
        if (fig) {
          const displayEq = avatarState.previewEquipped || avatarState.equipped || {};
          fig.innerHTML = eng.renderAvatar(displayEq, { size: 126, animate: true, showBg: true, happy: false });
        }
      }
    }, 1350);
  };

  // --------------------------------------------------------------------------
  // 상단 네비게이션 미니 아바타 & 활동·기록 쇼룸 카드 설치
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
        btn.title = '마스코트 아틀리에';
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
        <div class="mv-mascot-stage-figure" id="mvQuizStageMascot" onclick="petMadeVocaMascot(this)" title="마스코트 쓰다듬기"></div>
        <div class="mv-mascot-stage-info">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:15.5px; font-weight:800; color:var(--text-main); letter-spacing:-0.02em;">마스코트 아틀리에</span>
            <span class="mv-stage-chip" id="mvStageCodexPct">📖 0/50</span>
          </div>
          <div class="mv-stage-pill-row">
            <span class="mv-stage-chip ticket" id="mvStageTicketPill">🎟️ 이용권 1장</span>
            <span class="mv-stage-chip xp" id="mvStageAvailXpPill">✦ 가용 0 XP</span>
          </div>
          <div class="mv-stage-btn-row">
            <button type="button" class="mv-stage-btn closet" onclick="openAvatarStudio('CLOSET')">👗 의상실·도감</button>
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
      headerSvg.innerHTML = eng.renderAvatar(eq, { size: 34, animate: false, showBg: true, happy: false });
    }
    const headerDot = document.getElementById('mvHeaderAvatarDot');
    if (headerDot) headerDot.classList.toggle('show', hasAction);

    const stageFig = document.getElementById('mvQuizStageMascot');
    if (stageFig) {
      stageFig.innerHTML = eng.renderAvatar(eq, { size: 100, animate: true, showBg: true, happy: avatarState.happyPetting });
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
  // 수파베이스 동기화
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

  window.openAvatarStudio = async function (tabName) {
    injectAvatarStudioOnce();
    avatarState.previewEquipped = null;
    if (tabName) avatarState.activeTab = tabName;
    await syncAvatarStateFromServer(false);
    updateStudioTabButtons();
    renderStudioActivePane();
    const modal = document.getElementById('mvAvatarStudioModal');
    if (modal) modal.classList.add('open');
  };

  window.closeAvatarStudio = function () {
    if (avatarState.isBusy) return;
    avatarState.previewEquipped = null;
    const modal = document.getElementById('mvAvatarStudioModal');
    if (modal) modal.classList.remove('open');
  };

  window.switchAvatarStudioTab = function (tabName) {
    if (avatarState.isBusy) return;
    avatarState.activeTab = tabName;
    if (tabName !== 'CLOSET') avatarState.previewEquipped = null;
    updateStudioTabButtons();
    renderStudioActivePane();
  };

  function updateStudioTabButtons() {
    const map = { CLOSET: 'mvTabCloset', ROULETTE: 'mvTabRoulette', CODEX: 'mvTabCodex' };
    Object.keys(map).forEach((k) => {
      const btn = document.getElementById(map[k]);
      if (btn) btn.classList.toggle('active', k === avatarState.activeTab);
    });
  }

  function renderStudioActivePane() {
    const body = document.getElementById('mvStudioBody');
    const eng = getEngine();
    if (!body || !eng) return;
    refreshAllAvatarWidgets();

    if (avatarState.activeTab === 'CLOSET') {
      renderClosetPane(body, eng);
    } else if (avatarState.activeTab === 'ROULETTE') {
      renderRoulettePane(body, eng);
    } else {
      renderCodexPane(body, eng);
    }
  }

  // --------------------------------------------------------------------------
  // [탭 1] 👗 의상실 (스포트라이트 원목 단상 + 5슬롯 로드아웃 + 홀로그램 카드)
  // --------------------------------------------------------------------------
  function renderClosetPane(body, eng) {
    const displayEq = avatarState.previewEquipped || avatarState.equipped || {};
    const isPreviewing = Boolean(avatarState.previewEquipped);
    const curSlot = avatarState.activeSlot || 'outfit';
    const slots = ['expr', 'outfit', 'hat', 'face', 'hand', 'bg'];
    const rarityRank = { LEGEND: 5, ELITE: 4, RARE: 3, UNCOMMON: 2, COMMON: 1 };

    const slotItems = eng.CATALOG
      .filter((it) => it.slot === curSlot)
      .sort((a, b) => {
        const aOwn = (avatarState.ownedMap[a.itemId] || 0) > 0 ? 1 : 0;
        const bOwn = (avatarState.ownedMap[b.itemId] || 0) > 0 ? 1 : 0;
        if (aOwn !== bOwn) return bOwn - aOwn;
        return (rarityRank[b.rarity] || 0) - (rarityRank[a.rarity] || 0);
      });

    const curEquippedId = (avatarState.equipped || {})[curSlot] || '';

    const loadoutStripHtml = slots.map((sKey) => {
      const eqId = sKey === 'expr' ? (displayEq.expr || 'expr_default') : (displayEq[sKey] || '');
      const sMeta = eng.SLOT_META[sKey];
      return `
        <div class="mv-loadout-mini ${curSlot === sKey ? 'active' : ''}" onclick="selectClosetSlot('${sKey}')" title="${sMeta.name}">
          <div style="height:26px; display:flex; align-items:center; justify-content:center; font-size:13px;">
            ${eqId ? eng.renderPartThumb(eqId, 25) : `<span style="opacity:0.45;">${sMeta.icon}</span>`}
          </div>
          <div style="font-size:9px; font-weight:800; color:var(--text-sub); margin-top:1px;">${sMeta.name}</div>
        </div>
      `;
    }).join('');

    const curExprId = displayEq.expr || 'expr_default';
    const cardsHtml = (curSlot === 'expr')
      ? (eng.EXPRESSIONS || []).map((ex) => {
          const isEq = (curExprId === ex.itemId);
          return `
            <div class="mv-boutique-card ${isEq ? 'equipped' : ''}" onclick="selectAvatarExpression('${ex.itemId}')">
              ${isEq ? '<span class="mv-part-corner">선택중</span>' : ''}
              <div class="mv-part-thumb">${eng.renderPartThumb(ex.itemId, 54)}</div>
              <span class="mv-rarity-tag" style="background:#FEF3C7; color:#B45309;">${ex.emoji} 무료 표정</span>
              <div class="mv-part-name">${esc(ex.name)}</div>
            </div>
          `;
        }).join('')
      : slotItems.map((it) => {
          const cnt = avatarState.ownedMap[it.itemId] || 0;
          const owned = cnt > 0;
          const isEq = (curEquippedId === it.itemId) && !isPreviewing;
          const rMeta = eng.RARITY_META[it.rarity] || eng.RARITY_META.COMMON;
          let cornerBadge = '';
          if (isEq) cornerBadge = '<span class="mv-part-corner">착용중</span>';
          else if (!owned) cornerBadge = '<span class="mv-part-corner" style="background:#94A3B8;">피팅</span>';
          else if (cnt > 1) cornerBadge = `<span class="mv-part-corner" style="background:#475569;">×${cnt}</span>`;

          return `
            <div class="mv-boutique-card rar-${it.rarity} ${isEq ? 'equipped' : ''} ${owned ? '' : 'locked'}" onclick="onClickClosetItem('${it.itemId}')">
              <div class="mv-card-foil"></div>
              ${cornerBadge}
              <div class="mv-part-thumb">${eng.renderPartThumb(it.itemId, 54)}</div>
              <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
              <div class="mv-part-name">${esc(it.itemName)}</div>
            </div>
          `;
        }).join('');

    body.innerHTML = `
      <div class="mv-atelier-stage">
        <div class="mv-atelier-mannequin-zone" onclick="petMadeVocaMascot(document.getElementById('mvAtelierMannequinFig'))" title="마스코트 터치 리액션">
          <div class="mv-atelier-spotlight"></div>
          <div class="mv-atelier-mannequin-fig" id="mvAtelierMannequinFig">
            ${eng.renderAvatar(displayEq, { size: 126, animate: true, showBg: true, happy: avatarState.happyPetting })}
          </div>
          <div class="mv-atelier-pedestal"></div>
        </div>

        <div class="mv-atelier-right-panel">
          <div>
            <div style="font-size:14.5px; font-weight:800; color:var(--text-main);">
              ${isPreviewing ? '✨ 피팅룸 미리보기' : '아틀리에 피팅 단상'}
            </div>
            <div style="font-size:11.5px; color:var(--text-sub); margin-top:2px; line-height:1.4;">
              ${isPreviewing
                ? '미보유 의상을 입어보는 중이에요'
                : '마스코트를 터치하면 반갑게 인사해요!'}
            </div>
          </div>

          <div class="mv-loadout-5slots">${loadoutStripHtml}</div>

          <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:2px;">
            ${isPreviewing
              ? `<button type="button" class="mv-mini-action-btn" style="background:#FFFFFF; height:29px; padding:0 10px;" onclick="clearAvatarPreview()">원래 코디로</button>
                 <button type="button" class="mv-mini-action-btn" style="background:#1E1B4B; color:#FDE047; height:29px; padding:0 11px;" onclick="switchAvatarStudioTab('ROULETTE')">✨ 소환 가기</button>`
              : `<button type="button" class="mv-mini-action-btn" style="background:#FFFFFF; height:28px; padding:0 10px;" onclick="resetAllAvatarParts()">기본 모습으로</button>
                 <button type="button" class="mv-mini-action-btn" style="background:var(--primary-soft); color:var(--primary-dark); height:28px; padding:0 10px;" onclick="switchAvatarStudioTab('CODEX')">📖 세트 도감</button>`
            }
          </div>
        </div>
      </div>

      <div class="mv-slot-bar">
        ${slots.map((sKey) => `
          <button type="button" class="mv-slot-chip ${curSlot === sKey ? 'active' : ''}" onclick="selectClosetSlot('${sKey}')">
            ${eng.SLOT_META[sKey].icon} ${eng.SLOT_META[sKey].name}
          </button>
        `).join('')}
      </div>

      <div class="mv-part-grid">
        ${curSlot === 'expr' ? '' : `
        <div class="mv-boutique-card ${!curEquippedId && !isPreviewing ? 'equipped' : ''}" onclick="unequipAvatarSlot('${curSlot}')">
          <div class="mv-part-thumb" style="font-size:19px; color:var(--text-muted);">✕</div>
          <span class="mv-rarity-tag" style="background:#E2E8F0; color:#475569;">기본</span>
          <div class="mv-part-name">착용 해제</div>
        </div>`}
        ${cardsHtml}
      </div>
    `;
  }

  window.selectClosetSlot = function (slotKey) {
    avatarState.activeSlot = slotKey;
    renderStudioActivePane();
  };

  window.selectAvatarExpression = async function (exprId) {
    const eng = getEngine();
    const exMeta = (eng && eng.EXPR_MAP) ? eng.EXPR_MAP[exprId] : null;
    if (!exMeta) return;
    if (avatarState.previewEquipped) {
      avatarState.previewEquipped = { ...avatarState.previewEquipped, expr: exprId };
      playAtelierChime('EQUIP');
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
    await persistEquippedToServer(nextEq, `${exMeta.emoji} '${exMeta.name}' 표정으로 변경했어요!`);
  };

  window.clearAvatarPreview = function () {
    avatarState.previewEquipped = null;
    renderStudioActivePane();
  };

  window.onClickClosetItem = async function (itemId) {
    const eng = getEngine();
    const item = eng ? eng.getItem(itemId) : null;
    if (!item) return;

    const owned = (avatarState.ownedMap[itemId] || 0) > 0;
    if (!owned) {
      const baseEq = avatarState.previewEquipped || avatarState.equipped || {};
      avatarState.previewEquipped = { ...baseEq, [item.slot]: itemId };
      playAtelierChime('EQUIP');
      renderStudioActivePane();
      if (typeof window.showToast === 'function') {
        window.showToast(`✨ '${item.itemName}' 피팅 미리보기`);
      }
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
    await persistEquippedToServer(nextEq, `'${item.itemName}' 코디가 적용되었습니다.`);
  };

  window.unequipAvatarSlot = async function (slotKey) {
    avatarState.previewEquipped = null;
    const nextEq = { ...(avatarState.equipped || {}) };
    delete nextEq[slotKey];
    playAtelierChime('EQUIP');
    await persistEquippedToServer(nextEq, '해당 부위 착용을 해제했습니다.');
  };

  window.resetAllAvatarParts = async function () {
    avatarState.previewEquipped = null;
    playAtelierChime('EQUIP');
    await persistEquippedToServer({}, '순수 기본 마스코트 모습으로 돌아왔습니다.');
  };

  async function persistEquippedToServer(nextEq, toastMsg) {
    avatarState.equipped = nextEq;
    refreshAllAvatarWidgets();
    if (document.getElementById('mvAvatarStudioModal') && document.getElementById('mvAvatarStudioModal').classList.contains('open')) {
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
  // [탭 2] ✨ 별빛 소환 (아스트롤라베 소환 제단 + 시네마틱 Gacha 연출 연동)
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
            <span class="mv-part-corner" style="background:${res.isDuplicate ? '#64748B' : '#EF4444'};">${res.isDuplicate ? '중복+1' : 'NEW'}</span>
            <div class="mv-part-thumb">${eng.renderPartThumb(res.itemId, 52)}</div>
            <span class="mv-rarity-tag" style="background:${rMeta.bg}; color:${rMeta.color};">${rMeta.name}</span>
            <div class="mv-part-name">${esc(res.itemName)}</div>
          </div>
        `;
      }).join('');

      recentHtml = `
        <div style="margin-top:4px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="font-size:13.5px; font-weight:800;">최근 소환 획득 파츠</span>
            <span style="font-size:11px; color:var(--text-muted); font-weight:700;">터치해 바로 착용</span>
          </div>
          <div class="mv-part-grid">${cards}</div>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="mv-altar-hero">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span style="font-size:11px; font-weight:800; color:#FDE68A; background:rgba(250,204,21,0.16); border:1px solid rgba(250,204,21,0.35); padding:3px 9px; border-radius:99px;">
            ✦ 픽업 · 황실 성기사 & 은하수 신화
          </span>
          <button type="button" onclick="openGachaRateGuide()" style="background:rgba(255,255,255,0.12); border:1px solid rgba(255,255,255,0.22); color:#E2E8F0; font-size:11px; font-weight:700; padding:3px 9px; border-radius:99px; cursor:pointer;">
            확률 안내 ?
          </button>
        </div>

        <div style="margin:6px auto 6px; width:110px; height:110px; position:relative; display:flex; align-items:center; justify-content:center;">
          <svg width="110" height="110" viewBox="0 0 110 110">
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
        <div style="font-size:11.5px; color:#CBD5E1; margin-top:3px;">10대 테마 · 50종 마스코트 의상과 환상 배경을 만나보세요</div>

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
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-size:12px; font-weight:800; color:var(--text-main);">이용권 교환소 <span style="font-size:11px; font-weight:600; color:var(--primary);">(레벨·리그 XP 차감 없음)</span></div>
            <div style="font-size:11px; color:var(--text-muted); margin-top:1px;">현재 교환 가능 <strong>${availXp} XP</strong> · 보유 이용권 <strong>${tickets}장</strong></div>
          </div>
        </div>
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
        <span>♻️ 중복 파츠 3회마다 <strong>이용권 +1장</strong> 즉시 환급</span>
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
      alert('수파베이스 SQL Editor에서 [3_추가패치만_캐릭터룰렛_도감_SQL.sql] (또는 통합 SQL)을 먼저 실행해 주세요.');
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
          window.showToast(`🎟️ 이용권 ${packCount}장 교환 완료! (레벨·주간리그 XP는 그대로 유지됩니다)`);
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
      if (typeof window.showToast === 'function') window.showToast('보유 이용권이 부족합니다. 아래 교환소에서 XP로 교환해 보세요!');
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

      // 만약 캐시 차이로 avatar-gacha.js가 아직 로드되지 않았다면 즉시 동적 로드 보장
      if (!window.MadeVocaGacha) {
        await new Promise((resolve) => {
          const s = document.createElement('script');
          s.src = './avatar-gacha.js?v=20261202_hd7';
          s.onload = resolve;
          s.onerror = resolve;
          document.body.appendChild(s);
        });
      }
      // 풀스크린 시네마틱 아스트롤라베 소환 무대 실행!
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
            refreshAllAvatarWidgets();
            renderStudioActivePane();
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
    await persistEquippedToServer(nextEq, `✨ '${item.itemName}' 바로 착용 완료!`);
  };

  // --------------------------------------------------------------------------
  // [탭 3] 📖 의상 도감 (10대 테마 마네킹 룩북 + 세트 완성도 + 원터치 피팅)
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
              <div style="width:44px; height:44px; display:flex; align-items:center; justify-content:center; overflow:hidden;">
                ${eng.renderPartThumb(it.itemId, 42)}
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
              <div class="mv-lookbook-mannequin" onclick="previewFullThemeSet('${th.key}')" title="풀세트 피팅해보기">
                ${eng.renderAvatar(fullSetEq, { size: 64, animate: false, showBg: true })}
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
                <div style="display:flex; gap:5px; margin-top:6px;">
                  <button type="button" class="mv-mini-action-btn" style="background:#F4F2EC; height:24px; font-size:10.5px;" onclick="previewFullThemeSet('${th.key}')">풀세트 피팅</button>
                  ${ownedInTheme > 0
                    ? `<button type="button" class="mv-mini-action-btn" style="background:var(--primary-soft); color:var(--primary-dark); height:24px; font-size:10.5px;" onclick="equipThemeOwnedSet('${th.key}')">보유분 일괄착용</button>`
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
      <div style="background:#FFFFFF; border-radius:18px; padding:13px 15px; margin-bottom:10px; box-shadow:0 3px 12px rgba(25,31,40,0.04);">
        <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:7px;">
          <span style="font-size:13px; font-weight:800;">아틀리에 의상 도감 수집률</span>
          <strong style="font-size:14px; font-weight:900; color:var(--primary-dark);">${ownedUnique} / 50종 (${pct}%)</strong>
        </div>
        <div style="height:8px; border-radius:99px; background:#ECE9E0; overflow:hidden;">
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
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, `[${item.themeName}] '${item.itemName}' 착용!`);
    } else {
      avatarState.previewEquipped = { ...(avatarState.equipped || {}), [item.slot]: itemId };
      avatarState.activeSlot = item.slot;
      avatarState.activeTab = 'CLOSET';
      playAtelierChime('EQUIP');
      updateStudioTabButtons();
      renderStudioActivePane();
      if (typeof window.showToast === 'function') {
        window.showToast(`✨ '${item.itemName}' 피팅 단상 미리보기`);
      }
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
      playAtelierChime('EQUIP');
      await persistEquippedToServer(nextEq, `보유 중인 테마 파츠 ${cnt}종을 일괄 착용했습니다!`);
    }
  };

  window.previewFullThemeSet = function (themeKey) {
    const previewEq = { expr: (avatarState.equipped && avatarState.equipped.expr) || 'expr_default' };
    ['hat', 'outfit', 'face', 'hand', 'bg'].forEach((s) => {
      previewEq[s] = `${themeKey}_${s}`;
    });
    avatarState.previewEquipped = previewEq;
    avatarState.activeTab = 'CLOSET';
    playAtelierChime('EQUIP');
    updateStudioTabButtons();
    renderStudioActivePane();
    if (typeof window.showToast === 'function') {
      window.showToast('✨ 테마 풀세트 피팅 미리보기 중입니다!');
    }
  };

  // --------------------------------------------------------------------------
  // 기존 앱 라이프사이클 & 안드로이드 뒤로가기 안전 연동
  // --------------------------------------------------------------------------
  function hookAppLifecycleForAvatar() {
    ensureAvatarEntryPoints();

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
