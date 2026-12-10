// ============================================================================
// 메이드보카 (MadeVoca) 주간 리그 & 10등급 엠블럼 & Top 3 하이라이트 모듈 (league.js)
// - A안 '밀리의 서재 × 토스 × 듀오링고' 웜 미니멀 디자인 적용본
// ============================================================================
(function () {
  'use strict';

  const LEAGUE_ASSET_BASE = './assets/league/';
  const LEAGUE_ASSET_VER = '?v=20261210_set67';

  const LEAGUE_TIERS = [
    { id: 0, name: '루키',         short: '루키',    group: 'ROOKIE',  asset: 'badge_01_rookie',    accent: '#4D7C0F', bg: '#F4FCE3', glow: 'rgba(101, 163, 13, 0.24)' },
    { id: 1, name: '브론즈 2',     short: '브론즈2', group: 'BRONZE',  asset: 'badge_02_bronze_2',  accent: '#9A3412', bg: '#FFF7ED', glow: 'rgba(180, 83, 9, 0.24)' },
    { id: 2, name: '브론즈 1',     short: '브론즈1', group: 'BRONZE',  asset: 'badge_03_bronze_1',  accent: '#B45309', bg: '#FFF3E0', glow: 'rgba(217, 119, 6, 0.30)' },
    { id: 3, name: '실버 2',       short: '실버2',   group: 'SILVER',  asset: 'badge_04_silver_2',  accent: '#475569', bg: '#F8FAFC', glow: 'rgba(71, 85, 105, 0.24)' },
    { id: 4, name: '실버 1',       short: '실버1',   group: 'SILVER',  asset: 'badge_05_silver_1',  accent: '#334155', bg: '#EFF6FF', glow: 'rgba(59, 130, 246, 0.28)' },
    { id: 5, name: '골드 2',       short: '골드2',   group: 'GOLD',    asset: 'badge_06_gold_2',    accent: '#B45309', bg: '#FEFCE8', glow: 'rgba(234, 179, 8, 0.34)' },
    { id: 6, name: '골드 1',       short: '골드1',   group: 'GOLD',    asset: 'badge_07_gold_1',    accent: '#A16207', bg: '#FEF9C3', glow: 'rgba(245, 158, 11, 0.42)' },
    { id: 7, name: '다이아몬드 2', short: '다이아2', group: 'DIAMOND', asset: 'badge_08_diamond_2', accent: '#0369A1', bg: '#F0F9FF', glow: 'rgba(56, 189, 248, 0.38)' },
    { id: 8, name: '다이아몬드 1', short: '다이아1', group: 'DIAMOND', asset: 'badge_09_diamond_1', accent: '#0284C7', bg: '#E0F2FE', glow: 'rgba(99, 102, 241, 0.42)' },
    { id: 9, name: '마스터',       short: '마스터',  group: 'MASTER',  asset: 'badge_10_master',    accent: '#6D28D9', bg: '#F5F3FF', glow: 'rgba(168, 85, 247, 0.48)' }
  ];

  let leagueEmblemsPreloaded = false;
  function preloadLeagueEmblemsOnce() {
    if (leagueEmblemsPreloaded) return;
    leagueEmblemsPreloaded = true;
    const run = function () {
      LEAGUE_TIERS.forEach(function (t) {
        const img = new Image();
        img.decoding = 'async';
        img.src = LEAGUE_ASSET_BASE + t.asset + '.webp' + LEAGUE_ASSET_VER;
      });
    };
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(run, { timeout: 1500 });
    } else {
      setTimeout(run, 260);
    }
  }

  let leagueCache = null;
  const leagueMemberLookup = new Map();
  let activeProfileReqSeq = 0;
  let lastOpenedProfileVm = null;
  let countdownTimerId = null;
  let remainSecondsSnapshot = 0;
  let snapshotTimestampMs = 0;
  let ceremonyTimers = [];
  let activeCeremonyTeamId = null;
  let activeCeremonyIsPreview = false;
  let checkedAutoCeremonyUser = '';


  // [v35 NEW-05] 주간리그 타 유저 학번 프라이버시 마스킹 (본인은 전체 표시, 타인은 학번 뒷자리 ** 마스킹)
  function maskLeagueSchoolInfo(rawInfo, isMe) {
    const s = String(rawInfo || '').replace(/[\u3164\u115F\u1160\u2000-\u200F\u2028-\u202F\u205F-\u206F\uFEFF]/g, '').trim();
    if (!s) return '';
    if (isMe) return s;
    return s
      .replace(/(\d+)(\d{2})\s*번/g, '$1**번')
      .replace(/(\d{1,2})\s*번/g, '**번')
      .replace(/(\d{2,})(\d{2})\s*학번/g, '$1**학번')
      .replace(/(\d+\s*[-/]\s*\d+\s*[-/]\s*)\d{1,2}\b/g, '$1**')
      .replace(/((\d+\s*[-/]\s*\d+|반)\s+)\d{1,2}\b/g, '$1**')
      .replace(/(\d+)(\d{2})/g, '$1**');
  }

  function safeEsc(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getTierMeta(tierIdx) {
    const idx = Math.max(0, Math.min(9, Number(tierIdx) || 0));
    return LEAGUE_TIERS[idx];
  }

  // -------------------------------------------------------------------------
  // 1. 공통 SVG 그라디언트 & 웜 미니멀 리그 스타일 및 모달 DOM 1회 주입
  // -------------------------------------------------------------------------
  function injectLeagueAssetsOnce() {
    if (document.getElementById('madevocaLeagueStyle')) return;

    preloadLeagueEmblemsOnce();

    const styleEl = document.createElement('style');
    styleEl.id = 'madevocaLeagueStyle';
    styleEl.textContent = `
      /* [v36] 10등급 전용 하이엔드 일러스트 엠블럼 스타일 */
      .mv-league-emblem-img {
        display: inline-block;
        vertical-align: middle;
        object-fit: contain;
        flex-shrink: 0;
        user-select: none;
        -webkit-user-drag: none;
        filter: drop-shadow(0 4px 10px var(--tier-glow, rgba(15, 23, 42, 0.14)));
        transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), filter 0.18s ease;
      }
      .mv-league-hero-emblem-btn {
        cursor: pointer;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 78px;
        height: 78px;
        margin: -4px -2px -4px 0;
        border-radius: 20px;
        transition: transform 0.16s ease;
      }
      .mv-league-hero-emblem-btn:active {
        transform: scale(0.93);
      }
      .ceremony-my-result .mv-league-emblem-img {
        filter: drop-shadow(0 6px 16px var(--tier-glow, rgba(250, 204, 21, 0.38)));
      }

      .mv-league-top-bar {
        display: flex; justify-content: space-between; align-items: center;
        margin-bottom: 12px;
      }
      .mv-league-top-btn {
        border: none; background: var(--surface);
        box-shadow: var(--shadow-card, 0 4px 20px rgba(25,31,40,0.035));
        color: var(--text-sub); font-size: 12px; font-weight: 700;
        padding: 6px 12px; border-radius: 99px; cursor: pointer;
        display: inline-flex; align-items: center; gap: 4px;
      }
      .mv-league-top-btn:active {
        background: var(--primary-soft); color: var(--primary);
      }

      /* 무테두리 슬림 히어로 카드 */
      .league-hero-card {
        background: var(--surface); border: none;
        border-radius: 22px; padding: 20px 18px 16px; margin-bottom: 14px;
        box-shadow: var(--shadow-card, 0 4px 20px rgba(25,31,40,0.035));
      }
      .league-hero-top {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
      }
      .league-tier-title {
        font-size: 20px; font-weight: 800; color: var(--text-main); letter-spacing: -0.03em;
        display: flex; align-items: center; gap: 7px; flex-wrap: wrap;
      }
      .league-team-pill {
        display: inline-block; font-size: 11px; font-weight: 700;
        padding: 3px 9px; border-radius: 99px;
        background: rgba(25, 31, 40, 0.055); color: var(--text-sub); border: none;
      }
      .league-hero-meta-row {
        margin-top: 14px; padding-top: 12px;
        border-top: 1px solid rgba(25, 31, 40, 0.05);
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
      }
      .league-timer-inline {
        font-size: 12px; font-weight: 700; color: var(--text-sub);
        display: inline-flex; align-items: center; gap: 5px;
      }
      .btn-ceremony-pill {
        padding: 8px 13px; border-radius: 99px; border: none;
        background: var(--primary-soft); color: var(--primary-dark);
        font-size: 12px; font-weight: 800; cursor: pointer;
        display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
        transition: transform 0.12s ease, opacity 0.15s ease;
      }
      .btn-ceremony-pill:active { transform: scale(0.96); opacity: 0.88; }

      /* 심플 승강 구분선 */
      .league-zone-divider {
        margin: 12px 4px; font-size: 11.5px; font-weight: 800;
        display: flex; align-items: center; gap: 10px;
      }
      .league-zone-divider::before,
      .league-zone-divider::after {
        content: ""; flex: 1; height: 1px; background: rgba(25, 31, 40, 0.08);
      }
      .league-zone-divider span {
        padding: 4px 11px; border-radius: 99px; white-space: nowrap;
      }
      .league-zone-divider.promote span {
        background: #ECFDF5; color: #059669;
      }
      .league-zone-divider.stay span {
        background: #F1F5F9; color: #475569;
      }
      .league-zone-divider.demote span {
        background: #FEF2F2; color: #DC2626;
      }

      /* 무테두리 팀원 랭킹 카드 (터치 시 프로필 상세 뷰어 오픈) */
      .league-member-card {
        background: var(--surface); border: none;
        border-radius: 16px; padding: 13px 14px 13px 15px; margin-bottom: 8px;
        box-shadow: var(--shadow-card, 0 4px 20px rgba(25,31,40,0.035));
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        cursor: pointer; transition: transform 0.12s ease, background 0.14s ease;
      }
      .league-member-card:active {
        transform: scale(0.986);
        background: #F7F5F0;
      }
      .league-member-card.me:active {
        background: #E2EEF6;
      }
      .podium-col.is-clickable {
        cursor: pointer;
      }
      .podium-col.is-clickable:active .podium-visual-pair {
        transform: scale(0.95);
      }
      .league-member-card.me {
        background: var(--primary-soft);
        box-shadow: inset 0 0 0 1.6px rgba(59, 130, 166, 0.42), var(--shadow-card, 0 4px 20px rgba(25,31,40,0.035));
      }
      .league-member-card.demote-risk:not(.me) {
        background: #FFFBFB;
      }
      .league-rank-badge {
        width: 28px; height: 28px; border-radius: 9px; flex-shrink: 0;
        display: flex; align-items: center; justify-content: center;
        font-size: 13px; font-weight: 800; color: var(--text-sub);
        background: var(--surface-muted, #F3F1EC); border: none;
      }
      .league-rank-badge.r1 { background: #FEF08A; color: #854D0E; }
      .league-rank-badge.r2 { background: #E2E8F0; color: #334155; }
      .league-rank-badge.r3 { background: #FFEDD5; color: #9A3412; }

      /* 10등급 안내 사다리 리스트 */
      .tier-ladder-row {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 10px 13px; border-radius: 14px; border: none;
        background: var(--surface-muted, #F3F1EC); margin-bottom: 7px;
      }
      .tier-ladder-row.current {
        background: var(--primary-soft);
        box-shadow: inset 0 0 0 1.5px rgba(59, 130, 166, 0.4);
      }

      /* 주간 등급업 & 팀 Top 3 스포트라이트 하이라이트 전체 화면 애니메이션 */
      body.mv-ceremony-open .app-container {
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }
      .ceremony-overlay {
        position: fixed; inset: 0; z-index: 680 !important;
        background: #0B1120 !important;
        opacity: 1 !important;
        display: none; align-items: center; justify-content: center;
        padding: calc(14px + env(safe-area-inset-top, 0px)) 16px calc(18px + var(--safe-bottom));
        color: #F8FAFC; overflow-y: auto;
      }
      .ceremony-overlay.open {
        display: flex; opacity: 1 !important;
        animation: none !important; transition: none !important;
      }
      .ceremony-stage-box {
        width: 100%; max-width: 420px; background: #131C31 !important;
        opacity: 1 !important;
        border: 1.5px solid rgba(250, 204, 21, 0.45); border-radius: 26px;
        padding: 22px 18px 20px; position: relative; overflow: hidden;
        box-shadow: 0 24px 56px rgba(0, 0, 0, 0.72); text-align: center;
      }
      .ceremony-top-close {
        position: absolute; top: 14px; right: 14px;
        width: 34px; height: 34px; border-radius: 50%;
        border: 1px solid rgba(255,255,255,0.20);
        background: rgba(255,255,255,0.12); color: #F8FAFC;
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; z-index: 6;
      }
      .ceremony-ribbon {
        display: inline-block; background: rgba(245, 158, 11, 0.18);
        border: 1px solid rgba(250, 204, 21, 0.4);
        color: #FDE68A; font-size: 11px; font-weight: 800;
        padding: 4px 12px; border-radius: 99px;
      }
      .podium-arena {
        position: relative; height: 224px; margin: 16px 0 14px;
        display: grid; grid-template-columns: 1fr 1.12fr 1fr; align-items: end; gap: 8px;
        padding: 0 6px;
      }
      .podium-col {
        position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
        opacity: 1; transform: translateY(0) scale(1);
      }
      .podium-col.reveal { opacity: 1; transform: translateY(0) scale(1); }
      .podium-spotlight {
        position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
        width: 120%; height: 220px; pointer-events: none; z-index: 0;
        background: linear-gradient(180deg, rgba(253, 224, 71, 0.22) 0%, rgba(253, 224, 71, 0.02) 85%, transparent 100%);
        clip-path: polygon(32% 0%, 68% 0%, 100% 100%, 0% 100%);
      }
      .podium-col.p2 .podium-spotlight {
        background: linear-gradient(180deg, rgba(226, 232, 240, 0.20) 0%, rgba(226, 232, 240, 0.02) 85%, transparent 100%);
      }
      .podium-col.p3 .podium-spotlight {
        background: linear-gradient(180deg, rgba(253, 186, 116, 0.18) 0%, rgba(253, 186, 116, 0.02) 85%, transparent 100%);
      }
      .league-member-rep-badge {
        width: 38px; height: 40px; border-radius: 12px; flex-shrink: 0;
        display: flex; align-items: center; justify-content: center;
        cursor: pointer; transition: transform 0.12s ease;
      }
      .league-member-rep-badge:active {
        transform: scale(0.93);
      }
      .league-member-avatar {
        width: 38px; height: 40px; border-radius: 12px; flex-shrink: 0;
        background: var(--surface-muted, #F3F1EC);
        padding: 0;
        display: flex; align-items: center; justify-content: center; overflow: hidden;
      }
      .podium-visual-pair {
        position: relative; z-index: 2;
        display: flex; align-items: center; justify-content: center; gap: 4px;
        margin-bottom: 6px;
      }
      .podium-rep-badge {
        width: 58px; height: 64px; border-radius: 16px; flex-shrink: 0;
        display: flex; align-items: center; justify-content: center;
        cursor: pointer;
      }
      .podium-col.p1 .podium-rep-badge {
        width: 68px; height: 74px;
      }
      .podium-avatar {
        position: relative; z-index: 2; width: 58px; height: 64px; border-radius: 18px;
        padding: 0; flex-shrink: 0;
        display: flex; align-items: center; justify-content: center;
        font-size: 18px; font-weight: 900; margin-bottom: 0; overflow: hidden;
        box-shadow: 0 8px 18px rgba(0,0,0,0.45);
      }
      /* 포디움에서 배지와 캐릭터가 나란히 뜰 때도 둘이 100% 동일한 정사각 비율 크기를 유지하며 좁은 화면 넘침 방지 */
      .podium-visual-pair.has-badge .podium-rep-badge,
      .podium-visual-pair.has-badge .podium-avatar {
        width: 44px; height: 48px; border-radius: 14px;
      }
      .podium-col.p1 .podium-visual-pair.has-badge .podium-rep-badge,
      .podium-col.p1 .podium-visual-pair.has-badge .podium-avatar {
        width: 50px; height: 54px; border-radius: 16px;
      }
      .league-member-avatar .mv-avatar-svg,
      .podium-avatar .mv-avatar-svg {
        width: 100%; height: 100%; display: block;
      }
      .podium-col.p1 .podium-avatar {
        width: 68px; height: 74px; font-size: 21px;
        background: linear-gradient(135deg, #FEF08A, #F59E0B); color: #78350F; border: 2.5px solid #FFFFFF;
      }
      .podium-col.p2 .podium-avatar {
        background: linear-gradient(135deg, #F8FAFC, #94A3B8); color: #1E293B; border: 2px solid #E2E8F0;
      }
      .podium-col.p3 .podium-avatar {
        background: linear-gradient(135deg, #FFEDD5, #CD7F32); color: #431407; border: 2px solid #FDBA74;
      }
      .podium-crown {
        font-size: 20px; line-height: 1; margin-bottom: 2px; z-index: 2;
        animation: crownFloat 1.6s ease-in-out infinite alternate;
      }
      @keyframes crownFloat { from { transform: translateY(0); } to { transform: translateY(-4px); } }
      .podium-user-name {
        position: relative; z-index: 2; font-size: 13px; font-weight: 800; color: #FFFFFF;
        max-width: 105px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .podium-user-xp {
        position: relative; z-index: 2; font-size: 11px; font-weight: 700; color: #FDE68A; margin: 2px 0 6px;
      }
      .podium-pillar {
        position: relative; z-index: 2; width: 100%; border-radius: 12px 12px 6px 6px;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        font-weight: 900; color: #FFFFFF;
      }
      .podium-col.p1 .podium-pillar {
        height: 94px; background: linear-gradient(180deg, #F59E0B 0%, #92400E 100%); font-size: 18px;
      }
      .podium-col.p2 .podium-pillar {
        height: 72px; background: linear-gradient(180deg, #94A3B8 0%, #334155 100%); font-size: 15px;
      }
      .podium-col.p3 .podium-pillar {
        height: 56px; background: linear-gradient(180deg, #CD7F32 0%, #7C2D12 100%); font-size: 14px;
      }
      .ceremony-my-result {
        background: rgba(30, 41, 59, 0.88); border-radius: 18px;
        padding: 14px; margin-bottom: 14px;
        opacity: 0; transform: translateY(14px);
        transition: opacity 0.45s ease, transform 0.45s ease;
      }
      .ceremony-my-result.reveal { opacity: 1; transform: translateY(0); }
    `;
    document.head.appendChild(styleEl);

    // 10등급 안내 바텀시트 모달
    const guideModal = document.createElement('div');
    guideModal.className = 'modal-overlay';
    guideModal.id = 'leagueTierGuideModal';
    guideModal.onclick = function (e) { if (e.target === guideModal) closeLeagueTierGuide(); };
    guideModal.innerHTML = `
      <div class="bottom-sheet">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <div style="font-size:17px; font-weight:800;">주간 리그 10등급 안내</div>
          <button type="button" class="mv-clean-close-btn" aria-label="닫기" onclick="closeLeagueTierGuide()"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
        </div>
        <div style="font-size:12.5px; color:var(--text-sub); background:var(--surface-muted, #F3F1EC); border-radius:14px; padding:12px 14px; margin-bottom:12px; line-height:1.6;">
          • 매주 월요일 00:00 · 같은 등급 <strong>20명 랜덤 팀</strong> 매칭<br>
          • <strong>상위 12명 승급 ▲</strong> · <strong>5명 유지 ━</strong> · <strong>3명 하락 ▼</strong> (루키 하락 없음)
        </div>
        <div id="leagueTierLadderBody" style="max-height:calc(var(--mv-vis-h, 100dvh) - 240px); overflow-y:auto;"></div>
        <button type="button" class="action-btn btn-primary" style="margin-top:10px;" onclick="closeLeagueTierGuide()">확인</button>
      </div>
    `;
    document.body.appendChild(guideModal);

    // 주간 Top 3 스포트라이트 하이라이트 오버레이
    const cerOverlay = document.createElement('div');
    cerOverlay.className = 'ceremony-overlay';
    cerOverlay.id = 'weeklyCeremonyOverlay';
    cerOverlay.onclick = function (e) { if (e.target === cerOverlay) window.finishWeeklyCeremonyModal(); };
    cerOverlay.innerHTML = `
      <div class="ceremony-stage-box">
        <button type="button" class="ceremony-top-close" aria-label="닫기" onclick="finishWeeklyCeremonyModal()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
        <div class="ceremony-ribbon" id="cerRibbonText">주간 하이라이트</div>
        <div id="cerTitleText" style="font-size:20px; font-weight:900; margin-top:8px; letter-spacing:-0.4px;">우리 팀 TOP 3</div>
        <div id="cerSubText" style="font-size:12px; color:#94A3B8; margin-top:3px;">이번 주 가장 빛난 주인공입니다</div>

        <div class="podium-arena">
          <div class="podium-col p2" id="cerPodium2">
            <div class="podium-spotlight"></div>
            <div class="podium-visual-pair" id="cerPair2">
              <div id="cerBadgeSlot2" style="display:contents;"></div>
              <div class="podium-avatar" id="cerAvatar2">2</div>
            </div>
            <div class="podium-user-name" id="cerName2">-</div>
            <div class="podium-user-xp" id="cerXp2">0 XP</div>
            <div class="podium-pillar">2등</div>
          </div>

          <div class="podium-col p1" id="cerPodium1">
            <div class="podium-spotlight"></div>
            <div class="podium-crown">👑</div>
            <div class="podium-visual-pair" id="cerPair1">
              <div id="cerBadgeSlot1" style="display:contents;"></div>
              <div class="podium-avatar" id="cerAvatar1">1</div>
            </div>
            <div class="podium-user-name" id="cerName1">-</div>
            <div class="podium-user-xp" id="cerXp1">0 XP</div>
            <div class="podium-pillar">1등</div>
          </div>

          <div class="podium-col p3" id="cerPodium3">
            <div class="podium-spotlight"></div>
            <div class="podium-visual-pair" id="cerPair3">
              <div id="cerBadgeSlot3" style="display:contents;"></div>
              <div class="podium-avatar" id="cerAvatar3">3</div>
            </div>
            <div class="podium-user-name" id="cerName3">-</div>
            <div class="podium-user-xp" id="cerXp3">0 XP</div>
            <div class="podium-pillar">3등</div>
          </div>
        </div>

        <div class="ceremony-my-result" id="cerMyResultBox"></div>

        <button type="button" id="btnCloseCeremony" class="action-btn" style="background:linear-gradient(90deg,#F59E0B,#D97706); color:#0F172A; font-weight:900; font-size:14.5px;" onclick="finishWeeklyCeremonyModal()">
          이번 주 리그 시작하기
        </button>
      </div>
    `;
    document.body.appendChild(cerOverlay);

    // 타인 · 팀원 프로필 상세 뷰어 바텀시트 모달 (캐릭터 · 주간 XP 그래프 표 · 달성 업적)
    if (!document.getElementById('mvMemberProfileModal')) {
      const profModal = document.createElement('div');
      profModal.className = 'modal-overlay';
      profModal.id = 'mvMemberProfileModal';
      profModal.style.zIndex = '730';
      profModal.onclick = function (e) {
        if (e.target === profModal) window.closeMemberProfileModal();
      };
      profModal.innerHTML = `
        <div class="bottom-sheet mv-member-profile-sheet" id="mvMemberProfileSheetBody"></div>
      `;
      document.body.appendChild(profModal);
    }
  }

  // -------------------------------------------------------------------------
  // 2. 10종 등급 하이엔드 투명 엠블럼 렌더러 (루키 ~ 마스터 세부 단계별 진화형)
  // -------------------------------------------------------------------------
  function getLeagueTierEmblemUrl(tierIdx) {
    const meta = getTierMeta(tierIdx);
    return `${LEAGUE_ASSET_BASE}${meta.asset}.webp${LEAGUE_ASSET_VER}`;
  }

  function getLeagueTierLogoSvg(tierIdx, sizePx) {
    const sz = Math.max(20, Math.round(Number(sizePx) || 44));
    const meta = getTierMeta(tierIdx);
    const src = getLeagueTierEmblemUrl(meta.id);
    return `<img src="${src}" width="${sz}" height="${sz}" alt="${safeEsc(meta.name)} 엠블럼" class="mv-league-emblem-img tier-${meta.id}" style="width:${sz}px;height:${sz}px;--tier-glow:${meta.glow};" decoding="async" draggable="false" />`;
  }

  window.getLeagueTierLogoSvg = getLeagueTierLogoSvg;
  window.getLeagueTierEmblemUrl = getLeagueTierEmblemUrl;

  // -------------------------------------------------------------------------
  // 3. 실시간 주간 카운트다운 포매터
  // -------------------------------------------------------------------------
  function formatRemainingTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const days = Math.floor(s / 86400);
    const hours = Math.floor((s % 86400) / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const hh = String(hours).padStart(2, '0');
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    return days > 0 ? `${days}일 ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
  }

  function startLeagueCountdown(initialSeconds) {
    remainSecondsSnapshot = Math.max(0, Number(initialSeconds) || 0);
    snapshotTimestampMs = Date.now();
    if (countdownTimerId) clearInterval(countdownTimerId);

    const tick = function () {
      const el = document.getElementById('leagueCountdownText');
      if (!el) return;
      const elapsed = Math.floor((Date.now() - snapshotTimestampMs) / 1000);
      const curLeft = Math.max(0, remainSecondsSnapshot - elapsed);
      el.innerText = formatRemainingTime(curLeft);
    };
    tick();
    countdownTimerId = setInterval(tick, 1000);
  }

  // -------------------------------------------------------------------------
  // 4. 10등급 안내 모달 열기 / 닫기
  // -------------------------------------------------------------------------
  window.openLeagueTierGuide = function () {
    injectLeagueAssetsOnce();
    const myTier = leagueCache ? (Number(leagueCache.myTier) || 0) : 0;
    const bodyEl = document.getElementById('leagueTierLadderBody');
    if (bodyEl) {
      const reversed = [...LEAGUE_TIERS].reverse();
      bodyEl.innerHTML = reversed.map(t => {
        const isCur = (t.id === myTier);
        const subRule = t.id === 0
          ? '상위 12명 승급 · 하락 없음'
          : (t.id === 9 ? '최고 등급 · 하위 3명 강등' : '12명 승급 · 5명 유지 · 3명 하락');
        return `
          <div class="tier-ladder-row ${isCur ? 'current' : ''}" style="padding:9px 13px;">
            <div style="display:flex; align-items:center; gap:11px;">
              <div style="width:48px; height:44px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">${getLeagueTierLogoSvg(t.id, 44)}</div>
              <div>
                <div style="font-size:14px; font-weight:800; color:var(--text-main);">
                  ${safeEsc(t.name)}
                  ${isCur ? '<span style="font-size:11px; color:var(--primary); margin-left:5px;">내 등급</span>' : ''}
                </div>
                <div style="font-size:11.5px; color:var(--text-sub); margin-top:1px;">${subRule}</div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
    const modal = document.getElementById('leagueTierGuideModal');
    if (modal) {
      modal.classList.add('open');
      if (bodyEl) bodyEl.scrollTop = 0;
      const sh = modal.querySelector('.bottom-sheet');
      if (sh) sh.scrollTop = 0;
    }
  };

  window.closeLeagueTierGuide = function () {
    const modal = document.getElementById('leagueTierGuideModal');
    if (modal) modal.classList.remove('open');
  };

  // -------------------------------------------------------------------------
  // 5. 매주 팀 상위 3·2·1등 스포트라이트 애니메이션 하이라이트 재생기
  // -------------------------------------------------------------------------
  function playCeremonyChord(step) {
    if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const map = {
        3: [440, 554.37],
        2: [523.25, 659.25],
        1: [523.25, 659.25, 783.99, 1046.5]
      };
      const freqs = map[step] || [523.25];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, ctx.currentTime + idx * 0.08);
        gain.gain.setValueAtTime(0.16, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.34);
      });
    } catch (e) {}
  }

  function clearCeremonyTimers() {
    ceremonyTimers.forEach(t => clearTimeout(t));
    ceremonyTimers = [];
  }

  window.openWeeklyCeremonyModal = function (ceremonyObj, isPreview) {
    injectLeagueAssetsOnce();
    if (!ceremonyObj) return;
    clearCeremonyTimers();

    activeCeremonyIsPreview = Boolean(isPreview);
    activeCeremonyTeamId = ceremonyObj.teamId || null;

    const oldMeta = getTierMeta(ceremonyObj.oldTier);
    const newMeta = getTierMeta(ceremonyObj.newTier);
    let podium = Array.isArray(ceremonyObj.podium) ? ceremonyObj.podium.filter(Boolean) : [];
    if (podium.length === 0 && leagueCache && Array.isArray(leagueCache.members) && leagueCache.members.length > 0) {
      podium = leagueCache.members.slice(0, 3);
    }
    if (podium.length === 0) {
      podium = [{
        rank: 1,
        userName: (typeof myUser !== 'undefined' && myUser && myUser.name) ? myUser.name : '나',
        weeklyXp: Number(ceremonyObj.myWeeklyXp) || 0,
        isMe: true
      }];
    }

    const p1 = podium.find(p => Number(p.rank) === 1) || podium[0] || { userName: '대기 중', weeklyXp: 0 };
    const p2 = podium.find(p => Number(p.rank) === 2) || podium[1] || { userName: '-', weeklyXp: 0 };
    const p3 = podium.find(p => Number(p.rank) === 3) || podium[2] || { userName: '-', weeklyXp: 0 };

    document.getElementById('cerRibbonText').innerText = isPreview
      ? `${oldMeta.name} · ${ceremonyObj.teamNo || 1}팀 중간 현황`
      : `${ceremonyObj.weekStart || '지난주'} · ${oldMeta.name} ${ceremonyObj.teamNo || 1}팀 정산`;

    document.getElementById('cerTitleText').innerText = isPreview
      ? '우리 팀 실시간 TOP 3'
      : '주간 리그 TOP 3 발표';

    document.getElementById('cerSubText').innerText = isPreview
      ? '월요일 00:00 정산 시 팀원 전원에게 공유됩니다'
      : '한 주 동안 함께 달린 팀원들에게 공유된 결과입니다';

    const setSlot = (num, data) => {
      const nameStr = String(data.userName || '-');
      const validMember = Boolean(nameStr && nameStr !== '-' && nameStr !== '대기 중');
      const podKey = 'pod_' + num;
      const podColEl = document.getElementById('cerPodium' + num);
      if (validMember) {
        leagueMemberLookup.set(podKey, {
          ...data,
          rank: Number(data.rank) || num,
          leagueTier: Number(ceremonyObj.oldTier != null ? ceremonyObj.oldTier : (leagueCache && leagueCache.myTier)) || 0,
          teamId: ceremonyObj.teamId || (leagueCache && leagueCache.teamId) || null
        });
        if (podColEl) {
          podColEl.classList.add('is-clickable');
          podColEl.onclick = function () { window.openLeagueMemberByKey(podKey); };
        }
      } else if (podColEl) {
        podColEl.classList.remove('is-clickable');
        podColEl.onclick = null;
      }

      const podRep = (data.isMe && window.MadeVocaAchievements && typeof window.MadeVocaAchievements.getMyRepBadge === 'function')
        ? (window.MadeVocaAchievements.getMyRepBadge() || data.repBadge || null)
        : (data.repBadge || null);
      const podSz = podRep ? (num === 1 ? 50 : 44) : (num === 1 ? 68 : 58);
      const podBadgeHtml = (validMember && podRep && window.MadeVocaAchievements && typeof window.MadeVocaAchievements.renderLeagueInlineBadge === 'function')
        ? window.MadeVocaAchievements.renderLeagueInlineBadge(podRep, { podium: true, size: podSz, isMe: Boolean(data.isMe), allowParentClick: true })
        : '';

      const pairEl = document.getElementById('cerPair' + num);
      if (pairEl) pairEl.classList.toggle('has-badge', Boolean(podBadgeHtml));
      const badgeSlotEl = document.getElementById('cerBadgeSlot' + num);
      if (badgeSlotEl) badgeSlotEl.innerHTML = podBadgeHtml;

      const avEl = document.getElementById('cerAvatar' + num);
      if (avEl) {
        if (nameStr !== '-' && window.MadeVocaAvatar && typeof window.MadeVocaAvatar.renderAvatar === 'function') {
          const eqData = (data.isMe && typeof window.getMyEquippedAvatar === 'function')
            ? window.getMyEquippedAvatar()
            : (data.avatar || {});
          avEl.innerHTML = window.MadeVocaAvatar.renderAvatar(eqData, {
            size: podSz,
            animate: true,
            showBg: true
          });
        } else {
          avEl.innerText = nameStr && nameStr !== '-' ? nameStr.slice(0, 1) : String(num);
        }
      }
      const cerNameEl = document.getElementById('cerName' + num);
      if (cerNameEl) {
        cerNameEl.innerHTML = `<div>${safeEsc(nameStr !== '-' ? nameStr : '대기 중')}</div>`;
      }
      document.getElementById('cerXp' + num).innerText = `${Number(data.weeklyXp) || 0} XP`;
      document.getElementById('cerPodium' + num).classList.remove('reveal');
    };
    setSlot(1, p1);
    setSlot(2, p2);
    setSlot(3, p3);

    const resBox = document.getElementById('cerMyResultBox');
    resBox.classList.remove('reveal');
    let outcomeHeadline = '';
    if (isPreview) {
      outcomeHeadline = `현재 <strong>${ceremonyObj.myFinalRank || '-'}위 (${ceremonyObj.myWeeklyXp || 0} XP)</strong> · ${
        ceremonyObj.outcome === 'PROMOTE' ? `<span style="color:#4ADE80;">${newMeta.name} 승급권 ▲</span>` :
        ceremonyObj.outcome === 'DEMOTE' ? `<span style="color:#F87171;">${newMeta.name} 하락 주의 ▼</span>` :
        `<span style="color:#E2E8F0;">${oldMeta.name} 유지권 ━</span>`
      }`;
    } else if (ceremonyObj.outcome === 'PROMOTE' && newMeta.id > oldMeta.id) {
      outcomeHeadline = `최종 <strong>${ceremonyObj.myFinalRank}위</strong> · <strong style="color:#FDE047;">${newMeta.name} 승급 ▲</strong>`;
    } else if (ceremonyObj.outcome === 'DEMOTE' && newMeta.id < oldMeta.id) {
      outcomeHeadline = `최종 <strong>${ceremonyObj.myFinalRank}위</strong> · 이번 주 <strong>${newMeta.name}</strong> 재도전`;
    } else {
      outcomeHeadline = `최종 <strong>${ceremonyObj.myFinalRank}위</strong> · <strong>${newMeta.name}</strong> 등급 유지`;
    }

    resBox.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:center; gap:16px; margin-bottom:8px;">
        <div style="text-align:center;">
          ${getLeagueTierLogoSvg(oldMeta.id, 50)}
          <div style="font-size:10.5px; color:#94A3B8; margin-top:3px;">${safeEsc(oldMeta.name)}</div>
        </div>
        <div style="font-size:16px; font-weight:900; color:#FACC15;">➔</div>
        <div style="text-align:center;">
          ${getLeagueTierLogoSvg(newMeta.id, 60)}
          <div style="font-size:11.5px; font-weight:800; color:#FDE047; margin-top:3px;">${safeEsc(newMeta.name)}</div>
        </div>
      </div>
      <div style="font-size:13px; line-height:1.45; color:#F8FAFC;">${outcomeHeadline}</div>
    `;

    document.getElementById('btnCloseCeremony').innerText = isPreview ? '닫기' : '이번 주 리그 시작하기';

    ['cerPodium1', 'cerPodium2', 'cerPodium3', 'cerMyResultBox'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add('reveal');
    });
    document.body.classList.add('mv-ceremony-open');
    const overlay = document.getElementById('weeklyCeremonyOverlay');
    if (overlay) overlay.classList.add('open');
    playCeremonyChord(1);
    if (!isPreview && typeof window.fireConfetti === 'function') window.fireConfetti(true);
  };

  window.finishWeeklyCeremonyModal = async function () {
    clearCeremonyTimers();
    document.body.classList.remove('mv-ceremony-open');
    const overlay = document.getElementById('weeklyCeremonyOverlay');
    if (overlay) overlay.classList.remove('open');

    if (!activeCeremonyIsPreview && activeCeremonyTeamId && typeof sb !== 'undefined') {
      if (leagueCache && leagueCache.lastCeremony) {
        leagueCache.lastCeremony.seen = true;
      }
      try {
        await sb.rpc('ack_weekly_league_ceremony', { p_team_id: Number(activeCeremonyTeamId) });
      } catch (e) {}
    }
  };

  window.replayLastOrPreviewCeremony = function () {
    if (!leagueCache) return;
    if (leagueCache.lastCeremony && Array.isArray(leagueCache.lastCeremony.podium) && leagueCache.lastCeremony.podium.length > 0) {
      window.openWeeklyCeremonyModal(leagueCache.lastCeremony, false);
      return;
    }
    const members = Array.isArray(leagueCache.members) ? leagueCache.members : [];
    const me = members.find(m => m.isMe) || { rank: 1, weeklyXp: 0, zone: 'PROMOTE' };
    const myTier = Number(leagueCache.myTier) || 0;
    const nextTier = me.zone === 'PROMOTE' ? Math.min(9, myTier + 1) : (me.zone === 'DEMOTE' ? Math.max(0, myTier - 1) : myTier);

    window.openWeeklyCeremonyModal({
      teamId: leagueCache.teamId,
      teamNo: leagueCache.teamNo || 1,
      oldTier: myTier,
      newTier: nextTier,
      myFinalRank: me.rank || 1,
      myWeeklyXp: me.weeklyXp || 0,
      outcome: me.zone || 'STAY',
      podium: members.slice(0, 3)
    }, true);
  };

  // -------------------------------------------------------------------------
  // 6. 주간 리그 탭 미니멀 헤더 & 20인 팀 보드 렌더링
  // -------------------------------------------------------------------------
  function upgradeRankTabHeader() {
    const rankPane = document.getElementById('tab-rank');
    if (!rankPane || rankPane.dataset.weeklyUpgraded === '1') return;
    rankPane.dataset.weeklyUpgraded = '1';

    const headerRow = rankPane.firstElementChild;
    if (headerRow) {
      headerRow.className = 'mv-league-top-bar';
      headerRow.removeAttribute('style');
      headerRow.innerHTML = `
        <span style="font-size:16px; font-weight:800; letter-spacing:-0.3px;">주간 리그</span>
        <div style="display:flex; gap:6px;">
          <button type="button" class="mv-league-top-btn" onclick="openLeagueTierGuide()">등급 안내</button>
          <button type="button" class="mv-league-top-btn" onclick="loadRanking()" title="새로고침">↻</button>
        </div>
      `;
    }
    const navRankBtn = document.getElementById('navBtnRank');
    if (navRankBtn) {
      const lbl = navRankBtn.querySelector('span:last-child');
      if (lbl) lbl.innerText = '주간리그';
    }
  }

  function renderWeeklyLeagueBoard(data) {
    const box = document.getElementById('rankingContainer');
    if (!box) return;

    const myTier = Number(data.myTier) || 0;
    const tierMeta = getTierMeta(myTier);
    const members = Array.isArray(data.members) ? data.members : [];
    const meRow = members.find(m => m.isMe);
    const myRank = meRow ? Number(meRow.rank) : '-';
    const myWeeklyXp = meRow ? Number(meRow.weeklyXp) : 0;
    const hasLastCeremony = Boolean(data.lastCeremony && Array.isArray(data.lastCeremony.podium) && data.lastCeremony.podium.length > 0);

    let zoneStatusBadge = '';
    if (meRow) {
      if (meRow.zone === 'PROMOTE') {
        zoneStatusBadge = myTier >= 9
          ? '<span style="color:#6D28D9; font-weight:800;">마스터 수성</span>'
          : `<span style="color:#059669; font-weight:800;">▲ ${getTierMeta(myTier + 1).name} 승급권</span>`;
      } else if (meRow.zone === 'DEMOTE') {
        zoneStatusBadge = `<span style="color:#DC2626; font-weight:800;">▼ 하락 주의</span>`;
      } else {
        zoneStatusBadge = `<span style="color:var(--text-sub); font-weight:700;">━ 유지권</span>`;
      }
    }

    let listHtml = '';
    members.forEach((m, idx) => {
      const r = Number(m.rank) || (idx + 1);
      const isMe = Boolean(m.isMe);
      const isDemote = (m.zone === 'DEMOTE');
      const rClass = r === 1 ? 'r1' : (r === 2 ? 'r2' : (r === 3 ? 'r3' : ''));
      const rowKey = 'row_' + idx;

      leagueMemberLookup.set(rowKey, {
        ...m,
        rank: r,
        leagueTier: myTier,
        teamId: data.teamId || null
      });

      const rowAvatarEq = (isMe && typeof window.getMyEquippedAvatar === 'function')
        ? window.getMyEquippedAvatar()
        : (m.avatar || {});
      const rowAvatarHtml = (window.MadeVocaAvatar && typeof window.MadeVocaAvatar.renderAvatar === 'function')
        ? `<div class="league-member-avatar">${window.MadeVocaAvatar.renderAvatar(rowAvatarEq, { size: 38, animate: false, showBg: true })}</div>`
        : '';

      const rowRepBadge = (isMe && window.MadeVocaAchievements && typeof window.MadeVocaAchievements.getMyRepBadge === 'function')
        ? (window.MadeVocaAchievements.getMyRepBadge() || m.repBadge || null)
        : (m.repBadge || null);
      const repBadgeHtml = (rowRepBadge && window.MadeVocaAchievements && typeof window.MadeVocaAchievements.renderLeagueInlineBadge === 'function')
        ? window.MadeVocaAchievements.renderLeagueInlineBadge(rowRepBadge, { isMe, size: 38, allowParentClick: true })
        : '';

      const publicCodeChip = m.publicCode
        ? `<span class="mv-row-handle-tag">${safeEsc(m.publicCode)}</span>`
        : '';

      listHtml += `
        <div class="league-member-card ${isMe ? 'me' : ''} ${isDemote ? 'demote-risk' : ''}" onclick="window.openLeagueMemberByKey('${rowKey}')">
          <div style="display:flex; align-items:center; gap:8px; min-width:0;">
            <div class="league-rank-badge ${rClass}">${r}</div>
            ${repBadgeHtml}
            ${rowAvatarHtml}
            <div style="min-width:0; margin-left:2px;">
              <div style="font-size:14.5px; font-weight:800; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                ${safeEsc(m.userName || '익명')}
                ${isMe ? '<span style="color:var(--primary); font-size:11.5px; font-weight:800;"> · 나</span>' : ''}
                ${publicCodeChip}
              </div>
              <div style="font-size:11.5px; color:var(--text-muted); font-weight:600; margin-top:3px; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                <span>연속 ${Number(m.streak) || 1}일</span>
                <span>·</span>
                <span>★ ${Number(m.weeklyGold) || 0}</span>
              </div>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
            <span style="font-size:15px; font-weight:800; color:var(--primary-dark);">${Number(m.weeklyXp) || 0} XP</span>
            <span style="font-size:15px; font-weight:700; color:var(--text-muted); line-height:1;">›</span>
          </div>
        </div>
      `;

      if (r === 12) {
        listHtml += `
          <div class="league-zone-divider promote">
            <span>▲ 상위 12명 승급선</span>
          </div>
        `;
      } else if (r === 17) {
        if (myTier <= 0) {
          listHtml += `
            <div class="league-zone-divider stay">
              <span>루키 보호 (하락 없음)</span>
            </div>
          `;
        } else {
          listHtml += `
            <div class="league-zone-divider demote">
              <span>▼ 하위 3명 하락선</span>
            </div>
          `;
        }
      }
    });

    if (members.length > 0 && members.length < 12) {
      listHtml += `
        <div class="league-zone-divider promote">
          <span>▲ 상위 12명 승급 · ${members.length}/20명</span>
        </div>
      `;
    }

    box.innerHTML = `
      <div class="league-hero-card" style="background:linear-gradient(180deg, ${tierMeta.bg} 0%, #FFFFFF 64%);">
        <div class="league-hero-top">
          <div>
            <div class="league-tier-title">
              <span>${safeEsc(tierMeta.name)}</span>
              <span class="league-team-pill">${Number(data.teamNo) || 1}팀 · ${members.length}/20</span>
            </div>
            <div style="font-size:13px; color:var(--text-sub); margin-top:6px; font-weight:600;">
              <strong style="color:var(--text-main); font-weight:800;">${myRank}위 (${myWeeklyXp} XP)</strong> · ${zoneStatusBadge}
            </div>
          </div>
          <div class="mv-league-hero-emblem-btn" onclick="openLeagueTierGuide()" title="10등급 안내 보기">
            ${getLeagueTierLogoSvg(myTier, 76)}
          </div>
        </div>

        <div class="league-hero-meta-row">
          <div class="league-timer-inline">
            <span>정산까지</span>
            <strong id="leagueCountdownText" style="color:var(--text-main);">계산 중...</strong>
          </div>
          <button type="button" class="btn-ceremony-pill" onclick="replayLastOrPreviewCeremony()">
            <span>${hasLastCeremony ? '지난주 Top 3 ›' : 'Top 3 보기 ›'}</span>
          </button>
        </div>
      </div>

      ${listHtml || '<div style="text-align:center; padding:40px 0; color:var(--text-muted); font-size:13px;">팀원을 배정하고 있어요...</div>'}
    `;

    startLeagueCountdown(data.secondsLeft);
  }

  window.loadRanking = async function () {
    injectLeagueAssetsOnce();
    upgradeRankTabHeader();
    const box = document.getElementById('rankingContainer');
    if (box) {
      box.innerHTML = '<div style="text-align:center; padding:42px 0; color:var(--text-muted); font-size:13px;">주간 리그 순위를 불러오는 중...</div>';
    }

    try {
      const { data, error } = await sb.rpc('get_my_weekly_league_dashboard');
      if (error) throw error;
      leagueCache = data;
      leagueDirtyFlag = false;
      if (data && typeof myUser !== 'undefined' && myUser) {
        if (data.myTier != null) myUser.leagueTier = Math.max(0, Math.min(9, Number(data.myTier) || 0));
        const meRow = Array.isArray(data.members) ? data.members.find((m) => m && m.isMe) : null;
        if (meRow) {
          myUser.weeklyXp = Math.max(0, Number(meRow.weeklyXp) || 0);
          myUser.weeklyGold = Math.max(0, Number(meRow.weeklyGold) || 0);
        }
      }
      renderWeeklyLeagueBoard(data);

      if (data && data.lastCeremony && data.lastCeremony.seen === false) {
        queueAutoWeeklyCeremony(data.lastCeremony);
      }
    } catch (err) {
      if (box) {
        box.innerHTML = `
          <div style="text-align:center; padding:28px 16px; background:var(--surface); border-radius:18px; box-shadow:var(--shadow-card); color:#DC2626; font-size:13px; line-height:1.6;">
            <strong>주간 리그 서버 패치 대기 중</strong><br>
            수파베이스 SQL Editor에서 통합 패치 SQL을 실행해 주세요.<br>
            <span style="font-size:11px; color:var(--text-muted);">(${safeEsc(err.message || err)})</span>
          </div>
        `;
      }
    }
  };

  let leagueDirtyFlag = false;
  let leagueReloadTimer = null;

  window.invalidateLeagueCache = function (autoReloadIfActive) {
    leagueDirtyFlag = true;
    if (autoReloadIfActive && typeof currentMainTabName !== 'undefined' && currentMainTabName === 'rank') {
      clearTimeout(leagueReloadTimer);
      leagueReloadTimer = setTimeout(() => {
        leagueDirtyFlag = false;
        window.loadRanking();
      }, 250);
    }
  };

  window.loadRankingIfDirty = function () {
    if (leagueDirtyFlag || !leagueCache) {
      leagueDirtyFlag = false;
      return window.loadRanking();
    }
  };

  // -------------------------------------------------------------------------
  // 주간 리그 Top 3 하이라이트 자동 재생 우선순위 큐
  // (오프닝 영상 -> 첫 단어 튜토리얼 완주 -> 일반 메인 화면(#screen-list) 복귀 후 실행 보장!)
  // -------------------------------------------------------------------------
  let pendingAutoCeremony = null;
  let pendingCeremonyTimer = null;
  let ceremonyReadyStreak = 0;

  function canPlayAutoCeremonyNow() {
    if (!pendingAutoCeremony || pendingAutoCeremony.seen === true) return false;

    const cerOv = document.getElementById('weeklyCeremonyOverlay');
    if (cerOv && cerOv.classList.contains('open')) return false;

    const openOv = document.getElementById('openingVideoOverlay');
    if (openOv && openOv.classList.contains('open')) return false;

    const profMd = document.getElementById('firstProfileModal');
    if (profMd && profMd.classList.contains('open')) return false;

    // 튜토리얼 모듈 로드 전이거나, 튜토리얼 대기/진행 중이면 무조건 보류!
    if (!window.MadeVocaTutorial) return false;
    if (typeof window.MadeVocaTutorial.isBlockingCeremony === 'function' && window.MadeVocaTutorial.isBlockingCeremony()) {
      return false;
    }

    // 3D 의상실·성취 배지 전당·소환 무대가 열려 있을 때도 닫히고 일반 화면으로 나올 때까지 대기
    if (typeof window.isAvatarStudioOpen === 'function' && window.isAvatarStudioOpen()) return false;
    if (typeof window.isAchievementHallOpen === 'function' && window.isAchievementHallOpen()) return false;
    if (window.MadeVocaGacha && typeof window.MadeVocaGacha.isOpen === 'function' && window.MadeVocaGacha.isOpen()) return false;

    // 반드시 단어 학습(#screen-builder)이 아닌 일반 메인 화면(#screen-list)일 때만 재생
    const listScr = document.getElementById('screen-list');
    if (!listScr || !listScr.classList.contains('active')) return false;

    return true;
  }

  function queueAutoWeeklyCeremony(ceremonyObj) {
    if (!ceremonyObj || ceremonyObj.seen === true) return;
    pendingAutoCeremony = ceremonyObj;
    ceremonyReadyStreak = 0;

    if (pendingCeremonyTimer) return;
    pendingCeremonyTimer = setInterval(() => {
      if (!pendingAutoCeremony || pendingAutoCeremony.seen === true) {
        clearInterval(pendingCeremonyTimer);
        pendingCeremonyTimer = null;
        return;
      }
      if (canPlayAutoCeremonyNow()) {
        ceremonyReadyStreak += 1;
        // 연속 2회(약 0.6초) 일반 메인 화면에서 안정 상태가 확인되면 부드럽게 재생
        if (ceremonyReadyStreak >= 2) {
          const targetCer = pendingAutoCeremony;
          pendingAutoCeremony = null;
          clearInterval(pendingCeremonyTimer);
          pendingCeremonyTimer = null;
          window.openWeeklyCeremonyModal(targetCer, false);
        }
      } else {
        ceremonyReadyStreak = 0;
      }
    }, 320);
  }

  // 만약 튜토리얼 수동 시작 시 하이라이트 창이 떠 있었다면 닫고 튜토리얼 종료 후로 연기
  window.deferOpenLeagueCeremony = function () {
    clearCeremonyTimers();
    const cerOv = document.getElementById('weeklyCeremonyOverlay');
    if (cerOv && cerOv.classList.contains('open')) {
      document.body.classList.remove('mv-ceremony-open');
      cerOv.classList.remove('open');
      if (!activeCeremonyIsPreview && leagueCache && leagueCache.lastCeremony && !leagueCache.lastCeremony.seen) {
        queueAutoWeeklyCeremony(leagueCache.lastCeremony);
      }
    }
  };

  window.flushPendingLeagueCeremony = function () {
    if (pendingAutoCeremony && pendingAutoCeremony.seen === false) {
      queueAutoWeeklyCeremony(pendingAutoCeremony);
    } else if (leagueCache && leagueCache.lastCeremony && leagueCache.lastCeremony.seen === false) {
      queueAutoWeeklyCeremony(leagueCache.lastCeremony);
    }
  };

  function hookPostLoginCeremonyCheck() {
    if (typeof window.setupUserView === 'function' && !window.setupUserView.__leagueWrapped) {
      const origSetup = window.setupUserView;
      const wrapped = function () {
        const res = origSetup.apply(this, arguments);
        injectLeagueAssetsOnce();
        upgradeRankTabHeader();

        const uid = (typeof myUser !== 'undefined' && myUser && myUser.userId) ? myUser.userId : '';
        if (uid && checkedAutoCeremonyUser !== uid && typeof sb !== 'undefined') {
          checkedAutoCeremonyUser = uid;
          setTimeout(() => {
            sb.rpc('get_my_weekly_league_dashboard').then(({ data, error }) => {
              if (!error && data) {
                leagueCache = data;
                if (data.lastCeremony && data.lastCeremony.seen === false) {
                  queueAutoWeeklyCeremony(data.lastCeremony);
                }
              }
            }).catch(() => {});
          }, 500);
        }
        return res;
      };
      wrapped.__leagueWrapped = true;
      window.setupUserView = wrapped;
    }
  }

  function hookNativeBackAndEscape() {
    if (typeof window.getCapPlugin === 'function' && !window.getCapPlugin.__leagueBackWrapped) {
      const origGetCap = window.getCapPlugin;
      const wrappedGetCap = function (pluginName) {
        const plugin = origGetCap.apply(this, arguments);
        if (pluginName === 'App' && plugin && typeof plugin.addListener === 'function' && !plugin.__ceremonyBackHooked) {
          const origAddListener = plugin.addListener.bind(plugin);
          plugin.addListener = function (eventName, cb) {
            if (eventName === 'backButton' && typeof cb === 'function') {
              return origAddListener(eventName, function (ev) {
                const profMd = document.getElementById('mvMemberProfileModal');
                if (profMd && profMd.classList.contains('open')) {
                  window.closeMemberProfileModal();
                  return;
                }
                const cerOv = document.getElementById('weeklyCeremonyOverlay');
                if (cerOv && cerOv.classList.contains('open')) {
                  window.finishWeeklyCeremonyModal();
                  return;
                }
                const openOv = document.getElementById('openingVideoOverlay');
                if (openOv && openOv.classList.contains('open') && typeof window.finishOpeningVideo === 'function') {
                  window.finishOpeningVideo();
                  return;
                }
                return cb(ev);
              });
            }
            return origAddListener(eventName, cb);
          };
          plugin.__ceremonyBackHooked = true;
        }
        return plugin;
      };
      wrappedGetCap.__leagueBackWrapped = true;
      window.getCapPlugin = wrappedGetCap;
    }

    if (!document.__leagueEscBound) {
      document.__leagueEscBound = true;
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        const profMd = document.getElementById('mvMemberProfileModal');
        if (profMd && profMd.classList.contains('open')) {
          window.closeMemberProfileModal();
          return;
        }
        const cerOv = document.getElementById('weeklyCeremonyOverlay');
        if (cerOv && cerOv.classList.contains('open')) {
          window.finishWeeklyCeremonyModal();
          return;
        }
        const guideMd = document.getElementById('leagueTierGuideModal');
        if (guideMd && guideMd.classList.contains('open')) {
          window.closeLeagueTierGuide();
        }
      });
    }
  }


  // =========================================================================
  // [v55 Step 2] 타인 · 팀원 프로필 상세 뷰어 엔진
  // - 1) 이번 주 꾸며놓은 전신 캐릭터 무대 & 착용 파츠 태그
  // - 2) 이번 주(월~일) 진도 · 경험치 그래프 & 단계별 학습 진도 요약 표
  // - 3) 지금까지 달성한 성취 업적 컬렉션 (대표 배지 우선 노출)
  // - 4) 3단계(@고유아이디 & 친구 추가 버튼) 자동 플러그인 슬롯 내장
  // =========================================================================
  const RARITY_COLOR_MAP = {
    COMMON: '#94A3B8',
    UNCOMMON: '#3B82A6',
    RARE: '#0284C7',
    ELITE: '#8B5CF6',
    LEGEND: '#EAB308'
  };

  function getKstCurrentWeekInfo() {
    const kstNow = new Date(Date.now() + (9 * 3600 * 1000));
    const todayStr = kstNow.toISOString().slice(0, 10);
    const todayMonIdx = (kstNow.getUTCDay() + 6) % 7; // 월=0, 화=1, 수=2, 목=3, 금=4, 토=5, 일=6
    const todayMidnightMs = new Date(todayStr + 'T00:00:00Z').getTime();
    const mondayMs = todayMidnightMs - (todayMonIdx * 86400000);
    const dayNames = ['월', '화', '수', '목', '금', '토', '일'];
    const dates = [];
    for (let i = 0; i < 7; i++) {
      dates.push(new Date(mondayMs + (i * 86400000)).toISOString().slice(0, 10));
    }
    return { todayStr, todayMonIdx, dates, dayNames };
  }

  function hashDeterministicSeed(seedStr) {
    let h = 2166136261 >>> 0;
    const s = String(seedStr || 'madevoca');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function buildMyRealWeeklyDailyXp(weekInfo, myWeeklyXp) {
    const arr = [0, 0, 0, 0, 0, 0, 0];
    const targetSum = Math.max(0, Math.round(Number(myWeeklyXp) || 0));
    const words = (typeof myWords !== 'undefined' && Array.isArray(myWords)) ? myWords : [];
    const dateIdxMap = {};
    for (let i = 0; i <= weekInfo.todayMonIdx; i++) {
      dateIdxMap[weekInfo.dates[i]] = i;
    }

    words.forEach((w) => {
      if (!w || !w.updatedAt) return;
      const dKey = String(w.updatedAt).slice(0, 10);
      const idx = dateIdxMap[dKey];
      if (idx !== undefined) {
        const wXp = (typeof w.earnedXp === 'number' && !Number.isNaN(w.earnedXp))
          ? Math.max(0, w.earnedXp)
          : ((typeof window.getWordEarnedXp === 'function') ? Math.max(0, Number(window.getWordEarnedXp(w)) || 0) : 0);
        arr[idx] += wXp;
      }
    });

    const wordSum = arr.reduce((a, b) => a + b, 0);
    if (targetSum === 0) {
      return [0, 0, 0, 0, 0, 0, 0];
    }
    if (wordSum < targetSum) {
      // 퀴즈 · 연속보너스 · 배지 보상으로 얻은 추가 주간 XP를 오늘(또는 최근 활동일)에 정확히 합산
      arr[weekInfo.todayMonIdx] += (targetSum - wordSum);
    } else if (wordSum > targetSum && wordSum > 0) {
      let remain = targetSum;
      for (let i = 0; i <= weekInfo.todayMonIdx; i++) {
        if (i === weekInfo.todayMonIdx) {
          arr[i] = Math.max(0, remain);
        } else {
          const scaled = Math.min(remain, Math.round((arr[i] / wordSum) * targetSum));
          arr[i] = scaled;
          remain -= scaled;
        }
      }
    }
    return arr;
  }

  function buildDeterministicWeeklyDailyXp(userName, weeklyXp, streak, weekInfo) {
    const arr = [0, 0, 0, 0, 0, 0, 0];
    const total = Math.max(0, Math.round(Number(weeklyXp) || 0));
    if (total <= 0) return arr;

    const maxIdx = weekInfo.todayMonIdx;
    if (maxIdx === 0) {
      arr[0] = total;
      return arr;
    }

    const seed = hashDeterministicSeed(`${userName}|${weekInfo.dates[0]}`);
    const consecDays = Math.max(1, Math.min(maxIdx + 1, Number(streak) || 1));
    const weights = new Array(maxIdx + 1).fill(0);

    for (let i = 0; i <= maxIdx; i++) {
      const fromToday = maxIdx - i;
      const randWeight = 0.55 + (((seed >>> ((i * 4) % 24)) & 0xF) / 18);
      if (fromToday < consecDays) {
        weights[i] = randWeight + (i === maxIdx ? 0.35 : 0.15);
      } else if (((seed >>> (i + 3)) & 1) === 1) {
        weights[i] = randWeight * 0.65;
      }
    }

    const wSum = weights.reduce((a, b) => a + b, 0) || 1;
    let remain = total;
    let lastActive = maxIdx;
    for (let i = 0; i <= maxIdx; i++) {
      if (weights[i] > 0) lastActive = i;
    }

    for (let i = 0; i <= maxIdx; i++) {
      if (weights[i] <= 0) {
        arr[i] = 0;
        continue;
      }
      if (i === lastActive) {
        arr[i] = Math.max(0, remain);
        remain = 0;
      } else {
        const rawShare = (weights[i] / wSum) * total;
        const rounded = Math.min(remain, Math.max(0, Math.round(rawShare / 5) * 5));
        arr[i] = rounded;
        remain -= rounded;
      }
    }
    if (remain > 0) arr[lastActive] += remain;
    return arr;
  }

  function buildMemberProfileViewModel(rawMember, srvData) {
    const m = rawMember || {};
    const srv = (srvData && srvData.ok) ? srvData : null;
    const isMe = Boolean(m.isMe || (typeof myUser !== 'undefined' && myUser && m.userId && m.userId === myUser.userId));
    const weekInfo = getKstCurrentWeekInfo();

    const userName = String((srv && srv.userName) || (isMe && myUser && myUser.name) || m.userName || '익명');
    const publicCode = String((srv && srv.publicCode) || (isMe && myUser && myUser.publicCode) || m.publicCode || m.handle || '').trim();
    const leagueTier = Math.max(0, Math.min(9, Number(
      srv && srv.leagueTier != null ? srv.leagueTier :
      (m.leagueTier != null ? m.leagueTier : (isMe && myUser && myUser.leagueTier != null ? myUser.leagueTier : (leagueCache && leagueCache.myTier)))
    ) || 0));
    const rank = m.rank != null ? Number(m.rank) : null;
    const zone = String(m.zone || '');

    const weeklyXp = Math.max(0, Number(
      isMe && myUser && myUser.weeklyXp != null ? Math.max(Number(m.weeklyXp) || 0, Number(myUser.weeklyXp) || 0) :
      (srv && srv.weeklyXp != null ? Math.max(Number(m.weeklyXp) || 0, Number(srv.weeklyXp) || 0) : m.weeklyXp)
    ) || 0);

    const weeklyGold = Math.max(0, Number(
      isMe && myUser && myUser.weeklyGold != null ? Math.max(Number(m.weeklyGold) || 0, Number(myUser.weeklyGold) || 0) :
      (srv && srv.weeklyGold != null ? Math.max(Number(m.weeklyGold) || 0, Number(srv.weeklyGold) || 0) : m.weeklyGold)
    ) || 0);

    const streak = Math.max(1, Number(
      (isMe && myUser && myUser.streak) || (srv && srv.streak) || m.streak || 1
    ));
    const bestStreak = Math.max(streak, Number(
      (isMe && myUser && myUser.bestStreak) || (srv && srv.bestStreak) || m.bestStreak || streak
    ));

    // 1) 캐릭터 장착 정보
    let avatar = {};
    if (isMe && typeof window.getMyEquippedAvatar === 'function') {
      avatar = window.getMyEquippedAvatar() || {};
    } else if (srv && srv.avatar && typeof srv.avatar === 'object' && Object.keys(srv.avatar).length > 0) {
      avatar = srv.avatar;
    } else if (m.avatar && typeof m.avatar === 'object') {
      avatar = m.avatar;
    }

    // 2) 대표 성취 배지
    let repBadge = null;
    if (isMe && window.MadeVocaAchievements && typeof window.MadeVocaAchievements.getMyRepBadge === 'function') {
      repBadge = window.MadeVocaAchievements.getMyRepBadge() || m.repBadge || null;
    } else if (srv && srv.repBadge && srv.repBadge.id) {
      repBadge = srv.repBadge;
    } else if (m.repBadge && m.repBadge.id) {
      repBadge = m.repBadge;
    }

    // 3) 누적 총 XP & 레벨
    let totalXp = weeklyXp;
    if (isMe && typeof window.getMyTotalXp === 'function') {
      totalXp = Math.max(weeklyXp, Number(window.getMyTotalXp()) || 0);
    } else if (srv && srv.totalXp != null) {
      totalXp = Math.max(weeklyXp, Number(srv.totalXp) || 0);
    } else if (m.totalXp != null || m.xp != null) {
      totalXp = Math.max(weeklyXp, Number(m.totalXp != null ? m.totalXp : m.xp) || 0);
    } else {
      const seed = hashDeterministicSeed(userName);
      totalXp = Math.max(weeklyXp, weeklyXp + (leagueTier * 210) + Math.max(0, bestStreak - 1) * 30 + ((seed % 7) * 10));
    }

    const lvInfo = (typeof window.getLevelInfo === 'function')
      ? window.getLevelInfo(totalXp)
      : { lv: Math.max(1, Math.floor(totalXp / 90) + 1) };

    // 4) 단어장 단계별 진도 (동별 · 은별 · 금별)
    let wordStats = { bronze: 0, silver: 0, gold: 0, total: 0 };
    if (isMe && typeof myWords !== 'undefined' && Array.isArray(myWords)) {
      let b = 0, s = 0, g = 0;
      myWords.forEach((w) => {
        if (!w) return;
        if (w.star === 'GOLD') g++;
        else if (w.star === 'SILVER') s++;
        else b++;
      });
      wordStats = { bronze: b, silver: s, gold: g, total: b + s + g };
    } else if (srv && srv.wordStats && typeof srv.wordStats === 'object') {
      const b = Math.max(0, Number(srv.wordStats.bronze) || 0);
      const s = Math.max(0, Number(srv.wordStats.silver) || 0);
      const g = Math.max(weeklyGold, Number(srv.wordStats.gold) || 0);
      wordStats = { bronze: b, silver: s, gold: g, total: b + s + g };
    } else {
      const seed = hashDeterministicSeed(userName + '_words');
      const estGold = Math.max(weeklyGold, Math.floor(totalXp / 55));
      const estSilver = totalXp > 0 ? Math.max(1, Math.floor(estGold * 0.45) + (seed % 4)) : 0;
      const estBronze = totalXp > 0 ? Math.max(1, Math.floor(estGold * 0.6) + ((seed >>> 3) % 5)) : 0;
      wordStats = {
        bronze: estBronze,
        silver: estSilver,
        gold: estGold,
        total: estBronze + estSilver + estGold
      };
    }

    // 5) 이번 주 월~일 요일별 경험치 배열 (7일)
    let dailyXp = [0, 0, 0, 0, 0, 0, 0];
    if (isMe) {
      dailyXp = buildMyRealWeeklyDailyXp(weekInfo, weeklyXp);
    } else if (srv && Array.isArray(srv.dailyXp) && srv.dailyXp.length === 7) {
      dailyXp = srv.dailyXp.map((v, i) => (i > weekInfo.todayMonIdx ? 0 : Math.max(0, Math.round(Number(v) || 0))));
      const srvSum = dailyXp.reduce((a, b) => a + b, 0);
      if (srvSum === 0 && weeklyXp > 0) {
        dailyXp = buildDeterministicWeeklyDailyXp(userName, weeklyXp, streak, weekInfo);
      } else if (weeklyXp > srvSum) {
        dailyXp[weekInfo.todayMonIdx] += (weeklyXp - srvSum);
      }
    } else {
      dailyXp = buildDeterministicWeeklyDailyXp(userName, weeklyXp, streak, weekInfo);
    }

    // 6) 달성한 성취 업적 배지 목록
    const achApi = window.MadeVocaAchievements;
    const badgeMap = {};
    if (isMe && achApi && typeof achApi.getMyUnlockedBadges === 'function') {
      achApi.getMyUnlockedBadges().forEach((it) => {
        if (it && it.id && it.tier >= 1) badgeMap[it.id] = Math.max(badgeMap[it.id] || 0, Number(it.tier) || 1);
      });
    } else if (srv && Array.isArray(srv.achievements)) {
      srv.achievements.forEach((it) => {
        if (it && it.id && Number(it.tier) >= 1) {
          badgeMap[it.id] = Math.max(badgeMap[it.id] || 0, Math.min(10, Number(it.tier) || 1));
        }
      });
    } else if (achApi && typeof achApi.calcBadgeTier === 'function') {
      const tVocab = achApi.calcBadgeTier('vocab_scholar', wordStats.total);
      if (tVocab >= 1) badgeMap.vocab_scholar = tVocab;
      const tSent = achApi.calcBadgeTier('sentence_alchemist', wordStats.gold);
      if (tSent >= 1) badgeMap.sentence_alchemist = tSent;
      const tStreak = achApi.calcBadgeTier('wildfire_streak', bestStreak);
      if (tStreak >= 1) badgeMap.wildfire_streak = tStreak;
      const eqPartsCnt = ['hat', 'outfit', 'hand', 'bg'].filter((k) => Boolean(avatar && avatar[k])).length;
      const tAtelier = achApi.calcBadgeTier('atelier_collector', eqPartsCnt);
      if (tAtelier >= 1) badgeMap.atelier_collector = tAtelier;
    }

    if (repBadge && repBadge.id && Number(repBadge.tier) >= 1) {
      badgeMap[repBadge.id] = Math.max(badgeMap[repBadge.id] || 0, Math.min(10, Number(repBadge.tier) || 1));
    }

    const achievements = Object.keys(badgeMap)
      .filter((bid) => !achApi || !achApi.BADGE_MAP || Boolean(achApi.BADGE_MAP[bid]))
      .map((bid) => ({
        id: bid,
        tier: badgeMap[bid],
        isRep: Boolean(repBadge && repBadge.id === bid)
      }))
      .sort((a, b) => {
        if (a.isRep !== b.isRep) return a.isRep ? -1 : 1;
        if (b.tier !== a.tier) return b.tier - a.tier;
        return a.id.localeCompare(b.id);
      });

    const friendStatus = String((srv && srv.friendStatus) || m.friendStatus || 'NONE');

    return {
      isMe,
      userName,
      publicCode,
      friendStatus,
      leagueTier,
      tierMeta: getTierMeta(leagueTier),
      rank,
      zone,
      weeklyXp,
      weeklyGold,
      streak,
      bestStreak,
      totalXp,
      level: lvInfo.lv || 1,
      avatar,
      repBadge,
      wordStats,
      dailyXp,
      weekInfo,
      achievements
    };
  }

  function renderWeeklyXpSvgGraphHtml(vm) {
    const { dailyXp, weekInfo } = vm;
    const todayIdx = weekInfo.todayMonIdx;
    const maxVal = Math.max(40, ...dailyXp);

    const svgW = 336;
    const svgH = 148;
    const topY = 26;
    const baseY = 114;
    const chartH = baseY - topY;
    const colW = svgW / 7;
    const barW = 22;

    let barsSvg = '';
    let labelsSvg = '';
    let dayAxisSvg = '';
    let dotsSvg = '';
    const linePts = [];

    for (let i = 0; i < 7; i++) {
      const cx = Math.round(colW * i + colW / 2);
      const bx = Math.round(cx - barW / 2);
      const isFuture = (i > todayIdx);
      const isToday = (i === todayIdx);
      const val = isFuture ? 0 : Math.max(0, Number(dailyXp[i]) || 0);

      if (isFuture) {
        barsSvg += `<rect x="${bx}" y="${baseY - 10}" width="${barW}" height="10" rx="5" fill="#F1EFE9" stroke="#E2DFD7" stroke-width="1" stroke-dasharray="2.5 2.5"/>`;
        labelsSvg += `<text x="${cx}" y="${baseY - 15}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#B0B8C1">-</text>`;
      } else {
        const h = val > 0 ? Math.max(8, Math.round((val / maxVal) * chartH)) : 4;
        const by = baseY - h;
        const barFill = isToday ? 'url(#mvMpBarTodayGrad)' : (val > 0 ? 'url(#mvMpBarBlueGrad)' : '#E8E5DD');
        barsSvg += `<rect x="${bx}" y="${by}" width="${barW}" height="${h}" rx="6" fill="${barFill}"/>`;

        const ptY = val > 0 ? by : (baseY - 2);
        linePts.push(`${cx},${ptY}`);

        if (val > 0 || isToday) {
          const txtCol = isToday ? '#B45309' : '#2C6786';
          labelsSvg += `<text x="${cx}" y="${Math.max(13, by - 6)}" text-anchor="middle" font-size="10" font-weight="800" fill="${txtCol}">${val}</text>`;
        }
        const dotStroke = isToday ? '#D97706' : '#3B82A6';
        dotsSvg += `<circle cx="${cx}" cy="${ptY}" r="${isToday ? 3.8 : 3}" fill="#FFFFFF" stroke="${dotStroke}" stroke-width="2"/>`;
      }

      if (isToday) {
        dayAxisSvg += `
          <rect x="${cx - 15}" y="${baseY + 7}" width="30" height="17" rx="8.5" fill="#FEF3C7"/>
          <text x="${cx}" y="${baseY + 19}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#B45309">${weekInfo.dayNames[i]}</text>
        `;
      } else {
        dayAxisSvg += `<text x="${cx}" y="${baseY + 19}" text-anchor="middle" font-size="11" font-weight="700" fill="${isFuture ? '#B0B8C1' : '#6B7684'}">${weekInfo.dayNames[i]}</text>`;
      }
    }

    const polylineSvg = linePts.length >= 2
      ? `<polyline points="${linePts.join(' ')}" fill="none" stroke="rgba(44, 103, 134, 0.38)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
      : '';

    const midY = Math.round(topY + chartH / 2);

    return `
      <svg class="mv-mp-chart-svg" viewBox="0 0 ${svgW} ${svgH}" width="100%" height="148" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="이번 주 요일별 경험치 그래프">
        <defs>
          <linearGradient id="mvMpBarBlueGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#569EC2"/>
            <stop offset="100%" stop-color="#3B82A6"/>
          </linearGradient>
          <linearGradient id="mvMpBarTodayGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FBBF24"/>
            <stop offset="100%" stop-color="#D97706"/>
          </linearGradient>
        </defs>
        <line x1="10" y1="${topY}" x2="${svgW - 10}" y2="${topY}" stroke="rgba(25,31,40,0.05)" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="10" y1="${midY}" x2="${svgW - 10}" y2="${midY}" stroke="rgba(25,31,40,0.05)" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="10" y1="${baseY}" x2="${svgW - 10}" y2="${baseY}" stroke="rgba(25,31,40,0.08)" stroke-width="1"/>
        ${barsSvg}
        ${polylineSvg}
        ${dotsSvg}
        ${labelsSvg}
        ${dayAxisSvg}
      </svg>
    `;
  }

  function renderMemberProfileModalContent(vm) {
    const sheet = document.getElementById('mvMemberProfileSheetBody');
    if (!sheet || !vm) return;
    lastOpenedProfileVm = vm;

    const avEng = window.MadeVocaAvatar;
    const achApi = window.MadeVocaAchievements;

    const fullAvatarHtml = (avEng && typeof avEng.renderAvatar === 'function')
      ? avEng.renderAvatar(vm.avatar, { size: 122, animate: true, showBg: true, fullBody: true })
      : '<div style="font-size:32px;">🙂</div>';

    // 착용 중인 코디 파츠 이름 추출
    const equippedChips = [];
    if (avEng && avEng.CATALOG_MAP && vm.avatar) {
      ['hat', 'outfit', 'hand', 'bg'].forEach((slot) => {
        const itemId = vm.avatar[slot];
        const meta = itemId ? avEng.CATALOG_MAP[itemId] : null;
        if (meta) {
          const dotCol = RARITY_COLOR_MAP[meta.rarity] || '#94A3B8';
          equippedChips.push(
            `<span class="mv-mp-part-chip"><span class="mv-mp-part-dot" style="background:${dotCol};"></span>${safeEsc(meta.shortName || meta.itemName)}</span>`
          );
        }
      });
    }
    const outfitChipsHtml = equippedChips.length > 0
      ? equippedChips.join('')
      : '<span class="mv-mp-part-chip">기본 모찌 코디</span>';

    let zoneChipHtml = '';
    if (vm.rank != null) {
      const zTxt = vm.zone === 'PROMOTE'
        ? (vm.leagueTier >= 9 ? ' · 마스터 수성' : ' · 승급권 ▲')
        : (vm.zone === 'DEMOTE' ? ' · 하락 주의 ▼' : '');
      zoneChipHtml = `<span class="mv-mp-tier-rank">${vm.rank}위${zTxt}</span>`;
    }

    const cleanPubCode = /^@[A-Z0-9]{6}$/.test(String(vm.publicCode || '').trim().toUpperCase())
      ? String(vm.publicCode).trim().toUpperCase()
      : '';
    const handleChipHtml = cleanPubCode
      ? `<span id="mvPubProfHandleChip" class="mv-mp-handle-chip" data-code="${cleanPubCode}" onclick="if(navigator.clipboard && this.dataset.code){navigator.clipboard.writeText(this.dataset.code); if(window.showToast) window.showToast('고유 아이디 ' + this.dataset.code + ' 복사 완료!');}">${cleanPubCode}</span>`
      : `<span id="mvPubProfHandleChip" class="mv-mp-handle-chip" style="display:none;"></span>`;

    let actionSlotHtml = '';
    if (vm.isMe) {
      actionSlotHtml = `
        <div class="mv-mp-self-btn-row">
          <button type="button" class="mv-mp-mini-btn" onclick="window.closeMemberProfileModal(); if(typeof window.openAvatarStudio==='function') window.openAvatarStudio('OUTFIT');">의상실 꾸미기</button>
          <button type="button" class="mv-mp-mini-btn primary" onclick="window.closeMemberProfileModal(); if(typeof window.openAchievementHall==='function') window.openAchievementHall();">배지 전당</button>
        </div>
      `;
    } else if (window.MadeVocaFriends && typeof window.MadeVocaFriends.renderProfileActionHtml === 'function') {
      actionSlotHtml = window.MadeVocaFriends.renderProfileActionHtml(vm);
    }

    const elapsedDays = Math.max(1, vm.weekInfo.todayMonIdx + 1);
    const avgDailyXp = Math.round(vm.weeklyXp / elapsedDays);

    const wTotal = Math.max(0, vm.wordStats.total);
    const bPct = wTotal > 0 ? Math.round((vm.wordStats.bronze / wTotal) * 100) : 0;
    const sPct = wTotal > 0 ? Math.round((vm.wordStats.silver / wTotal) * 100) : 0;
    const gPct = wTotal > 0 ? Math.max(0, 100 - bPct - sPct) : 0;

    // 달성한 업적 렌더링
    const totalBadgeTypes = (achApi && Array.isArray(achApi.BADGES)) ? achApi.BADGES.length : 10;
    let achBodyHtml = '';
    if (vm.achievements.length === 0 || !achApi || typeof achApi.renderBadgeMedalHtml !== 'function') {
      achBodyHtml = `<div class="mv-mp-empty-ach">아직 첫 성취 업적 배지에 도전하고 있어요</div>`;
    } else {
      achBodyHtml = `<div class="mv-mp-ach-grid">` + vm.achievements.map((item) => {
        const bMeta = achApi.BADGE_MAP[item.id];
        const tMeta = (Array.isArray(achApi.TIER_META) && achApi.TIER_META[item.tier]) || { name: `${item.tier}단계`, short: `${item.tier}단계`, pillBg: '#EEF5F9', text: '#2C6786' };
        if (!bMeta) return '';
        return `
          <div class="mv-mp-ach-item ${item.isRep ? 'is-rep' : ''}">
            ${achApi.renderBadgeMedalHtml(item.id, item.tier, 46, { showSeal: true })}
            <div class="mv-mp-ach-texts">
              <div class="mv-mp-ach-name-row">
                <span class="mv-mp-ach-name">${safeEsc(bMeta.name)}</span>
                ${item.isRep ? '<span class="mv-mp-ach-rep-dot">대표</span>' : ''}
              </div>
              <span class="mv-mp-ach-tier-pill" style="background:${tMeta.pillBg};color:${tMeta.text};">
                ${item.tier}단계 · ${safeEsc(tMeta.short || tMeta.name)}
              </span>
            </div>
          </div>
        `;
      }).join('') + `</div>`;
    }

    sheet.innerHTML = `
      <div class="mv-mp-topbar">
        <div class="mv-mp-tier-pill" style="background:${vm.tierMeta.bg}; color:${vm.tierMeta.accent};">
          ${getLeagueTierLogoSvg(vm.leagueTier, 22)}
          <span>${safeEsc(vm.tierMeta.name)}</span>
          ${zoneChipHtml}
        </div>
        <button type="button" class="mv-mp-close-btn" aria-label="닫기" onclick="window.closeMemberProfileModal()">✕</button>
      </div>

      <!-- 1. 이번 주 꾸며놓은 캐릭터 & 프로필 요약 -->
      <div class="mv-mp-card mv-mp-hero-card">
        <div class="mv-mp-char-stage">
          ${fullAvatarHtml}
        </div>
        <div class="mv-mp-identity-col">
          <div class="mv-mp-name-row">
            <span class="mv-mp-name">${safeEsc(vm.userName)}</span>
            ${vm.isMe ? '<span class="mv-mp-me-tag">나</span>' : ''}
            ${handleChipHtml}
          </div>
          <div class="mv-mp-kpi-chips">
            <span class="mv-mp-kpi-chip blue">Lv.${vm.level}</span>
            <span class="mv-mp-kpi-chip flame">🔥 ${vm.streak}일 연속</span>
          </div>
          <div class="mv-mp-outfit-label">이번 주 코디</div>
          <div class="mv-mp-outfit-tags">${outfitChipsHtml}</div>
          <div id="mvPubProfActionSlot">${actionSlotHtml}</div>
        </div>
      </div>

      <!-- 2. 이번 주 진도 · 경험치 그래프 & 요약 표 -->
      <div class="mv-mp-card mv-mp-chart-card">
        <div class="mv-mp-sec-head">
          <span class="mv-mp-sec-title">이번 주 진도 · 경험치</span>
          <span class="mv-mp-sec-accent">이번 주 ${vm.weeklyXp.toLocaleString('ko-KR')} XP</span>
        </div>

        <div class="mv-mp-graph-wrap">
          ${renderWeeklyXpSvgGraphHtml(vm)}
        </div>

        <div class="mv-mp-stats-table">
          <div class="mv-mp-stat-cell">
            <span class="mv-mp-stat-lbl">누적 경험치</span>
            <strong class="mv-mp-stat-val">${vm.totalXp.toLocaleString('ko-KR')} XP</strong>
          </div>
          <div class="mv-mp-stat-cell">
            <span class="mv-mp-stat-lbl">주간 일평균</span>
            <strong class="mv-mp-stat-val">${avgDailyXp.toLocaleString('ko-KR')} XP/일</strong>
          </div>
          <div class="mv-mp-stat-cell">
            <span class="mv-mp-stat-lbl">이번 주 마스터</span>
            <strong class="mv-mp-stat-val gold">★ ${vm.weeklyGold}개</strong>
          </div>
          <div class="mv-mp-stat-cell">
            <span class="mv-mp-stat-lbl">최고 연속 기록</span>
            <strong class="mv-mp-stat-val">${vm.bestStreak}일 연속</strong>
          </div>
        </div>

        <div class="mv-mp-word-progress-box">
          <div class="mv-mp-wp-head">
            <span>단어 학습 단계 진도</span>
            <strong>총 ${wTotal.toLocaleString('ko-KR')}단어</strong>
          </div>
          <div class="mv-mp-wp-bar">
            <span class="mv-mp-wp-seg gold" style="width:${gPct}%;"></span>
            <span class="mv-mp-wp-seg silver" style="width:${sPct}%;"></span>
            <span class="mv-mp-wp-seg bronze" style="width:${bPct}%;"></span>
          </div>
          <div class="mv-mp-wp-legend">
            <span><i class="dot gold"></i>4단계 마스터 <strong>${vm.wordStats.gold}</strong></span>
            <span><i class="dot silver"></i>3단계 <strong>${vm.wordStats.silver}</strong></span>
            <span><i class="dot bronze"></i>1·2단계 <strong>${vm.wordStats.bronze}</strong></span>
          </div>
        </div>
      </div>

      <!-- 3. 지금까지 달성한 업적 컬렉션 -->
      <div class="mv-mp-card mv-mp-ach-card">
        <div class="mv-mp-sec-head">
          <span class="mv-mp-sec-title">달성한 업적</span>
          <span class="mv-mp-sec-sub">${vm.achievements.length} / ${totalBadgeTypes}종 달성</span>
        </div>
        ${achBodyHtml}
      </div>
    `;
  }

  window.openMemberProfileModal = async function (memberInput) {
    if (!memberInput) return;
    injectLeagueAssetsOnce();
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(10);

    const reqId = ++activeProfileReqSeq;
    const initialVm = buildMemberProfileViewModel(memberInput, null);
    renderMemberProfileModalContent(initialVm);

    const modal = document.getElementById('mvMemberProfileModal');
    if (modal) {
      modal.classList.add('open');
      const sh = document.getElementById('mvMemberProfileSheetBody');
      if (sh) sh.scrollTop = 0;
    }

    // 타인 프로필인 경우 수파베이스 실시간 프로필 RPC(get_public_member_profile)가 배포되어 있으면 백그라운드에서 정밀 데이터 보강
    if (!initialVm.isMe && typeof sb !== 'undefined' && sb) {
      try {
        const { data: srvRes, error } = await sb.rpc('get_public_member_profile', {
          p_user_name: initialVm.userName,
          p_league_tier: initialVm.leagueTier,
          p_public_code: initialVm.publicCode || ''
        });
        if (reqId !== activeProfileReqSeq) return;
        if (!error && srvRes && srvRes.ok && modal && modal.classList.contains('open')) {
          const enrichedVm = buildMemberProfileViewModel(memberInput, srvRes);
          renderMemberProfileModalContent(enrichedVm);
        }
      } catch (e) {
        // SQL 실행 전에도 초기 뷰모델로 오류 없이 100% 동작
      }
    }
  };

  window.closeMemberProfileModal = function () {
    activeProfileReqSeq++;
    const modal = document.getElementById('mvMemberProfileModal');
    if (modal) modal.classList.remove('open');
  };

  window.openLeagueMemberByKey = function (lookupKey) {
    const target = leagueMemberLookup.get(lookupKey);
    if (!target) return;
    window.openMemberProfileModal(target);
  };

  window.MadeVocaPublicProfile = {
    open: window.openMemberProfileModal,
    close: window.closeMemberProfileModal,
    isOpen: function () {
      const m = document.getElementById('mvMemberProfileModal');
      return Boolean(m && m.classList.contains('open'));
    },
    refreshActionSlot: function () {
      const m = document.getElementById('mvMemberProfileModal');
      const slot = document.getElementById('mvPubProfActionSlot');
      if (!m || !m.classList.contains('open') || !slot || !lastOpenedProfileVm || lastOpenedProfileVm.isMe) return;
      if (window.MadeVocaFriends && typeof window.MadeVocaFriends.renderProfileActionHtml === 'function') {
        slot.innerHTML = window.MadeVocaFriends.renderProfileActionHtml(lastOpenedProfileVm);
      }
    }
  };

  hookNativeBackAndEscape();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      injectLeagueAssetsOnce();
      upgradeRankTabHeader();
      hookPostLoginCeremonyCheck();
      hookNativeBackAndEscape();
    });
  } else {
    injectLeagueAssetsOnce();
    upgradeRankTabHeader();
    hookPostLoginCeremonyCheck();
  }
})();